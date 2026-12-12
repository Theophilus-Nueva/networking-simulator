import { describe, expect, it } from 'vitest'
import { CmdSession } from '../cli/cmd'
import { CliSession } from '../cli/session'
import type { CableLink } from '../network/types'
import { presetRouters } from './preset-router'

const LAN: CableLink[] = [
  { console: false, ends: ['pc-eth0', 'sw-fa0-1'] },
  { console: false, ends: ['sw-fa0-8', 'rtr-gig0-1'] },
]

/** The usual CCNA SSH recipe on the router. */
const SSH_SETUP = [
  'en', 'conf t', 'hostname R1', 'ip domain-name lab.local', 'username admin privilege 15 secret lab123',
  'crypto key generate rsa modulus 1024', 'ip ssh version 2', 'line vty 0 4', 'login local', 'transport input ssh', 'end',
]

function setup(routerCmds: string[] = []) {
  const cli = new CliSession()
  presetRouters(cli.lab)
  cli.setLinks([...LAN, { console: true, ends: ['pc-usb', 'rtr-con'] }])
  for (const c of routerCmds) cli.execute(c)
  const cmd = new CmdSession(cli.lab)
  cmd.onNetwork = () => cli.notifyWirelessChanged()
  const run = (line: string) => {
    cmd.lines.length = 0
    cmd.execute(line)
    return cmd.lines.join('\n')
  }
  const router = (line: string) => {
    const n = cli.lines.length
    cli.execute(line)
    return cli.lines.slice(n).join('\n')
  }
  return { cli, cmd, run, router }
}

describe('SSH server config', () => {
  it('needs a hostname and domain name before it will make keys', () => {
    const { router } = setup(['en', 'conf t'])
    expect(router('crypto key generate rsa')).toContain('% Please define a hostname other than Router.')
    router('hostname R1')
    expect(router('crypto key generate rsa')).toContain('% Please define a domain-name first.')
    router('ip domain-name lab.local')
    expect(router('ip ssh version 2')).toContain('Please create RSA keys')
  })

  it('asks for the modulus when it is not given, and turns SSH on', () => {
    const { cli, router } = setup(['en', 'conf t', 'hostname R1', 'ip domain-name lab.local'])
    expect(router('crypto key generate rsa')).toContain('The name for the keys will be: R1.lab.local')
    expect(cli.prompt).toBe('How many bits in the modulus [512]: ')
    expect(router('1024')).toContain('%SSH-5-ENABLED: SSH 1.99 has been enabled')
    expect(cli.lab.configs.router.rsaKeyBits).toBe(1024)
    router('end')
    expect(router('show ip ssh')).toContain('SSH Enabled - version 1.99')
  })

  it('shows the new lines in the running config', () => {
    const { router } = setup(SSH_SETUP)
    const run = router('show running-config')
    expect(run).toContain('ip domain-name lab.local')
    expect(run).toMatch(/username admin privilege 15 secret 5 \$1\$/)
    expect(run).toContain('ip ssh version 2')
    expect(run).toContain(' login local')
    expect(run).toContain(' transport input ssh')
  })
})

describe('SSH from the PC', () => {
  it('logs in with the local user and lands in privileged mode', () => {
    const { cmd, run } = setup(SSH_SETUP)
    run('ssh -l admin 192.168.1.1')
    expect(cmd.prompt).toBe('Password: ')
    expect(cmd.hideInput).toBe(true)
    run('lab123')
    expect(cmd.prompt).toBe('R1#')
    expect(run('show users')).toMatch(/\*\s+2 vty 0\s+admin\s+idle\s+00:00:00 192\.168\.1\.10/)
    expect(run('show ssh')).toMatch(/0\s+2\.0\s+IN\s+aes256-cbc\s+hmac-sha1\s+Session started\s+admin/)
  })

  it('changes the real device config and logs who did it', () => {
    const { cli, run } = setup(SSH_SETUP)
    run('ssh admin@192.168.1.1')
    run('lab123')
    run('conf t')
    run('hostname EDGE')
    expect(run('end')).toContain('%SYS-5-CONFIG_I: Configured from console by admin on vty0 (192.168.1.10)')
    expect(cli.lab.configs.router.hostname).toBe('EDGE')
  })

  it('closes the connection on exit and returns to the local shell', () => {
    const { cmd, run, router } = setup(SSH_SETUP)
    run('ssh -l admin 192.168.1.1')
    run('lab123')
    expect(router('show users')).toContain('vty 0')
    expect(run('exit')).toContain('[Connection to 192.168.1.1 closed by foreign host]')
    expect(cmd.prompt).toBe('C:\\>')
    expect(router('show users')).not.toContain('vty 0')
  })

  it('rejects a wrong password, then gives up after the retry limit', () => {
    const { cmd, run } = setup(SSH_SETUP)
    run('ssh -l admin 192.168.1.1')
    expect(run('nope')).toContain('% Login invalid')
    run('nope')
    expect(run('nope')).toContain('% Authentication failed.')
    expect(cmd.prompt).toBe('C:\\>')
  })

  it('is refused without RSA keys, without ssh in transport input, or to a non-device', () => {
    const noKeys = setup(SSH_SETUP.filter((c) => !c.startsWith('crypto') && !c.startsWith('ip ssh')))
    expect(noKeys.run('ssh -l admin 192.168.1.1')).toContain('% Connection refused by remote host')
    const telnetOnly = setup([...SSH_SETUP.slice(0, -1), 'transport input telnet', 'end'])
    expect(telnetOnly.run('ssh -l admin 192.168.1.1')).toContain('% Connection refused by remote host')
    const unreachable = setup(SSH_SETUP)
    expect(unreachable.run('ssh -l admin 10.9.9.9')).toContain('% Connection timed out')
  })

  it('never accepts the line password: SSH needs login local', () => {
    const { run } = setup([...SSH_SETUP.slice(0, -1), 'login', 'password linepw', 'end'])
    run('ssh -l admin 192.168.1.1')
    run('linepw')
    run('lab123')
    expect(run('lab123')).toContain('% Authentication failed.')
  })

  it('prints usage without a username', () => {
    const { run } = setup(SSH_SETUP)
    expect(run('ssh 192.168.1.1')).toContain('Usage: ssh -l <username> <address>')
  })
})

describe('Telnet from the PC', () => {
  const TELNET = ['en', 'conf t', 'enable secret class', 'line vty 0 4', 'password lab', 'login', 'end']

  it('asks for the line password, then the enable secret', () => {
    const { cmd, run } = setup(TELNET)
    const out = run('telnet 192.168.1.1')
    expect(out).toContain('Trying 192.168.1.1 ...Open')
    expect(out).toContain('User Access Verification')
    expect(cmd.prompt).toBe('Password: ')
    run('lab')
    expect(cmd.prompt).toBe('Router>')
    run('enable')
    expect(cmd.hideInput).toBe(true)
    run('class')
    expect(cmd.prompt).toBe('Router#')
  })

  it('closes with "% Bad passwords" after three wrong line passwords', () => {
    const { cmd, run } = setup(TELNET)
    run('telnet 192.168.1.1')
    run('x')
    run('y')
    expect(run('z')).toContain('% Bad passwords')
    expect(cmd.prompt).toBe('C:\\>')
  })

  it('refuses when login is set but no password exists', () => {
    const { run } = setup(['en', 'conf t', 'line vty 0 4', 'login', 'end'])
    expect(run('telnet 192.168.1.1')).toContain('Password required, but none set')
  })

  it('asks for a username with login local', () => {
    const { cmd, run } = setup(['en', 'conf t', 'username bob password pw', 'line vty 0 4', 'login local', 'end'])
    run('telnet 192.168.1.1')
    expect(cmd.prompt).toBe('Username: ')
    run('bob')
    run('pw')
    expect(cmd.prompt).toBe('Router>')
  })

  it('refuses enable over vty when no enable password is set', () => {
    const { run } = setup(['en', 'conf t', 'line vty 0 4', 'password lab', 'login', 'end'])
    run('telnet 192.168.1.1')
    run('lab')
    expect(run('enable')).toContain('% No password set')
  })

  it('is refused when transport input is ssh only', () => {
    const { run } = setup(['en', 'conf t', 'line vty 0 4', 'transport input ssh', 'end'])
    expect(run('telnet 192.168.1.1')).toContain('% Connection refused by remote host')
  })

  it('reaches the switch on its management SVI', () => {
    const cli = new CliSession()
    presetRouters(cli.lab)
    cli.setLinks([...LAN, { console: true, ends: ['pc-usb', 'sw-con'] }])
    for (const c of ['en', 'conf t', 'int vlan 1', 'ip address 192.168.1.2 255.255.255.0', 'no shut', 'exit', 'line vty 0 15', 'password lab', 'login', 'end']) cli.execute(c)
    const cmd = new CmdSession(cli.lab)
    cmd.execute('telnet 192.168.1.2')
    cmd.execute('lab')
    expect(cmd.prompt).toBe('Switch>')
  })
})

describe('sessions follow the network and the device', () => {
  it('prints a single "Trying ... Open" line for telnet', () => {
    const { run } = setup(['en', 'conf t', 'line vty 0 4', 'password lab', 'end'])
    const out = run('telnet 192.168.1.1')
    expect(out.match(/Trying 192\.168\.1\.1/g)).toHaveLength(1)
    expect(out).toContain('Trying 192.168.1.1 ...Open')
  })

  it('times out when the session shuts the port it runs over', () => {
    const { cmd, run } = setup(SSH_SETUP)
    run('ssh -l admin 192.168.1.1')
    run('lab123')
    run('conf t')
    run('int g0/1')
    run('shutdown')
    expect(run('end')).toContain('% Connection timed out; remote host not responding')
    expect(cmd.prompt).toBe('C:\\>')
  })

  it('times out when the cable is pulled', () => {
    const { cli, cmd, run } = setup(SSH_SETUP)
    run('ssh -l admin 192.168.1.1')
    run('lab123')
    cli.setLinks([{ console: false, ends: ['pc-eth0', 'sw-fa0-1'] }, { console: true, ends: ['pc-usb', 'rtr-con'] }])
    expect(run('show clock')).toContain('% Connection timed out')
    expect(cmd.prompt).toBe('C:\\>')
  })

  it('drops open sessions when the router is reloaded from the console', () => {
    const { cmd, run, router } = setup([...SSH_SETUP, 'wr'])
    run('ssh -l admin 192.168.1.1')
    run('lab123')
    router('reload')
    router('')
    expect(cmd.lines.join('\n')).toContain('[Connection to 192.168.1.1 closed by foreign host]')
    expect(cmd.prompt).toBe('C:\\>')
    expect(router('show users')).not.toContain('vty 0')
  })

  it('shows the reboot on the console when reloaded over SSH', () => {
    const { cli, run } = setup([...SSH_SETUP, 'conf t'])
    run('ssh -l admin 192.168.1.1')
    run('lab123')
    run('reload')
    run('')
    expect(cli.lines.join('\n')).toContain('Reloading...')
    expect(cli.prompt).toBe('Router>')
  })

  it('needs a vty password on a factory-default router', () => {
    expect(setup().run('telnet 192.168.1.1')).toContain('Password required, but none set')
    const open = setup(['en', 'conf t', 'line vty 0 4', 'no login', 'end'])
    open.run('telnet 192.168.1.1')
    expect(open.cmd.prompt).toBe('Router>')
    expect(setup(['en']).router('show running-config')).toMatch(/line vty 0 4\n login/)
  })

  it('lists vty lines in order after someone reconnects', () => {
    const { cli, router } = setup(SSH_SETUP)
    const pcs = [0, 1, 2].map(() => new CmdSession(cli.lab))
    for (const p of pcs) {
      p.execute('ssh -l admin 192.168.1.1')
      p.execute('lab123')
    }
    pcs[0].execute('exit')
    pcs[0].execute('ssh -l admin 192.168.1.1')
    pcs[0].execute('lab123')
    const lines = router('show users').split('\n').filter((l) => l.includes(' vty '))
    expect(lines.map((l) => l.match(/vty (\d)/)![1])).toEqual(['0', '1', '2'])
  })
})
