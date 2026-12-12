import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CmdSession } from '../cli/cmd'
import { CliSession } from '../cli/session'
import { addLabDevice, removeLabDevice } from '../network/lab'
import { canReachWlc } from '../network/reach'
import { connectLaptopWifi } from '../network/wireless'
import { presetRouters } from './preset-router'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

function runCmd(shell: CmdSession, line: string) {
  shell.lines.length = 0
  shell.execute(line)
  vi.advanceTimersByTime(20_000)
  return shell.lines.join('\n')
}

describe('equipment cabinet multi-device networking', () => {
  it('supports adding extra PCs, switches, routers, WLCs, APs, and laptops across chained switches', () => {
    const cli = new CliSession()
    const pc2 = addLabDevice(cli.lab, 'pc')
    const sw2 = addLabDevice(cli.lab, 'switch')
    const rtr2 = addLabDevice(cli.lab, 'router')
    const wlc2 = addLabDevice(cli.lab, 'wlc')
    const ap2 = addLabDevice(cli.lab, 'ap')
    const lap2 = addLabDevice(cli.lab, 'laptop')

    expect(pc2.instance.label).toBe('PC2')
    expect(cli.lab.hosts['pc-2'].ip).toBe('0.0.0.0') // hosts boot unaddressed
    expect(sw2.instance.label).toBe('Switch2')
    expect(cli.lab.configs['switch-2'].hostname).toBe('Switch2')
    expect(rtr2.instance.label).toBe('Router2')
    expect(wlc2.instance.label).toBe('WLC2')
    expect(cli.lab.wireless.wlcs['wlc-2'].mgmtIp).toBe('192.168.1.7')
    expect(ap2.instance.label).toBe('AP2')
    expect(cli.lab.wireless.aps['ap-2'].ip).toBe('192.168.1.8')
    expect(lap2.instance.label).toBe('LAPTOP2')
    expect(cli.lab.hosts['laptop-2'].ip).toBe('0.0.0.0')

    // Wire: PC1 -> Switch1 <-> Switch2 <- PC2, Router1 -> Switch1, WLC2 -> Switch1, AP2 -> Switch2
    presetRouters(cli.lab)
    expect(cli.lab.hosts['pc-2'].ip).toBe('192.168.1.11')
    expect(cli.lab.hosts['laptop-2'].ip).toBe('192.168.1.21')
    cli.setLinks([
      { console: false, ends: ['pc-eth0', 'sw-fa0-1'] },
      { console: false, ends: ['sw-fa0-8', 'rtr-gig0-1'] },
      { console: false, ends: ['sw-fa0-7', 'sw-2-fa0-7'] },
      { console: false, ends: ['pc-2-eth0', 'sw-2-fa0-1'] },
      { console: false, ends: ['wlc-2-g1', 'sw-fa0-6'] },
      { console: false, ends: ['ap-2-eth0', 'sw-2-fa0-2'] },
      { console: true, ends: ['pc-2-usb', 'sw-2-con'] },
    ])

    const pc1Cmd = new CmdSession(cli.lab, 'pc')
    const pc2Cmd = new CmdSession(cli.lab, 'pc-2')
    const pc2Cli = new CliSession(cli.lab, 'pc-2')
    cli.linkPeer(pc2Cli)
    const lap2Cmd = new CmdSession(cli.lab, 'laptop-2')
    lap2Cmd.onNetwork = () => cli.notifyWirelessChanged()

    expect(runCmd(pc2Cmd, 'hostname')).toContain('PC2')
    expect(runCmd(pc2Cmd, 'ipconfig')).toContain('192.168.1.11')
    expect(runCmd(pc2Cmd, 'ping pc1')).toContain('Reply from 192.168.1.10')
    expect(runCmd(pc1Cmd, 'ping pc2')).toContain('Reply from 192.168.1.11')
    expect(runCmd(pc2Cmd, 'ping 8.8.8.8')).toContain('Reply from 8.8.8.8')
    expect(canReachWlc(cli.lab, 'pc-2', '192.168.1.7')).toBe(true)

    // AP2 joined WLC2 across chained Switch1 <-> Switch2; LAPTOP2 associates and reaches PC1/PC2
    expect(cli.lab.network.apJoinedWlcId['ap-2']).toBe('wlc-2')
    expect(connectLaptopWifi(cli.lab, 'Lab-WiFi-2', '', 'laptop-2').ok).toBe(true)
    cli.notifyWirelessChanged()
    expect(cli.lab.network.laptopConnectedIds['laptop-2']).toBe(true)
    expect(runCmd(lap2Cmd, 'ping pc2')).toContain('Reply from 192.168.1.11')

    // Console on PC2 configures Switch2 independently of Switch1
    cli.execute('en') // noop (pc not consoled)
    expect(cli.prompt).toBe('')
    pc2Cli.execute('en')
    pc2Cli.execute('conf t')
    pc2Cli.execute('hostname SW-EDGE')
    pc2Cli.execute('vlan 30')
    pc2Cli.execute('exit')
    pc2Cli.execute('int fa0/1')
    pc2Cli.execute('switchport access vlan 30')
    pc2Cli.execute('end')
    expect(pc2Cli.prompt).toBe('SW-EDGE#')
    expect(runCmd(pc2Cmd, 'ping pc1')).toContain('Destination host unreachable')

    // Both base and extra devices can be removed and clean up completely
    expect(removeLabDevice(cli.lab, 'pc-2')).toBe(true)
    expect(cli.lab.devices['pc-2']).toBeUndefined()
    expect(cli.lab.hosts['pc-2']).toBeUndefined()
    expect(cli.lab.ports.some((p) => p.deviceId === 'pc-2')).toBe(false)
    expect(removeLabDevice(cli.lab, 'switch-2')).toBe(true)
    expect(removeLabDevice(cli.lab, 'router-2')).toBe(true)
    expect(removeLabDevice(cli.lab, 'wlc-2')).toBe(true)
    expect(removeLabDevice(cli.lab, 'ap-2')).toBe(true)
    expect(removeLabDevice(cli.lab, 'laptop-2')).toBe(true)

    expect(removeLabDevice(cli.lab, 'pc')).toBe(true)
    expect(cli.lab.devices.pc).toBeUndefined()
    expect(cli.lab.hosts.pc).toBeUndefined()
    expect(cli.lab.ports.some((p) => p.deviceId === 'pc')).toBe(false)
    expect(removeLabDevice(cli.lab, 'switch')).toBe(true)
    expect(removeLabDevice(cli.lab, 'router')).toBe(true)
    expect(removeLabDevice(cli.lab, 'wlc')).toBe(true)
    expect(removeLabDevice(cli.lab, 'ap')).toBe(true)
    expect(removeLabDevice(cli.lab, 'laptop')).toBe(true)
    expect(() => cli.setLinks([])).not.toThrow()

    // Adding a PC after deleting PC1 reuses index 1 cleanly
    const pcAgain = addLabDevice(cli.lab, 'pc')
    expect(pcAgain.instance).toEqual({ id: 'pc', kind: 'pc', index: 1, label: 'PC1' })
  })

  it('connects hosts, switches, routers, and APs across a Layer-1 Ethernet Hub', () => {
    const cli = new CliSession()
    const hub = addLabDevice(cli.lab, 'hub')
    addLabDevice(cli.lab, 'pc')

    expect(hub.instance).toEqual({ id: 'hub', kind: 'hub', index: 1, label: 'Hub1' })
    expect(hub.ports.map((p) => p.portName)).toEqual(['Eth1', 'Eth2', 'Eth3', 'Eth4', 'Eth5', 'Eth6', 'Eth7', 'Eth8'])
    expect(cli.lab.configs.hub).toBeUndefined()

    // PC1 -> Hub1 <- PC2, Hub1 -> Router1, Hub1 -> Switch1 <- WLC1, Hub1 -> AP1
    presetRouters(cli.lab)
    cli.setLinks([
      { console: false, ends: ['pc-eth0', 'hub-eth1'] },
      { console: false, ends: ['pc-2-eth0', 'hub-eth2'] },
      { console: false, ends: ['hub-eth3', 'rtr-gig0-1'] },
      { console: false, ends: ['hub-eth4', 'sw-fa0-1'] },
      { console: false, ends: ['hub-eth5', 'ap-eth0'] },
      { console: false, ends: ['wlc-g1', 'sw-fa0-6'] },
      { console: true, ends: ['pc-usb', 'sw-con'] },
    ])

    const pc1Cmd = new CmdSession(cli.lab, 'pc')
    expect(runCmd(pc1Cmd, 'ping pc2')).toContain('Reply from 192.168.1.11')
    expect(runCmd(pc1Cmd, 'ping 192.168.1.1')).toContain('Reply from 192.168.1.1')
    expect(runCmd(pc1Cmd, 'ping 8.8.8.8')).toContain('Reply from 8.8.8.8')
    expect(cli.lab.network.apJoinedWlcId.ap).toBe('wlc')

    cli.lines.length = 0
    cli.execute('show mac address-table')
    expect(cli.lines.join('\n')).toContain('0050.56C0.0008')
    cli.lines.length = 0
    cli.execute('show cdp neighbors')
    expect(cli.lines.join('\n')).toContain('Router')
  })
})
