import { createDeviceConfigs, createWirelessState } from '../network/lab'
import type { DeviceConfigs, DeviceKind, WirelessState } from '../network/types'
import type { DeviceLayout } from '../scene/devices'

const KEY = 'network-lab:v1'

export interface SavedCable { color: string; ends: [string | null, string | null]; pos: number[] }
export interface SavedExtraDevice { id: string; kind: DeviceKind; index: number }
export interface SavedLab {
  configs: DeviceConfigs
  cables: SavedCable[]
  wireless?: WirelessState
  layout?: DeviceLayout
  extraDevices?: SavedExtraDevice[]
}

const VALID_KINDS: DeviceKind[] = ['pc', 'laptop', 'switch', 'router', 'wlc', 'ap']

export function saveLab(lab: SavedLab) {
  try {
    localStorage.setItem(KEY, JSON.stringify(lab))
  } catch {
    // Storage blocked or full: the lab still works, it just will not persist.
  }
}

export function clearSavedLab() {
  try {
    localStorage.removeItem(KEY)
  } catch { /* storage blocked */ }
}

function validWlan(wl: unknown): boolean {
  if (!wl || typeof wl !== 'object') return false
  const w = wl as Record<string, unknown>
  return (
    Number.isInteger(w.id)
    && typeof w.profileName === 'string'
    && typeof w.ssid === 'string'
    && typeof w.enabled === 'boolean'
    && (w.security === 'Open' || w.security === 'WPA2-Personal')
    && typeof w.passphrase === 'string'
    && typeof w.vlan === 'number'
    && (w.band === '2.4 GHz' || w.band === '5 GHz')
    && typeof w.channel === 'number'
  )
}

/** Returns the saved lab, or null when there is none or it is malformed. */
export function loadLab(): SavedLab | null {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? 'null') as SavedLab | null
    if (!data || !Array.isArray(data.cables) || !data.configs) return null
    const base = createDeviceConfigs()
    for (const dev of ['switch', 'router'] as const) {
      const cfg = data.configs[dev]
      if (!cfg) return null
      for (const name of Object.keys(base[dev].ports)) if (!cfg.ports?.[name]) return null
      for (const [key, value] of Object.entries(base[dev])) {
        const got = cfg[key as keyof typeof cfg]
        if (value !== null && typeof got !== typeof value) return null
      }
    }

    if (Array.isArray(data.extraDevices)) {
      data.extraDevices = data.extraDevices.filter(
        (d) => d && typeof d.id === 'string' && VALID_KINDS.includes(d.kind) && Number.isInteger(d.index) && d.index >= 2,
      )
      for (const d of data.extraDevices) {
        if (d.kind === 'switch' || d.kind === 'router') {
          const tpl = base[d.kind]
          const cfg = data.configs[d.id]
          if (!cfg || Object.keys(tpl.ports).some((p) => !cfg.ports?.[p])) {
            delete data.configs[d.id]
          }
        }
      }
    }

    if (data.wireless) {
      const w = data.wireless
      const okPrimary =
        w.wlc
        && typeof w.wlc.hostname === 'string'
        && typeof w.wlc.mgmtIp === 'string'
        && Array.isArray(w.wlc.wlans)
        && w.wlc.wlans.every(validWlan)
        && w.ap
        && typeof w.ap.name === 'string'
        && typeof w.ap.radioEnabled === 'boolean'
        && w.laptop
        && typeof w.laptop.radioOn === 'boolean'
        && (w.laptop.connectedSsid === null || typeof w.laptop.connectedSsid === 'string')
        && (w.laptop.connectedWlanId === null || typeof w.laptop.connectedWlanId === 'number')
        && (w.laptop.rssi === null || typeof w.laptop.rssi === 'number')
      if (!okPrimary) {
        data.wireless = createWirelessState()
      } else {
        if (!w.wlcs || typeof w.wlcs !== 'object') w.wlcs = { wlc: w.wlc }
        else w.wlcs.wlc = w.wlc
        if (!w.aps || typeof w.aps !== 'object') w.aps = { ap: w.ap }
        else w.aps.ap = w.ap
        if (!w.laptops || typeof w.laptops !== 'object') w.laptops = { laptop: w.laptop }
        else w.laptops.laptop = w.laptop
      }
    }

    if (data.layout && typeof data.layout === 'object') {
      const clean: DeviceLayout = {}
      for (const [dev, p] of Object.entries(data.layout)) {
        if (p && Number.isFinite(p.x) && Number.isFinite(p.z) && Number.isFinite(p.rotY)) {
          clean[dev] = { x: p.x, z: p.z, rotY: p.rotY }
        }
      }
      data.layout = clean
    }
    return data
  } catch {
    return null
  }
}
