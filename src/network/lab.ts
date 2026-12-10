import type {
  ApConfig, DeviceConfig, DeviceConfigs, DeviceInstance, DeviceKind, DevId, HostIdentity, Lab, LabPort,
  LaptopWifiState, PortConfig, PortType, WirelessState, WlcConfig,
} from './types'

export const MAX_DEVICES = 14

export const MAX_PER_KIND: Record<DeviceKind, number> = {
  pc: 4,
  laptop: 3,
  switch: 3,
  router: 3,
  hub: 3,
  wlc: 2,
  ap: 3,
}

const port = (id: string, deviceId: string, portName: string, portType: PortType): LabPort => ({
  id, deviceId, portName, portType, occupied: false, peer: null,
})

export function makeDeviceId(kind: DeviceKind, index: number): string {
  return index === 1 ? kind : `${kind}-${index}`
}

export function deviceLabel(kind: DeviceKind, index: number): string {
  switch (kind) {
    case 'pc': return `PC${index}`
    case 'laptop': return `LAPTOP${index}`
    case 'switch': return `Switch${index}`
    case 'router': return `Router${index}`
    case 'hub': return `Hub${index}`
    case 'wlc': return `WLC${index}`
    case 'ap': return `AP${index}`
  }
}

export function portPrefix(kind: DeviceKind, index: number): string {
  const base = kind === 'switch' ? 'sw' : kind === 'router' ? 'rtr' : kind
  return index === 1 ? base : `${base}-${index}`
}

export function createPortsForDevice(deviceId: string, kind: DeviceKind, index: number): LabPort[] {
  const pre = portPrefix(kind, index)
  switch (kind) {
    case 'pc':
      return [port(`${pre}-eth0`, deviceId, 'Eth0', 'ethernet'), port(`${pre}-usb`, deviceId, 'USB', 'usb-console')]
    case 'laptop':
      return [port(`${pre}-eth0`, deviceId, 'Eth0', 'ethernet'), port(`${pre}-usb`, deviceId, 'USB', 'usb-console')]
    case 'switch':
      return [
        ...Array.from({ length: 8 }, (_, i) => port(`${pre}-fa0-${i + 1}`, deviceId, `Fa0/${i + 1}`, 'ethernet')),
        port(`${pre}-con`, deviceId, 'CON', 'console'),
      ]
    case 'router':
      return [
        ...Array.from({ length: 4 }, (_, i) => port(`${pre}-gig0-${i}`, deviceId, `Gig0/${i}`, 'ethernet')),
        port(`${pre}-con`, deviceId, 'CON', 'console'),
      ]
    case 'hub':
      return Array.from({ length: 8 }, (_, i) => port(`${pre}-eth${i + 1}`, deviceId, `Eth${i + 1}`, 'ethernet'))
    case 'wlc':
      return [
        ...Array.from({ length: 4 }, (_, i) => port(`${pre}-g${i + 1}`, deviceId, `G${i + 1}`, 'ethernet')),
        port(`${pre}-con`, deviceId, 'CON', 'console'),
      ]
    case 'ap':
      return [port(`${pre}-eth0`, deviceId, 'Eth0', 'ethernet')]
  }
}

export function createPorts(): LabPort[] {
  return [
    ...createPortsForDevice('pc', 'pc', 1),
    ...createPortsForDevice('laptop', 'laptop', 1),
    ...createPortsForDevice('switch', 'switch', 1),
    ...createPortsForDevice('router', 'router', 1),
    ...createPortsForDevice('wlc', 'wlc', 1),
    ...createPortsForDevice('ap', 'ap', 1),
  ]
}

function portConfig(over: Partial<PortConfig> & Pick<PortConfig, 'name' | 'fullName' | 'mac'>): PortConfig {
  return {
    adminUp: true, description: '', mode: 'access', vlan: 1, nativeVlan: 1, allowedVlans: '1-4094',
    duplex: 'auto', speed: 'auto',
    portSecurity: { enabled: false, maximum: 1, violation: 'shutdown', sticky: false },
    ip: 'unassigned', mask: '', aclIn: '', aclOut: '',
    ...over,
  }
}

const line = () => ({ password: '', login: false, loginLocal: false, loggingSync: false, execTimeout: '10 0', transportInput: 'all' })

const common = () => ({
  enableSecret: '', enablePassword: '', servicePasswordEncryption: false, ipDomainLookup: true,
  bannerMotd: '', defaultGateway: '', staticRoutes: [], dhcpExcluded: [], dhcpPools: {}, acls: {},
  users: {}, domainName: '', rsaKeyBits: 0, sshVersion: 0, sshTimeout: 120, sshRetries: 3,
  startupConfig: null, startupSnapshot: null,
})

const hex2 = (n: number) => n.toString(16).padStart(2, '0').toUpperCase()

export function createSwitchConfig(index = 1): DeviceConfig {
  const swPorts: Record<string, PortConfig> = {}
  const tag = index === 1 ? '00' : `0${index}`
  for (let i = 1; i <= 8; i++) {
    swPorts[`Fa0/${i}`] = portConfig({ name: `Fa0/${i}`, fullName: `FastEthernet0/${i}`, mac: `0001.64A2.${tag}0${i}` })
  }
  return {
    ...common(),
    type: 'switch',
    model: 'WS-C2960-8TT-L',
    iosVersion: '15.0(2)SE4',
    iosImage: 'c2960-lanbasek9-mz.150-2.SE4.bin',
    serial: index === 1 ? 'FOC1928Z04L' : `FOC1928Z0${index}L`,
    baseMac: `0001.64A2.${tag}00`,
    hostname: index === 1 ? 'Switch' : `Switch${index}`,
    bootTime: Date.now() - 420000,
    vlans: {
      1: { name: 'default', status: 'active' },
      1002: { name: 'fddi-default', status: 'act/unsup' },
      1003: { name: 'token-ring-default', status: 'act/unsup' },
      1004: { name: 'fddinet-default', status: 'act/unsup' },
      1005: { name: 'trnet-default', status: 'act/unsup' },
    },
    svis: { 1: { name: 'Vlan1', adminUp: false, ip: 'unassigned', mask: '', description: '' } },
    ports: swPorts,
    lines: { 'console 0': line(), 'vty 0 15': { ...line(), login: true } },
  }
}

export function createRouterConfig(index = 1): DeviceConfig {
  const tag = index === 1 ? '10' : `${index}0`
  const gig = (i: number, over: Partial<PortConfig>) =>
    portConfig({ name: `Gig0/${i}`, fullName: `GigabitEthernet0/${i}`, mac: `0002.B9C4.${tag}0${i}`, ...over })
  return {
    ...common(),
    type: 'router',
    model: 'CISCO2911/K9',
    iosVersion: '15.1(4)M4',
    iosImage: 'c2900-universalk9-mz.SPA.151-4.M4.bin',
    serial: index === 1 ? 'FTX1734A9K2' : `FTX1734A9K${index + 1}`,
    baseMac: `0002.B9C4.${tag}00`,
    hostname: index === 1 ? 'Router' : `Router${index}`,
    bootTime: Date.now() - 680000,
    vlans: {},
    svis: {},
    ports: {
      'Gig0/0': gig(0, { description: 'WAN Uplink', ip: `203.0.113.${2 + (index - 1) * 4}`, mask: '255.255.255.252' }),
      'Gig0/1': gig(1, { description: 'LAN Gateway', ip: `192.168.${index}.1`, mask: '255.255.255.0' }),
      'Gig0/2': gig(2, { adminUp: false }),
      'Gig0/3': gig(3, { adminUp: false }),
    },
    staticRoutes: [{ dest: '0.0.0.0', mask: '0.0.0.0', nextHop: '203.0.113.1' }],
    lines: { 'console 0': line(), 'vty 0 4': { ...line(), login: true } },
  }
}

export function createDeviceConfigs(): DeviceConfigs {
  return { switch: createSwitchConfig(1), router: createRouterConfig(1) }
}

export function createHostIdentity(id: string, kind: 'pc' | 'laptop', index: number): HostIdentity {
  if (kind === 'pc') {
    const oct = 9 + index // PC1 = .10, PC2 = .11, PC3 = .12, PC4 = .13
    const h = hex2(oct)
    return {
      id,
      kind: 'pc',
      hostname: `PC${index}`,
      ip: `192.168.1.${oct}`,
      mask: '255.255.255.0',
      gateway: '192.168.1.1',
      dns: '8.8.8.8',
      mac: `00-01-97-5A-3C-${h}`,
      ciscoMac: index === 1 ? '0050.56C0.0008' : `0001.975A.3C${h}`,
      ...staticHostFields(`192.168.1.${oct}`),
    }
  }
  const oct = 19 + index // LAPTOP1 = .20, LAPTOP2 = .21, LAPTOP3 = .22
  const h = hex2(oct)
  return {
    id,
    kind: 'laptop',
    hostname: `LAPTOP${index}`,
    ip: `192.168.1.${oct}`,
    mask: '255.255.255.0',
    gateway: '192.168.1.1',
    dns: '8.8.8.8',
    mac: `00-0C-29-8E-4B-${h}`,
    ciscoMac: `000C.298E.4B${h}`,
    ...staticHostFields(`192.168.1.${oct}`),
  }
}

/** Default static addressing fields shared by every new host. */
function staticHostFields(ip: string): Pick<HostIdentity, 'ipMode' | 'staticConfig' | 'dhcpServer' | 'dhcpLeasedAt' | 'dhcpReleased'> {
  return {
    ipMode: 'static',
    staticConfig: { ip, mask: '255.255.255.0', gateway: '192.168.1.1', dns: '8.8.8.8' },
    dhcpServer: '',
    dhcpLeasedAt: 0,
    dhcpReleased: false,
  }
}

export function createWlcConfig(index = 1): WlcConfig {
  const oct = index === 1 ? 5 : 5 + index // WLC1 = .5, WLC2 = .7
  const h = hex2(oct)
  return {
    hostname: `WLC${index}`,
    model: 'AIR-CT2504-K9',
    version: '8.10.185.0',
    mgmtIp: `192.168.1.${oct}`,
    mgmtMask: '255.255.255.0',
    mgmtGateway: '192.168.1.1',
    mac: `00-1D-A1-5C-30-${h}`,
    ciscoMac: `001D.A15C.30${h}`,
    bootTime: Date.now() - 510000,
    wlans: [
      {
        id: 1,
        profileName: index === 1 ? 'Lab-WLAN' : `Lab-WLAN-${index}`,
        ssid: index === 1 ? 'Lab-WiFi' : `Lab-WiFi-${index}`,
        enabled: true,
        security: 'Open',
        passphrase: '',
        vlan: 1,
        band: '5 GHz',
        channel: index === 1 ? 36 : 44,
      },
    ],
  }
}

export function createApConfig(index = 1): ApConfig {
  const oct = index === 1 ? 6 : 6 + index // AP1 = .6, AP2 = .8, AP3 = .9
  const h = hex2(oct)
  return {
    name: `AP${index}`,
    model: 'AIR-CAP2702I',
    ip: `192.168.1.${oct}`,
    mask: '255.255.255.0',
    mac: `00-1E-F7-2A-90-${h}`,
    ciscoMac: `001E.F72A.90${h}`,
    radioEnabled: true,
  }
}

export function createLaptopWifiState(): LaptopWifiState {
  return {
    radioOn: true,
    connectedSsid: null,
    connectedWlanId: null,
    rssi: null,
  }
}

export function createWirelessState(): WirelessState {
  const wlc = createWlcConfig(1)
  const ap = createApConfig(1)
  const laptop = createLaptopWifiState()
  return {
    wlc,
    ap,
    laptop,
    wlcs: { wlc },
    aps: { ap },
    laptops: { laptop },
  }
}

export function createDefaultDevices(): Record<string, DeviceInstance> {
  return {
    laptop: { id: 'laptop', kind: 'laptop', index: 1, label: 'LAPTOP1' },
    pc: { id: 'pc', kind: 'pc', index: 1, label: 'PC1' },
    switch: { id: 'switch', kind: 'switch', index: 1, label: 'Switch1' },
    router: { id: 'router', kind: 'router', index: 1, label: 'Router1' },
    wlc: { id: 'wlc', kind: 'wlc', index: 1, label: 'WLC1' },
    ap: { id: 'ap', kind: 'ap', index: 1, label: 'AP1' },
  }
}

export function createDefaultHosts(): Record<string, HostIdentity> {
  return {
    pc: createHostIdentity('pc', 'pc', 1),
    laptop: createHostIdentity('laptop', 'laptop', 1),
  }
}

export function createConsoleState() {
  return {
    connectedDevice: null, mode: 'user' as const, selectedIfs: [], selectedVlan: null, selectedLine: null,
    selectedDhcpPool: null, awaitingPassword: null, awaitingConfirm: null, history: [], historyIndex: -1,
  }
}

export function createLab(): Lab {
  return {
    configs: createDeviceConfigs(),
    devices: createDefaultDevices(),
    hosts: createDefaultHosts(),
    ports: createPorts(),
    links: [],
    wireless: createWirelessState(),
    network: {
      pcConnected: false, pcToSwitch: false, switchToRouter: false, pcToRouter: false,
      wlcConnected: false, apConnected: false, apJoinedWlc: false, laptopConnected: false,
      vlanIsolated: false, activeVlan: 1, consoleConnectedDevice: null, laptopConsoleConnectedDevice: null,
      consoleByHost: { pc: null, laptop: null },
      apJoinedWlcId: { ap: null },
      wlcConnectedIds: { wlc: false },
      apConnectedIds: { ap: false },
      laptopConnectedIds: { laptop: false },
    },
    console: createConsoleState(),
  }
}

export function addLabDevice(
  lab: Lab,
  kind: DeviceKind,
  forcedIndex?: number,
): { instance: DeviceInstance; ports: LabPort[] } {
  const existing = Object.values(lab.devices).filter((d) => d.kind === kind)
  let index = forcedIndex ?? 1
  if (forcedIndex === undefined) {
    const used = new Set(existing.map((d) => d.index))
    index = 1
    while (used.has(index)) index++
  }
  const id = makeDeviceId(kind, index)
  const label = deviceLabel(kind, index)
  const instance: DeviceInstance = { id, kind, index, label }
  const ports = createPortsForDevice(id, kind, index)

  lab.devices[id] = instance
  lab.ports.push(...ports)

  if (kind === 'switch') lab.configs[id] = createSwitchConfig(index)
  else if (kind === 'router') lab.configs[id] = createRouterConfig(index)
  else if (kind === 'pc') {
    lab.hosts[id] = createHostIdentity(id, 'pc', index)
    lab.network.consoleByHost[id] = null
  } else if (kind === 'laptop') {
    lab.hosts[id] = createHostIdentity(id, 'laptop', index)
    lab.wireless.laptops[id] = createLaptopWifiState()
    if (index === 1) lab.wireless.laptop = lab.wireless.laptops[id]
    lab.network.consoleByHost[id] = null
    lab.network.laptopConnectedIds[id] = false
  } else if (kind === 'wlc') {
    lab.wireless.wlcs[id] = createWlcConfig(index)
    if (index === 1) lab.wireless.wlc = lab.wireless.wlcs[id]
    lab.network.wlcConnectedIds[id] = false
  } else if (kind === 'ap') {
    lab.wireless.aps[id] = createApConfig(index)
    if (index === 1) lab.wireless.ap = lab.wireless.aps[id]
    lab.network.apConnectedIds[id] = false
    lab.network.apJoinedWlcId[id] = null
  }
  return { instance, ports }
}

export function removeLabDevice(lab: Lab, id: string): boolean {
  const inst = lab.devices[id]
  if (!inst) return false
  delete lab.devices[id]
  lab.ports = lab.ports.filter((p) => p.deviceId !== id)
  delete lab.configs[id]
  delete lab.hosts[id]
  delete lab.wireless.wlcs[id]
  delete lab.wireless.aps[id]
  delete lab.wireless.laptops[id]
  delete lab.network.consoleByHost[id]
  delete lab.network.apJoinedWlcId[id]
  delete lab.network.wlcConnectedIds[id]
  delete lab.network.apConnectedIds[id]
  delete lab.network.laptopConnectedIds[id]
  return true
}

/** Saves the running config to simulated NVRAM. */
export function saveStartup(lab: Lab, devId: DevId, text: string) {
  const cfg = lab.configs[devId]
  cfg.startupConfig = text
  cfg.startupSnapshot = structuredClone({ ...cfg, startupConfig: null, startupSnapshot: null })
}

export function eraseStartup(lab: Lab, devId: DevId) {
  lab.configs[devId].startupConfig = null
  lab.configs[devId].startupSnapshot = null
}

/** Power-cycles a device: saved config if there is one, factory defaults otherwise. */
export function reloadDevice(lab: Lab, devId: DevId) {
  const cur = lab.configs[devId]
  const index = lab.devices[devId]?.index ?? 1
  const { startupConfig, startupSnapshot } = cur
  const base = startupSnapshot
    ? structuredClone(startupSnapshot)
    : cur.type === 'switch'
      ? createSwitchConfig(index)
      : createRouterConfig(index)
  lab.configs[devId] = { ...base, bootTime: Date.now(), startupConfig, startupSnapshot }
}
