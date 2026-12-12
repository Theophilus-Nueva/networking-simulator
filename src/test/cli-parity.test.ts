import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import { CliSession } from '../cli/session'
import type { CableLink } from '../network/types'
import { createPorts } from '../network/lab'
import { presetRouters } from './preset-router'

// Runs the original single-file simulator's CLI next to the ported one.
function originalCli(links: CableLink[]) {
  const html = readFileSync('reference/original.html', 'utf8')
  const script = html.slice(html.indexOf('<script>\n    // ====') + 8, html.lastIndexOf('</script>'))
  // Deliberate difference: like real routers, vty lines now default to `login` (the prototype had none).
  const src = script
    .replace('window.onload', 'const _unused')
    .replace(/('vty 0 (?:15|4)':\s*\{ password: '', login: )false/g, '$1true')
    // Deliberate difference: device names are generic, with no vendor branding.
    .replaceAll('Cisco IOS Software', 'Network OS Software')
    .replaceAll('cisco ${', '${')
    .replace("'WS-C2960-8TT-L'", "'NLS-2408'").replace("'15.0(2)SE4'", "'15.0(2)'")
    .replace("'c2960-lanbasek9-mz.150-2.SE4.bin'", "'nls2408-base-15.0.2.bin'").replace("'FOC1928Z04L'", "'NLS1928Z04L'")
    .replace("'CISCO2911/K9'", "'NLR-1904'").replace("'15.1(4)M4'", "'15.1(4)'")
    .replace("'c2900-universalk9-mz.SPA.151-4.M4.bin'", "'nlr1904-universal-15.1.4.bin'").replace("'FTX1734A9K2'", "'NLR1734A9K2'")
  const make = new Function('THREE', 'document', 'window', `${src}
    return { ports, cables, consoleLinesBuffer, executeConsoleCommand, recomputeNetworkTopology, getConsolePrompt, networkState }`)
  const api = make(THREE, { getElementById: () => null }, {})
  for (const p of createPorts()) api.ports.push({ ...p, occupiedBy: null, ledMat: new THREE.MeshStandardMaterial() })
  for (const l of links) {
    const cable = { isConsole: l.console, ports: l.ends.map((id) => api.ports.find((p: { id: string }) => p.id === id) ?? null) }
    cable.ports.forEach((p, endIndex) => { if (p) p.occupiedBy = { cable, endIndex } })
    api.cables.push(cable)
  }
  api.recomputeNetworkTopology()
  return api
}

const wired = (device: 'sw' | 'rtr'): CableLink[] => [
  { console: false, ends: ['pc-eth0', 'sw-fa0-1'] },
  { console: false, ends: ['sw-fa0-8', 'rtr-gig0-1'] },
  { console: false, ends: ['sw-fa0-3', null] },
  { console: true, ends: ['pc-usb', `${device}-con`] },
]

const SHOWS = ['sh run', 'show startup-config', 'sh ver', 'sh clock', 'sh history', 'sh access-lists', 'sh ip int br', 'sh ip route', 'sh ip dhcp pool', 'sh ip arp', 'sh int', 'sh int status', 'sh int trunk', 'sh int switchport', 'sh int fa0/1', 'sh int g0/1', 'sh int zz', 'sh vlan br', 'sh mac address-table', 'sh spanning-tree', 'sh port-security', 'sh cdp ne', 'sh cdp ne detail', 'sh arp', 'show', 'show i', 'sh run | include host', 'sh run | section interface', 'sh run | begin line', 'sh run | exclude !', 'sh run | x']
const MODES = ['?', 'conf t', '?', 'int fa0/2', '?', 'exit', 'int g0/2', 'exit', 'line con 0', '?', 'exit', 'end', 'p', 'zzz', 'ping', 'ping 192.168.1.1', 'ping 192.168.1.10', 'ping 8.8.8.8', 'ping 203.0.113.1', 'traceroute 8.8.8.8', 'trace 1.1.1.1', 'disable', 'sh run', 'conf t', 'en']

const SWITCH = ['?', 'sh ip int br', 'en', ...SHOWS, ...MODES, 'conf t', 'hostname SW1', 'vlan 10', 'name STAFF', '?', 'exit', 'vlan 99', 'name', 'bad', 'exit', 'no vlan 1', 'vlan 9999', 'int fa0/1', 'description user port', 'switchport mode access', 'switchport access vlan 10', 'duplex full', 'speed 100', 'speed 7', 'exit', 'int range fa0/2 - 4, fa0/6', 'switchport access vlan 20', 'switchport port-security', 'switchport port-security maximum 3', 'switchport port-security violation restrict', 'switchport port-security mac-address sticky', 'shutdown', 'exit', 'int fa0/8', 'switchport mode trunk', 'switchport trunk native vlan 99', 'switchport trunk allowed vlan 10,20-30', 'do sh int trunk', 'exit', 'int vlan 1', 'ip address 192.168.1.2 255.255.255.0', 'no shut', 'switchport mode trunk', 'exit', 'ip default-gateway 192.168.1.1', 'ip route 1.1.1.1 255.0.0.0 2.2.2.2', 'no ip domain-lookup', 'service password-encryption', 'banner motd #Keep out#', 'enable password abc', 'access-list 1 permit any', 'line vty 0 15', 'password lab', 'login', 'transport input ssh', 'exec-timeout 5 0', 'logging synchronous', 'end', ...SHOWS, 'ping 192.168.1.1', 'ping 192.168.1.10', 'copy run start', '', 'sh start', 'write erase', 'n', 'erase start', '', 'sh start', 'wr', 'conf t', 'enable secret s3', 'end', 'disable', 'en', 'wrong', 'en', 's3', 'sh run', 'conf t', 'no hostname', 'no banner', 'no vlan 10', 'end', 'sh vlan']
const ROUTER = ['en', ...SHOWS, ...MODES, 'conf t', 'hostname R1', 'int g0/2', 'ip address 10.0.0.1 255.255.255.0', 'ip address 10.0.0.999 1', 'ip access-group 101 in', 'no shutdown', 'exit', 'int g0/1', 'shutdown', 'do sh ip int br', 'no shutdown', 'exit', 'ip route 10.9.0.0 255.255.0.0 10.0.0.2', 'no ip route 0.0.0.0 0.0.0.0 203.0.113.1', 'ip dhcp excluded-address 192.168.1.1 192.168.1.9', 'ip dhcp pool LAN', '?', 'network 192.168.1.0 255.255.255.0', 'network x', 'default-router 192.168.1.1', 'dns-server 8.8.8.8', 'domain-name lab.local', 'exit', 'access-list 101 permit ip any any', 'access-list 1 permit', 'access-list 500 permit any', 'vlan 5', 'int fa0/1', 'line vty 0 4', 'login', 'end', ...SHOWS, 'ping 10.0.0.1', 'ping 8.8.8.8', 'wr', 'sh start']

describe.each([['switch', 'sw', SWITCH], ['router', 'rtr', ROUTER]] as const)('%s CLI', (_n, dev, script) => {
  it('matches the original line for line', () => {
    vi.useFakeTimers({ now: 1_700_000_000_000 })
    const links = wired(dev)
    const old = originalCli(links)
    const now = new CliSession()
    // Deliberate difference: routers boot factory-blank; give this one the prototype's preset addressing.
    presetRouters(now.lab)
    now.setLinks(links)
    for (const cmd of script) {
      old.executeConsoleCommand(cmd)
      now.execute(cmd)
      expect(now.prompt, cmd).toBe(old.getConsolePrompt())
      expect(now.lines, cmd).toEqual(old.consoleLinesBuffer)
      expect(now.lab.network.pcToRouter, cmd).toBe(old.networkState.pcToRouter)
      expect(now.lab.network.vlanIsolated, cmd).toBe(old.networkState.vlanIsolated)
    }
    vi.useRealTimers()
  })
})

describe('reload', () => {
  const run = (s: CliSession, ...cmds: string[]) => cmds.forEach((c) => s.execute(c))
  it('restores the saved config', () => {
    const s = new CliSession()
    s.setLinks(wired('sw'))
    run(s, 'en', 'conf t', 'hostname KEEP', 'vlan 10', 'end', 'wr', 'conf t', 'hostname LOSE', 'end', 'reload', '')
    expect(s.prompt).toBe('KEEP>')
    expect(s.lab.configs.switch.vlans[10]).toBeDefined()
  })
  it('falls back to factory defaults after erase', () => {
    const s = new CliSession()
    s.setLinks(wired('sw'))
    run(s, 'en', 'conf t', 'hostname X', 'end', 'wr', 'erase start', '', 'reload', '')
    expect(s.prompt).toBe('Switch>')
  })
  it('asks for the console password again', () => {
    const s = new CliSession()
    s.setLinks(wired('sw'))
    run(s, 'en', 'conf t', 'line con 0', 'password p', 'login', 'end', 'wr', 'reload', '')
    expect(s.prompt).toBe('Password: ')
    s.interrupt('')
    expect(s.prompt).toBe('Password: ')
    s.execute('p')
    expect(s.prompt).toBe('Switch>')
  })
})

it('tab-completes and walks history', () => {
  const s = new CliSession()
  s.setLinks(wired('sw'))
  expect(s.complete('en')).toBe('enable ')
  s.execute('en')
  expect(s.complete('sh run')).toBe('sh running-config ')
  expect(s.historyStep(-1)).toBe('en')
  expect(s.historyStep(1)).toBe('')
})
