import type { ApConfig, Lab, WifiSecurity, WlcConfig, WlcWlan } from './types'

export const AP_WIFI_BSSID_PREFIX = '00:1E:F7:2A:90:'
export const DEFAULT_RSSI = -42

export interface WifiNetworkInfo {
  wlcId: string
  apId: string
  apName: string
  wlanId: number
  profileName: string
  ssid: string
  bssid: string
  band: WlcWlan['band']
  channel: number
  security: WifiSecurity
  vlan: number
  rssi: number
  signalPct: number
  connected: boolean
}

export interface LaptopAssociation {
  wlan: WlcWlan
  wlcId: string
  wlc: WlcConfig
  apId: string
  ap: ApConfig
}

export function rssiToPercent(rssi: number): number {
  return Math.max(0, Math.min(100, Math.round(((rssi + 90) / 55) * 100)))
}

export function findWlan(lab: Lab, id: number, wlcId = 'wlc'): WlcWlan | undefined {
  return lab.wireless.wlcs[wlcId]?.wlans.find((w) => w.id === id)
}

function broadcastingPairs(lab: Lab): { apId: string; ap: ApConfig; wlcId: string; wlc: WlcConfig }[] {
  const out: { apId: string; ap: ApConfig; wlcId: string; wlc: WlcConfig }[] = []
  for (const [apId, wlcId] of Object.entries(lab.network.apJoinedWlcId)) {
    if (!wlcId) continue
    const ap = lab.wireless.aps[apId]
    const wlc = lab.wireless.wlcs[wlcId]
    if (!ap || !ap.radioEnabled || !wlc) continue
    out.push({ apId, ap, wlcId, wlc })
  }
  return out
}

export function activeLaptopAssociation(lab: Lab, laptopId = 'laptop'): LaptopAssociation | undefined {
  const laptop = lab.wireless.laptops[laptopId]
  if (!laptop || !laptop.radioOn || laptop.connectedWlanId === null || !laptop.connectedSsid) return undefined
  for (const { apId, ap, wlcId, wlc } of broadcastingPairs(lab)) {
    const wlan = wlc.wlans.find((w) => w.id === laptop.connectedWlanId && w.enabled && w.ssid === laptop.connectedSsid)
    if (wlan) return { wlan, wlcId, wlc, apId, ap }
  }
  return undefined
}

export function activeLaptopWlan(lab: Lab, laptopId = 'laptop'): WlcWlan | undefined {
  return activeLaptopAssociation(lab, laptopId)?.wlan
}

/** Returns all WLANs currently broadcast by any CAPWAP-joined AP. */
export function scanWifiNetworks(lab: Lab, laptopId = 'laptop'): WifiNetworkInfo[] {
  const laptop = lab.wireless.laptops[laptopId]
  if (!laptop || !laptop.radioOn) return []
  const seen = new Set<string>()
  const out: WifiNetworkInfo[] = []
  for (const { apId, ap, wlcId, wlc } of broadcastingPairs(lab)) {
    for (const w of wlc.wlans) {
      if (!w.enabled) continue
      const key = `${wlcId}|${w.id}|${w.ssid}`
      if (seen.has(key)) continue
      seen.add(key)
      const connected = laptop.connectedWlanId === w.id && laptop.connectedSsid === w.ssid
      const rssi = connected && laptop.rssi !== null ? laptop.rssi : DEFAULT_RSSI
      out.push({
        wlcId,
        apId,
        apName: ap.name,
        wlanId: w.id,
        profileName: w.profileName,
        ssid: w.ssid,
        bssid: `${AP_WIFI_BSSID_PREFIX}${w.id.toString(16).padStart(2, '0').toUpperCase()}`,
        band: w.band,
        channel: w.channel,
        security: w.security,
        vlan: w.vlan,
        rssi,
        signalPct: rssiToPercent(rssi),
        connected,
      })
    }
  }
  return out
}

export function connectLaptopWifi(
  lab: Lab,
  ssid: string,
  passphrase = '',
  laptopId = 'laptop',
): { ok: true; wlan: WlcWlan } | { ok: false; error: string } {
  const laptop = lab.wireless.laptops[laptopId]
  if (!laptop) return { ok: false, error: 'Laptop wireless adapter not found.' }
  if (!laptop.radioOn) return { ok: false, error: 'Wi-Fi radio is turned off on the laptop.' }
  const pairs = broadcastingPairs(lab)
  if (!pairs.length) {
    return { ok: false, error: 'No access point is broadcasting (wire an AP and WLC to the Switch).' }
  }
  for (const { wlc } of pairs) {
    const wlan = wlc.wlans.find((w) => w.enabled && w.ssid === ssid)
    if (!wlan) continue
    if (wlan.security === 'WPA2-Personal') {
      if (!wlan.passphrase) return { ok: false, error: `WLAN "${wlan.ssid}" WPA2 passphrase has not been set on ${wlc.hostname}.` }
      if (passphrase !== wlan.passphrase) return { ok: false, error: 'Incorrect network security key.' }
    }
    laptop.connectedSsid = wlan.ssid
    laptop.connectedWlanId = wlan.id
    laptop.rssi = DEFAULT_RSSI
    return { ok: true, wlan }
  }
  return { ok: false, error: `Network "${ssid}" is not in range.` }
}

export function disconnectLaptopWifi(lab: Lab, laptopId = 'laptop') {
  const laptop = lab.wireless.laptops[laptopId]
  if (!laptop) return
  laptop.connectedSsid = null
  laptop.connectedWlanId = null
  laptop.rssi = null
}

export function setLaptopRadio(lab: Lab, on: boolean, laptopId = 'laptop') {
  const laptop = lab.wireless.laptops[laptopId]
  if (!laptop) return
  laptop.radioOn = on
  if (!on) disconnectLaptopWifi(lab, laptopId)
}

export function createWlcWlan(
  lab: Lab,
  opts: { id?: number; profileName: string; ssid: string; security?: WifiSecurity; passphrase?: string; vlan?: number; channel?: number },
  wlcId = 'wlc',
): { ok: true; wlan: WlcWlan } | { ok: false; error: string } {
  const wlc = lab.wireless.wlcs[wlcId]
  if (!wlc) return { ok: false, error: `Controller ${wlcId} not found.` }
  const wlans = wlc.wlans
  const ssid = opts.ssid.trim().slice(0, 32)
  const profileName = (opts.profileName || ssid).trim().slice(0, 32)
  if (!ssid) return { ok: false, error: 'SSID cannot be empty.' }
  const id = opts.id ?? (wlans.reduce((m, w) => Math.max(m, w.id), 0) + 1)
  if (!Number.isInteger(id) || id < 1 || id > 16) return { ok: false, error: 'WLAN ID must be between 1 and 16.' }
  if (wlans.some((w) => w.id === id)) return { ok: false, error: `WLAN ID ${id} already exists.` }
  if (wlans.some((w) => w.ssid === ssid)) return { ok: false, error: `SSID "${ssid}" already exists.` }
  const security = opts.security ?? 'Open'
  const passphrase = security === 'Open' ? '' : (opts.passphrase ?? '')
  const channel = opts.channel ?? 36
  const wlan: WlcWlan = {
    id,
    profileName,
    ssid,
    enabled: true,
    security,
    passphrase,
    vlan: opts.vlan ?? 1,
    band: channel <= 14 ? '2.4 GHz' : '5 GHz',
    channel,
  }
  wlans.push(wlan)
  wlans.sort((a, b) => a.id - b.id)
  return { ok: true, wlan }
}

export function updateWlcWlan(
  lab: Lab,
  id: number,
  patch: Partial<Omit<WlcWlan, 'id'>>,
  wlcId = 'wlc',
): boolean {
  const wlan = findWlan(lab, id, wlcId)
  if (!wlan) return false
  const prevSsid = wlan.ssid
  const prevSec = wlan.security
  const prevPass = wlan.passphrase
  const prevVlan = wlan.vlan

  if (patch.profileName !== undefined && patch.profileName.trim()) wlan.profileName = patch.profileName.trim().slice(0, 32)
  if (patch.ssid !== undefined && patch.ssid.trim()) wlan.ssid = patch.ssid.trim().slice(0, 32)
  if (patch.enabled !== undefined) wlan.enabled = patch.enabled
  if (patch.vlan !== undefined && Number.isInteger(patch.vlan) && patch.vlan >= 1 && patch.vlan <= 4094) wlan.vlan = patch.vlan
  if (patch.channel !== undefined) {
    wlan.channel = patch.channel
    if (patch.band === undefined) wlan.band = patch.channel <= 14 ? '2.4 GHz' : '5 GHz'
  }
  if (patch.band !== undefined) wlan.band = patch.band
  if (patch.security !== undefined) {
    wlan.security = patch.security
    if (patch.security === 'Open' && patch.passphrase === undefined) wlan.passphrase = ''
  }
  if (patch.passphrase !== undefined) wlan.passphrase = patch.passphrase

  const dropped =
    !wlan.enabled
    || wlan.ssid !== prevSsid
    || wlan.vlan !== prevVlan
    || (wlan.security === 'WPA2-Personal' && (prevSec !== 'WPA2-Personal' || wlan.passphrase !== prevPass))
  if (dropped) {
    for (const [lapId, laptop] of Object.entries(lab.wireless.laptops)) {
      if (laptop.connectedWlanId === id && (laptop.connectedSsid === prevSsid || laptop.connectedSsid === wlan.ssid)) {
        disconnectLaptopWifi(lab, lapId)
      }
    }
  }
  return true
}

export function deleteWlcWlan(lab: Lab, id: number, wlcId = 'wlc'): boolean {
  const wlc = lab.wireless.wlcs[wlcId]
  if (!wlc) return false
  const idx = wlc.wlans.findIndex((w) => w.id === id)
  if (idx === -1) return false
  const removed = wlc.wlans[idx]
  wlc.wlans.splice(idx, 1)
  for (const [lapId, laptop] of Object.entries(lab.wireless.laptops)) {
    if (laptop.connectedWlanId === id && laptop.connectedSsid === removed.ssid) disconnectLaptopWifi(lab, lapId)
  }
  return true
}

export function setApRadio(lab: Lab, enabled: boolean, apId = 'ap') {
  const ap = lab.wireless.aps[apId]
  if (!ap) return
  ap.radioEnabled = enabled
  if (!enabled) {
    for (const lapId of Object.keys(lab.wireless.laptops)) {
      if (!activeLaptopWlan(lab, lapId)) disconnectLaptopWifi(lab, lapId)
    }
  }
}
