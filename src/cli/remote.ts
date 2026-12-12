import type { DevId, Lab, VtyLogin } from '../network/types'
import { addVtyLogin, freeVtyLine, removeVtyLogin, vtyLineCount, vtyLogins } from '../network/vty'
import { CliSession } from './session'

export type RemoteProto = 'ssh' | 'telnet'

/** What a remote session needs from the program hosting it (the PC command prompt). */
export interface RemoteHost {
  /** Prints lines in the host's window. */
  write(text: string): void
  /** The connection ended; the host shows its own prompt again. */
  closed(): void
  /** The remote device's config or ports changed. */
  network(): void
  /** Remote output arrived outside a typed command (Ctrl+Z, Ctrl+C). */
  terminal(): void
  /** Whether the host can still reach this address (the same check as `ping`). */
  reachable(ip: string): boolean
}

/** The router or switch answering on an address: an up router port or an up switch SVI. */
export function deviceOwningIp(lab: Lab, ip: string): DevId | null {
  for (const [id, cfg] of Object.entries(lab.configs)) {
    if (!lab.devices[id]) continue
    if (Object.values(cfg.ports).some((p) => p.adminUp && p.ip === ip)) return id
    if (cfg.type === 'switch' && Object.values(cfg.svis).some((s) => s.adminUp && s.ip === ip)) return id
  }
  return null
}

type Stage = 'username' | 'password' | 'shell' | 'closed'

/**
 * One SSH or Telnet login to a router or switch: the vty checks a real device makes
 * (transport input, RSA keys, login / login local, passwords), then a device CLI on that device.
 */
export class RemoteSession {
  stage: Stage = 'closed'
  cli: CliSession | null = null
  private failures = 0
  private login: VtyLogin | null = null

  private constructor(
    private readonly lab: Lab,
    readonly devId: DevId,
    readonly proto: RemoteProto,
    readonly ip: string,
    private readonly from: string,
    private user: string,
    private readonly host: RemoteHost,
  ) {}

  /**
   * Opens a connection to `ip`, which the caller has already found reachable and owned by `devId`.
   * Returns null when the device refuses it (the refusal has been printed).
   */
  static connect(
    lab: Lab, devId: DevId, proto: RemoteProto, ip: string, from: string, user: string, host: RemoteHost,
  ): RemoteSession | null {
    const s = new RemoteSession(lab, devId, proto, ip, from, user, host)
    return s.start() ? s : null
  }

  private get cfg() {
    return this.lab.configs[this.devId]
  }

  private get vty() {
    const key = Object.keys(this.cfg.lines).find((k) => k.startsWith('vty'))
    return key ? this.cfg.lines[key] : undefined
  }

  private refuse(): false {
    if (this.proto === 'telnet') this.host.write(`Trying ${this.ip} ...`)
    this.host.write('% Connection refused by remote host')
    return false
  }

  private start(): boolean {
    const vty = this.vty
    if (!vty) return this.refuse()
    const allowed = vty.transportInput.toLowerCase().split(/\s+/)
    if (!allowed.includes('all') && !allowed.includes(this.proto)) return this.refuse()
    if (vtyLogins(this.lab, this.devId).length >= vtyLineCount(this.lab, this.devId)) return this.refuse()

    if (this.proto === 'ssh') {
      // No key pair means no SSH server is listening.
      if (!this.cfg.rsaKeyBits) return this.refuse()
      this.stage = 'password'
      return true
    }

    this.host.write(`Trying ${this.ip} ...Open`)
    if (this.cfg.bannerMotd) this.host.write(this.cfg.bannerMotd)
    if (!vty.login) {
      this.openShell()
      return true
    }
    if (!vty.loginLocal && !vty.password) {
      this.host.write('\nPassword required, but none set')
      this.host.write(`\n[Connection to ${this.ip} closed by foreign host]`)
      return false
    }
    this.host.write('\nUser Access Verification\n')
    this.stage = vty.loginLocal ? 'username' : 'password'
    return true
  }

  get prompt(): string {
    if (this.stage === 'username') return 'Username: '
    if (this.stage === 'password') return 'Password: '
    return this.cli?.prompt ?? ''
  }

  /** True while what the user types should not be shown (passwords). */
  get hideInput(): boolean {
    if (this.stage === 'password') return true
    return this.stage === 'shell' && this.cli?.consoleState.awaitingPassword != null
  }

  /** The device still exists, still owns the address, and the path to it still works. */
  private get alive(): boolean {
    return Boolean(this.lab.configs[this.devId])
      && deviceOwningIp(this.lab, this.ip) === this.devId
      && this.host.reachable(this.ip)
  }

  input(raw: string) {
    if (this.stage !== 'closed' && !this.alive) {
      // The link went away (port shut, cable pulled, address changed): the line goes dead.
      this.host.write(this.stage === 'password' ? this.prompt : `${this.prompt}${raw}`)
      this.close('% Connection timed out; remote host not responding')
      return
    }
    if (this.stage === 'username') {
      this.host.write(`Username: ${raw}`)
      this.user = raw.trim()
      this.stage = 'password'
      return
    }
    if (this.stage === 'password') {
      this.host.write('Password: ')
      this.checkPassword(raw)
      return
    }
    if (this.stage === 'shell' && this.cli) this.cli.execute(raw)
  }

  private checkPassword(password: string) {
    const vty = this.vty
    let ok: boolean
    if (this.proto === 'ssh') {
      // SSH authenticates against the local user list; it never uses the line password.
      const u = this.cfg.users[this.user]
      ok = Boolean(vty?.loginLocal && u && u.password === password)
    } else if (vty?.loginLocal) {
      const u = this.cfg.users[this.user]
      ok = Boolean(u && u.password === password)
    } else {
      ok = password === vty?.password
    }

    if (ok) {
      if (this.proto === 'ssh' && this.cfg.bannerMotd) this.host.write(`\n${this.cfg.bannerMotd}\n`)
      this.openShell()
      return
    }

    this.failures++
    const limit = this.proto === 'ssh' ? Math.max(1, this.cfg.sshRetries) : 3
    const lineOnly = this.proto === 'telnet' && !vty?.loginLocal
    if (this.failures >= limit) {
      this.host.write(lineOnly ? '% Bad passwords' : this.proto === 'ssh' ? '% Authentication failed.' : '% Login invalid')
      this.close()
      return
    }
    if (!lineOnly) this.host.write('% Login invalid\n')
    if (this.proto === 'telnet' && vty?.loginLocal) this.stage = 'username'
  }

  private openShell() {
    const user = this.proto === 'ssh' || this.vty?.loginLocal ? this.user : ''
    this.login = { proto: this.proto, user, from: this.from, line: freeVtyLine(this.lab, this.devId) }
    addVtyLogin(this.lab, this.devId, this.login)
    const cli = new CliSession(this.lab, `vty:${this.from}`, this.devId, this.login)
    cli.lines.length = 0
    cli.onTerminal = () => {
      this.drain()
      this.host.terminal()
    }
    cli.onNetwork = () => this.host.network()
    cli.onLogout = () => this.close()
    this.cli = cli
    this.stage = 'shell'
  }

  private drain() {
    if (!this.cli?.lines.length) return
    this.host.write(this.cli.lines.splice(0).join('\n'))
  }

  /** Ctrl+C: abandons the typed line in the shell, or the connection while logging in. */
  interrupt(typed: string) {
    if (this.stage === 'shell' && this.cli) {
      this.cli.interrupt(typed)
      return
    }
    this.host.write(`${this.prompt}${this.stage === 'password' ? '' : typed}^C`)
    this.close()
  }

  close(message = `[Connection to ${this.ip} closed by foreign host]`) {
    if (this.stage === 'closed' && !this.cli) return
    this.drain()
    this.host.write(`\n${message}`)
    this.dispose()
    this.host.closed()
  }

  /** Drops the connection without printing anything (the window was reset). */
  dispose() {
    if (this.login) removeVtyLogin(this.lab, this.devId, this.login)
    this.login = null
    if (this.cli) {
      this.cli.onTerminal = this.cli.onNetwork = this.cli.onLogout = () => {}
      this.cli.detach()
    }
    this.cli = null
    this.stage = 'closed'
  }
}
