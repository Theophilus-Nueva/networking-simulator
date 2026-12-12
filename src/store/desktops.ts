import { create } from 'zustand'
import type { DesktopAppId } from '../ui/windows-meta'

/** One app window on a PC/laptop desktop: restored rect (fractions of the workspace) and its flags. */
export interface WinState {
  rect: { l: number; t: number; w: number; h: number }
  maximized: boolean
  minimized: boolean
}

/** A device's desktop: its open windows and their stacking order (back to front). */
export interface DesktopState {
  wins: Partial<Record<DesktopAppId, WinState>>
  zOrder: DesktopAppId[]
  /** The Terminal app's open serial session (PuTTY-style), or none while its setup dialog shows. */
  serial?: SerialSession | null
}

/** A serial line opened by the Terminal app: which COM port and at what line settings. */
export interface SerialSession {
  port: string
  baud: number
}

const KEY = 'network-lab:desktops:v1'
const SAVE_DELAY_MS = 500
// Wi-Fi is now a page of Network settings, so an old saved Wi-Fi window is dropped.
const APP_IDS: DesktopAppId[] = ['terminal', 'cmd', 'browser', 'network']

export const EMPTY_DESKTOP: DesktopState = { wins: {}, zOrder: [] }

const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v)

/** Keeps only well-formed windows, so a stale or hand-edited save cannot break the desktop. */
function sanitize(raw: unknown): Record<string, DesktopState> {
  const out: Record<string, DesktopState> = {}
  if (!raw || typeof raw !== 'object') return out
  for (const [dev, d] of Object.entries(raw as Record<string, unknown>)) {
    if (!d || typeof d !== 'object') continue
    const wins: DesktopState['wins'] = {}
    const rawWins = (d as { wins?: unknown }).wins
    if (rawWins && typeof rawWins === 'object') {
      for (const id of APP_IDS) {
        const w = (rawWins as Record<string, unknown>)[id] as Partial<WinState> | undefined
        const r = w?.rect
        if (!w || !r || ![r.l, r.t, r.w, r.h].every(num)) continue
        wins[id] = { rect: { l: r.l, t: r.t, w: r.w, h: r.h }, maximized: !!w.maximized, minimized: !!w.minimized }
      }
    }
    const rawZ = (d as { zOrder?: unknown }).zOrder
    const zOrder = Array.isArray(rawZ) ? rawZ.filter((z): z is DesktopAppId => APP_IDS.includes(z) && !!wins[z as DesktopAppId]) : []
    for (const id of Object.keys(wins) as DesktopAppId[]) if (!zOrder.includes(id)) zOrder.unshift(id)
    const rs = (d as { serial?: Partial<SerialSession> | null }).serial
    const serial = rs && typeof rs.port === 'string' && num(rs.baud) && wins.terminal ? { port: rs.port, baud: rs.baud as number } : null
    out[dev] = { wins, zOrder, serial }
  }
  return out
}

function load(): Record<string, DesktopState> {
  try {
    if (typeof localStorage === 'undefined') return {}
    return sanitize(JSON.parse(localStorage.getItem(KEY) ?? 'null'))
  } catch {
    return {}
  }
}

/** Every PC/laptop desktop's windows, keyed by device id. Persisted separately from the lab save. */
export const useDesktops = create<{ byDevice: Record<string, DesktopState> }>(() => ({ byDevice: load() }))

/** Replaces one device's desktop with the result of `fn`. */
export function updateDesktop(dev: string, fn: (d: DesktopState) => DesktopState) {
  useDesktops.setState((s) => {
    const cur = s.byDevice[dev] ?? EMPTY_DESKTOP
    const next = fn(cur)
    return next === cur ? s : { byDevice: { ...s.byDevice, [dev]: next } }
  })
}

/** The window in front on a device's own desktop (topmost not minimized), or null for a bare desktop. */
export function focusedApp(dev: string): DesktopAppId | null {
  const d = useDesktops.getState().byDevice[dev]
  if (!d) return null
  for (let k = d.zOrder.length - 1; k >= 0; k--) {
    const id = d.zOrder[k]
    if (d.wins[id] && !d.wins[id]!.minimized) return id
  }
  return null
}

/** Forgets the saved desktops of devices no longer in the lab (or all of them, for a workbench reset). */
export function pruneDesktops(keep: (dev: string) => boolean) {
  useDesktops.setState((s) => ({
    byDevice: Object.fromEntries(Object.entries(s.byDevice).filter(([dev]) => keep(dev))),
  }))
}

// Save after changes settle (a window drag updates every frame; this writes once it stops).
let timer = 0
const flush = () => {
  if (!timer) return
  clearTimeout(timer)
  timer = 0
  try {
    localStorage.setItem(KEY, JSON.stringify(useDesktops.getState().byDevice))
  } catch { /* storage blocked or full: desktops still work, they just won't persist */ }
}
useDesktops.subscribe(() => {
  clearTimeout(timer)
  timer = window.setTimeout(flush, SAVE_DELAY_MS)
})
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flush)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flush()
  })
}
