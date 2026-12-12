import { computeNetworkAddr, isValidIPv4 } from '../cli/utils'
import { hostInfo, hostLanNeighbors, laptopLinkUp, pcLinkUp, type LanNeighbor } from './reach'
import type { DhcpPool, HostIdentity, HostIpSettings, Lab } from './types'

/** Host addressing used by DHCP clients: real leases come from a router `ip dhcp pool` on the host's LAN. */

const toInt = (ip: string) => ip.split('.').reduce((acc, oct) => acc * 256 + Number(oct), 0)
const toIp = (n: number) => [24, 16, 8, 0].map((shift) => Math.floor(n / 2 ** shift) % 256).join('.')

/** True for a dotted subnet mask with contiguous ones, from /1 to /32. */
export function isValidMask(mask: string): boolean {
  if (!isValidIPv4(mask)) return false
  const bits = mask.split('.').map((o) => Number(o).toString(2).padStart(8, '0')).join('')
  return /^1+0*$/.test(bits)
}

/** Checks typed static settings; returns an error message or null when they are usable. */
export function validateStaticSettings(cfg: HostIpSettings): string | null {
  if (!isValidIPv4(cfg.ip) || cfg.ip === '0.0.0.0') return 'Enter a valid IPv4 address.'
  if (!isValidMask(cfg.mask)) return 'Enter a valid subnet mask.'
  if (cfg.gateway && !isValidIPv4(cfg.gateway)) return 'Enter a valid default gateway, or leave it blank.'
  if (cfg.dns && !isValidIPv4(cfg.dns)) return 'Enter a valid DNS server, or leave it blank.'
  const net = computeNetworkAddr(cfg.ip, cfg.mask)
  const broadcast = toIp(toInt(net) + (2 ** 32 - 1 - toInt(cfg.mask)))
  if (cfg.mask !== '255.255.255.255' && (cfg.ip === net || cfg.ip === broadcast)) {
    return 'That address is the network or broadcast address of its subnet.'
  }
  return null
}

function hostLinkUp(lab: Lab, hostId: string): boolean {
  return hostInfo(lab, hostId).kind === 'laptop' ? laptopLinkUp(lab, hostId) : pcLinkUp(lab, hostId)
}

interface DhcpServer { serverIp: string; routerId: string; pool: DhcpPool }

/** Router interfaces on the host's LAN that hold an address inside one of that router's DHCP pools. */
function findServers(neighbors: LanNeighbor[], lab: Lab): DhcpServer[] {
  const out: DhcpServer[] = []
  for (const n of neighbors) {
    if (n.dev !== 'router' || !n.routerId) continue
    const cfg = lab.configs[n.routerId]
    if (!cfg) continue
    for (const pool of Object.values(cfg.dhcpPools)) {
      if (!isValidIPv4(pool.network) || !isValidMask(pool.mask)) continue
      if (computeNetworkAddr(n.ip, pool.mask) !== computeNetworkAddr(pool.network, pool.mask)) continue
      out.push({ serverIp: n.ip, routerId: n.routerId, pool })
    }
  }
  return out
}

function isExcluded(lab: Lab, routerId: string, ip: string): boolean {
  const n = toInt(ip)
  return lab.configs[routerId].dhcpExcluded.some((entry) => {
    const [lo, hi] = entry.split(/\s+/)
    if (!isValidIPv4(lo)) return false
    const low = toInt(lo)
    const high = hi && isValidIPv4(hi) ? toInt(hi) : low
    return n >= low && n <= high
  })
}

/** Addresses already taken on the segment, plus every other host's address in the lab. */
function addressesInUse(lab: Lab, hostId: string, neighbors: LanNeighbor[]): Set<string> {
  const used = new Set(neighbors.map((n) => n.ip))
  for (const h of Object.values(lab.hosts)) if (h.id !== hostId) used.add(h.ip)
  return used
}

function poolRange(pool: DhcpPool): [number, number] {
  const net = toInt(computeNetworkAddr(pool.network, pool.mask))
  const size = 2 ** 32 - toInt(pool.mask)
  return [net + 1, net + size - 2]
}

function canLease(lab: Lab, server: DhcpServer, ip: string, used: Set<string>): boolean {
  if (!isValidIPv4(ip) || used.has(ip) || isExcluded(lab, server.routerId, ip)) return false
  const [lo, hi] = poolRange(server.pool)
  const n = toInt(ip)
  return n >= lo && n <= hi
}

interface Lease { serverIp: string; ip: string; pool: DhcpPool }

/** Picks a lease: the host's current address if a server can still give it, otherwise the lowest free one. */
function offerLease(lab: Lab, hostId: string, prefer?: string): Lease | null {
  const neighbors = hostLanNeighbors(lab, hostId)
  const servers = findServers(neighbors, lab)
  if (!servers.length) return null
  const used = addressesInUse(lab, hostId, neighbors)
  if (prefer) {
    const keep = servers.find((s) => canLease(lab, s, prefer, used))
    if (keep) return { serverIp: keep.serverIp, ip: prefer, pool: keep.pool }
  }
  for (const server of servers) {
    const [lo, hi] = poolRange(server.pool)
    for (let n = lo; n <= hi; n++) {
      const ip = toIp(n)
      if (canLease(lab, server, ip, used)) return { serverIp: server.serverIp, ip, pool: server.pool }
    }
  }
  return null
}

function applyLease(host: HostIdentity, lease: Lease) {
  // A kept lease keeps its start time; a new address (or server) starts a new lease.
  if (host.ip !== lease.ip || host.dhcpServer !== lease.serverIp || !host.dhcpLeasedAt) host.dhcpLeasedAt = Date.now()
  host.ip = lease.ip
  host.mask = lease.pool.mask
  host.gateway = isValidIPv4(lease.pool.defaultRouter) ? lease.pool.defaultRouter : ''
  host.dns = isValidIPv4(lease.pool.dnsServer) ? lease.pool.dnsServer : ''
  host.dhcpServer = lease.serverIp
}

/** A host falls back to a link-local 169.254.x.y address when no DHCP server answers. */
function applyApipa(host: HostIdentity) {
  const bytes = host.mac.split('-').map((b) => parseInt(b, 16))
  const third = Math.min(254, Math.max(1, bytes[4] || 1))
  const fourth = Math.min(254, Math.max(1, bytes[5] || 1))
  host.ip = `169.254.${third}.${fourth}`
  host.mask = '255.255.0.0'
  host.gateway = ''
  host.dns = ''
  host.dhcpServer = ''
  host.dhcpLeasedAt = 0
}

export type RenewResult = 'ok' | 'no-link' | 'no-server'

/** `ipconfig /renew`: asks the LAN for a lease, falling back to APIPA when no server answers. */
export function renewHostLease(lab: Lab, hostId: string): RenewResult {
  const host = lab.hosts[hostId]
  if (!host) return 'no-link'
  host.dhcpReleased = false
  if (!hostLinkUp(lab, hostId)) return 'no-link'
  const lease = offerLease(lab, hostId, host.dhcpServer ? host.ip : undefined)
  if (!lease) {
    applyApipa(host)
    return 'no-server'
  }
  applyLease(host, lease)
  return 'ok'
}

/** `ipconfig /release`: drops the lease and leaves the adapter unaddressed until a renew. */
export function releaseHostLease(lab: Lab, hostId: string) {
  const host = lab.hosts[hostId]
  if (!host) return
  host.ip = '0.0.0.0'
  host.mask = '0.0.0.0'
  host.gateway = ''
  host.dns = ''
  host.dhcpServer = ''
  host.dhcpLeasedAt = 0
  host.dhcpReleased = true
}

/** Switches a host to static addressing with the given settings (assumed already validated). */
export function setHostStatic(lab: Lab, hostId: string, cfg: HostIpSettings) {
  const host = lab.hosts[hostId]
  if (!host) return
  host.ipMode = 'static'
  host.staticConfig = { ...cfg }
  host.ip = cfg.ip
  host.mask = cfg.mask
  host.gateway = cfg.gateway
  host.dns = cfg.dns
  host.dhcpServer = ''
  host.dhcpLeasedAt = 0
  host.dhcpReleased = false
}

/** Switches a host to DHCP and immediately tries to lease an address. */
export function setHostDhcp(lab: Lab, hostId: string): RenewResult {
  const host = lab.hosts[hostId]
  if (!host) return 'no-link'
  if (host.ipMode === 'static') host.staticConfig = { ip: host.ip, mask: host.mask, gateway: host.gateway, dns: host.dns }
  host.ipMode = 'dhcp'
  host.dhcpServer = ''
  return renewHostLease(lab, hostId)
}

/**
 * Keeps DHCP clients in step with the network after any change: a still-valid lease is kept,
 * otherwise the host re-leases (or falls back to APIPA). Hosts with no link keep what they had.
 */
export function refreshDhcpLeases(lab: Lab) {
  for (const host of Object.values(lab.hosts)) {
    if (host.ipMode !== 'dhcp' || host.dhcpReleased || !hostLinkUp(lab, host.id)) continue
    renewHostLease(lab, host.id)
  }
}

/** Default router lease length (`lease 1`): one day. */
export const DHCP_LEASE_MS = 24 * 60 * 60 * 1000

export interface DhcpBinding { ip: string; clientId: string; expires: number; interfaceName: string; hostId: string }

/** Active leases a router has handed out, one per DHCP client whose server is one of its interfaces. */
export function dhcpBindings(lab: Lab, routerId: string): DhcpBinding[] {
  const cfg = lab.configs[routerId]
  if (!cfg) return []
  const out: DhcpBinding[] = []
  for (const host of Object.values(lab.hosts)) {
    if (host.ipMode !== 'dhcp' || !host.dhcpServer || !host.dhcpLeasedAt) continue
    const iface = Object.values(cfg.ports).find((p) => p.ip === host.dhcpServer)
    if (!iface) continue
    // The router shows Ethernet clients as client-id 01 + MAC, dotted in groups of four hex digits.
    const hex = `01${host.mac.replace(/[^0-9a-f]/gi, '')}`.toLowerCase()
    out.push({
      ip: host.ip,
      clientId: hex.match(/.{1,4}/g)!.join('.'),
      expires: host.dhcpLeasedAt + DHCP_LEASE_MS,
      interfaceName: iface.fullName,
      hostId: host.id,
    })
  }
  return out.sort((a, b) => toInt(a.ip) - toInt(b.ip))
}

