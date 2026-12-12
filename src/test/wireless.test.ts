import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CmdSession } from '../cli/cmd'
import { CliSession } from '../cli/session'
import { canReachWlc } from '../network/reach'
import type { CableLink } from '../network/types'
import { presetRouters } from './preset-router'
import {
  connectLaptopWifi, createWlcWlan, deleteWlcWlan, disconnectLaptopWifi, scanWifiNetworks, setApRadio,
  setLaptopRadio, updateWlcWlan,
} from '../network/wireless'

const FULL_LAN: CableLink[] = [
  { console: false, ends: ['pc-eth0', 'sw-fa0-1'] },
  { console: false, ends: ['sw-fa0-8', 'rtr-gig0-1'] },
  { console: false, ends: ['wlc-g1', 'sw-fa0-6'] },
  { console: false, ends: ['ap-eth0', 'sw-fa0-7'] },
]

function setup(links: CableLink[] = [], dev?: 'sw' | 'rtr' | 'wlc', ...config: string[]) {
  const cli = new CliSession()
  presetRouters(cli.lab)
  cli.setLinks(dev ? [...links, { console: true, ends: ['pc-usb', `${dev}-con`] }] : links)
  for (const c of config) cli.execute(c)
  const pc = new CmdSession(cli.lab, 'pc')
  const laptop = new CmdSession(cli.lab, 'laptop')
  laptop.onNetwork = () => cli.notifyWirelessChanged()

  const run = (shell: CmdSession, line: string) => {
    shell.lines.length = 0
    shell.execute(line)
    vi.advanceTimersByTime(20_000)
    return shell.lines.join('\n')
  }
  return { cli, pc, laptop, run }
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe('enterprise WLC + AP CAPWAP wireless', () => {
  it('requires AP1 and WLC1 to join via CAPWAP before broadcasting WLANs', () => {
    // Unwired: AP1 has not joined WLC1, so zero WLANs are broadcast
    const { cli, laptop, run } = setup()
    expect(cli.lab.network.apJoinedWlc).toBe(false)
    expect(scanWifiNetworks(cli.lab)).toHaveLength(0)
    expect(connectLaptopWifi(cli.lab, 'Lab-WiFi').ok).toBe(false)
    expect(run(laptop, 'ipconfig')).toContain('Media disconnected')
    expect(run(laptop, 'ping 192.168.1.1')).toContain('General failure')
    expect(run(laptop, 'ping localhost')).toContain('time<1ms')

    // Wire WLC1 + AP1 into the Switch on VLAN 1 -> CAPWAP join succeeds
    cli.setLinks([
      { console: false, ends: ['wlc-g1', 'sw-fa0-6'] },
      { console: false, ends: ['ap-eth0', 'sw-fa0-7'] },
    ])
    expect(cli.lab.network.wlcConnected).toBe(true)
    expect(cli.lab.network.apConnected).toBe(true)
    expect(cli.lab.network.apJoinedWlc).toBe(true)

    const nets = scanWifiNetworks(cli.lab)
    expect(nets).toHaveLength(1)
    expect(nets[0].ssid).toBe('Lab-WiFi')
    expect(nets[0].security).toBe('Open')
    expect(nets[0].connected).toBe(false)

    // Connects with no password when Open
    expect(connectLaptopWifi(cli.lab, 'Lab-WiFi').ok).toBe(true)
    cli.notifyWirelessChanged()
    expect(cli.lab.network.laptopConnected).toBe(true)

    // Unplugging WLC1 breaks CAPWAP join and drops the laptop
    cli.setLinks([{ console: false, ends: ['ap-eth0', 'sw-fa0-7'] }])
    expect(cli.lab.network.apJoinedWlc).toBe(false)
    expect(cli.lab.network.laptopConnected).toBe(false)
    expect(scanWifiNetworks(cli.lab)).toHaveLength(0)

    // Direct cable AP1 <-> WLC1 also allows CAPWAP join
    cli.setLinks([{ console: false, ends: ['ap-eth0', 'wlc-g2'] }])
    expect(cli.lab.network.apJoinedWlc).toBe(true)
    expect(scanWifiNetworks(cli.lab)).toHaveLength(1)
  })

  it('routes laptop traffic through AP1 -> Switch -> Router to LAN, WLC, ISP, and internet', () => {
    const { cli, pc, laptop, run } = setup(
      FULL_LAN,
      'sw',
      'en', 'conf t', 'int vlan 1', 'ip address 192.168.1.2 255.255.255.0', 'no shut', 'end',
    )
    expect(canReachWlc(cli.lab, 'pc')).toBe(true)
    expect(canReachWlc(cli.lab, 'laptop')).toBe(false)

    expect(run(laptop, 'netsh wlan connect name=Lab-WiFi')).toContain('completed successfully')
    expect(cli.lab.network.laptopConnected).toBe(true)
    expect(canReachWlc(cli.lab, 'laptop')).toBe(true)

    expect(run(laptop, 'ipconfig')).toMatch(/^   IPv4 Address[ .]+: 192\.168\.1\.20$/m)
    expect(run(laptop, 'ipconfig /all')).toContain('Wi-Fi 6E Wireless Adapter')
    expect(run(laptop, 'hostname')).toContain('LAPTOP1')

    // Reach AP1, WLC1, Switch SVI, PC1, Router GW, ISP, Internet
    expect(run(laptop, 'ping ap1')).toContain('Reply from 192.168.1.6')
    expect(run(laptop, 'ping wlc1')).toContain('Reply from 192.168.1.5')
    expect(run(laptop, 'ping 192.168.1.2')).toContain('Reply from 192.168.1.2')
    expect(run(laptop, 'ping pc1')).toContain('Reply from 192.168.1.10')
    expect(run(pc, 'ping laptop1')).toContain('Reply from 192.168.1.20')
    expect(run(pc, 'ping wlc1')).toContain('Reply from 192.168.1.5')
    expect(run(pc, 'ping ap1')).toContain('Reply from 192.168.1.6')
    expect(run(laptop, 'ping 192.168.1.1')).toContain('(0% loss)')
    expect(run(laptop, 'ping 203.0.113.1')).toContain('TTL=254')
    expect(run(laptop, 'ping -n 2 8.8.8.8')).toContain('Sent = 2, Received = 2')
    expect(run(laptop, 'tracert 8.8.8.8')).toMatch(/1 .*192\.168\.1\.1\n +2 .*203\.0\.113\.1\n +3 .*8\.8\.8\.8\n\nTrace complete/)

    // Putting AP1's switch port (Fa0/7) on VLAN 20 isolates AP1 from WLC1 (VLAN 1) -> drops CAPWAP
    for (const c of ['conf t', 'vlan 20', 'exit', 'int fa0/7', 'switchport access vlan 20', 'end']) cli.execute(c)
    expect(cli.lab.network.apJoinedWlc).toBe(false)
    expect(cli.lab.network.laptopConnected).toBe(false)
  })

  it('supports multiple WLANs, WPA2 passphrase enforcement, and AP radio toggle', () => {
    const { cli, laptop, run } = setup(FULL_LAN)
    expect(createWlcWlan(cli.lab, { profileName: 'Guest', ssid: 'Guest-WiFi', security: 'WPA2-Personal', passphrase: 'GuestKey1' }).ok).toBe(true)
    cli.notifyWirelessChanged()
    expect(scanWifiNetworks(cli.lab).map((n) => n.ssid)).toEqual(['Lab-WiFi', 'Guest-WiFi'])

    // Reject wrong password, accept right password
    expect(connectLaptopWifi(cli.lab, 'Guest-WiFi', 'wrong').ok).toBe(false)
    expect(connectLaptopWifi(cli.lab, 'Guest-WiFi', 'GuestKey1').ok).toBe(true)
    cli.notifyWirelessChanged()
    expect(cli.lab.network.laptopConnected).toBe(true)
    expect(run(laptop, 'netsh wlan show interfaces')).toContain('Guest-WiFi')

    // Changing WLAN security on WLC drops active client
    updateWlcWlan(cli.lab, 2, { passphrase: 'NewKey2' })
    cli.notifyWirelessChanged()
    expect(cli.lab.network.laptopConnected).toBe(false)
    expect(connectLaptopWifi(cli.lab, 'Guest-WiFi', 'NewKey2').ok).toBe(true)
    cli.notifyWirelessChanged()

    // Disabling AP radio drops client and hides SSIDs
    setApRadio(cli.lab, false)
    cli.notifyWirelessChanged()
    expect(cli.lab.network.laptopConnected).toBe(false)
    expect(scanWifiNetworks(cli.lab)).toHaveLength(0)

    setApRadio(cli.lab, true)
    deleteWlcWlan(cli.lab, 2)
    cli.notifyWirelessChanged()
    expect(scanWifiNetworks(cli.lab).map((n) => n.ssid)).toEqual(['Lab-WiFi'])
  })

  it('configures WLANs, AP radio, and checks status via WLC serial console CLI', () => {
    const { cli, laptop, run } = setup(FULL_LAN, 'wlc')
    expect(cli.prompt).toBe('(WLC1) >')

    cli.lines.length = 0
    cli.execute('show sysinfo')
    expect(cli.lines.join('\n')).toContain('NLW-2500')
    expect(cli.lines.join('\n')).toContain('Number of Joined APs............................. 1')

    cli.lines.length = 0
    cli.execute('show ap summary')
    expect(cli.lines.join('\n')).toContain('AP1')
    expect(cli.lines.join('\n')).toContain('Joined')

    cli.execute('config sysname CORP-WLC')
    expect(cli.prompt).toBe('(CORP-WLC) >')

    cli.execute('config wlan create 2 Corp Corp-5G')
    cli.execute('config wlan security wpa akm psk set-key ascii SecretKey99 2')
    cli.lines.length = 0
    cli.execute('show wlan summary')
    const wlanOut = cli.lines.join('\n')
    expect(wlanOut).toContain('Corp-5G')
    expect(wlanOut).toContain('WPA2(PSK)')

    expect(run(laptop, 'netsh wlan connect Corp-5G wrong')).toContain('Incorrect network security key')
    expect(run(laptop, 'netsh wlan connect Corp-5G SecretKey99')).toContain('completed successfully')

    cli.lines.length = 0
    cli.execute('show client summary')
    expect(cli.lines.join('\n')).toContain('192.168.1.20')
    expect(cli.lines.join('\n')).toContain('Corp-5G')

    cli.lines.length = 0
    cli.execute('ping 192.168.1.1')
    expect(cli.lines.join('\n')).toContain('Receive count=3')
  })

  it('shows WLC1 and AP1 in Switch CDP neighbors and MAC table, and Laptop in Router ARP', () => {
    const { cli } = setup(FULL_LAN, 'sw', 'en')
    cli.lines.length = 0
    cli.execute('show cdp neighbors')
    const cdp = cli.lines.join('\n')
    expect(cdp).toContain('WLC1')
    expect(cdp).toContain('AP1')
    expect(cdp).toContain('Router')

    cli.lines.length = 0
    cli.execute('show mac address-table')
    const mac = cli.lines.join('\n')
    expect(mac).toContain(cli.lab.wireless.wlc.dottedMac)
    expect(mac).toContain(cli.lab.wireless.ap.dottedMac)

    // Switch console over to router and verify ARP + ping
    const rtr = setup(FULL_LAN, 'rtr', 'en')
    connectLaptopWifi(rtr.cli.lab, 'Lab-WiFi')
    rtr.cli.notifyWirelessChanged()
    rtr.cli.lines.length = 0
    rtr.cli.execute('show arp')
    const arp = rtr.cli.lines.join('\n')
    expect(arp).toContain('192.168.1.5')
    expect(arp).toContain('192.168.1.6')
    expect(arp).toContain('192.168.1.20')

    rtr.cli.lines.length = 0
    rtr.cli.execute('ping 192.168.1.20')
    expect(rtr.cli.lines.join('\n')).toContain('100 percent (5/5)')
  })

  it('handles netsh wlan radio toggles and independent laptop serial console to WLC', () => {
    const pcCli = new CliSession()
    presetRouters(pcCli.lab)
    const lapCli = new CliSession(pcCli.lab, 'laptop')
    pcCli.linkPeer(lapCli)

    pcCli.setLinks([
      ...FULL_LAN,
      { console: true, ends: ['pc-usb', 'sw-con'] },
      { console: true, ends: ['laptop-usb', 'wlc-con'] },
    ])

    expect(pcCli.prompt).toBe('Switch>')
    expect(lapCli.prompt).toBe('(WLC1) >')

    const lapCmd = new CmdSession(pcCli.lab, 'laptop')
    lapCmd.onNetwork = () => pcCli.notifyWirelessChanged()
    lapCmd.execute('netsh wlan connect Lab-WiFi')
    expect(pcCli.lab.network.laptopConnected).toBe(true)

    setLaptopRadio(pcCli.lab, false)
    pcCli.notifyWirelessChanged()
    expect(pcCli.lab.network.laptopConnected).toBe(false)

    setLaptopRadio(pcCli.lab, true)
    disconnectLaptopWifi(pcCli.lab)
    pcCli.notifyWirelessChanged()
    expect(pcCli.lab.wireless.laptop.radioOn).toBe(true)
  })
})
