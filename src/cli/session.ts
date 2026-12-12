import {
  createConsoleState, createDefaultDevices, createDefaultHosts, createDeviceConfigs, createLab,
  createPorts, createWirelessState, eraseStartup, reloadDevice, saveStartup,
} from '../network/lab'
import { recomputeTopology } from '../network/topology'
import type { CableLink, ConsoleState, DeviceConfigs, Lab, VtyLogin, WirelessState } from '../network/types'
import {
  generateRsaKeys, runDhcpConfigCommand, runGlobalConfigCommand, runInterfaceConfigCommand, runLineConfigCommand,
  runVlanConfigCommand,
} from './config-modes'
import { runExecCommand } from './exec'
import { getContextHelp } from './help'
import { buildRunningConfig } from './running-config'
import { matchAbbrev } from './utils'
import { runWlcCommand, wlcBanner, wlcComplete, wlcPrompt } from './wlc'

const MAX_LINES = 400
const CONFIGURED = '%SYS-5-CONFIG_I: Configured from console by console'

const COMPLETIONS: Record<string, string[]> = {
  user: ['enable', 'show', 'ping', 'traceroute', 'exit'],
  priv: ['show', 'configure', 'copy', 'write', 'erase', 'reload', 'ping', 'traceroute', 'clear', 'disable', 'exit'],
  config: ['hostname', 'interface', 'vlan', 'line', 'ip', 'enable', 'service', 'banner', 'access-list', 'username', 'crypto', 'no', 'do', 'exit', 'end'],
  if: ['shutdown', 'description', 'ip', 'switchport', 'duplex', 'speed', 'no', 'do', 'exit', 'end'],
  vlan: ['name', 'exit', 'end'],
  line: ['password', 'login', 'logging', 'exec-timeout', 'transport', 'exit', 'end'],
  dhcp: ['network', 'default-router', 'dns-server', 'domain-name', 'exit', 'end'],
}
COMPLETIONS['if-range'] = COMPLETIONS.if

/** Every open CLI per lab, so a reload can reach the other sessions on the same device. */
const labSessions = new WeakMap<Lab, Set<CliSession>>()

/** The serial console plus the network it configures. Knows nothing about the DOM or 3D scene. */
export class CliSession {
  readonly lab: Lab
  readonly lines: string[] = []
  readonly consoleState: ConsoleState
  /** Terminal text, prompt or input mode changed. */
  onTerminal: () => void = () => {}
  /** Links, port states or device configs may have changed. */
  onNetwork: () => void = () => {}
  /** A remote (vty) login ended: `exit`, `logout` or `reload`. */
  onLogout: () => void = () => {}

  private readonly peers: CliSession[] = []

  constructor(
    sharedLab?: Lab,
    readonly host: string = 'pc',
    private readonly pinnedDevice?: string,
    vty?: VtyLogin,
  ) {
    this.lab = sharedLab ?? createLab()
    this.consoleState = !pinnedDevice && host === 'pc' ? this.lab.console : createConsoleState()
    if (vty) this.consoleState.vty = vty
    let all = labSessions.get(this.lab)
    if (!all) labSessions.set(this.lab, (all = new Set()))
    all.add(this)
    if (sharedLab) this.syncConnection()
  }

  /** Stops this session hearing about reloads (its window or connection is gone). */
  detach() {
    labSessions.get(this.lab)?.delete(this)
  }

  /** Another session reloaded `devId`: remote logins drop, consoles see the reboot and log in again. */
  private deviceReloaded(devId: string, bootText: string) {
    if (this.consoleState.connectedDevice !== devId) return
    if (this.consoleState.vty) {
      this.onLogout()
      return
    }
    this.append(bootText)
    this.startLogin()
    this.onTerminal()
  }

  /** Links a peer console session sharing the same lab so topology updates sync both terminals. */
  linkPeer(peer: CliSession) {
    if (!this.peers.includes(peer)) this.peers.push(peer)
    if (!peer.peers.includes(this)) peer.peers.push(this)
  }

  unlinkPeer(peer: CliSession) {
    const i = this.peers.indexOf(peer)
    if (i !== -1) this.peers.splice(i, 1)
    const j = peer.peers.indexOf(this)
    if (j !== -1) peer.peers.splice(j, 1)
  }

  private withConsole<T>(fn: () => T): T {
    if (this.lab.console === this.consoleState) return fn()
    const prev = this.lab.console
    this.lab.console = this.consoleState
    try {
      return fn()
    } finally {
      this.lab.console = prev
    }
  }

  setLinks(links: CableLink[]) {
    this.lab.links = links
    this.recompute()
  }

  setConfigs(configs: DeviceConfigs) {
    this.lab.configs = configs
  }

  setWireless(wireless: WirelessState) {
    this.lab.wireless = wireless
  }

  notifyWirelessChanged() {
    this.recompute()
  }

  reset() {
    if (this.host === 'pc') {
      this.lab.configs = createDeviceConfigs()
      this.lab.devices = createDefaultDevices()
      this.lab.hosts = createDefaultHosts()
      this.lab.ports = createPorts()
      this.lab.wireless = createWirelessState()
    }
    Object.assign(this.consoleState, createConsoleState())
    this.lines.length = 0
  }

  get prompt(): string {
    const { connectedDevice: dev, awaitingPassword, awaitingConfirm, mode } = this.consoleState
    if (!dev) return ''
    if (this.lab.devices[dev]?.kind === 'wlc') return wlcPrompt(this.lab, dev)
    if (awaitingPassword) return 'Password: '
    if (awaitingConfirm === 'copy') return 'Destination filename [startup-config]? '
    if (awaitingConfirm === 'rsa') return 'How many bits in the modulus [512]: '
    if (awaitingConfirm === 'reload') return 'Proceed with reload? [confirm]'
    if (awaitingConfirm === 'erase') return 'Erasing the nvram filesystem will remove all configuration files! Continue? [confirm]'
    const cfg = this.lab.configs[dev]
    if (!cfg) return ''
    const host = cfg.hostname
    switch (mode) {
      case 'priv': return `${host}#`
      case 'config': return `${host}(config)#`
      case 'if': return `${host}(config-if)#`
      case 'if-range': return `${host}(config-if-range)#`
      case 'vlan': return `${host}(config-vlan)#`
      case 'line': return `${host}(config-line)#`
      case 'dhcp': return `${host}(dhcp-config)#`
      default: return `${host}>`
    }
  }

  execute(rawInput: string) {
    if (!this.consoleState.connectedDevice) return
    this.withConsole(() => this.run(rawInput))
    this.onTerminal()
  }

  private run(rawInput: string) {
    const { lab } = this
    const con = lab.console
    const devId = con.connectedDevice!
    if (lab.devices[devId]?.kind === 'wlc') {
      const trimmed = rawInput.trim()
      this.append(`${this.prompt}${rawInput}`)
      if (!trimmed) return
      if (con.history[con.history.length - 1] !== trimmed) con.history.push(trimmed)
      con.historyIndex = con.history.length
      if (trimmed.toLowerCase() === 'clear') {
        this.lines.length = 0
        return
      }
      const output = runWlcCommand(lab, trimmed, devId)
      if (output) this.append(output)
      this.recompute()
      return
    }
    const cfg = lab.configs[devId]
    if (!cfg) return

    if (con.awaitingPassword) {
      this.append(this.prompt)
      if (con.awaitingPassword === 'console') {
        if (rawInput === cfg.lines['console 0'].password) con.awaitingPassword = null
        else this.append('% Bad passwords')
      } else {
        con.awaitingPassword = null
        if (rawInput === (cfg.enableSecret || cfg.enablePassword)) con.mode = 'priv'
        else this.append('% Access denied')
      }
      return
    }

    if (con.awaitingConfirm) {
      const kind = con.awaitingConfirm
      this.append(`${this.prompt}${rawInput}`)
      con.awaitingConfirm = null
      if (kind === 'rsa') {
        const bits = rawInput.trim() ? Number(rawInput.trim()) : 512
        if (!Number.isInteger(bits) || bits < 360 || bits > 4096) this.append('% Invalid input detected at \'^\' marker.')
        else this.append(generateRsaKeys(cfg, bits))
        return
      }
      const low = rawInput.trim().toLowerCase()
      if (!['', 'y', 'yes'].includes(low) && !(kind === 'copy' && low === 'startup-config')) return
      if (kind === 'copy') {
        saveStartup(lab, devId, buildRunningConfig(lab, devId))
        this.append('Building configuration...\n[OK]')
      } else if (kind === 'erase') {
        eraseStartup(lab, devId)
        this.append('Erase of nvram: complete')
        this.onNetwork()
      } else {
        const bootText = `System Bootstrap, Version ${cfg.iosVersion}\nReloading...`
        this.append(bootText)
        reloadDevice(lab, devId)
        this.recompute()
        for (const other of [...(labSessions.get(lab) ?? [])]) {
          if (other !== this) other.deviceReloaded(devId, bootText)
        }
        if (con.vty) this.onLogout()
        else this.startLogin()
      }
      return
    }

    const trimmed = rawInput.trim()
    this.append(`${this.prompt}${rawInput}`)
    if (!trimmed) return

    if (con.history[con.history.length - 1] !== trimmed) con.history.push(trimmed)
    con.historyIndex = con.history.length

    if (trimmed === '?' || trimmed.endsWith(' ?')) {
      this.append(getContextHelp(lab, devId))
      return
    }

    let cmd = trimmed
    let pipe = ''
    const pipeIdx = trimmed.indexOf('|')
    if (pipeIdx !== -1) {
      cmd = trimmed.slice(0, pipeIdx).trim()
      pipe = ` | ${trimmed.slice(pipeIdx + 1).trim()}`
    }

    const all = cmd.split(/\s+/)
    const isNo = all[0].toLowerCase() === 'no'
    const tokens = isNo ? all.slice(1) : all
    if (!tokens.length) {
      this.append('% Incomplete command.')
      return
    }

    const isExec = con.mode === 'user' || con.mode === 'priv'
    if (con.vty && isExec && !isNo) {
      const word = tokens[0].toLowerCase()
      if (word.length >= 2 && ['exit', 'logout', 'quit'].some((q) => q.startsWith(word))) {
        this.onLogout()
        return
      }
      const userCmds = ['enable', 'show', 'exit', 'logout', 'ping', 'traceroute', 'terminal']
      if (con.mode === 'user' && matchAbbrev(word, userCmds) === 'enable' && !cfg.enableSecret && !cfg.enablePassword) {
        // Over a vty line the device refuses `enable` until an enable password or secret exists.
        this.append('% No password set')
        return
      }
    }
    if (!isNo && !isExec && all[0].toLowerCase() === 'do') {
      const saved = con.mode
      con.mode = 'priv'
      const res = runExecCommand(lab, devId, all.slice(1).join(' ') + pipe)
      con.mode = saved
      if (res) this.append(res)
      return
    }

    let output = ''
    switch (con.mode) {
      case 'user':
      case 'priv': output = runExecCommand(lab, devId, cmd + pipe); break
      case 'config': output = runGlobalConfigCommand(lab, devId, isNo, tokens, cmd); break
      case 'if':
      case 'if-range': output = runInterfaceConfigCommand(lab, devId, isNo, tokens, cmd); break
      case 'vlan': output = runVlanConfigCommand(lab, devId, isNo, tokens); break
      case 'line': output = runLineConfigCommand(lab, devId, isNo, tokens); break
      case 'dhcp': output = runDhcpConfigCommand(lab, devId, isNo, tokens); break
    }
    if (output) this.append(output)
    this.recompute()
  }

  /** Completes the last word of `value`, or returns it unchanged. */
  complete(value: string): string {
    const con = this.consoleState
    if (!con.connectedDevice) return value
    if (this.lab.devices[con.connectedDevice]?.kind === 'wlc') return wlcComplete(value)
    const parts = value.split(/\s+/)
    const last = parts[parts.length - 1]
    if (!last) return value
    const first = parts[0].toLowerCase()

    let pool: string[] = []
    if (parts.length === 1) pool = COMPLETIONS[con.mode]
    else if (first.startsWith('sh')) pool = ['running-config', 'startup-config', 'version', 'ip', 'interfaces', 'vlan', 'mac', 'spanning-tree', 'port-security', 'cdp', 'arp', 'access-lists', 'clock', 'history']
    else if (first.startsWith('conf')) pool = ['terminal']
    else if (first.startsWith('sw')) pool = ['mode', 'access', 'trunk', 'port-security', 'vlan', 'native', 'allowed']
    else if (first === 'no') pool = ['shutdown', 'ip', 'switchport', 'vlan', 'hostname', 'banner', 'access-list']

    const match = matchAbbrev(last, pool)
    if (!match || match === '__AMBIGUOUS__') return value
    parts[parts.length - 1] = match
    return `${parts.join(' ')} `
  }

  /** Ctrl+Z: leave any configuration mode. */
  endConfig() {
    const con = this.consoleState
    if (!con.connectedDevice || this.lab.devices[con.connectedDevice]?.kind === 'wlc' || con.mode === 'user' || con.mode === 'priv') return
    this.append(`${this.prompt}^Z`)
    con.mode = 'priv'
    con.selectedIfs = []
    this.append(CONFIGURED)
    this.onTerminal()
  }

  /** Ctrl+C: abandon the current line or prompt. */
  interrupt(typed: string) {
    const con = this.consoleState
    const shown = con.awaitingPassword ? '' : typed
    this.append(`${this.prompt}${shown}^C`)
    // The console login cannot be skipped; only the enable prompt is abandoned.
    if (con.awaitingPassword === 'enable') con.awaitingPassword = null
    con.awaitingConfirm = null
    this.onTerminal()
  }

  /** Returns the history entry to show, or null to leave the input alone. */
  historyStep(dir: -1 | 1): string | null {
    const con = this.consoleState
    if (dir === -1) {
      if (!con.history.length || con.historyIndex <= 0) return null
      return con.history[--con.historyIndex]
    }
    if (con.historyIndex < con.history.length - 1) return con.history[++con.historyIndex]
    con.historyIndex = con.history.length
    return ''
  }

  private append(text: string) {
    const vty = this.consoleState.vty
    if (vty) text = text.replaceAll(CONFIGURED, `%SYS-5-CONFIG_I: Configured from console by ${vty.user || `vty${vty.line}`} on vty${vty.line} (${vty.from})`)
    this.lines.push(...text.split('\n'))
    if (this.lines.length > MAX_LINES) this.lines.splice(0, this.lines.length - MAX_LINES)
  }

  private syncConnection() {
    const dev = this.pinnedDevice
      ? this.lab.devices[this.pinnedDevice]
        ? this.pinnedDevice
        : null
      : (this.lab.network.consoleByHost[this.host] ?? null)
    if (dev !== this.consoleState.connectedDevice) {
      this.consoleState.connectedDevice = dev
      if (this.lines.length) this.append('')
      this.startLogin()
      this.onTerminal()
    }
  }

  private recompute() {
    recomputeTopology(this.lab)
    this.syncConnection()
    for (const peer of [...this.peers]) peer.syncConnection()
    this.onNetwork()
  }

  private startLogin() {
    const con = this.consoleState
    con.mode = 'user'
    con.selectedIfs = []
    con.selectedVlan = con.selectedLine = con.selectedDhcpPool = null
    con.awaitingPassword = con.awaitingConfirm = null
    if (!con.connectedDevice) return
    if (this.lab.devices[con.connectedDevice]?.kind === 'wlc') {
      this.append(wlcBanner(this.lab, con.connectedDevice))
      return
    }
    const cfg = this.lab.configs[con.connectedDevice]
    if (!cfg) return
    if (con.vty) {
      // The remote client already showed the banner and checked the password.
      if ((cfg.users[con.vty.user]?.privilege ?? 1) === 15) con.mode = 'priv'
      return
    }
    if (cfg.bannerMotd) this.append(`${cfg.bannerMotd}\n`)
    const line = cfg.lines['console 0']
    if (line.login && line.password) {
      this.append('User Access Verification')
      con.awaitingPassword = 'console'
    }
  }
}
