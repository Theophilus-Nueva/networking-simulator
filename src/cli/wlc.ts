import { hostInfo, pingFromWlc } from '../network/reach'
import { findPort, isPortLinkUp } from '../network/topology'
import { emitTraffic } from '../network/traffic'
import type { Lab } from '../network/types'
import { activeLaptopAssociation, createWlcWlan, deleteWlcWlan, findWlan, setApRadio, updateWlcWlan } from '../network/wireless'
import { isValidIPv4, matchAbbrev } from './utils'

export function wlcPrompt(lab: Lab, wlcId = 'wlc'): string {
  const wlc = lab.wireless.wlcs[wlcId] ?? lab.wireless.wlc
  return `(${wlc.hostname}) >`
}

export function wlcBanner(lab: Lab, wlcId = 'wlc'): string {
  const wlc = lab.wireless.wlcs[wlcId] ?? lab.wireless.wlc
  return [
    `Cisco Wireless LAN Controller (${wlc.model})`,
    `Management IP: ${wlc.mgmtIp}/${wlc.mgmtMask}  |  Type "help" or "?" for commands.`,
  ].join('\n')
}

export function wlcHelp(): string {
  return [
    'Cisco WLC Commands:',
    '  show sysinfo                                     Display controller system information',
    '  show wlan summary                                List configured WLANs',
    '  show ap summary                                  List CAPWAP-joined access points',
    '  show client summary                              List associated wireless clients',
    '  config sysname <name>                            Change controller hostname',
    '  config wlan create <id> <profile> <ssid>         Create a new WLAN',
    '  config wlan enable|disable <id>                  Enable or disable a WLAN',
    '  config wlan security open <id>                   Set WLAN to Open (no password)',
    '  config wlan security wpa akm psk set-key ascii <key> <id>',
    '                                                   Set WPA2-Personal passphrase',
    '  config wlan password <id> <key>                  Shortcut to set WPA2 passphrase',
    '  config wlan vlan <id> <vlan-id>                  Assign WLAN to a VLAN',
    '  config wlan delete <id>                          Delete a WLAN',
    '  config ap enable|disable [ap-name]               Enable or disable joined AP radio',
    '  ping <ip-address>                                Send ICMP echo requests',
    '  help | ?                                         Show this help message',
  ].join('\n')
}

export function wlcComplete(value: string): string {
  const parts = value.split(/\s+/)
  const last = parts[parts.length - 1]
  if (!last) return value
  const first = parts[0].toLowerCase()
  let pool: string[] = []
  if (parts.length === 1) pool = ['show', 'config', 'ping', 'help', 'clear']
  else if (first === 'show') pool = ['sysinfo', 'wlan', 'ap', 'client']
  else if (first === 'config') {
    if (parts.length === 2) pool = ['sysname', 'wlan', 'ap']
    else if (parts[1].toLowerCase() === 'wlan') pool = ['create', 'enable', 'disable', 'security', 'password', 'vlan', 'delete']
    else if (parts[1].toLowerCase() === 'ap') pool = ['enable', 'disable']
  }
  const hit = matchAbbrev(last, pool)
  if (!hit || hit === '__AMBIGUOUS__') return value
  parts[parts.length - 1] = hit
  return `${parts.join(' ')} `
}

export function runWlcCommand(lab: Lab, rawCmd: string, wlcId = 'wlc'): string {
  const trimmed = rawCmd.trim()
  if (!trimmed) return ''
  if (trimmed === '?' || trimmed.toLowerCase() === 'help') return wlcHelp()

  const tokens = trimmed.split(/\s+/)
  const verb = matchAbbrev(tokens[0], ['show', 'config', 'ping', 'help', 'clear'])
  if (verb === '__AMBIGUOUS__') return `Ambiguous command: "${trimmed}"`
  if (!verb) return `Incorrect usage. Type "help" for available WLC commands.`

  if (verb === 'help') return wlcHelp()
  if (verb === 'clear') return ''

  const wlc = lab.wireless.wlcs[wlcId]
  if (!wlc) return ''

  const joinedAps = Object.entries(lab.network.apJoinedWlcId)
    .filter(([, owner]) => owner === wlcId)
    .map(([apId]) => ({ apId, ap: lab.wireless.aps[apId] }))
    .filter((item) => !!item.ap)

  const associatedClients = Object.keys(lab.wireless.laptops)
    .map((lapId) => ({ lapId, assoc: activeLaptopAssociation(lab, lapId), state: lab.wireless.laptops[lapId] }))
    .filter((item): item is { lapId: string; assoc: NonNullable<ReturnType<typeof activeLaptopAssociation>>; state: typeof item.state } =>
      !!item.assoc && item.assoc.wlcId === wlcId,
    )

  if (verb === 'show') {
    const sub = matchAbbrev(tokens[1], ['sysinfo', 'wlan', 'ap', 'client'])
    if (!sub || sub === '__AMBIGUOUS__') return 'Usage: show <sysinfo | wlan summary | ap summary | client summary>'

    if (sub === 'sysinfo') {
      return [
        `Manufacturer's Name.............................. Cisco Systems Inc.`,
        `Product Name..................................... Cisco Controller`,
        `Product Model.................................... ${wlc.model}`,
        `System Name...................................... ${wlc.hostname}`,
        `Management IP Address............................ ${wlc.mgmtIp}`,
        `Management Netmask............................... ${wlc.mgmtMask}`,
        `Management Default Router........................ ${wlc.mgmtGateway}`,
        `Burned-in MAC Address............................ ${wlc.mac}`,
        `Number of Active Clients......................... ${associatedClients.length}`,
        `Number of Joined APs............................. ${joinedAps.length}`,
        `Configured WLANs................................. ${wlc.wlans.length}`,
      ].join('\n')
    }

    if (sub === 'wlan') {
      const rows = [
        `Number of WLANs.................................. ${wlc.wlans.length}`,
        '',
        'WLAN ID  Profile Name       SSID               Status    VLAN  Security',
        '-------  -----------------  -----------------  --------  ----  --------------------',
      ]
      for (const w of wlc.wlans) {
        const sec = w.security === 'Open'
          ? 'Open'
          : (w.passphrase ? 'WPA2(PSK)' : 'WPA2(No Key)')
        rows.push(
          String(w.id).padEnd(9)
          + w.profileName.slice(0, 17).padEnd(19)
          + w.ssid.slice(0, 17).padEnd(19)
          + (w.enabled ? 'Enabled' : 'Disabled').padEnd(10)
          + String(w.vlan).padEnd(6)
          + sec,
        )
      }
      return rows.join('\n')
    }

    if (sub === 'ap') {
      if (!joinedAps.length) {
        return [
          'Number of APs.................................... 0',
          '',
          'No CAPWAP access points are currently joined.',
          `(Connect ${wlc.hostname} and an AP to the Switch on a shared VLAN, or wire an AP directly.)`,
        ].join('\n')
      }
      const rows = [
        `Number of APs.................................... ${joinedAps.length}`,
        '',
        'AP Name          Model          Ethernet MAC       IP Address       Radio    Status    Uplink',
        '---------------  -------------  -----------------  ---------------  -------  --------  ------------',
      ]
      for (const { apId, ap } of joinedAps) {
        const apEth = findPort(lab, apId, 'Eth0')
        const uplink = apEth?.peer && isPortLinkUp(lab, apEth)
          ? `${apEth.peer.deviceId.toUpperCase()} ${apEth.peer.portName}`
          : 'Unknown'
        rows.push(
          ap.name.padEnd(17)
          + ap.model.padEnd(15)
          + ap.mac.padEnd(19)
          + ap.ip.padEnd(17)
          + (ap.radioEnabled ? 'Enabled' : 'Down').padEnd(9)
          + 'Joined'.padEnd(10)
          + uplink,
        )
      }
      return rows.join('\n')
    }

    if (sub === 'client') {
      if (!associatedClients.length) {
        return 'Number of Clients................................ 0\n\nNo wireless clients currently associated.'
      }
      const rows = [
        `Number of Clients................................ ${associatedClients.length}`,
        '',
        'MAC Address        AP Name   IP Address       WLAN SSID         RSSI     Status',
        '-----------------  --------  ---------------  ----------------  -------  ----------',
      ]
      for (const { lapId, assoc, state } of associatedClients) {
        const h = hostInfo(lab, lapId)
        rows.push(
          `${h.mac.padEnd(19)}${assoc.ap.name.padEnd(10)}${h.ip.padEnd(17)}${assoc.wlan.ssid.slice(0, 16).padEnd(18)}${`${state.rssi ?? -42} dBm`.padEnd(9)}Associated`,
        )
      }
      return rows.join('\n')
    }
  }

  if (verb === 'config') {
    const sub = matchAbbrev(tokens[1], ['sysname', 'wlan', 'ap'])
    if (!sub || sub === '__AMBIGUOUS__') return 'Usage: config <sysname | wlan | ap> ...'

    if (sub === 'sysname') {
      if (!tokens[2]) return 'Usage: config sysname <name>'
      wlc.hostname = tokens[2].slice(0, 20)
      return ''
    }

    if (sub === 'ap') {
      const act = matchAbbrev(tokens[2], ['enable', 'disable'])
      if (!act || act === '__AMBIGUOUS__') return 'Usage: config ap <enable|disable> [ap-name]'
      const targetName = tokens[3]?.toLowerCase()
      const targets = targetName
        ? joinedAps.filter((a) => a.ap.name.toLowerCase() === targetName || a.apId.toLowerCase() === targetName)
        : (joinedAps.length ? joinedAps : [{ apId: 'ap', ap: lab.wireless.ap }])
      if (!targets.length) return `Error: Access Point "${tokens[3]}" is not joined to ${wlc.hostname}.`
      for (const t of targets) setApRadio(lab, act === 'enable', t.apId)
      return `${targets.map((t) => t.ap.name).join(', ')} radio ${act === 'enable' ? 'enabled' : 'disabled'}.`
    }

    if (sub === 'wlan') {
      const action = matchAbbrev(tokens[2], ['create', 'enable', 'disable', 'security', 'password', 'vlan', 'delete'])
      if (!action || action === '__AMBIGUOUS__') {
        return 'Usage: config wlan <create|enable|disable|security|password|vlan|delete> ...'
      }

      if (action === 'create') {
        const id = Number(tokens[3])
        const profileName = tokens[4]
        const ssid = tokens.slice(5).join(' ').trim() || profileName
        if (!tokens[3] || !profileName) return 'Usage: config wlan create <wlan-id> <profile-name> [ssid]'
        const res = createWlcWlan(lab, { id, profileName, ssid }, wlcId)
        return res.ok ? `Created WLAN ${res.wlan.id} ("${res.wlan.ssid}").` : `Error: ${res.error}`
      }

      if (action === 'enable' || action === 'disable') {
        const id = Number(tokens[3])
        if (!findWlan(lab, id, wlcId)) return `Error: WLAN ID ${tokens[3] ?? ''} does not exist.`
        updateWlcWlan(lab, id, { enabled: action === 'enable' }, wlcId)
        return `WLAN ${id} ${action === 'enable' ? 'enabled' : 'disabled'}.`
      }

      if (action === 'delete') {
        const id = Number(tokens[3])
        if (!deleteWlcWlan(lab, id, wlcId)) return `Error: WLAN ID ${tokens[3] ?? ''} does not exist.`
        return `Deleted WLAN ${id}.`
      }

      if (action === 'vlan') {
        const id = Number(tokens[3])
        const vlan = Number(tokens[4])
        if (!findWlan(lab, id, wlcId)) return `Error: WLAN ID ${tokens[3] ?? ''} does not exist.`
        if (!Number.isInteger(vlan) || vlan < 1 || vlan > 4094) return 'Error: VLAN ID must be 1-4094.'
        updateWlcWlan(lab, id, { vlan }, wlcId)
        return `WLAN ${id} mapped to VLAN ${vlan}.`
      }

      if (action === 'password') {
        const id = Number(tokens[3])
        const key = tokens.slice(4).join(' ').trim()
        if (!findWlan(lab, id, wlcId)) return `Error: WLAN ID ${tokens[3] ?? ''} does not exist.`
        if (!key) return 'Usage: config wlan password <wlan-id> <passphrase>'
        updateWlcWlan(lab, id, { security: 'WPA2-Personal', passphrase: key }, wlcId)
        return `WLAN ${id} security set to WPA2-Personal.`
      }

      if (action === 'security') {
        const secType = tokens[3]?.toLowerCase()
        if (secType === 'open') {
          const id = Number(tokens[4])
          if (!findWlan(lab, id, wlcId)) return `Error: WLAN ID ${tokens[4] ?? ''} does not exist.`
          updateWlcWlan(lab, id, { security: 'Open', passphrase: '' }, wlcId)
          return `WLAN ${id} security set to Open.`
        }
        if (secType === 'wpa') {
          const asciiIdx = tokens.findIndex((t) => t.toLowerCase() === 'ascii')
          if (asciiIdx !== -1 && tokens.length >= asciiIdx + 3) {
            const id = Number(tokens[tokens.length - 1])
            const key = tokens.slice(asciiIdx + 1, -1).join(' ').trim()
            if (!findWlan(lab, id, wlcId)) return `Error: WLAN ID ${tokens[tokens.length - 1]} does not exist.`
            if (!key) return 'Error: Passphrase cannot be empty.'
            updateWlcWlan(lab, id, { security: 'WPA2-Personal', passphrase: key }, wlcId)
            return `WLAN ${id} WPA2-Personal PSK updated.`
          }
          return 'Usage: config wlan security wpa akm psk set-key ascii <passphrase> <wlan-id>'
        }
        return 'Usage: config wlan security <open <id> | wpa akm psk set-key ascii <key> <id>>'
      }
    }
  }

  if (verb === 'ping') {
    const target = tokens[1]
    if (!target || !isValidIPv4(target)) return 'Usage: ping <ip-address>'
    const echo = pingFromWlc(lab, target, wlcId)
    const ok = echo.kind === 'reply'
    for (let i = 0; i < 3; i++) {
      emitTraffic({ kind: ok ? 'icmp-req' : 'icmp-fail', fromDeviceId: wlcId, targetIp: target, roundTrip: ok, delay: i * 0.22 })
    }
    return [
      `Send count=3, Receive count=${ok ? 3 : 0} from ${target}`,
      ok ? `Round-trip min/avg/max = ${Math.max(1, echo.ms)}/${Math.max(1, echo.ms)}/${Math.max(2, echo.ms + 1)} ms` : 'Request timed out.',
    ].join('\n')
  }

  return 'Incorrect usage. Type "help" for available WLC commands.'
}
