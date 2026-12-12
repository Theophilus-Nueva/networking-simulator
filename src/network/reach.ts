import { computeNetworkAddr, isValidIPv4, maskToCidr } from '../cli/utils'
import { createHostIdentity } from './lab'
import { collectHubEndpoints, collectSwitchDomain, deviceKindOf, findPort, isPortLinkUp, vlanAllowedOnSwitchPort } from './topology'
import type { HostIdentity, Lab, PortConfig } from './types'
import { activeLaptopAssociation } from './wireless'

/** The primary PC's static address, the one the switch and router CLIs already expect. */
export const PC = {
  hostname: 'PC1', ip: '192.168.1.10', mask: '255.255.255.0', gateway: '192.168.1.1', dns: '8.8.8.8',
  mac: '00-01-97-5A-3C-10',
} as const

/** The primary wireless laptop's static address on the enterprise WLAN. */
export const LAPTOP = {
  hostname: 'LAPTOP1', ip: '192.168.1.20', mask: '255.255.255.0', gateway: '192.168.1.1', dns: '8.8.8.8',
  mac: '00-0C-29-8E-4B-20', dottedMac: '000C.298E.4B20',
} as const

/** The simulated internet beyond the router's WAN port. */
const ISP = '203.0.113.1'
const INTERNET = ['8.8.8.8']

export type Echo =
  | { kind: 'reply'; from: string; ttl: number; ms: number; hops: string[] }
  | { kind: 'unreachable'; from: string; hops: string[] }
  | { kind: 'timeout'; hops: string[] }
  | { kind: 'failed'; hops: string[] }

export const sameNet = (a: string, b: string, mask: string) =>
  isValidIPv4(a) && isValidIPv4(b) && isValidIPv4(mask) && computeNetworkAddr(a, mask) === computeNetworkAddr(b, mask)

export function hostInfo(lab: Lab, hostId: string): HostIdentity {
  return lab.hosts[hostId] ?? createHostIdentity(hostId, 'pc', 1)
}

export function pcLinkUp(lab: Lab, hostId = 'pc'): boolean {
  const eth = findPort(lab, hostId, 'Eth0')
  return isPortLinkUp(lab, eth)
}

/** True when the laptop's LAN port is cabled to a live peer; wired takes priority over Wi-Fi. */
export function laptopWired(lab: Lab, hostId = 'laptop'): boolean {
  return pcLinkUp(lab, hostId)
}

export function laptopLinkUp(lab: Lab, hostId = 'laptop'): boolean {
  return laptopWired(lab, hostId) || activeLaptopAssociation(lab, hostId) !== undefined
}

export interface LanNeighbor {
  ip: string
  mask: string
  dev: 'switch' | 'router' | 'host'
  routerId?: string
}

/** Every address on a host's own LAN segment (wired PC or associated wireless laptop). */
export function hostLanNeighbors(lab: Lab, hostId: string): LanNeighbor[] {
  return hostInfo(lab, hostId).kind === 'laptop' ? laptopNeighbors(lab, hostId) : pcNeighbors(lab, hostId)
}

function apSwitchContext(lab: Lab, apId: string): { switchId: string; swPort: PortConfig } | null {
  const apEth = findPort(lab, apId, 'Eth0')
  if (!apEth?.peer || !isPortLinkUp(lab, apEth)) return null
  const pk = deviceKindOf(lab, apEth.peer.deviceId)
  if (pk === 'switch') {
    const switchId = apEth.peer.deviceId
    return { switchId, swPort: lab.configs[switchId].ports[apEth.peer.portName] }
  }
  if (pk === 'hub') {
    const swEp = collectHubEndpoints(lab, apEth.peer.deviceId).find((ep) => deviceKindOf(lab, ep.deviceId) === 'switch')
    if (swEp) return { switchId: swEp.deviceId, swPort: lab.configs[swEp.deviceId].ports[swEp.portName] }
  }
  return null
}

/** VLAN that a wireless laptop's traffic enters on its AP's switch, or null if not switch-backed. */
export function laptopSwitchVlan(lab: Lab, laptopId = 'laptop'): { switchId: string; vlan: number } | null {
  const assoc = activeLaptopAssociation(lab, laptopId)
  if (!assoc) return null
  const ctx = apSwitchContext(lab, assoc.apId)
  if (!ctx) return null
  const sw = lab.configs[ctx.switchId]
  const vlan = ctx.swPort.mode === 'access' ? ctx.swPort.vlan : assoc.wlan.vlan
  if (!sw.vlans[vlan] || !vlanAllowedOnSwitchPort(ctx.swPort, vlan)) return null
  return { switchId: ctx.switchId, vlan }
}

/** Collects all L2 neighbors on `vlan` reachable across `startSwId` and any trunk-connected switches. */
export function switchVlanNeighbors(
  lab: Lab,
  startSwId: string,
  vlan: number,
  excludeDeviceId?: string,
): LanNeighbor[] {
  const switches = collectSwitchDomain(lab, startSwId, vlan)
  if (!switches.size) return []
  const out: LanNeighbor[] = []
  const add = (n: LanNeighbor) => {
    if (!out.some((e) => e.ip === n.ip && e.dev === n.dev)) out.push(n)
  }

  for (const swId of switches) {
    const swCfg = lab.configs[swId]
    const svi = swCfg.svis[vlan]
    if (svi?.adminUp && isValidIPv4(svi.ip)) add({ ip: svi.ip, mask: svi.mask, dev: 'switch' })

    for (const port of lab.ports) {
      if (port.deviceId !== swId || port.portType !== 'ethernet' || !isPortLinkUp(lab, port)) continue
      const peer = port.peer!
      const swPortCfg = swCfg.ports[port.portName]
      const peerKind = deviceKindOf(lab, peer.deviceId)

      if (peer.deviceId === excludeDeviceId) continue

      if (peerKind === 'router') {
        if (vlanAllowedOnSwitchPort(swPortCfg, vlan)) {
          const rCfg = lab.configs[peer.deviceId].ports[peer.portName]
          if (isValidIPv4(rCfg.ip)) add({ ip: rCfg.ip, mask: rCfg.mask, dev: 'router', routerId: peer.deviceId })
        }
      } else if (peerKind === 'pc' || peerKind === 'laptop') {
        const pcVlan = swPortCfg.mode === 'access' ? swPortCfg.vlan : swPortCfg.nativeVlan
        if (pcVlan === vlan) {
          const h = hostInfo(lab, peer.deviceId)
          add({ ip: h.ip, mask: h.mask, dev: 'host' })
        }
      } else if (peerKind === 'wlc') {
        if (vlanAllowedOnSwitchPort(swPortCfg, vlan)) {
          const wlc = lab.wireless.wlcs[peer.deviceId]
          if (wlc) add({ ip: wlc.mgmtIp, mask: wlc.mgmtMask, dev: 'host' })
        }
      } else if (peerKind === 'ap') {
        if (vlanAllowedOnSwitchPort(swPortCfg, vlan)) {
          const ap = lab.wireless.aps[peer.deviceId]
          if (ap) add({ ip: ap.ip, mask: ap.mask, dev: 'host' })
        }
      } else if (peerKind === 'hub') {
        for (const ep of collectHubEndpoints(lab, peer.deviceId)) {
          if (ep.deviceId === excludeDeviceId) continue
          const ek = deviceKindOf(lab, ep.deviceId)
          if (ek === 'router' && vlanAllowedOnSwitchPort(swPortCfg, vlan)) {
            const rCfg = lab.configs[ep.deviceId].ports[ep.portName]
            if (isValidIPv4(rCfg.ip)) add({ ip: rCfg.ip, mask: rCfg.mask, dev: 'router', routerId: ep.deviceId })
          } else if (ek === 'pc' || ek === 'laptop') {
            const pcVlan = swPortCfg.mode === 'access' ? swPortCfg.vlan : swPortCfg.nativeVlan
            if (pcVlan === vlan) {
              const h = hostInfo(lab, ep.deviceId)
              add({ ip: h.ip, mask: h.mask, dev: 'host' })
            }
          } else if (ek === 'wlc' && vlanAllowedOnSwitchPort(swPortCfg, vlan)) {
            const wlc = lab.wireless.wlcs[ep.deviceId]
            if (wlc) add({ ip: wlc.mgmtIp, mask: wlc.mgmtMask, dev: 'host' })
          } else if (ek === 'ap' && vlanAllowedOnSwitchPort(swPortCfg, vlan)) {
            const ap = lab.wireless.aps[ep.deviceId]
            if (ap) add({ ip: ap.ip, mask: ap.mask, dev: 'host' })
          }
        }
      }
    }
  }

  // Associated laptops whose AP is connected to this L2 switch domain on `vlan`
  for (const lapId of Object.keys(lab.wireless.laptops)) {
    if (lapId === excludeDeviceId) continue
    const loc = laptopSwitchVlan(lab, lapId)
    if (loc && loc.vlan === vlan && switches.has(loc.switchId)) {
      const h = hostInfo(lab, lapId)
      add({ ip: h.ip, mask: h.mask, dev: 'host' })
    }
  }
  return out
}

/** Every address reachable across a Layer-1 Ethernet hub segment (directly or into connected switch VLANs). */
export function hubNeighbors(lab: Lab, hubId: string, excludeDeviceId?: string): LanNeighbor[] {
  const out: LanNeighbor[] = []
  const add = (n: LanNeighbor) => {
    if (!out.some((e) => e.ip === n.ip && e.dev === n.dev)) out.push(n)
  }
  for (const ep of collectHubEndpoints(lab, hubId)) {
    if (ep.deviceId === excludeDeviceId) continue
    const ek = deviceKindOf(lab, ep.deviceId)
    if (ek === 'pc' || ek === 'laptop') {
      const h = hostInfo(lab, ep.deviceId)
      add({ ip: h.ip, mask: h.mask, dev: 'host' })
    } else if (ek === 'router') {
      const rCfg = lab.configs[ep.deviceId].ports[ep.portName]
      if (isValidIPv4(rCfg.ip)) add({ ip: rCfg.ip, mask: rCfg.mask, dev: 'router', routerId: ep.deviceId })
    } else if (ek === 'wlc') {
      const wlc = lab.wireless.wlcs[ep.deviceId]
      if (wlc) add({ ip: wlc.mgmtIp, mask: wlc.mgmtMask, dev: 'host' })
    } else if (ek === 'ap') {
      const ap = lab.wireless.aps[ep.deviceId]
      if (ap) add({ ip: ap.ip, mask: ap.mask, dev: 'host' })
      for (const lapId of Object.keys(lab.wireless.laptops)) {
        if (lapId !== excludeDeviceId && activeLaptopAssociation(lab, lapId)?.apId === ep.deviceId) {
          const h = hostInfo(lab, lapId)
          add({ ip: h.ip, mask: h.mask, dev: 'host' })
        }
      }
    } else if (ek === 'switch') {
      const swPort = lab.configs[ep.deviceId].ports[ep.portName]
      const vlan = swPort.mode === 'access' ? swPort.vlan : swPort.nativeVlan
      for (const n of switchVlanNeighbors(lab, ep.deviceId, vlan, excludeDeviceId)) add(n)
    }
  }
  return out
}

/** Every address sharing a PC's LAN segment (same cable, hub segment, or VLAN across chained switches). */
function pcNeighbors(lab: Lab, hostId = 'pc'): LanNeighbor[] {
  const eth = findPort(lab, hostId, 'Eth0')
  if (!eth?.peer || !isPortLinkUp(lab, eth)) return []
  const peer = eth.peer
  const peerKind = deviceKindOf(lab, peer.deviceId)

  if (peerKind === 'hub') return hubNeighbors(lab, peer.deviceId, hostId)
  if (peerKind === 'router') {
    const rCfg = lab.configs[peer.deviceId].ports[peer.portName]
    return isValidIPv4(rCfg.ip) ? [{ ip: rCfg.ip, mask: rCfg.mask, dev: 'router', routerId: peer.deviceId }] : []
  }
  if (peerKind === 'pc' || peerKind === 'laptop') {
    const h = hostInfo(lab, peer.deviceId)
    return [{ ip: h.ip, mask: h.mask, dev: 'host' }]
  }
  if (peerKind === 'wlc') {
    const wlc = lab.wireless.wlcs[peer.deviceId]
    const out: LanNeighbor[] = wlc ? [{ ip: wlc.mgmtIp, mask: wlc.mgmtMask, dev: 'host' }] : []
    for (const [apId, joinedWlc] of Object.entries(lab.network.apJoinedWlcId)) {
      if (joinedWlc !== peer.deviceId) continue
      const ap = lab.wireless.aps[apId]
      const apEth = findPort(lab, apId, 'Eth0')
      if (ap && apEth?.peer?.deviceId === peer.deviceId && isPortLinkUp(lab, apEth)) {
        out.push({ ip: ap.ip, mask: ap.mask, dev: 'host' })
      }
    }
    return out
  }
  if (peerKind === 'ap') {
    const ap = lab.wireless.aps[peer.deviceId]
    return ap ? [{ ip: ap.ip, mask: ap.mask, dev: 'host' }] : []
  }
  if (peerKind === 'switch') {
    const swCfg = lab.configs[peer.deviceId]
    const access = swCfg.ports[peer.portName]
    const vlan = access.mode === 'access' ? access.vlan : access.nativeVlan
    return switchVlanNeighbors(lab, peer.deviceId, vlan, hostId)
  }
  return []
}

/** Every address sharing the wireless laptop's LAN segment (via its associated AP). */
function laptopNeighbors(lab: Lab, hostId = 'laptop'): LanNeighbor[] {
  if (laptopWired(lab, hostId)) return pcNeighbors(lab, hostId)
  const assoc = activeLaptopAssociation(lab, hostId)
  if (!assoc) return []
  const apEth = findPort(lab, assoc.apId, 'Eth0')
  if (!apEth?.peer || !isPortLinkUp(lab, apEth)) return []

  const out: LanNeighbor[] = [{ ip: assoc.ap.ip, mask: assoc.ap.mask, dev: 'host' }]
  const add = (n: LanNeighbor) => {
    if (!out.some((e) => e.ip === n.ip && e.dev === n.dev)) out.push(n)
  }

  const peer = apEth.peer
  const peerKind = deviceKindOf(lab, peer.deviceId)
  if (peerKind === 'wlc') {
    add({ ip: assoc.wlc.mgmtIp, mask: assoc.wlc.mgmtMask, dev: 'host' })
    for (const port of lab.ports) {
      if (port.deviceId !== assoc.wlcId || port.portType !== 'ethernet' || !port.peer || !isPortLinkUp(lab, port)) continue
      const pk = deviceKindOf(lab, port.peer.deviceId)
      if (pk === 'pc' || pk === 'laptop') {
        const h = hostInfo(lab, port.peer.deviceId)
        add({ ip: h.ip, mask: h.mask, dev: 'host' })
      } else if (pk === 'switch') {
        const swCfg = lab.configs[port.peer.deviceId]
        const wlcSw = swCfg.ports[port.peer.portName]
        const vlan = wlcSw.mode === 'access' ? wlcSw.vlan : assoc.wlan.vlan
        for (const n of switchVlanNeighbors(lab, port.peer.deviceId, vlan, hostId)) add(n)
      }
    }
    return out
  }

  if (peerKind === 'switch') {
    const loc = laptopSwitchVlan(lab, hostId)
    if (!loc) return out
    for (const n of switchVlanNeighbors(lab, loc.switchId, loc.vlan, hostId)) add(n)
  } else if (peerKind === 'hub') {
    for (const n of hubNeighbors(lab, peer.deviceId, hostId)) add(n)
  }
  return out
}

function wlcNeighbors(lab: Lab, wlcId = 'wlc'): LanNeighbor[] {
  const out: LanNeighbor[] = []
  const add = (n: LanNeighbor) => {
    if (!out.some((e) => e.ip === n.ip && e.dev === n.dev)) out.push(n)
  }

  for (const port of lab.ports) {
    if (port.deviceId !== wlcId || port.portType !== 'ethernet' || !port.peer || !isPortLinkUp(lab, port)) continue
    const peer = port.peer
    const pk = deviceKindOf(lab, peer.deviceId)
    if (pk === 'pc' || pk === 'laptop') {
      const h = hostInfo(lab, peer.deviceId)
      add({ ip: h.ip, mask: h.mask, dev: 'host' })
    } else if (pk === 'ap') {
      const ap = lab.wireless.aps[peer.deviceId]
      if (ap) add({ ip: ap.ip, mask: ap.mask, dev: 'host' })
      for (const lapId of Object.keys(lab.wireless.laptops)) {
        if (activeLaptopAssociation(lab, lapId)?.apId === peer.deviceId) {
          const h = hostInfo(lab, lapId)
          add({ ip: h.ip, mask: h.mask, dev: 'host' })
        }
      }
    } else if (pk === 'router') {
      const rCfg = lab.configs[peer.deviceId].ports[peer.portName]
      if (isValidIPv4(rCfg.ip)) add({ ip: rCfg.ip, mask: rCfg.mask, dev: 'router', routerId: peer.deviceId })
    } else if (pk === 'switch') {
      const swCfg = lab.configs[peer.deviceId]
      const swPort = swCfg.ports[peer.portName]
      const vlan = swPort.mode === 'access' ? swPort.vlan : swPort.nativeVlan
      for (const n of switchVlanNeighbors(lab, peer.deviceId, vlan, wlcId)) add(n)
    } else if (pk === 'hub') {
      for (const n of hubNeighbors(lab, peer.deviceId, wlcId)) add(n)
    }
  }
  return out
}

/** Sends one ICMP echo from any PC through the network as it is wired right now. */
export function pingFromPc(lab: Lab, target: string, hostId = 'pc'): Echo {
  const self = hostInfo(lab, hostId)
  if (target.startsWith('127.')) return { kind: 'reply', from: target, ttl: 128, ms: 0, hops: [target] }
  if (!pcLinkUp(lab, hostId)) return { kind: 'failed', hops: [] }
  if (target === self.ip) return { kind: 'reply', from: target, ttl: 128, ms: 0, hops: [target] }

  const lan = pcNeighbors(lab, hostId)
  const onLink = sameNet(target, self.ip, self.mask)
  const first = lan.find((n) => n.ip === (onLink ? target : self.gateway))
  if (!first) return { kind: 'unreachable', from: self.ip, hops: [] }
  if (!sameNet(self.ip, first.ip, first.mask)) return { kind: 'timeout', hops: [] }
  if (onLink) {
    const ttl = first.dev === 'host' ? 128 : 255
    const ms = first.dev === 'host' ? 2 : first.dev === 'switch' ? 1 : 0
    return { kind: 'reply', from: target, ttl, ms, hops: [target] }
  }
  if (first.dev !== 'router') return { kind: 'timeout', hops: [] }
  return route(lab, first.routerId ?? 'router', target, self.gateway, 0)
}

/** Sends one ICMP echo from any wireless laptop through its associated AP into the wired LAN. */
export function pingFromLaptop(lab: Lab, target: string, hostId = 'laptop'): Echo {
  if (laptopWired(lab, hostId)) return pingFromPc(lab, target, hostId)
  const self = hostInfo(lab, hostId)
  if (target.startsWith('127.')) return { kind: 'reply', from: target, ttl: 128, ms: 0, hops: [target] }
  if (!laptopLinkUp(lab, hostId)) return { kind: 'failed', hops: [] }
  if (target === self.ip) return { kind: 'reply', from: target, ttl: 128, ms: 0, hops: [target] }

  const lan = laptopNeighbors(lab, hostId)
  const onLink = sameNet(target, self.ip, self.mask)
  const first = lan.find((n) => n.ip === (onLink ? target : self.gateway))
  if (!first) return { kind: 'unreachable', from: self.ip, hops: [] }
  if (!sameNet(self.ip, first.ip, first.mask)) return { kind: 'timeout', hops: [] }
  if (onLink) {
    const ttl = first.dev === 'host' ? 128 : 255
    const ms = first.dev === 'router' ? 2 : 3
    return { kind: 'reply', from: target, ttl, ms, hops: [target] }
  }
  if (first.dev !== 'router') return { kind: 'timeout', hops: [] }
  return route(lab, first.routerId ?? 'router', target, self.gateway, 2)
}

/** Sends one ICMP echo from a WLC management interface. */
export function pingFromWlc(lab: Lab, target: string, wlcId = 'wlc'): Echo {
  const wlc = lab.wireless.wlcs[wlcId]
  if (!wlc) return { kind: 'failed', hops: [] }
  if (target.startsWith('127.') || target === wlc.mgmtIp) {
    return { kind: 'reply', from: target, ttl: 255, ms: 0, hops: [target] }
  }
  if (!lab.network.wlcConnectedIds[wlcId]) return { kind: 'failed', hops: [] }
  const lan = wlcNeighbors(lab, wlcId)
  const onLink = sameNet(target, wlc.mgmtIp, wlc.mgmtMask)
  const first = lan.find((n) => n.ip === (onLink ? target : wlc.mgmtGateway))
  if (!first) return { kind: 'unreachable', from: wlc.mgmtIp, hops: [] }
  if (!sameNet(wlc.mgmtIp, first.ip, first.mask)) return { kind: 'timeout', hops: [] }
  if (onLink) {
    const ttl = first.dev === 'host' ? 128 : 255
    return { kind: 'reply', from: target, ttl, ms: 1, hops: [target] }
  }
  if (first.dev !== 'router') return { kind: 'timeout', hops: [] }
  return route(lab, first.routerId ?? 'router', target, wlc.mgmtGateway, 1)
}

/** Returns whether any PC or Laptop host can currently reach a WLC's management HTTPS UI. */
export function canReachWlc(lab: Lab, hostId: string = 'pc', wlcIp = lab.wireless.wlc.mgmtIp): boolean {
  const kind = lab.devices[hostId]?.kind ?? (hostId.startsWith('laptop') ? 'laptop' : 'pc')
  return (kind === 'laptop' ? pingFromLaptop(lab, wlcIp, hostId) : pingFromPc(lab, wlcIp, hostId)).kind === 'reply'
}

function route(lab: Lab, routerId: string, target: string, gw: string, extraMs: number): Echo {
  const cfg = lab.configs[routerId]
  if (!cfg) return { kind: 'unreachable', from: gw, hops: [gw] }
  // Gig0/0 is the WAN uplink: its far side is simulated, so it needs no cable.
  const up = Object.values(cfg.ports).filter(
    (p) =>
      p.adminUp
      && isValidIPv4(p.ip)
      && (p.name === 'Gig0/0' || isPortLinkUp(lab, findPort(lab, routerId, p.name))),
  )
  if (up.some((p) => p.ip === target)) return { kind: 'reply', from: target, ttl: 255, ms: 1 + extraMs, hops: [target] }

  const exit = (ip: string) =>
    up.filter((p) => sameNet(ip, p.ip, p.mask)).sort((a, b) => maskToCidr(b.mask) - maskToCidr(a.mask))[0]
  const direct = exit(target)
  if (direct) {
    if (direct.name === 'Gig0/0' && target === ISP) return { kind: 'reply', from: target, ttl: 254, ms: 4 + extraMs, hops: [gw, target] }
    return { kind: 'timeout', hops: [gw] }
  }
  const best = cfg.staticRoutes
    .filter((r) => exit(r.nextHop) && (r.mask === '0.0.0.0' || sameNet(target, r.dest, r.mask)))
    .sort((a, b) => maskToCidr(b.mask) - maskToCidr(a.mask))[0]
  if (!best) return { kind: 'unreachable', from: gw, hops: [gw] }
  if (best.nextHop !== ISP || exit(ISP)?.name !== 'Gig0/0') return { kind: 'timeout', hops: [gw] }
  if (INTERNET.includes(target)) return { kind: 'reply', from: target, ttl: 117, ms: 11 + extraMs, hops: [gw, ISP, target] }
  return { kind: 'timeout', hops: [gw, ISP] }
}
