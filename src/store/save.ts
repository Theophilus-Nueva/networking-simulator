import { createDeviceConfigs, createWirelessState } from '../network/lab'
import type { DeviceConfigs, DeviceKind, HostIpMode, HostIpSettings, WirelessState } from '../network/types'
import type { CableLengthKey } from '../physics/constants'
import type { DeviceLayout } from '../scene/devices'

const KEY = 'network-lab:v1'

export interface SavedCable { color: string; length?: CableLengthKey; ends: [string | null, string | null]; pos: number[] }
export interface SavedExtraDevice { id: string; kind: DeviceKind; index: number }
/** A host's chosen addressing: static settings, or DHCP (the lease itself is re-acquired on load). */
export interface SavedHostIp { ipMode: HostIpMode; staticConfig: HostIpSettings }
export interface SavedLab {
  configs: DeviceConfigs
  cables: SavedCable[]
  wireless?: WirelessState
  layout?: DeviceLayout
  devices?: SavedExtraDevice[]
  extraDevices?: SavedExtraDevice[]
  hostIp?: Record<string, SavedHostIp>
}

function validHostIp(entry: unknown): entry is SavedHostIp {
  if (!entry || typeof entry !== 'object') return false
  const e = entry as Record<string, unknown>
  const c = e.staticConfig as Record<string, unknown> | undefined
  return (
    (e.ipMode === 'static' || e.ipMode === 'dhcp')
    && !!c && typeof c === 'object'
    && ['ip', 'mask', 'gateway', 'dns'].every((k) => typeof c[k] === 'string')
  )
}

const VALID_KINDS: DeviceKind[] = ['pc', 'laptop', 'switch', 'router', 'hub', 'wlc', 'ap']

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

/** Gives configs saved before a field existed (SSH settings, `login local`) its default value. */
function backfillCliConfig(tpl: DeviceConfigs[string], cfg: DeviceConfigs[string]) {
  const rec = cfg as unknown as Record<string, unknown>
  for (const [key, value] of Object.entries(tpl)) if (rec[key] === undefined) rec[key] = structuredClone(value)
  // Saves from before the generic rebrand carry vendor model names: always show the generic hardware.
  rec.model = tpl.model
  rec.iosVersion = tpl.iosVersion
  rec.iosImage = tpl.iosImage
  if (typeof rec.serial === 'string') rec.serial = rec.serial.replace(/^FOC/, 'NLS').replace(/^FTX/, 'NLR')
  for (const l of Object.values(cfg.lines ?? {})) if (l && typeof l.loginLocal !== 'boolean') l.loginLocal = false
  if (cfg.startupSnapshot && typeof cfg.startupSnapshot === 'object') backfillCliConfig(tpl, cfg.startupSnapshot)
}

function validCliConfig(tpl: DeviceConfigs[string], cfg: DeviceConfigs[string] | undefined): boolean {
  if (!cfg || typeof cfg !== 'object') return false
  backfillCliConfig(tpl, cfg)
  for (const name of Object.keys(tpl.ports)) if (!cfg.ports?.[name]) return false
  for (const [key, value] of Object.entries(tpl)) {
    const got = cfg[key as keyof typeof cfg]
    if (value !== null && typeof got !== typeof value) return false
  }
  return true
}

/** Moves a pre-rebrand wireless entry to the generic model name and the renamed MAC field. */
function migrateWirelessEntry(e: Record<string, unknown>, model: string) {
  e.model = model
  if (typeof e.dottedMac !== 'string' && typeof e.ciscoMac === 'string') e.dottedMac = e.ciscoMac
  delete e.ciscoMac
}

function validWlcEntry(entry: unknown): boolean {
  if (!entry || typeof entry !== 'object') return false
  const w = entry as Record<string, unknown>
  migrateWirelessEntry(w, 'NLW-2500')
  return typeof w.hostname === 'string' && typeof w.mgmtIp === 'string' && Array.isArray(w.wlans) && w.wlans.every(validWlan)
}

function validApEntry(entry: unknown): boolean {
  if (!entry || typeof entry !== 'object') return false
  const a = entry as Record<string, unknown>
  migrateWirelessEntry(a, 'NLA-270')
  return typeof a.name === 'string' && typeof a.radioEnabled === 'boolean'
}

function validLaptopEntry(entry: unknown): boolean {
  if (!entry || typeof entry !== 'object') return false
  const l = entry as Record<string, unknown>
  return (
    typeof l.radioOn === 'boolean'
    && (l.connectedSsid === null || typeof l.connectedSsid === 'string')
    && (l.connectedWlanId === null || typeof l.connectedWlanId === 'number')
    && (l.rssi === null || typeof l.rssi === 'number')
  )
}

/** Returns the saved lab, or null when there is none or it is malformed. */
export function loadLab(): SavedLab | null {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? 'null') as SavedLab | null
    if (!data || !Array.isArray(data.cables) || !data.configs) return null
    const base = createDeviceConfigs()
    const hasDevicesList = Array.isArray(data.devices)

    if (hasDevicesList) {
      data.devices = data.devices!.filter(
        (d) => d && typeof d.id === 'string' && VALID_KINDS.includes(d.kind) && Number.isInteger(d.index) && d.index >= 1,
      )
      for (const [id, cfg] of Object.entries(data.configs)) {
        const kind = cfg?.type === 'switch' || cfg?.type === 'router' ? cfg.type : null
        if (!kind || !validCliConfig(base[kind], cfg)) delete data.configs[id]
      }
    } else {
      for (const dev of ['switch', 'router'] as const) {
        if (!validCliConfig(base[dev], data.configs[dev])) return null
      }
    }

    if (data.hostIp && typeof data.hostIp === 'object') {
      for (const [id, entry] of Object.entries(data.hostIp)) if (!validHostIp(entry)) delete data.hostIp[id]
    } else {
      delete data.hostIp
    }

    if (Array.isArray(data.extraDevices)) {
      data.extraDevices = data.extraDevices.filter(
        (d) => d && typeof d.id === 'string' && VALID_KINDS.includes(d.kind) && Number.isInteger(d.index) && d.index >= 2,
      )
      for (const d of data.extraDevices) {
        if ((d.kind === 'switch' || d.kind === 'router') && !validCliConfig(base[d.kind], data.configs[d.id])) {
          delete data.configs[d.id]
        }
      }
    }

    if (data.wireless) {
      const w = data.wireless
      const fallback = createWirelessState()
      if (hasDevicesList) {
        if (!w.wlcs || typeof w.wlcs !== 'object') w.wlcs = {}
        for (const [id, entry] of Object.entries(w.wlcs)) {
          if (!validWlcEntry(entry)) delete w.wlcs[id]
        }
        if (!w.aps || typeof w.aps !== 'object') w.aps = {}
        for (const [id, entry] of Object.entries(w.aps)) {
          if (!validApEntry(entry)) delete w.aps[id]
        }
        if (!w.laptops || typeof w.laptops !== 'object') w.laptops = {}
        for (const [id, entry] of Object.entries(w.laptops)) {
          if (!validLaptopEntry(entry)) delete w.laptops[id]
        }
        w.wlc = validWlcEntry(w.wlc) ? w.wlc : (w.wlcs.wlc ?? Object.values(w.wlcs)[0] ?? fallback.wlc)
        w.ap = validApEntry(w.ap) ? w.ap : (w.aps.ap ?? Object.values(w.aps)[0] ?? fallback.ap)
        w.laptop = validLaptopEntry(w.laptop) ? w.laptop : (w.laptops.laptop ?? Object.values(w.laptops)[0] ?? fallback.laptop)
      } else {
        const okPrimary = validWlcEntry(w.wlc) && validApEntry(w.ap) && validLaptopEntry(w.laptop)
        if (!okPrimary) {
          data.wireless = fallback
        } else {
          if (!w.wlcs || typeof w.wlcs !== 'object') w.wlcs = { wlc: w.wlc }
          else w.wlcs.wlc = w.wlc
          if (!w.aps || typeof w.aps !== 'object') w.aps = { ap: w.ap }
          else w.aps.ap = w.ap
          if (!w.laptops || typeof w.laptops !== 'object') w.laptops = { laptop: w.laptop }
          else w.laptops.laptop = w.laptop
        }
      }
    }

    if (data.layout && typeof data.layout === 'object') {
      const clean: DeviceLayout = {}
      for (const [dev, p] of Object.entries(data.layout)) {
        if (p && Number.isFinite(p.x) && Number.isFinite(p.z) && Number.isFinite(p.rotY)) {
          clean[dev] = {
            x: p.x,
            z: p.z,
            rotY: p.rotY,
            ...(Number.isFinite(p.y) ? { y: p.y } : {}),
            ...(Number.isInteger(p.rackSlot) && p.rackSlot! >= 0 && p.rackSlot! < 6 ? { rackSlot: p.rackSlot } : {}),
          }
        }
      }
      data.layout = clean
    }
    return data
  } catch {
    return null
  }
}
