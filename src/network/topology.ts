import type { DeviceId, Lab, LabPort, PortConfig } from './types'
import { refreshDhcpLeases } from './dhcp'
import { activeLaptopWlan, disconnectLaptopWifi } from './wireless'

export type LedState = 'off' | 'down' | 'pending' | 'up' | 'console'

export function findPort(lab: Lab, deviceId: DeviceId, portName: string): LabPort | undefined {
  return lab.ports.find((p) => p.deviceId === deviceId && p.portName === portName)
}

export function isPortAdminUp(lab: Lab, port: LabPort): boolean {
  const cfg = lab.configs[port.deviceId]
  if (!cfg || port.portType !== 'ethernet') return true
  return cfg.ports[port.portName]?.adminUp ?? true
}

export function isPortLinkUp(lab: Lab, port: LabPort | undefined): boolean {
  return !!port?.peer && isPortAdminUp(lab, port) && isPortAdminUp(lab, port.peer)
}

export function getPhysicalPeer(lab: Lab, deviceId: DeviceId, portName: string): LabPort | null {
  return findPort(lab, deviceId, portName)?.peer ?? null
}

export function ledState(lab: Lab, port: LabPort): LedState {
  if (!isPortAdminUp(lab, port)) return 'down'
  if (!port.occupied) return 'off'
  if (!port.peer || !isPortAdminUp(lab, port.peer)) return 'pending'
  return port.portType === 'ethernet' ? 'up' : 'console'
}

export function vlanAllowedOnSwitchPort(pCfg: PortConfig, vlanId: number): boolean {
  if (pCfg.mode === 'access') return pCfg.vlan === vlanId
  if (!pCfg.allowedVlans || pCfg.allowedVlans === 'all' || pCfg.allowedVlans === '1-4094') return true
  return pCfg.allowedVlans.split(',').some((part) => {
    const trimmed = part.trim()
    if (!trimmed.includes('-')) return Number(trimmed) === vlanId
    const [s, e] = trimmed.split('-').map(Number)
    return vlanId >= s && vlanId <= e
  })
}

export const deviceKindOf = (lab: Lab, deviceId: string) => lab.devices[deviceId]?.kind

/** Collects every non-hub peer port reachable across one or more chained Layer-1 Ethernet hubs. */
export function collectHubEndpoints(lab: Lab, startHubId: string): LabPort[] {
  if (deviceKindOf(lab, startHubId) !== 'hub') return []
  const visitedHubs = new Set<string>([startHubId])
  const queue = [startHubId]
  const endpoints: LabPort[] = []
  const seenPorts = new Set<string>()
  for (let i = 0; i < queue.length; i++) {
    const hubId = queue[i]
    for (const port of lab.ports) {
      if (port.deviceId !== hubId || port.portType !== 'ethernet' || !isPortLinkUp(lab, port)) continue
      const peer = port.peer!
      const pk = deviceKindOf(lab, peer.deviceId)
      if (pk === 'hub') {
        if (!visitedHubs.has(peer.deviceId)) {
          visitedHubs.add(peer.deviceId)
          queue.push(peer.deviceId)
        }
      } else if (!seenPorts.has(peer.id)) {
        seenPorts.add(peer.id)
        endpoints.push(peer)
      }
    }
  }
  return endpoints
}

/** Collects every switch reachable from `startSwId` across inter-switch links (directly or via hubs) that permit `vlan`. */
export function collectSwitchDomain(lab: Lab, startSwId: string, vlan: number): Set<string> {
  const visited = new Set<string>()
  const startCfg = lab.configs[startSwId]
  if (!startCfg || startCfg.type !== 'switch' || !startCfg.vlans[vlan]) return visited
  visited.add(startSwId)
  const queue = [startSwId]
  while (queue.length) {
    const curId = queue.shift()!
    const curCfg = lab.configs[curId]
    if (!curCfg) continue
    for (const port of lab.ports) {
      if (port.deviceId !== curId || port.portType !== 'ethernet' || !isPortLinkUp(lab, port)) continue
      if (!vlanAllowedOnSwitchPort(curCfg.ports[port.portName], vlan)) continue
      const peer = port.peer!
      const pk = deviceKindOf(lab, peer.deviceId)
      const candidates = pk === 'hub' ? collectHubEndpoints(lab, peer.deviceId) : [peer]
      for (const cand of candidates) {
        if (deviceKindOf(lab, cand.deviceId) !== 'switch' || visited.has(cand.deviceId)) continue
        const peerCfg = lab.configs[cand.deviceId]
        if (!peerCfg?.vlans[vlan]) continue
        if (vlanAllowedOnSwitchPort(peerCfg.ports[cand.portName], vlan)) {
          visited.add(cand.deviceId)
          queue.push(cand.deviceId)
        }
      }
    }
  }
  return visited
}

/** Collects all L2 endpoints sharing `vlan` across chained switches from `(startSwId, vlan)`. */
function l2WlcIdsFromSwitch(lab: Lab, startSwId: string, vlan: number): string[] {
  const switches = collectSwitchDomain(lab, startSwId, vlan)
  const out: string[] = []
  for (const swId of switches) {
    const swCfg = lab.configs[swId]
    for (const port of lab.ports) {
      if (port.deviceId !== swId || port.portType !== 'ethernet' || !isPortLinkUp(lab, port)) continue
      if (!vlanAllowedOnSwitchPort(swCfg.ports[port.portName], vlan)) continue
      const peer = port.peer!
      const pk = deviceKindOf(lab, peer.deviceId)
      const candidates = pk === 'hub' ? collectHubEndpoints(lab, peer.deviceId) : [peer]
      for (const cand of candidates) {
        if (deviceKindOf(lab, cand.deviceId) === 'wlc' && !out.includes(cand.deviceId)) {
          out.push(cand.deviceId)
        }
      }
    }
  }
  return out
}

/** Re-derives every port's peer and the reachability flags from the seated cables. */
export function recomputeTopology(lab: Lab) {
  const net = lab.network
  net.pcConnected = net.pcToSwitch = net.switchToRouter = net.pcToRouter = false
  net.wlcConnected = net.apConnected = net.apJoinedWlc = net.laptopConnected = net.vlanIsolated = false
  net.activeVlan = 1
  net.consoleConnectedDevice = null
  net.laptopConsoleConnectedDevice = null
  net.consoleByHost = {}
  for (const id of Object.keys(lab.hosts)) net.consoleByHost[id] = null
  net.wlcConnectedIds = {}
  for (const id of Object.keys(lab.wireless.wlcs)) net.wlcConnectedIds[id] = false
  net.apConnectedIds = {}
  net.apJoinedWlcId = {}
  for (const id of Object.keys(lab.wireless.aps)) {
    net.apConnectedIds[id] = false
    net.apJoinedWlcId[id] = null
  }
  net.laptopConnectedIds = {}
  for (const id of Object.keys(lab.wireless.laptops)) net.laptopConnectedIds[id] = false

  const byId = new Map(lab.ports.map((p) => [p.id, p]))
  for (const p of lab.ports) {
    p.occupied = false
    p.peer = null
  }

  let pcSwitchPort: PortConfig | null = null
  const routerSwitchPorts: PortConfig[] = []
  const swConfig = (a: LabPort, b: LabPort): PortConfig | null =>
    lab.configs.switch?.ports[(a.deviceId === 'switch' ? a : b).portName] ?? null

  for (const link of lab.links) {
    const p0 = link.ends[0] ? byId.get(link.ends[0]) : undefined
    const p1 = link.ends[1] ? byId.get(link.ends[1]) : undefined
    if (p0) p0.occupied = true
    if (p1) p1.occupied = true
    if (!p0 || !p1) continue
    p0.peer = p1
    p1.peer = p0

    if (link.console) {
      const k0 = deviceKindOf(lab, p0.deviceId)
      const k1 = deviceKindOf(lab, p1.deviceId)
      const hostPort = (k0 === 'pc' || k0 === 'laptop') ? p0 : (k1 === 'pc' || k1 === 'laptop') ? p1 : null
      const far = hostPort === p0 ? p1 : hostPort === p1 ? p0 : null
      const farKind = far ? deviceKindOf(lab, far.deviceId) : undefined
      if (hostPort && far && (farKind === 'switch' || farKind === 'router' || farKind === 'wlc')) {
        net.consoleByHost[hostPort.deviceId] = far.deviceId
      }
      continue
    }
    if (!isPortAdminUp(lab, p0) || !isPortAdminUp(lab, p1)) continue

    const k0 = deviceKindOf(lab, p0.deviceId)
    const k1 = deviceKindOf(lab, p1.deviceId)
    if (k0 === 'wlc') net.wlcConnectedIds[p0.deviceId] = true
    if (k1 === 'wlc') net.wlcConnectedIds[p1.deviceId] = true
    if (k0 === 'ap') net.apConnectedIds[p0.deviceId] = true
    if (k1 === 'ap') net.apConnectedIds[p1.deviceId] = true

    const devs = [p0.deviceId, p1.deviceId]
    if (devs.includes('pc')) {
      net.pcConnected = true
      if (devs.includes('switch')) {
        net.pcToSwitch = true
        pcSwitchPort = swConfig(p0, p1)
        if (pcSwitchPort) {
          net.activeVlan = pcSwitchPort.mode === 'access' ? pcSwitchPort.vlan : pcSwitchPort.nativeVlan
        }
      }
      if (devs.includes('router')) net.pcToRouter = true
    }
    if (devs.includes('switch') && devs.includes('router')) {
      net.switchToRouter = true
      const rPort = swConfig(p0, p1)
      if (rPort) routerSwitchPorts.push(rPort)
    }
  }

  // Propagate legacy pc/switch/router reachability flags when connected via an L1 hub
  const pcEth = findPort(lab, 'pc', 'Eth0')
  if (pcEth?.peer && isPortLinkUp(lab, pcEth) && deviceKindOf(lab, pcEth.peer.deviceId) === 'hub') {
    for (const ep of collectHubEndpoints(lab, pcEth.peer.deviceId)) {
      if (ep.deviceId === 'router') net.pcToRouter = true
      if (ep.deviceId === 'switch') {
        net.pcToSwitch = true
        const pCfg = lab.configs.switch?.ports[ep.portName] ?? null
        if (pCfg) {
          pcSwitchPort = pCfg
          net.activeVlan = pCfg.mode === 'access' ? pCfg.vlan : pCfg.nativeVlan
        }
      }
    }
  }
  for (const swPort of lab.ports) {
    if (swPort.deviceId !== 'switch' || !swPort.peer || !isPortLinkUp(lab, swPort)) continue
    if (deviceKindOf(lab, swPort.peer.deviceId) !== 'hub') continue
    if (collectHubEndpoints(lab, swPort.peer.deviceId).some((ep) => ep.deviceId === 'router')) {
      net.switchToRouter = true
      const pCfg = lab.configs.switch?.ports[swPort.portName]
      if (pCfg) routerSwitchPorts.push(pCfg)
    }
  }

  net.consoleConnectedDevice = net.consoleByHost.pc ?? null
  net.laptopConsoleConnectedDevice = net.consoleByHost.laptop ?? null
  net.wlcConnected = !!net.wlcConnectedIds.wlc
  net.apConnected = !!net.apConnectedIds.ap

  // CAPWAP join evaluation for every AP (supports hubs, chained switches & multiple WLCs)
  const wlcViaSwitch = (swId: string, swPortName: string): string | null => {
    const swCfg = lab.configs[swId]
    const apSwPort = swCfg.ports[swPortName]
    for (const vid of Object.keys(swCfg.vlans).map(Number)) {
      if (!vlanAllowedOnSwitchPort(apSwPort, vid)) continue
      const wlcs = l2WlcIdsFromSwitch(lab, swId, vid)
      if (wlcs.length) return wlcs[0]
    }
    return null
  }
  for (const apId of Object.keys(lab.wireless.aps)) {
    const apEth = findPort(lab, apId, 'Eth0')
    if (!apEth?.peer || !isPortLinkUp(lab, apEth)) continue
    const peer = apEth.peer
    const peerKind = deviceKindOf(lab, peer.deviceId)
    if (peerKind === 'wlc') {
      net.apJoinedWlcId[apId] = peer.deviceId
    } else if (peerKind === 'switch') {
      net.apJoinedWlcId[apId] = wlcViaSwitch(peer.deviceId, peer.portName)
    } else if (peerKind === 'hub') {
      const eps = collectHubEndpoints(lab, peer.deviceId)
      const directWlc = eps.find((ep) => deviceKindOf(lab, ep.deviceId) === 'wlc')
      if (directWlc) {
        net.apJoinedWlcId[apId] = directWlc.deviceId
      } else {
        for (const swEp of eps) {
          if (deviceKindOf(lab, swEp.deviceId) !== 'switch') continue
          const joined = wlcViaSwitch(swEp.deviceId, swEp.portName)
          if (joined) {
            net.apJoinedWlcId[apId] = joined
            break
          }
        }
      }
    }
  }
  net.apJoinedWlc = Boolean(net.apJoinedWlcId.ap)

  for (const lapId of Object.keys(lab.wireless.laptops)) {
    if (activeLaptopWlan(lab, lapId)) {
      net.laptopConnectedIds[lapId] = true
    } else {
      net.laptopConnectedIds[lapId] = false
      const lapState = lab.wireless.laptops[lapId]
      if (lapState.connectedSsid !== null || lapState.connectedWlanId !== null) {
        disconnectLaptopWifi(lab, lapId)
      }
    }
  }
  net.laptopConnected = !!net.laptopConnectedIds.laptop

  if (!net.pcToRouter && net.pcToSwitch && net.switchToRouter && pcSwitchPort) {
    const vlan = net.activeVlan
    const shared = !!lab.configs.switch?.vlans[vlan] && routerSwitchPorts.some((c) => vlanAllowedOnSwitchPort(c, vlan))
    if (shared) net.pcToRouter = true
    else net.vlanIsolated = true
  }

  // DHCP clients re-check their lease whenever links, Wi-Fi or router config change.
  refreshDhcpLeases(lab)
}
