export type DeviceKind = 'pc' | 'laptop' | 'switch' | 'router' | 'hub' | 'wlc' | 'ap'
export type CliDeviceKind = 'switch' | 'router'
export type DevId = string
export type ConsoleDevId = string
export type DeviceId = string
export type PortType = 'ethernet' | 'console' | 'usb-console'
export type CliMode = 'user' | 'priv' | 'config' | 'if' | 'if-range' | 'vlan' | 'line' | 'dhcp' | 'ssid'
export type WifiSecurity = 'WPA2-Personal' | 'Open'

export interface HostIdentity {
  id: string
  kind: 'pc' | 'laptop'
  hostname: string
  ip: string
  mask: string
  gateway: string
  dns: string
  mac: string
  dottedMac: string
  /** 'static' uses the typed addresses; 'dhcp' leases them from a router DHCP pool on the host's LAN. */
  ipMode: HostIpMode
  /** The typed static settings, kept while on DHCP so switching back restores them. */
  staticConfig: HostIpSettings
  /** Address of the DHCP server that issued the current lease, or '' when there is no lease. */
  dhcpServer: string
  /** When the current DHCP lease was obtained (ms since epoch), or 0 without a lease. */
  dhcpLeasedAt: number
  /** Set by `ipconfig /release`; the host stays unaddressed until the next renew. */
  dhcpReleased: boolean
}

export type HostIpMode = 'static' | 'dhcp'
export interface HostIpSettings { ip: string; mask: string; gateway: string; dns: string }

export interface DeviceInstance {
  id: string
  kind: DeviceKind
  index: number
  label: string
}

export interface WlcWlan {
  id: number
  profileName: string
  ssid: string
  enabled: boolean
  security: WifiSecurity
  passphrase: string
  vlan: number
  band: '2.4 GHz' | '5 GHz'
  channel: number
}

export interface WlcConfig {
  hostname: string
  model: string
  version: string
  mgmtIp: string
  mgmtMask: string
  mgmtGateway: string
  mac: string
  dottedMac: string
  bootTime: number
  wlans: WlcWlan[]
}

export interface ApConfig {
  name: string
  model: string
  ip: string
  mask: string
  mac: string
  dottedMac: string
  radioEnabled: boolean
}

export interface LaptopWifiState {
  radioOn: boolean
  connectedSsid: string | null
  connectedWlanId: number | null
  rssi: number | null
}

export interface WirelessState {
  wlc: WlcConfig
  ap: ApConfig
  laptop: LaptopWifiState
  wlcs: Record<string, WlcConfig>
  aps: Record<string, ApConfig>
  laptops: Record<string, LaptopWifiState>
}

export interface LabPort {
  id: string
  deviceId: DeviceId
  portName: string
  portType: PortType
  /** A plug is seated in this port. */
  occupied: boolean
  /** Port at the other end of the seated cable, if that end is plugged in too. */
  peer: LabPort | null
}

export interface PortConfig {
  name: string
  fullName: string
  mac: string
  adminUp: boolean
  description: string
  mode: 'access' | 'trunk'
  vlan: number
  nativeVlan: number
  allowedVlans: string
  duplex: string
  speed: string
  portSecurity: { enabled: boolean; maximum: number; violation: string; sticky: boolean }
  ip: string
  mask: string
  aclIn: string
  aclOut: string
}

export interface SviConfig { name: string; adminUp: boolean; ip: string; mask: string; description: string }
export interface LineConfig {
  password: string
  login: boolean
  /** `login local`: ask for a username and check it against the `username` list. */
  loginLocal: boolean
  loggingSync: boolean
  execTimeout: string
  transportInput: string
}
/** One `username` entry in the device's local user database. */
export interface LocalUser { password: string; secret: boolean; privilege: number }
export interface DhcpPool { network: string; mask: string; defaultRouter: string; dnsServer: string; domainName: string }

export interface DeviceConfig {
  type: CliDeviceKind
  model: string
  iosVersion: string
  iosImage: string
  serial: string
  baseMac: string
  hostname: string
  bootTime: number
  enableSecret: string
  enablePassword: string
  servicePasswordEncryption: boolean
  ipDomainLookup: boolean
  bannerMotd: string
  defaultGateway: string
  vlans: Record<number, { name: string; status: string }>
  svis: Record<number, SviConfig>
  ports: Record<string, PortConfig>
  lines: Record<string, LineConfig>
  staticRoutes: { dest: string; mask: string; nextHop: string }[]
  dhcpExcluded: string[]
  dhcpPools: Record<string, DhcpPool>
  acls: Record<number, string[]>
  users: Record<string, LocalUser>
  domainName: string
  /** Size of the RSA key pair, 0 when there is none. SSH needs one. */
  rsaKeyBits: number
  /** `ip ssh version`: 0 means the default (1.99, accepting both). */
  sshVersion: number
  sshTimeout: number
  sshRetries: number
  /** Text shown by `show startup-config`. */
  startupConfig: string | null
  /** Structured copy restored by `reload`. */
  startupSnapshot: DeviceConfig | null
}

export type DeviceConfigs = Record<string, DeviceConfig>

export interface NetworkState {
  pcConnected: boolean
  pcToSwitch: boolean
  switchToRouter: boolean
  pcToRouter: boolean
  wlcConnected: boolean
  apConnected: boolean
  apJoinedWlc: boolean
  laptopConnected: boolean
  vlanIsolated: boolean
  activeVlan: number
  consoleConnectedDevice: ConsoleDevId | null
  laptopConsoleConnectedDevice: ConsoleDevId | null
  consoleByHost: Record<string, string | null>
  apJoinedWlcId: Record<string, string | null>
  wlcConnectedIds: Record<string, boolean>
  apConnectedIds: Record<string, boolean>
  laptopConnectedIds: Record<string, boolean>
}

/** Who is logged in over a vty line, as `show users` and `show ssh` report it. */
export interface VtyLogin { proto: 'ssh' | 'telnet'; user: string; from: string; line: number }

export interface ConsoleState {
  connectedDevice: ConsoleDevId | null
  mode: CliMode
  selectedIfs: string[]
  selectedVlan: number | null
  selectedLine: string | null
  selectedDhcpPool: string | null
  awaitingPassword: null | 'console' | 'enable'
  awaitingConfirm: null | 'reload' | 'erase' | 'copy' | 'rsa'
  /** Set when this session is a remote SSH or Telnet login rather than the serial console. */
  vty?: VtyLogin
  history: string[]
  historyIndex: number
}

/** One cable as the network sees it: the port ids its two ends are seated in. */
export interface CableLink { console: boolean; ends: [string | null, string | null] }

export interface Lab {
  configs: DeviceConfigs
  devices: Record<string, DeviceInstance>
  hosts: Record<string, HostIdentity>
  ports: LabPort[]
  links: CableLink[]
  wireless: WirelessState
  network: NetworkState
  console: ConsoleState
}
