import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CmdSession } from '../cli/cmd'
import { CliSession } from '../cli/session'
import type { CableLink } from '../network/types'
import { presetRouters } from './preset-router'

const LAN: CableLink[] = [
  { console: false, ends: ['pc-eth0', 'sw-fa0-1'] },
  { console: false, ends: ['sw-fa0-8', 'rtr-gig0-1'] },
]
function setup(links = LAN, dev?: 'sw' | 'rtr', ...config: string[]) {
  const cli = new CliSession()
  presetRouters(cli.lab)
  cli.setLinks(dev ? [...links, { console: true, ends: ['pc-usb', `${dev}-con`] }] : links)
  for (const c of config) cli.execute(c)
  const cmd = new CmdSession(cli.lab)
  const run = (line: string) => {
    cmd.lines.length = 0
    cmd.execute(line)
    vi.advanceTimersByTime(20_000)
    return cmd.lines.join('\n')
  }
  return { cli, cmd, run }
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe('ping', () => {
  it('reaches the gateway, the ISP and the internet', () => {
    const { run, cmd } = setup()
    expect(run('ping 192.168.1.1')).toContain('Sent = 4, Received = 4, Lost = 0 (0% loss)')
    expect(run('ping 203.0.113.1')).toContain('TTL=254')
    expect(run('ping -n 2 8.8.8.8')).toContain('Sent = 2, Received = 2')
    expect(cmd.prompt).toBe('C:\\>')
  })
  it('works plugged straight into the router', () => {
    expect(setup([{ console: false, ends: ['pc-eth0', 'rtr-gig0-1'] }]).run('ping 192.168.1.1')).toContain('(0% loss)')
  })
  it('fails without a cable, but loopback works', () => {
    const { run } = setup([])
    expect(run('ping 192.168.1.1')).toContain('General failure')
    expect(run('ping localhost')).toContain('time<1ms')
  })
  it('follows VLANs, port shutdowns, routes and SVIs', () => {
    expect(setup(LAN, 'sw', 'en', 'conf t', 'vlan 10', 'exit', 'int fa0/1', 'switchport access vlan 10').run('ping 192.168.1.1')).toContain('192.168.1.10: Destination host unreachable')
    expect(setup(LAN, 'sw', 'en', 'conf t', 'int fa0/1', 'shutdown').run('ping 192.168.1.1')).toContain('General failure')
    expect(setup(LAN, 'rtr', 'en', 'conf t', 'no ip route 0.0.0.0 0.0.0.0 203.0.113.1').run('ping 8.8.8.8')).toContain('192.168.1.1: Destination host unreachable')
    expect(setup(LAN, 'rtr', 'en', 'conf t', 'int g0/1', 'shutdown').run('ping 8.8.8.8')).toContain('Destination host unreachable')
    expect(setup(LAN, 'sw', 'en', 'conf t', 'int vlan 1', 'ip address 192.168.1.2 255.255.255.0', 'no shut').run('ping 192.168.1.2')).toContain('Reply from 192.168.1.2')
    expect(setup().run('ping 1.2.3.4')).toContain('Request timed out')
  })
  it('notices a cable pulled during ping -t and stops on Ctrl+C', () => {
    const { cli, cmd } = setup()
    cmd.execute('ping -t 192.168.1.1')
    vi.advanceTimersByTime(3000)
    cli.setLinks([])
    vi.advanceTimersByTime(3000)
    cmd.execute('ignored while busy')
    cmd.interrupt('')
    const n = cmd.lines.length
    vi.advanceTimersByTime(5000)
    expect(cmd.lines.length).toBe(n)
    const text = cmd.lines.join('\n')
    expect(text).toContain('Reply from')
    expect(text).toContain('General failure')
    expect(text).not.toContain('ignored')
    expect(cmd.busy).toBe(false)
  })
})

it('prints ipconfig, tracert and errors', () => {
  const { run, cli, cmd } = setup()
  expect(run('ipconfig')).toMatch(/^   IPv4 Address[ .]+: 192\.168\.1\.10$/m)
  expect(run('ipconfig /all')).toContain('Physical Address')
  expect(run('tracert 8.8.8.8')).toMatch(/1 .*192\.168\.1\.1\n +2 .*203\.0\.113\.1\n +3 .*8\.8\.8\.8\n\nTrace complete/)
  expect(run('show ip route')).toContain('Terminal tab')
  expect(run('ping nowhere.test')).toContain('could not find host')
  cli.setLinks([])
  expect(run('ipconfig')).toContain('Media disconnected')
  expect(cmd.complete('ipc')).toBe('ipconfig ')
  expect(cmd.historyStep(-1)).toBe('ipconfig')
})
