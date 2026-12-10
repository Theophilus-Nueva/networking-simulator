import {
  releaseHostLease, renewHostLease, setHostDhcp, setHostStatic, validateStaticSettings,
} from '../network/dhcp'
import { hostInfo, laptopLinkUp, pcLinkUp, pingFromLaptop, pingFromPc, type Echo } from '../network/reach'
import { emitTraffic } from '../network/traffic'
import type { Lab } from '../network/types'
import {
  activeLaptopWlan, AP_WIFI_BSSID_PREFIX, connectLaptopWifi, disconnectLaptopWifi, rssiToPercent,
  scanWifiNetworks, setLaptopRadio,
} from '../network/wireless'
import { deviceOwningIp, RemoteSession, type RemoteProto } from './remote'
import type { CliSession } from './session'
import { computeNetworkAddr, isValidIPv4, maskToCidr } from './utils'

export type CmdHost = string

const MAX_LINES = 400
const PROMPT = 'C:\\>'
const BANNER = ['Microsoft Windows [Version 10.0.19045]', '']
const PC_COMMANDS = ['cls', 'exit', 'help', 'hostname', 'ipconfig', 'netsh', 'ping', 'ssh', 'telnet', 'tracert', 'ver']
const LAPTOP_COMMANDS = PC_COMMANDS
const CONSOLE_ONLY = ['enable', 'en', 'configure', 'conf', 'show', 'sh', 'interface']

const HELP_PC = `
CLS        Clears the screen.
EXIT       Closes the command prompt.
HELP       Lists these commands.
HOSTNAME   Prints the name of this PC.
IPCONFIG   Displays the IP configuration. /all, /release, /renew.
NETSH      Sets the IP address (netsh interface ip set address ...).
PING       Tests a connection. Options: -t (until stopped), -n count.
SSH        Logs in to a router or switch securely: ssh -l <user> <address>.
TELNET     Logs in to a router or switch: telnet <address>.
TRACERT    Traces the route to an address.
VER        Displays the Windows version.
`
const HELP_LAPTOP = `
CLS        Clears the screen.
EXIT       Closes the command prompt.
HELP       Lists these commands.
HOSTNAME   Prints the name of this laptop.
IPCONFIG   Displays the wireless IP configuration. /all, /release, /renew.
NETSH      Manages Wi-Fi (netsh wlan ...) and the IP address (netsh interface ip ...).
PING       Tests a connection. Options: -t (until stopped), -n count.
SSH        Logs in to a router or switch securely: ssh -l <user> <address>.
TELNET     Logs in to a router or switch: telnet <address>.
TRACERT    Traces the route to an address.
VER        Displays the Windows version.
`
const SSH_USAGE = `Usage: ssh -l <username> <address>
       ssh <username>@<address>
`
const NETSH_USAGE = `
Usage:
  netsh wlan show networks
  netsh wlan show interfaces
  netsh wlan connect name=<ssid> [key=<passphrase>]
  netsh wlan disconnect
  netsh wlan radio on|off
`
const NETSH_IP_USAGE = (adapter: string) => `
Usage:
  netsh interface ip set address "${adapter}" static <ip> <mask> [<gateway>]
  netsh interface ip set address "${adapter}" dhcp
  netsh interface ip set dns "${adapter}" static <dns-server>
  netsh interface ip show config
`
const PING_USAGE = `
Usage: ping [-t] [-n count] target_name

Options:
    -t             Ping the specified host until stopped.
                   To stop, type Control-C.
    -n count       Number of echo requests to send.
`

// Windows lines its dots up in columns, whatever the label's length.
const row = (label: string, value: string) =>
  `   ${label}${Array.from({ length: 34 - label.length }, (_, i) => ((label.length + i) % 2 ? ' ' : '.')).join('')}: ${value}`

/** A Windows-style command prompt for either the desktop PC or wireless laptop. */
export class CmdSession {
  readonly lines: string[] = [...BANNER]
  onTerminal: () => void = () => {}
  /** Wireless state changed (e.g. via `netsh wlan`). */
  onNetwork: () => void = () => {}
  /** The user typed `exit`. */
  onExit: () => void = () => {}

  private readonly history: string[] = []
  private historyIndex = 0
  private timer: ReturnType<typeof setTimeout> | undefined
  /** Set while a command is still printing. Called on Ctrl+C. */
  private stop: (() => void) | null = null
  /** An open SSH or Telnet login: typed lines go to it instead of to Windows. */
  private remote: RemoteSession | null = null

  constructor(private readonly lab: Lab, readonly host: CmdHost = 'pc') {}

  private get isLaptop() {
    return this.lab.devices[this.host]?.kind === 'laptop' || this.host.startsWith('laptop')
  }

  private get info() {
    return hostInfo(this.lab, this.host)
  }

  private linkUp() {
    return this.isLaptop ? laptopLinkUp(this.lab, this.host) : pcLinkUp(this.lab, this.host)
  }

  private sendPing(target: string): Echo {
    return this.isLaptop ? pingFromLaptop(this.lab, target, this.host) : pingFromPc(this.lab, target, this.host)
  }

  get busy() {
    return this.stop !== null
  }

  get prompt() {
    if (this.busy) return ''
    return this.remote ? this.remote.prompt : PROMPT
  }

  /** The router or switch CLI of an open SSH/Telnet login, once past the password. */
  get remoteCli(): CliSession | null {
    return this.remote?.stage === 'shell' ? this.remote.cli : null
  }

  /** True while the remote end is asking for a password. */
  get hideInput(): boolean {
    return this.remote?.hideInput ?? false
  }

  reset() {
    this.remote?.dispose()
    this.remote = null
    clearTimeout(this.timer)
    this.stop = null
    this.history.length = this.historyIndex = 0
    this.lines.splice(0, this.lines.length, ...BANNER)
  }

  execute(raw: string) {
    if (this.busy) return
    if (this.remote) {
      this.remote.input(raw)
      this.onTerminal()
      return
    }
    this.append(PROMPT + raw)
    const text = raw.trim()
    if (text) {
      if (this.history[this.history.length - 1] !== text) this.history.push(text)
      this.historyIndex = this.history.length
      this.run(text.split(/\s+/))
    }
    this.onTerminal()
  }

  private run([name, ...args]: string[]) {
    const cmd = name.toLowerCase().replace(/\.exe$/, '')
    switch (cmd) {
      case 'ping': return this.ping(args)
      case 'tracert': return this.tracert(args)
      case 'ipconfig': return this.append(this.ipconfig(args))
      case 'netsh': return this.append(this.netsh(args))
      case 'ssh': return this.ssh(args)
      case 'telnet': return this.telnet(args)
      case 'hostname': return this.append(`${this.info.hostname}\n`)
      case 'ver': return this.append(`\n${BANNER[0]}\n`)
      case 'help':
      case '?': return this.append(this.isLaptop ? HELP_LAPTOP : HELP_PC)
      case 'cls':
        this.lines.length = 0
        return
      case 'exit': return this.onExit()
    }
    this.append(`'${name}' is not recognized as an internal or external command,\noperable program or batch file.`)
    if (CONSOLE_ONLY.includes(cmd)) this.append('(Switch and router commands go in the Terminal tab.)')
    this.append('')
  }

  private get adapter() {
    return this.isLaptop ? 'Wi-Fi' : 'Ethernet0'
  }

  private netsh(args: string[]): string {
    const ctx = args[0]?.toLowerCase()
    if ((ctx === 'interface' || ctx === 'int') && ['ip', 'ipv4'].includes(args[1]?.toLowerCase() ?? '')) {
      return this.netshIp(args.slice(2))
    }
    if (!this.isLaptop) {
      return ctx === 'wlan' ? '\nThere is no wireless interface on the system.\n' : NETSH_IP_USAGE(this.adapter)
    }
    if (ctx !== 'wlan') return NETSH_USAGE + NETSH_IP_USAGE(this.adapter).slice(1)
    const action = args[1]?.toLowerCase()
    const laptopState = this.lab.wireless.laptops[this.host]
    if (!laptopState) return '\nThere is no wireless interface on the system.\n'
    if (action === 'show') {
      const what = args[2]?.toLowerCase()
      if (what === 'networks') {
        const nets = scanWifiNetworks(this.lab, this.host)
        if (!laptopState.radioOn) return '\nThe wireless interface is powered down. Run "netsh wlan radio on" first.\n'
        const out = ['', 'Interface name : Wi-Fi', `There ${nets.length === 1 ? 'is 1 network' : `are ${nets.length} networks`} currently visible.`, '']
        nets.forEach((n, i) => {
          out.push(
            `SSID ${i + 1} : ${n.ssid}${n.connected ? ' (Connected)' : ''}`,
            '    Network type            : Infrastructure',
            `    Authentication          : ${n.security}`,
            `    Band                    : ${n.band} (Channel ${n.channel})`,
            `    Signal                  : ${n.signalPct}% (${n.rssi} dBm)`,
            `    BSSID                   : ${n.bssid}`,
            '',
          )
        })
        return out.join('\n')
      }
      if (what === 'interfaces') {
        const wlan = activeLaptopWlan(this.lab, this.host)
        const rssi = laptopState.rssi ?? -42
        const out = [
          '',
          'There is 1 interface on the system:',
          '',
          '    Name                   : Wi-Fi',
          '    Description            : Intel(R) Wi-Fi 6E AX211 160MHz',
          `    Physical address       : ${this.info.mac.toLowerCase().replace(/-/g, ':')}`,
          `    Radio status           : Hardware ${laptopState.radioOn ? 'On' : 'Off'}`,
          `    State                  : ${wlan ? 'connected' : 'disconnected'}`,
        ]
        if (wlan) {
          const bssid = `${AP_WIFI_BSSID_PREFIX}${wlan.id.toString(16).padStart(2, '0').toLowerCase()}`
          out.push(
            `    SSID                   : ${wlan.ssid}`,
            `    BSSID                  : ${bssid.toLowerCase()}`,
            '    Radio type             : 802.11ax',
            `    Authentication         : ${wlan.security}`,
            `    Channel                : ${wlan.channel} (${wlan.band})`,
            `    Signal                 : ${rssiToPercent(rssi)}% (${rssi} dBm)`,
          )
        }
        return [...out, ''].join('\n')
      }
      return NETSH_USAGE
    }
    if (action === 'connect') {
      let ssid = ''
      let key = ''
      for (const tok of args.slice(2)) {
        const eq = tok.indexOf('=')
        if (eq !== -1) {
          const k = tok.slice(0, eq).toLowerCase()
          const v = tok.slice(eq + 1).replace(/^["']|["']$/g, '')
          if (k === 'name' || k === 'ssid') ssid = v
          else if (k === 'key' || k === 'passphrase' || k === 'password') key = v
        } else if (!ssid) {
          ssid = tok.replace(/^["']|["']$/g, '')
        } else if (!key) {
          key = tok.replace(/^["']|["']$/g, '')
        }
      }
      if (!ssid) return NETSH_USAGE
      const res = connectLaptopWifi(this.lab, ssid, key, this.host)
      if (!res.ok) return `\nConnection failed: ${res.error}\n`
      this.onNetwork()
      return `\nConnection request was completed successfully for "${ssid}".\n`
    }
    if (action === 'disconnect') {
      disconnectLaptopWifi(this.lab, this.host)
      this.onNetwork()
      return '\nDisconnection request was completed successfully for interface "Wi-Fi".\n'
    }
    if (action === 'radio' && (args[2]?.toLowerCase() === 'on' || args[2]?.toLowerCase() === 'off')) {
      const on = args[2].toLowerCase() === 'on'
      setLaptopRadio(this.lab, on, this.host)
      this.onNetwork()
      return `\nWi-Fi radio turned ${on ? 'on' : 'off'}.\n`
    }
    return NETSH_USAGE
  }

  /** `netsh interface ip ...`: static or DHCP addressing for this host's adapter. */
  private netshIp(args: string[]): string {
    const usage = NETSH_IP_USAGE(this.adapter)
    const verb = args[0]?.toLowerCase()
    if (verb === 'show') {
      if (!['config', 'addresses', 'address'].includes(args[1]?.toLowerCase() ?? '')) return usage
      return this.showIpConfig()
    }
    if (verb !== 'set') return usage
    const what = args[1]?.toLowerCase()
    if (what !== 'address' && what !== 'dns') return usage

    // Accept both positional and key=value forms, e.g. name="Ethernet0" source=static addr=... mask=...
    const named: Record<string, string> = {}
    const positional: string[] = []
    for (const raw of args.slice(2)) {
      const tok = raw.replace(/^["']|["']$/g, '')
      const eq = tok.indexOf('=')
      if (eq > 0) named[tok.slice(0, eq).toLowerCase()] = tok.slice(eq + 1).replace(/^["']|["']$/g, '')
      else positional.push(tok)
    }
    const iface = named.name ?? positional.shift()
    if (!iface) return usage
    if (iface.toLowerCase() !== this.adapter.toLowerCase()) return '\nThe filename, directory name, or volume label syntax is incorrect.\n'
    const source = (named.source ?? positional.shift() ?? '').toLowerCase()
    const host = this.lab.hosts[this.host]
    if (!host) return usage

    if (what === 'address') {
      if (source === 'dhcp') {
        if (host.ipMode === 'dhcp') return '\nDHCP is already enabled on this interface.\n'
        setHostDhcp(this.lab, this.host)
        this.onNetwork()
        return '\n'
      }
      if (source !== 'static') return usage
      const ip = named.addr ?? named.address ?? positional[0] ?? ''
      const mask = named.mask ?? positional[1] ?? ''
      const gateway = named.gateway ?? positional[2] ?? ''
      const settings = { ip, mask, gateway: gateway.toLowerCase() === 'none' ? '' : gateway, dns: host.staticConfig.dns }
      const err = validateStaticSettings(settings)
      if (err) return `\n${err}\n`
      setHostStatic(this.lab, this.host, settings)
      this.onNetwork()
      return '\n'
    }

    // set dns
    if (source === 'dhcp') {
      if (host.ipMode !== 'dhcp') return '\nDNS from DHCP needs the address to come from DHCP too ("set address ... dhcp").\n'
      renewHostLease(this.lab, this.host)
      this.onNetwork()
      return '\n'
    }
    if (source !== 'static') return usage
    const dns = named.addr ?? named.address ?? positional[0] ?? ''
    if (!isValidIPv4(dns) && dns.toLowerCase() !== 'none') return '\nEnter a valid DNS server address.\n'
    const value = dns.toLowerCase() === 'none' ? '' : dns
    host.staticConfig.dns = value
    host.dns = value
    this.onNetwork()
    return '\n'
  }

  private showIpConfig(): string {
    const h = this.info
    const dhcp = h.ipMode === 'dhcp'
    const out = ['', `Configuration for interface "${this.adapter}"`, `    DHCP enabled:                         ${dhcp ? 'Yes' : 'No'}`]
    if (h.ip !== '0.0.0.0') {
      out.push(
        `    IP Address:                           ${h.ip}`,
        `    Subnet Prefix:                        ${computeNetworkAddr(h.ip, h.mask)}/${maskToCidr(h.mask)} (mask ${h.mask})`,
      )
    }
    if (h.gateway) out.push(`    Default Gateway:                      ${h.gateway}`)
    out.push(`    ${dhcp ? 'DNS servers configured through DHCP' : 'Statically Configured DNS Servers'}:  ${h.dns || 'None'}`)
    return [...out, ''].join('\n')
  }

  private ipconfig(args: string[]): string {
    const opt = args[0]?.toLowerCase().replace(/^-/, '/')
    if (args.length > 1 || (opt && !['/all', '/release', '/renew'].includes(opt))) {
      return '\nError: unrecognized or incomplete command line.\n\nUsage: ipconfig [/all | /release | /renew]\n'
    }
    const isLaptop = this.isLaptop
    const adapter = isLaptop ? 'Wi-Fi' : 'Ethernet0'
    const up = this.linkUp()
    if (opt === '/release' || opt === '/renew') {
      if (!up) return `\nWindows IP Configuration\n\nNo operation can be performed on ${adapter} while it has its media\ndisconnected.\n`
      if (this.info.ipMode !== 'dhcp') {
        return `\nWindows IP Configuration\n\nThe operation failed as no adapter is in the state permissible for\nthis operation.\n(This ${isLaptop ? 'laptop' : 'PC'} uses a static address. Switch it to DHCP first.)\n`
      }
      let note = ''
      if (opt === '/release') {
        releaseHostLease(this.lab, this.host)
      } else if (renewHostLease(this.lab, this.host) === 'no-server') {
        note = `An error occurred while renewing interface ${adapter} : unable to contact your DHCP server. Request has timed out.\n`
      }
      this.onNetwork()
      return (note ? `\n${note}` : '') + this.ipconfig([])
    }
    const all = opt === '/all'
    const hostInfo = this.info
    const out = ['', 'Windows IP Configuration', '']
    if (all) out.push(row('Host Name', hostInfo.hostname), row('IP Routing Enabled.', 'No'), '')
    out.push(isLaptop ? 'Wireless LAN adapter Wi-Fi:' : 'Ethernet adapter Ethernet0:', '')
    if (!up) out.push(row('Media State', 'Media disconnected'))
    out.push(row('Connection-specific DNS Suffix', ''))
    if (all) {
      out.push(
        row('Description', isLaptop ? 'Intel(R) Wi-Fi 6E AX211 160MHz' : 'Intel(R) Gigabit Network Connection'),
        row('Physical Address', hostInfo.mac),
        row('DHCP Enabled', hostInfo.ipMode === 'dhcp' ? 'Yes' : 'No'),
        row('Autoconfiguration Enabled', 'Yes'),
      )
    }
    if (up) {
      const apipa = hostInfo.ip.startsWith('169.254.')
      if (hostInfo.ip !== '0.0.0.0') {
        out.push(row(apipa ? 'Autoconfiguration IPv4 Address' : 'IPv4 Address', hostInfo.ip), row('Subnet Mask', hostInfo.mask))
      }
      out.push(row('Default Gateway', hostInfo.gateway))
      if (all && hostInfo.dhcpServer) out.push(row('DHCP Server', hostInfo.dhcpServer))
      if (all) out.push(row('DNS Servers', hostInfo.dns))
    }
    return [...out, ''].join('\n')
  }

  /** Resolves a typed host, or prints the error and returns null. */
  private resolve(host: string, error: string): string | null {
    const low = host.toLowerCase()
    if (low === 'localhost') return '127.0.0.1'
    for (const h of Object.values(this.lab.hosts)) {
      if (low === h.hostname.toLowerCase()) return h.ip
    }
    for (const [id, wlc] of Object.entries(this.lab.wireless.wlcs)) {
      if (low === wlc.hostname.toLowerCase() || low === id.toLowerCase()) return wlc.mgmtIp
    }
    for (const [id, ap] of Object.entries(this.lab.wireless.aps)) {
      if (low === ap.name.toLowerCase() || low === id.toLowerCase()) return ap.ip
    }
    if (isValidIPv4(host)) return host.split('.').map(Number).join('.')
    this.append(error)
    return null
  }

  private ping(args: string[]) {
    let count = 4
    let host = ''
    for (let i = 0; i < args.length; i++) {
      const arg = args[i].toLowerCase().replace(/^\//, '-')
      if (arg === '-t') count = Infinity
      else if (arg === '-n') {
        const n = args[++i]
        if (!n || !/^\d+$/.test(n) || Number(n) < 1) return this.append('Bad value for option -n, valid range is from 1 to 4294967295.\n')
        count = Number(n)
      } else if (arg.startsWith('-')) return this.append(`Bad option ${args[i]}.\n${PING_USAGE}`)
      else if (host) return this.append(`Bad parameter ${args[i]}.\n`)
      else host = args[i]
    }
    if (!host) return this.append(PING_USAGE)
    const target = this.resolve(host, `Ping request could not find host ${host}. Please check the name and try again.\n`)
    if (!target) return

    this.append(`\nPinging ${target} with 32 bytes of data:`)
    let sent = 0
    let received = 0
    const times: number[] = []
    const finish = () => {
      const lost = sent - received
      this.append(`\nPing statistics for ${target}:`)
      this.append(`    Packets: Sent = ${sent}, Received = ${received}, Lost = ${lost} (${sent ? Math.floor((lost / sent) * 100) : 0}% loss),`)
      if (times.length) {
        const avg = Math.round(times.reduce((a, b) => a + b) / times.length)
        this.append('Approximate round trip times in milli-seconds:')
        this.append(`    Minimum = ${Math.min(...times)}ms, Maximum = ${Math.max(...times)}ms, Average = ${avg}ms`)
      }
      this.append('')
      this.done()
    }
    // Each echo is checked when it is sent, so pulling a cable or dropping Wi-Fi mid-ping shows up.
    const send = () => {
      const echo = this.sendPing(target)
      emitTraffic({
        kind: echo.kind === 'reply' ? 'icmp-req' : 'icmp-fail',
        fromDeviceId: this.host,
        targetIp: target,
        roundTrip: echo.kind === 'reply',
      })
      const ms = echo.kind === 'reply' ? vary(echo.ms, sent) : 0
      sent++
      if (echo.kind === 'reply') {
        received++
        times.push(ms)
        if (times.length > 1000) times.shift()
      } else if (echo.kind === 'unreachable') received++ // Windows counts these as received
      const print = () => {
        this.append(echoText(echo, ms))
        if (sent >= count) finish()
        this.onTerminal()
      }
      const late = echo.kind === 'timeout' ? 1500 : echo.kind === 'unreachable' ? 600 : 0
      const next = () => {
        print()
        if (this.busy) this.timer = setTimeout(send, 1000)
      }
      if (late) this.timer = setTimeout(next, late)
      else next()
    }
    this.stop = () => {
      finish()
      this.append('^C')
    }
    this.timer = setTimeout(send, 150)
  }

  private tracert(args: string[]) {
    if (args.length !== 1) return this.append('\nUsage: tracert target_name\n')
    const target = this.resolve(args[0], `Unable to resolve target system name ${args[0]}.\n`)
    if (!target) return
    this.append(`\nTracing route to ${target} over a maximum of 30 hops\n`)
    const echo = this.sendPing(target)
    const hopIps: (string | null)[] = echo.hops.map((ip) => ip)
    const steps = echo.hops.map((ip, i) => hopRow(i + 1, hopTime(i), ip))
    if (echo.kind === 'failed') {
      hopIps.push(null)
      steps.push(`${hopRow(1, '', '').slice(0, 3)}  General failure.`)
    } else if (echo.kind === 'unreachable') {
      hopIps.push(null)
      steps.push(`${String(steps.length + 1).padStart(3)}  ${echo.from}  reports: Destination host unreachable.`)
    } else if (echo.kind === 'timeout') {
      for (let n = steps.length + 1; n <= 30; n++) {
        hopIps.push(null)
        steps.push(hopRow(n, '*', 'Request timed out.'))
      }
    }
    const finish = () => {
      this.append('\nTrace complete.\n')
      this.done()
    }
    this.stop = () => {
      this.append('^C')
      this.done()
    }
    const next = () => {
      const hopIp = hopIps.shift() ?? null
      this.append(steps.shift()!)
      emitTraffic({
        kind: 'tracert',
        fromDeviceId: this.host,
        targetIp: hopIp ?? target,
        roundTrip: Boolean(hopIp),
      })
      if (steps.length) this.timer = setTimeout(next, 350)
      else finish()
      this.onTerminal()
    }
    this.timer = setTimeout(next, 350)
  }

  private done() {
    clearTimeout(this.timer)
    this.stop = null
  }

  /** Ctrl+C: stop the running command, or abandon the typed line. */
  interrupt(typed: string) {
    if (this.remote) this.remote.interrupt(typed)
    else if (this.stop) this.stop()
    else this.append(`${PROMPT}${typed}^C`)
    this.onTerminal()
  }

  complete(value: string): string {
    if (this.remote) return this.remoteCli?.complete(value) ?? value
    const low = value.trim().toLowerCase()
    const list = this.isLaptop ? LAPTOP_COMMANDS : PC_COMMANDS
    const hits = low ? list.filter((c) => c.startsWith(low)) : []
    return hits.length === 1 && !/\s/.test(value) ? `${hits[0]} ` : value
  }

  historyStep(dir: -1 | 1): string | null {
    if (this.remote) return this.remoteCli?.historyStep(dir) ?? null
    const next = this.historyIndex + dir
    if (next < 0) return null
    this.historyIndex = Math.min(next, this.history.length)
    return this.history[this.historyIndex] ?? ''
  }

  private ssh(args: string[]) {
    let user = ''
    let target = ''
    let port = '22'
    for (let i = 0; i < args.length; i++) {
      const a = args[i]
      if (a === '-l') user = args[++i] ?? ''
      else if (a === '-p') port = args[++i] ?? ''
      else if (a.startsWith('-')) return this.append(SSH_USAGE)
      else if (a.includes('@')) {
        const at = a.lastIndexOf('@')
        user = a.slice(0, at)
        target = a.slice(at + 1)
      } else target = a
    }
    if (!user || !target) return this.append(SSH_USAGE)
    this.connect('ssh', target, user, port !== '22')
  }

  private telnet(args: string[]) {
    const [target, port] = args
    if (!target) return this.append('Usage: telnet <address> [port]\n')
    this.connect('telnet', target, '', port !== undefined && port !== '23')
  }

  /** Opens an SSH/Telnet session after the same reachability check `ping` makes. */
  private connect(proto: RemoteProto, target: string, user: string, wrongPort: boolean) {
    if (!isValidIPv4(target)) return this.append(`% Unrecognized host or address: ${target}\n`)
    const reached = this.sendPing(target).kind === 'reply'
    const devId = reached ? deviceOwningIp(this.lab, target) : null
    if (!reached || !devId || wrongPort) {
      if (proto === 'telnet') this.append(`Trying ${target} ...`)
      this.append(reached ? '% Connection refused by remote host\n' : '% Connection timed out; remote host not responding\n')
      return
    }
    const remote = RemoteSession.connect(this.lab, devId, proto, target, this.info.ip, user, {
      write: (text) => this.append(text),
      closed: () => {
        this.remote = null
        this.append('')
        // A reload elsewhere can end the session between keystrokes; redraw the window.
        this.onTerminal()
      },
      network: () => this.onNetwork(),
      terminal: () => this.onTerminal(),
      reachable: (ip) => this.sendPing(ip).kind === 'reply',
    })
    if (remote) this.remote = remote
    else this.append('')
  }

  private append(text: string) {
    this.lines.push(...text.split('\n'))
    if (this.lines.length > MAX_LINES) this.lines.splice(0, this.lines.length - MAX_LINES)
  }
}

const vary = (ms: number, i: number) => (ms < 2 ? ms : ms + [0, 1, -1, 0, 2][i % 5])
const hopTime = (i: number) => ['<1 ms', '4 ms', '11 ms'][i] ?? '12 ms'
const hopRow = (n: number, time: string, text: string) => `${String(n).padStart(3)}${time.padStart(9).repeat(3)}  ${text}`

function echoText(echo: Echo, ms: number): string {
  switch (echo.kind) {
    case 'reply': return `Reply from ${echo.from}: bytes=32 time${ms < 1 ? '<1' : `=${ms}`}ms TTL=${echo.ttl}`
    case 'unreachable': return `Reply from ${echo.from}: Destination host unreachable.`
    case 'timeout': return 'Request timed out.'
    case 'failed': return 'PING: transmit failed. General failure.'
  }
}
