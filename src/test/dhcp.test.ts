import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CmdSession } from '../cli/cmd'
import { CliSession } from '../cli/session'
import { setHostDhcp, setHostStatic, validateStaticSettings } from '../network/dhcp'
import type { CableLink } from '../network/types'
import { presetRouters } from './preset-router'

const LAN: CableLink[] = [
  { console: false, ends: ['pc-eth0', 'sw-fa0-1'] },
  { console: false, ends: ['sw-fa0-8', 'rtr-gig0-1'] },
]
const POOL = [
  'en', 'conf t',
  'ip dhcp excluded-address 192.168.1.1 192.168.1.10',
  'ip dhcp pool LAN', 'network 192.168.1.0 255.255.255.0', 'default-router 192.168.1.1', 'dns-server 1.1.1.1', 'exit',
]

function setup(withPool = true, links = LAN) {
  const cli = new CliSession()
  presetRouters(cli.lab)
  cli.setLinks([...links, { console: true, ends: ['pc-usb', 'rtr-con'] }])
  if (withPool) for (const c of POOL) cli.execute(c)
  const cmd = new CmdSession(cli.lab)
  cmd.onNetwork = () => cli.notifyWirelessChanged()
  const run = (line: string) => {
    cmd.lines.length = 0
    cmd.execute(line)
    vi.advanceTimersByTime(20_000)
    return cmd.lines.join('\n')
  }
  return { cli, cmd, run, pc: () => cli.lab.hosts.pc }
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe('DHCP clients', () => {
  it('lease the first free, non-excluded address with the pool gateway and DNS', () => {
    const { cli, pc } = setup()
    expect(setHostDhcp(cli.lab, 'pc')).toBe('ok')
    expect(pc()).toMatchObject({ ip: '192.168.1.11', mask: '255.255.255.0', gateway: '192.168.1.1', dns: '1.1.1.1', dhcpServer: '192.168.1.1' })
  })

  it('fall back to APIPA without a pool, then lease once the pool exists', () => {
    const { cli, pc } = setup(false)
    expect(setHostDhcp(cli.lab, 'pc')).toBe('no-server')
    expect(pc().ip).toMatch(/^169\.254\./)
    for (const c of POOL) cli.execute(c)
    expect(pc().ip).toBe('192.168.1.11')
  })

  it('release and renew through ipconfig, and can then ping the gateway', () => {
    const { cli, run, pc } = setup()
    setHostDhcp(cli.lab, 'pc')
    expect(run('ipconfig /all')).toContain('DHCP Enabled. . . . . . . . . . . : Yes')
    run('ipconfig /release')
    expect(pc().ip).toBe('0.0.0.0')
    cli.execute('do show ip int brief') // any recompute must not re-lease a released host
    expect(pc().ip).toBe('0.0.0.0')
    expect(run('ipconfig /renew')).toContain('192.168.1.11')
    expect(run('ping 192.168.1.1')).toContain('(0% loss)')
  })

  it('do not take an address another host already uses', () => {
    const { cli, pc } = setup()
    setHostStatic(cli.lab, 'laptop', { ip: '192.168.1.11', mask: '255.255.255.0', gateway: '', dns: '' })
    setHostDhcp(cli.lab, 'pc')
    expect(pc().ip).toBe('192.168.1.12')
  })

  it('refuse /release on a static host', () => {
    expect(setup().run('ipconfig /release')).toContain('uses a static address')
  })
})

describe('static addressing', () => {
  it('is set with netsh and used for ping', () => {
    const { run, pc } = setup()
    expect(run('netsh interface ip set address "Ethernet0" static 192.168.1.50 255.255.255.0 192.168.1.1')).not.toContain('Usage')
    expect(pc()).toMatchObject({ ip: '192.168.1.50', ipMode: 'static', gateway: '192.168.1.1' })
    expect(run('netsh interface ip show config')).toContain('IP Address:                           192.168.1.50')
    expect(run('ping 192.168.1.1')).toContain('(0% loss)')
  })

  it('switches to DHCP with netsh and back to the remembered static address', () => {
    const { run, pc } = setup()
    run('netsh interface ip set address Ethernet0 dhcp')
    expect(pc()).toMatchObject({ ipMode: 'dhcp', ip: '192.168.1.11' })
    run('netsh interface ip set address name=Ethernet0 source=static addr=10.0.0.5 mask=255.0.0.0')
    expect(pc()).toMatchObject({ ipMode: 'static', ip: '10.0.0.5', gateway: '' })
  })

  it('rejects bad input', () => {
    const { run } = setup()
    expect(run('netsh interface ip set address Ethernet0 static 192.168.1.300 255.255.255.0')).toContain('valid IPv4 address')
    expect(run('netsh interface ip set address Ethernet0 static 192.168.1.5 255.0.255.0')).toContain('valid subnet mask')
    expect(run('netsh interface ip set address Wi-Fi static 192.168.1.5 255.255.255.0')).toContain('syntax is incorrect')
    expect(validateStaticSettings({ ip: '192.168.1.0', mask: '255.255.255.0', gateway: '', dns: '' })).toContain('network or broadcast')
  })
})

describe('router DHCP show commands', () => {
  const show = (cli: CliSession, line: string) => {
    const n = cli.lines.length
    cli.execute(line)
    return cli.lines.slice(n + 1).join('\n')
  }

  it('lists each active lease in show ip dhcp binding, and drops it on release', () => {
    const { cli, run } = setup()
    setHostDhcp(cli.lab, 'pc')
    cli.execute('end')
    const binding = show(cli, 'show ip dhcp binding')
    expect(binding).toContain('IP address          Client-ID/')
    expect(binding).toMatch(/192\.168\.1\.11\s+0100\.0197\.5a3c\.0a\s+\w{3} \d{2} \d{4} \d{2}:\d{2} [AP]M\s+Automatic\s+Active\s+GigabitEthernet0\/1/)
    run('ipconfig /release')
    expect(show(cli, 'show ip dhcp binding')).not.toContain('192.168.1.11')
  })

  it('does not list static hosts, and still shows the pool settings', () => {
    const { cli } = setup()
    cli.execute('end')
    expect(show(cli, 'show ip dhcp binding')).not.toMatch(/192\.168\.1\.\d+\s+01/)
    expect(show(cli, 'show ip dhcp pool')).toContain(' Default-router : 192.168.1.1')
    expect(show(cli, 'show ip dhcp pool NOPE')).toContain('% Pool NOPE not found.')
  })

  it('shows an empty conflict table and needs a keyword', () => {
    const { cli } = setup()
    cli.execute('end')
    expect(show(cli, 'show ip dhcp conflict')).toBe('IP address        Detection method   Detection time          VRF')
    expect(show(cli, 'show ip dhcp')).toBe('% Incomplete command.')
  })
})

describe('Wired laptop', () => {
  it('leases over its LAN port and pings the PC and gateway without Wi-Fi', () => {
    const { cli, pc } = setup(true, [...LAN, { console: false, ends: ['laptop-eth0', 'sw-fa0-2'] }])
    setHostDhcp(cli.lab, 'pc')
    expect(setHostDhcp(cli.lab, 'laptop')).toBe('ok')
    expect(cli.lab.hosts.laptop.ip).toBe('192.168.1.12')
    const lap = new CmdSession(cli.lab, 'laptop')
    lap.execute('ping 192.168.1.1')
    vi.advanceTimersByTime(20_000)
    lap.execute(`ping ${pc().ip}`)
    vi.advanceTimersByTime(20_000)
    expect(lap.lines.join('\n').match(/\(0% loss\)/g)?.length).toBe(2)
  })
})
