import type React from 'react'
import { type KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getEngine, getHostSessions, session } from '../lab'
import { hostInfo, pcLinkUp } from '../network/reach'
import { findPort } from '../network/topology'
import { activeLaptopAssociation } from '../network/wireless'
import { type DesktopState, EMPTY_DESKTOP, type SerialSession, updateDesktop, useDesktops, type WinState } from '../store/desktops'
import { consoleZoomFrame, type FocusDevice, type LaptopApp, type PcApp, type Rect, useUi } from '../store/ui'
import { WifiPanel } from './WifiPanel'
import { AppIcon, NetworkInfoApp, TrayNetworkIcon, WindowsStartIcon } from './WindowsDesktop'
import { APP_META, type DesktopAppId, WINDOWS_WALLPAPER_STYLE } from './windows-meta'
import { WlcBrowser } from './WlcBrowser'

const FADE_MS = 150
const MINIMIZE_MS = 110
/** Largest share of a window that may be dragged off the desktop. */
const MAX_OFF = 0.5

/** Where a dragged window can snap: halves, quarters (corners), or full screen (top). */
type SnapZone = 'left' | 'right' | 'top' | 'tl' | 'tr' | 'bl' | 'br'
const SNAP_RECTS: Record<Exclude<SnapZone, 'top'>, { l: number; t: number; w: number; h: number }> = {
  left: { l: 0, t: 0, w: 0.5, h: 1 },
  right: { l: 0.5, t: 0, w: 0.5, h: 1 },
  tl: { l: 0, t: 0, w: 0.5, h: 0.5 },
  tr: { l: 0.5, t: 0, w: 0.5, h: 0.5 },
  bl: { l: 0, t: 0.5, w: 0.5, h: 0.5 },
  br: { l: 0.5, t: 0.5, w: 0.5, h: 0.5 },
}


const FLIP_MS = 520

/** One half of a flip card: shows the top or bottom half of a full-height digit. */
function FlipHalf({ value, half, className = '', style }: { value: string; half: 'top' | 'bottom'; className?: string; style?: React.CSSProperties }) {
  return (
    <span
      style={style}
      className={`absolute inset-x-0 h-1/2 overflow-hidden bg-[#2b2b2e] ${
        half === 'top' ? 'top-0 rounded-t-[0.12em] origin-bottom' : 'bottom-0 rounded-b-[0.12em] origin-top'
      } ${className}`}
    >
      <span className={`absolute inset-x-0 h-[200%] grid place-items-center ${half === 'top' ? 'top-0' : 'bottom-0'}`}>{value}</span>
    </span>
  )
}

/** A split-flap digit card that flips down whenever its value changes. */
function FlipDigit({ value }: { value: string }) {
  const [shown, setShown] = useState(value)
  const [prev, setPrev] = useState(value)
  const [flipping, setFlipping] = useState(false)
  useEffect(() => {
    if (value === shown) return
    setPrev(shown)
    setShown(value)
    setFlipping(true)
    const t = window.setTimeout(() => setFlipping(false), FLIP_MS)
    return () => window.clearTimeout(t)
  }, [value, shown])
  return (
    <span className="relative inline-block w-[0.72em] h-[1.05em] [perspective:4em] text-[#f4f4f5] font-semibold tabular-nums shadow-[0_0.06em_0.12em_rgba(0,0,0,0.25)] rounded-[0.12em]">
      <FlipHalf value={shown} half="top" />
      <FlipHalf value={flipping ? prev : shown} half="bottom" />
      {flipping && (
        <>
          <FlipHalf value={prev} half="top" className="z-10 [backface-visibility:hidden] animate-[flipTop_260ms_ease-in_forwards]" />
          <FlipHalf
            value={shown}
            half="bottom"
            style={{ transform: 'rotateX(90deg)' }}
            className="z-10 [backface-visibility:hidden] animate-[flipBottom_260ms_ease-out_260ms_forwards]"
          />
        </>
      )}
      <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-[0.02em] -translate-y-1/2 bg-black/60 z-20" />
    </span>
  )
}

/** Decorative desktop clutter: folders and files that make the desktop look lived-in. Not interactive. */
const DESKTOP_DECOR: { label: string; kind: 'folder' | 'doc' | 'zip' | 'image' }[][] = [
  [
    { label: 'Documents', kind: 'folder' },
    { label: 'Downloads', kind: 'folder' },
    { label: 'Projects', kind: 'folder' },
    { label: 'Lab Notes', kind: 'doc' },
  ],
  [
    { label: 'Pictures', kind: 'folder' },
    { label: 'Backups', kind: 'folder' },
    { label: 'configs.zip', kind: 'zip' },
    { label: 'topology.png', kind: 'image' },
  ],
]

function DecorIcon({ kind }: { kind: 'folder' | 'doc' | 'zip' | 'image' }) {
  if (kind === 'folder')
    return (
      <svg viewBox="0 0 24 24" className="w-[2em] h-[2em] drop-shadow-sm">
        <path d="M2.5 6a1 1 0 0 1 1-1h5.5l2 2h9.5a1 1 0 0 1 1 1v1.5H2.5z" fill="#e0a526" />
        <rect x="2.5" y="8.5" width="19" height="11" rx="1" fill="#f5c04a" />
      </svg>
    )
  const accent = kind === 'zip' ? '#8b5cf6' : kind === 'image' ? '#10b981' : '#3b82f6'
  return (
    <svg viewBox="0 0 24 24" className="w-[2em] h-[2em] drop-shadow-sm">
      <path d="M5 2.5h9.5L19 7v14a.5.5 0 0 1-.5.5H5a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5z" fill="#ffffff" stroke="#cbd5e1" />
      <path d="M14.5 2.5V7H19" fill="#e2e8f0" stroke="#cbd5e1" />
      {kind === 'image' ? (
        <path d="M7 17l3-3.5 2 2 2.5-3L17 17z" fill={accent} />
      ) : kind === 'zip' ? (
        <path d="M11 4h2v1.5h-2zm0 3h2v1.5h-2zm0 3h2v1.5h-2zm-.5 3h3v3h-3z" fill={accent} />
      ) : (
        <path d="M7.5 10h9M7.5 13h9M7.5 16h6" stroke={accent} strokeWidth="1.3" strokeLinecap="round" />
      )}
    </svg>
  )
}

function DesktopDecor() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute right-[0.9em] top-[0.9em] flex flex-row-reverse gap-[0.4em]">
      {DESKTOP_DECOR.map((col, i) => (
        <div key={i} className="flex flex-col gap-[0.4em]">
          {col.map((item) => (
            <div key={item.label} className="w-[5.2em] flex flex-col items-center gap-[0.3em] px-[0.3em] py-[0.45em] text-slate-800">
              <DecorIcon kind={item.kind} />
              <span className="text-[0.72em] leading-[1.15] text-center font-medium">{item.label}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

function DesktopClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])
  const hh = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[14%] flex justify-center">
      <style>{`@keyframes flipTop{from{transform:rotateX(0deg)}to{transform:rotateX(-90deg)}}@keyframes flipBottom{from{transform:rotateX(90deg)}to{transform:rotateX(0deg)}}`}</style>
      <div className="flex flex-col items-center scale-[0.95]">
        <div className="flex items-center gap-[0.06em] text-[4.2em] leading-none">
          <FlipDigit value={hh[0]} />
          <FlipDigit value={hh[1]} />
          <span className="w-[0.28em] text-center text-[#2b2b2e] font-semibold -translate-y-[0.04em]">:</span>
          <FlipDigit value={mm[0]} />
          <FlipDigit value={mm[1]} />
        </div>
        <span className="mt-[0.7em] text-[0.95em] font-medium text-slate-500">
          {now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}
        </span>
      </div>
    </div>
  )
}

const formatClock = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

/** The focused device's desktop OS overlay on the 3D monitor or laptop. Mounted only while in view. */
export function Terminal() {
  const rect = useUi((s) => s.consoleRect)
  const focusDevice = useUi((s) => s.focusDevice)
  const [last, setLast] = useState<Rect | null>(null)
  if (rect && rect !== last) setLast(rect)

  useEffect(() => {
    if (rect || !last) return
    const t = setTimeout(() => setLast(null), FADE_MS)
    return () => clearTimeout(t)
  }, [rect, last])

  // Keyed by device so nothing on screen (browser page, typed text, Start search) carries from one PC to another.
  return last && <TerminalView key={focusDevice} rect={last} visible={rect !== null} />
}

function TerminalView({ rect, visible }: { rect: Rect; visible: boolean }) {
  // During a monitor zoom glide, scale the rendered desktop as a bitmap to follow the screen each frame;
  // the real re-layout happens once, when the final rect arrives (which clears the transform).
  const sectionRef = useRef<HTMLElement>(null)
  const rectRef = useRef(rect)
  useLayoutEffect(() => {
    rectRef.current = rect
    const el = sectionRef.current
    if (el) {
      el.style.transform = ''
      el.style.willChange = ''
    }
  }, [rect])
  useLayoutEffect(() => {
    consoleZoomFrame.listener = (r) => {
      const el = sectionRef.current
      const base = rectRef.current
      if (!el) return
      el.style.transformOrigin = '0 0'
      el.style.willChange = 'transform'
      el.style.transform = `translate(${r.left - base.left}px, ${r.top - base.top}px) scale(${r.width / base.width}, ${r.height / base.height})`
    }
    return () => {
      consoleZoomFrame.listener = null
    }
  }, [])
  const focusDevice = useUi((s) => s.focusDevice)
  const app = useUi((s) => s.app)
  const laptopApp = useUi((s) => s.laptopApp)
  useUi((s) => s.wifiRev)
  useUi((s) => s.terminalRev)

  const [shown, setShown] = useState(false)
  /** Every open window on this desktop: its restored rect (fractions of the workspace), maximized and minimized flags. */
  // This device's windows live in the desktops store, so they survive stepping away, zooming and reloads.
  const desktop = useDesktops((st) => st.byDevice[focusDevice]) ?? EMPTY_DESKTOP
  const { wins, zOrder } = desktop
  type Up<T> = T | ((prev: T) => T)
  const setWins = (u: Up<DesktopState['wins']>) =>
    updateDesktop(focusDevice, (d) => {
      const next = typeof u === 'function' ? u(d.wins) : u
      return next === d.wins ? d : { ...d, wins: next }
    })
  const setZOrder = (u: Up<DesktopAppId[]>) =>
    updateDesktop(focusDevice, (d) => {
      const next = typeof u === 'function' ? u(d.zOrder) : u
      return next === d.zOrder ? d : { ...d, zOrder: next }
    })
  /** Desktop icon selected by a single click (double-click opens it). */
  const [selectedIcon, setSelectedIcon] = useState<DesktopAppId | null>(null)
  /** Title-bar element the browser renders its tab strip into. */
  const [browserTabSlot, setBrowserTabSlot] = useState<HTMLDivElement | null>(null)
  /** Half of the desktop the dragged window will snap to on release, if any. */
  const [snapSide, setSnapSide] = useState<SnapZone | null>(null)
  const [startOpen, setStartOpen] = useState(false)
  /** The animation the active window plays on its way out: shrink to the taskbar, or close in place. */
  const [leaving, setLeaving] = useState<{ id: DesktopAppId; kind: 'minimize' | 'close' } | null>(null)
  const minimizeTimer = useRef(0)
  useEffect(() => () => window.clearTimeout(minimizeTimer.current), [])
  const [startQuery, setStartQuery] = useState('')
  const [clockText, setClockText] = useState(formatClock)
  const workspaceRef = useRef<HTMLDivElement>(null)
  const consoleZoomed = useUi((st) => st.consoleZoomed)
  // Rubber-band selection box on the empty desktop (visual only). It lives in its own element and is moved by
  // writing its style straight from pointer events, so dragging it never re-renders the desktop.
  const marqueeRef = useRef<HTMLDivElement>(null)
  const startMarquee = (e: React.PointerEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement
    const box = marqueeRef.current
    if (!box || e.button !== 0 || (t !== e.currentTarget && !t.dataset.desktopBg)) return
    const ws = e.currentTarget.getBoundingClientRect()
    const at = (ev: PointerEvent | React.PointerEvent) => ({
      x: Math.min(Math.max(ev.clientX - ws.left, 0), ws.width),
      y: Math.min(Math.max(ev.clientY - ws.top, 0), ws.height),
    })
    const p0 = at(e)
    e.preventDefault()
    const onMove = (ev: PointerEvent) => {
      const p = at(ev)
      box.style.transform = `translate(${Math.min(p0.x, p.x)}px, ${Math.min(p0.y, p.y)}px)`
      box.style.width = `${Math.abs(p.x - p0.x)}px`
      box.style.height = `${Math.abs(p.y - p0.y)}px`
      box.style.display = 'block'
    }
    const onUp = () => {
      box.style.display = 'none'
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }
  const startSearchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(id)
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => setClockText(formatClock()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (startOpen) startSearchRef.current?.focus({ preventScroll: true })
  }, [startOpen])

  const inst = session.lab.devices[focusDevice]
  const isLaptop = inst?.kind === 'laptop' || focusDevice.startsWith('laptop')
  const activeApp: PcApp | LaptopApp = isLaptop ? laptopApp : app
  const apps: DesktopAppId[] = isLaptop
    ? ['terminal', 'cmd', 'browser', 'network']
    : ['terminal', 'cmd', 'browser', 'network']

  const host = hostInfo(session.lab, focusDevice)
  const isConnected = isLaptop
    ? !!activeLaptopAssociation(session.lab, focusDevice)
    : pcLinkUp(session.lab, focusDevice)


  const prefix = inst && inst.index >= 2 ? `${inst.label} ` : ''
  const lapLabels: Record<LaptopApp, string> = {
    wifi: 'Laptop Wi-Fi',
    terminal: 'Laptop Console',
    cmd: 'Laptop Command Prompt',
    browser: 'Laptop Browser',
    network: 'Laptop Network Info',
    desktop: 'Laptop Desktop',
  }
  const pcLabels: Record<PcApp, string> = {
    terminal: 'Console',
    cmd: 'Command Prompt',
    browser: 'Browser',
    network: 'Network Info',
    desktop: 'Desktop',
  }
  const label = `${prefix}${isLaptop ? lapLabels[laptopApp] : pcLabels[app]}`

  const setStoreApp = (next: PcApp | LaptopApp) => {
    if (isLaptop) useUi.setState({ laptopApp: next as LaptopApp })
    else useUi.setState({ app: next as PcApp })
  }

  /** Opens, restores or raises an app window and gives it focus ('desktop' just drops focus). */
  const setActiveApp = (next: PcApp | LaptopApp) => {
    setStartOpen(false)
    setStoreApp(next)
  }

  // Wi-Fi moved into Network settings: an old 'wifi' focus (saved, or asked for) opens that page instead.
  useLayoutEffect(() => {
    if (activeApp !== 'wifi') return
    useUi.setState({ networkPageRequest: 'wifi' })
    setStoreApp('network')
  }, [activeApp])

  // Keep the window list in step with the focused app, however it changed (taskbar, Start, tray, context menu).
  useLayoutEffect(() => {
    if (activeApp === 'desktop' || activeApp === 'wifi') return
    const id = activeApp
    setWins((prev) => {
      const cur = prev[id]
      if (cur && !cur.minimized) return prev
      if (cur) return { ...prev, [id]: { ...cur, minimized: false } }
      const n = Object.keys(prev).length
      return {
        ...prev,
        [id]: {
          rect: { l: 0.06 + 0.035 * n, t: 0.05 + 0.04 * n, w: 0.72, h: 0.74 },
          maximized: id === 'browser', // browsers open full screen, like on Windows
          minimized: false,
        },
      }
    })
    setZOrder((prev) => (prev[prev.length - 1] === id ? prev : [...prev.filter((z) => z !== id), id]))
  }, [activeApp, focusDevice])

  /** The topmost window still showing, other than `except`. */
  const topVisible = (except: DesktopAppId, state = wins, order = zOrder): DesktopAppId | null => {
    for (let k = order.length - 1; k >= 0; k--) {
      const z = order[k]
      if (z !== except && state[z] && !state[z]!.minimized) return z
    }
    return null
  }

  /** Plays an exit animation on a window, then runs `done`. Skips the animation for reduced motion. */
  const leave = (id: DesktopAppId, kind: 'minimize' | 'close', done: () => void) => {
    if (leaving) return
    setStartOpen(false)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      done()
      return
    }
    setLeaving({ id, kind })
    minimizeTimer.current = window.setTimeout(() => {
      setLeaving(null)
      done()
    }, MINIMIZE_MS)
  }

  const minimizeWin = (id: DesktopAppId) =>
    leave(id, 'minimize', () => {
      setWins((prev) => (prev[id] ? { ...prev, [id]: { ...prev[id]!, minimized: true } } : prev))
      setStoreApp(topVisible(id) ?? 'desktop')
    })

  const closeWin = (id: DesktopAppId) =>
    leave(id, 'close', () => {
      if (id === 'terminal') updateDesktop(focusDevice, (d) => (d.serial ? { ...d, serial: null } : d))
      setWins((prev) => {
        const copy = { ...prev }
        delete copy[id]
        return copy
      })
      setZOrder((prev) => prev.filter((z) => z !== id))
      setStoreApp(topVisible(id) ?? 'desktop')
    })

  /** Show desktop: minimize every window at once. */
  const minimizeAll = () => {
    setStartOpen(false)
    setWins((prev) => {
      const copy: typeof prev = {}
      for (const [k, v] of Object.entries(prev)) copy[k as DesktopAppId] = { ...v!, minimized: true }
      return copy
    })
    setStoreApp('desktop')
  }

  const patchWin = (id: DesktopAppId, patch: Partial<WinState>) =>
    setWins((prev) => (prev[id] ? { ...prev, [id]: { ...prev[id]!, ...patch } } : prev))

  const toggleMaximized = (id: DesktopAppId) => patchWin(id, { maximized: !wins[id]?.maximized })

  /** Drag the window (edges = '') or resize it from the given edges ('n', 'se', ...). */
  const startWindowDrag = (e: React.PointerEvent<HTMLElement>, id: DesktopAppId, edges: string) => {
    const win = wins[id]
    if (!win || e.button !== 0) return
    if (activeApp !== id) setStoreApp(id)
    const maximized = win.maximized
    const winRect = win.rect
    if (maximized && edges) return
    if (!edges && (e.target as HTMLElement).closest('button')) return
    e.preventDefault()
    e.stopPropagation()
    const ws = workspaceRef.current?.getBoundingClientRect()
    if (!ws) return
    let startX = e.clientX
    let startY = e.clientY
    let o = winRect
    // Dragging a maximized window: restore it once the pointer moves, keeping the grab point under the cursor.
    let pendingRestore = maximized
    const MIN_W = 0.32
    const MIN_H = 0.3

    let snap: SnapZone | null = null
    const SNAP_PX = 14
    const CORNER_PX = 48
    const onMove = (ev: PointerEvent) => {
      if (pendingRestore) {
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return
        pendingRestore = false
        const relX = (startX - ws.left) / ws.width
        const cursorX = (ev.clientX - ws.left) / ws.width
        o = { ...winRect, l: Math.max(-winRect.w * MAX_OFF, Math.min(1 - winRect.w * (1 - MAX_OFF), cursorX - relX * winRect.w)), t: 0 }
        startX = ev.clientX
        startY = ev.clientY
        patchWin(id, { rect: o, maximized: false })
        return
      }
      const dx = (ev.clientX - startX) / ws.width
      const dy = (ev.clientY - startY) / ws.height
      if (!edges) {
        // Corners win near both edges; then left/right halves; then the top edge maximizes.
        const nearL = ev.clientX <= ws.left + SNAP_PX
        const nearR = ev.clientX >= ws.right - SNAP_PX
        const nearT = ev.clientY <= ws.top + CORNER_PX
        const nearB = ev.clientY >= ws.bottom - CORNER_PX
        const next: SnapZone | null =
          nearL && nearT ? 'tl' : nearR && nearT ? 'tr' : nearL && nearB ? 'bl' : nearR && nearB ? 'br'
            : nearL ? 'left' : nearR ? 'right' : ev.clientY <= ws.top + SNAP_PX ? 'top' : null
        if (next !== snap) {
          snap = next
          setSnapSide(next)
        }
        patchWin(id, { rect: {
          ...o,
          // May hang past the desktop edges, but never by more than MAX_OFF of the window.
          l: Math.max(-o.w * MAX_OFF, Math.min(1 - o.w * (1 - MAX_OFF), o.l + dx)),
          t: Math.max(0, Math.min(1 - o.h * (1 - MAX_OFF), o.t + dy)),
        } })
        return
      }
      // Resizing stops at the desktop edges (dragging may still push a window past them).
      let { l, t, w, h } = o
      if (edges.includes('e')) w = Math.max(MIN_W, Math.min(Math.max(1 - o.l, o.w), o.w + dx))
      if (edges.includes('s')) h = Math.max(MIN_H, Math.min(Math.max(1 - o.t, o.h), o.h + dy))
      if (edges.includes('w')) {
        const nl = Math.min(o.l + o.w - MIN_W, Math.max(Math.min(0, o.l), o.l + dx))
        w = o.w + (o.l - nl)
        l = nl
      }
      if (edges.includes('n')) {
        const nt = Math.max(0, Math.min(o.t + o.h - MIN_H, o.t + dy))
        h = o.h + (o.t - nt)
        t = nt
      }
      patchWin(id, { rect: { l, t, w, h } })
    }
    const section = sectionRef.current
    if (section) {
      section.dataset.osDrag = !edges ? 'move'
        : edges === 'n' || edges === 's' ? 'ns'
        : edges === 'e' || edges === 'w' ? 'ew'
        : edges === 'nw' || edges === 'se' ? 'nwse' : 'nesw'
    }
    const onUp = () => {
      if (section) delete section.dataset.osDrag
      if (snap === 'top') patchWin(id, { maximized: true })
      else if (snap) patchWin(id, { rect: SNAP_RECTS[snap] })
      setSnapSide(null)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  const q = startQuery.trim().toLowerCase()
  const filteredStartApps = apps.filter((id) => {
    if (!q) return true
    const m = APP_META[id]
    return m.label.toLowerCase().includes(q) || m.shortLabel.toLowerCase().includes(q)
  })

  const railBtn = (active: boolean) =>
    `relative w-[2.3em] h-[2.3em] grid place-items-center rounded-[0.6em] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#f0b24a] ${
      active ? 'bg-white/14' : 'hover:bg-white/9'
    }`

  return (
    <section
      ref={sectionRef}
      aria-label={label}
      data-os-zoom={consoleZoomed ? '' : undefined}
      inert={!visible}
      style={{
        ...WINDOWS_WALLPAPER_STYLE,
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        fontSize: rect.fontSize,
      }}
      className={`os-cursor fixed z-30 flex flex-col overflow-hidden transition-opacity duration-150 select-none font-[system-ui,sans-serif] ${shown && visible ? 'opacity-100' : 'opacity-0'}`}
    >
      {/* Bottom taskbar: Start, programs, then link status, clock, show desktop */}
      <nav
        aria-label="Taskbar"
        className="order-last h-[2.75em] shrink-0 z-40 flex items-center px-[0.5em] gap-[0.3em] bg-[#0b1622]/88 backdrop-blur-md border-t border-white/10 text-slate-100"
      >
        <button
          type="button"
          aria-label="Start"
          aria-expanded={startOpen}
          title="Start"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setStartOpen((was) => !was)
            setStartQuery('')
          }}
          className={railBtn(startOpen)}
        >
          <WindowsStartIcon className="w-[1.15em] h-[1.15em]" />
        </button>
        <span aria-hidden="true" className="w-px h-[1.4em] bg-white/15 mx-[0.2em]" />

        <div role="group" aria-label="Programs" className="flex items-center gap-[0.25em]">
          {apps.map((id) => {
            const m = APP_META[id]
            const isActive = activeApp === id
            const isOpen = !!wins[id]
            return (
              <button
                key={id}
                type="button"
                aria-label={m.label}
                title={m.label}
                aria-pressed={isActive}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => (isActive ? minimizeWin(id) : setActiveApp(id))}
                className={railBtn(isActive)}
              >
                <AppIcon app={id} className="w-[1.25em] h-[1.25em]" />
                {isOpen && (
                  <span
                    aria-hidden="true"
                    className={`absolute -bottom-[0.18em] left-1/2 -translate-x-1/2 h-[0.18em] rounded-full transition-all ${
                      isActive ? 'w-[1.2em] bg-[#f0b24a]' : 'w-[0.45em] bg-slate-400/80'
                    }`}
                  />
                )}
              </button>
            )
          })}
        </div>

        <div className="ml-auto flex items-center gap-[0.4em]">
          {/* Link status only: not a button. */}
          <span
            role="img"
            aria-label={isConnected ? 'Network connected' : 'Network disconnected'}
            title={isConnected ? 'Network connected' : 'Network disconnected'}
            className="relative w-[2.3em] h-[2.3em] grid place-items-center text-slate-200"
          >
            <TrayNetworkIcon isLaptop={isLaptop} connected={isConnected} className="w-[1.05em] h-[1.05em]" />
          </span>
          <span className="text-[0.72em] text-slate-300 tabular-nums leading-none px-[0.2em]">
            {clockText}
          </span>
          <button
            type="button"
            aria-label="Show desktop"
            title="Show desktop"
            onMouseDown={(e) => e.preventDefault()}
            onClick={minimizeAll}
            className="w-[0.42em] h-[1.6em] rounded-full bg-white/12 hover:bg-white/30 transition-colors cursor-pointer"
          />
        </div>
      </nav>

      {/* Workspace */}
      <div
        ref={workspaceRef}
        onPointerDown={(e) => {
          if (!(e.target as HTMLElement).closest('button')) setSelectedIcon(null)
          startMarquee(e)
        }}
        className="relative flex-1 min-w-0 overflow-hidden"
      >
        <DesktopDecor />
        <DesktopClock />
        {(
            <div data-desktop-bg="1" className="absolute left-[0.9em] top-[0.9em] grid grid-flow-col grid-rows-[repeat(4,auto)] gap-[0.4em]">
              {apps.map((id) => {
                const m = APP_META[id]
                return (
                  <button
                    key={id}
                    type="button"
                    aria-label={`Desktop: ${m.label}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setSelectedIcon(id)}
                    onDoubleClick={() => {
                      setSelectedIcon(null)
                      setActiveApp(id)
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') setActiveApp(id)
                    }}
                    className={`w-[5.2em] flex flex-col items-center gap-[0.3em] px-[0.3em] py-[0.45em] rounded-[0.22em] text-slate-800 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#f0b24a] ${
                      selectedIcon === id ? 'bg-sky-500/18 ring-1 ring-sky-500/40' : 'hover:bg-slate-900/6'
                    }`}
                  >
                    <AppIcon app={id} className="w-[2em] h-[2em] drop-shadow-md" />
                    <span className="text-[0.72em] leading-[1.15] text-center font-medium">
                      {m.label}
                    </span>
                  </button>
                )
              })}
            </div>
        )}

        <div
          ref={marqueeRef}
          aria-hidden="true"
          className="absolute left-0 top-0 hidden pointer-events-none z-[1] bg-sky-500/15 border border-sky-500/70"
        />

        {/* Snap preview while dragging a window to an edge or corner */}
        {snapSide && (
          <div
            aria-hidden="true"
            // Just under the dragged (topmost) window, above every other window.
            style={{
              zIndex: 2 * zOrder.length - 1,
              ...(snapSide === 'top'
                ? { top: '0.5em', bottom: '0.5em' }
                : (() => {
                    const r = SNAP_RECTS[snapSide]
                    return {
                      left: `calc(${r.l * 100}% + 0.5em)`,
                      top: `calc(${r.t * 100}% + 0.5em)`,
                      width: `calc(${r.w * 100}% - 1em)`,
                      height: `calc(${r.h * 100}% - 1em)`,
                    }
                  })()),
            }}
            className={`pointer-events-none absolute rounded-[0.18em] bg-sky-400/20 ring-1 ring-sky-400/60 backdrop-blur-sm transition-all ${
              snapSide === 'top' ? 'inset-x-[0.5em]' : ''
            }`}
          />
        )}

        {/* Application windows: fixed DOM order (so raising one doesn't replay its open animation), stacked by z-index */}
        {apps.map((id) => {
          const win = wins[id]
          const zi = zOrder.indexOf(id)
          if (!win || win.minimized) return null
          const meta = APP_META[id]
          const maximized = win.maximized
          const winRect = win.rect
          const focused = activeApp === id
          const going = leaving?.id === id ? leaving.kind : null
          return (
          <div
            key={id}
            onPointerDownCapture={() => {
              if (!focused) setStoreApp(id)
            }}
            style={{ zIndex: 2 * (1 + zi), ...(
              maximized
                ? undefined
                : {
                    left: `${winRect.l * 100}%`,
                    top: `${winRect.t * 100}%`,
                    width: `${winRect.w * 100}%`,
                    height: `${winRect.h * 100}%`,
                  }) }}
            className={`absolute flex flex-col overflow-hidden ${
              maximized ? 'inset-0' : `rounded-[0.18em] ring-1 ring-black/40 ${focused ? 'shadow-[0_1.2em_3em_rgba(2,8,20,0.6)]' : 'shadow-[0_0.5em_1.4em_rgba(2,8,20,0.35)]'}`
            } ${going === 'minimize' ? 'pointer-events-none animate-[winMinimize_110ms_ease-in_forwards]' : going === 'close' ? 'pointer-events-none animate-[winClose_110ms_ease-in_forwards]' : 'motion-safe:animate-[winRestore_110ms_ease-out]'}`}
          >
            {!maximized &&
              ([
                ['n', 'top-0 inset-x-[0.6em] h-[0.35em] cursor-ns-resize'],
                ['s', 'bottom-0 inset-x-[0.6em] h-[0.35em] cursor-ns-resize'],
                ['w', 'left-0 inset-y-[0.6em] w-[0.35em] cursor-ew-resize'],
                ['e', 'right-0 inset-y-[0.6em] w-[0.35em] cursor-ew-resize'],
                ['nw', 'top-0 left-0 w-[0.7em] h-[0.7em] cursor-nwse-resize'],
                ['se', 'bottom-0 right-0 w-[0.7em] h-[0.7em] cursor-nwse-resize'],
                ['ne', 'top-0 right-0 w-[0.7em] h-[0.7em] cursor-nesw-resize'],
                ['sw', 'bottom-0 left-0 w-[0.7em] h-[0.7em] cursor-nesw-resize'],
              ] as const).map(([edges, cls]) => (
                <div
                  key={edges}
                  aria-hidden="true"
                  onPointerDown={(e) => startWindowDrag(e, id, edges)}
                  className={`absolute z-50 ${cls}`}
                />
              ))}
            <div
              onPointerDown={(e) => startWindowDrag(e, id, '')}
              onDoubleClick={() => toggleMaximized(id)}
              className={`h-[2.05em] shrink-0 flex items-center justify-between pl-[0.7em] select-none ${
                'cursor-grab'
              } ${
                meta.dark
                  ? 'bg-[#17202b] text-zinc-100 border-b border-white/8'
                  : 'bg-[#e9eef3] text-slate-800 border-b border-slate-300/70'
              }`}
            >
              {id === 'browser' ? (
                // The browser's tabs sit in the title bar, beside the window buttons (filled by WlcBrowser via a portal).
                <div ref={setBrowserTabSlot} className="flex-1 min-w-0 h-full flex items-end -ml-[0.4em]" />
              ) : (
              <div className="flex items-center gap-[0.45em] min-w-0">
                <AppIcon app={id} className="w-[1em] h-[1em] shrink-0" />
                <span className="text-[0.8em] font-medium truncate">{meta.windowTitle}</span>
                {inst && inst.index >= 2 && (
                  <span
                    className={`text-[0.7em] px-[0.45em] py-[0.06em] rounded font-medium shrink-0 ${
                      meta.dark ? 'bg-white/10 text-zinc-300' : 'bg-white/80 text-slate-600'
                    }`}
                  >
                    {inst.label}
                  </span>
                )}
              </div>
              )}

              <div className="flex items-stretch h-full shrink-0">
                {(([
                  ['Minimize window', 'Minimize', () => minimizeWin(id), <line key="m" x1="2" y1="6" x2="10" y2="6" />],
                  maximized
                    ? ['Restore window', 'Restore Down', () => toggleMaximized(id), <g key="r"><rect x="2" y="3.8" width="6.2" height="6.2" /><path d="M4 3.8V2h6v6H8.2" /></g>]
                    : ['Maximize window', 'Maximize', () => toggleMaximized(id), <rect key="x" x="2" y="2" width="8" height="8" />],
                ]) as [string, string, () => void, React.ReactNode][]).map(([aria, title, onClick, glyph]) => (
                  <button
                    key={aria}
                    type="button"
                    aria-label={aria}
                    title={title}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={onClick}
                    className={`w-[2.4em] grid place-items-center transition-colors cursor-pointer ${
                      meta.dark ? 'hover:bg-white/10 text-zinc-300' : 'hover:bg-slate-300/60 text-slate-600'
                    }`}
                  >
                    <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.15" className="w-[0.66em] h-[0.66em]" aria-hidden="true">
                      {glyph}
                    </svg>
                  </button>
                ))}
                <button
                  type="button"
                  aria-label="Close window"
                  title="Close"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => closeWin(id)}
                  className={`w-[2.5em] grid place-items-center transition-colors cursor-pointer hover:bg-[#d92c2c] hover:text-white ${
                    meta.dark ? 'text-zinc-300' : 'text-slate-600'
                  }`}
                >
                  <svg viewBox="0 0 12 12" stroke="currentColor" strokeWidth="1.25" className="w-[0.66em] h-[0.66em]" aria-hidden="true">
                    <line x1="2.5" y1="2.5" x2="9.5" y2="9.5" />
                    <line x1="9.5" y1="2.5" x2="2.5" y2="9.5" />
                  </svg>
                </button>
              </div>
            </div>

            <div className={`flex-1 min-h-0 flex flex-col overflow-hidden ${meta.dark ? 'bg-black' : 'bg-[#f4f5f7]'}`}>
              {id === 'wifi' ? (
                <WifiPanel device={focusDevice} />
              ) : id === 'browser' ? (
                <WlcBrowser
                  device={focusDevice}
                  tabSlot={browserTabSlot}
                  onStripPointerDown={(e) => startWindowDrag(e, 'browser', '')}
                  onStripDoubleClick={() => toggleMaximized('browser')}
                />
              ) : id === 'network' ? (
                <NetworkInfoApp device={focusDevice} isLaptop={isLaptop} />
              ) : (
                id === 'terminal' ? (
                <SerialTerminal key={`${focusDevice}-${id}`} device={focusDevice} visible={visible && focused} />
              ) : (
                <Screen key={`${focusDevice}-${id}`} device={focusDevice} app={id} visible={visible && focused} />
              )
              )}
            </div>
          </div>
        )
        })}

        {/* Start panel: rises from the taskbar */}
        {startOpen && (
          <>
            <div className="absolute inset-0 z-20" onClick={() => setStartOpen(false)} aria-hidden="true" />
            <div
              role="dialog"
              aria-label="Start menu"
              className="absolute left-[0.5em] bottom-[0.5em] z-30 w-[17em] max-w-[85%] max-h-[calc(100%-1em)] rounded-[0.75em] bg-[#0f1d2c] border border-white/12 shadow-[0_1em_2.5em_rgba(2,8,20,0.55)] text-white flex flex-col motion-safe:animate-[startIn_140ms_ease-out]"
            >
              <div className="px-[1em] pt-[1em] pb-[0.8em] border-b border-white/10">
                <div className="flex items-center gap-[0.6em]">
                  <span className="w-[2.1em] h-[2.1em] rounded-[0.55em] bg-[#f0b24a]/18 text-[#f0b24a] font-semibold grid place-items-center shrink-0">
                    {host.hostname.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[0.92em] font-semibold truncate">{host.hostname}</div>
                    <div className="text-[0.72em] text-slate-400 font-mono truncate">
                      {host.ip === '0.0.0.0' ? 'No address' : host.ip}
                    </div>
                  </div>
                </div>
                <form
                  className="mt-[0.8em]"
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (filteredStartApps[0]) setActiveApp(filteredStartApps[0])
                  }}
                >
                  <input
                    ref={startSearchRef}
                    type="text"
                    value={startQuery}
                    onChange={(e) => setStartQuery(e.target.value)}
                    placeholder="Search apps"
                    aria-label="Search apps"
                    className="w-full rounded-[0.5em] bg-black/30 border border-white/12 px-[0.7em] py-[0.4em] text-[0.8em] text-white placeholder:text-slate-500 focus:outline-none focus:border-[#f0b24a]"
                  />
                </form>
              </div>

              <div className="mac-scroll flex-1 min-h-0 overflow-y-auto mac-scroll px-[0.5em] py-[0.5em]">
                {filteredStartApps.length === 0 ? (
                  <div className="text-[0.8em] text-slate-400 py-[1em] text-center">No app matches “{startQuery}”</div>
                ) : (
                  filteredStartApps.map((id) => {
                    const m = APP_META[id]
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-label={`Launch ${m.label}`}
                        onClick={() => setActiveApp(id)}
                        className="w-full flex items-center gap-[0.7em] px-[0.6em] py-[0.5em] rounded-[0.5em] hover:bg-white/9 active:bg-white/14 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#f0b24a]"
                      >
                        <AppIcon app={id} className="w-[1.6em] h-[1.6em] shrink-0" />
                        <span className="min-w-0">
                          <span className="block text-[0.84em] font-medium leading-tight">{m.label}</span>
                          <span className="block text-[0.7em] text-slate-400 leading-tight truncate">{APP_HINT[id]}</span>
                        </span>
                      </button>
                    )
                  })
                )}
              </div>

              <div className="px-[0.5em] py-[0.5em] border-t border-white/10">
                <button
                  type="button"
                  aria-label="Exit screen"
                  title="Step back from screen"
                  onClick={() => getEngine()?.closeConsole()}
                  className="w-full flex items-center gap-[0.6em] px-[0.6em] py-[0.45em] rounded-[0.5em] hover:bg-white/9 text-slate-300 hover:text-white transition-colors cursor-pointer text-[0.8em]"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-[1.2em] h-[1.2em]" aria-hidden="true">
                    <path d="M12 2v10" />
                    <path d="M18.4 6.6a9 9 0 1 1-12.77.04" />
                  </svg>
                  Step back from {isLaptop ? 'laptop' : 'PC'}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  )
}

const APP_HINT: Record<DesktopAppId, string> = {
  wifi: 'Join a wireless network',
  terminal: 'Console cable to a router or switch',
  cmd: 'ping, ipconfig, ssh, telnet',
  browser: 'Wireless controller web page',
  network: 'Address, gateway and DHCP settings',
}

function Screen({
  device, app, visible, linked = true, fromLine = 0,
}: {
  device: FocusDevice
  app: 'terminal' | 'cmd'
  visible: boolean
  /** Terminal only: the opened serial port reaches the console cable. Otherwise nothing answers. */
  linked?: boolean
  /** Terminal only: first output line of this session (a fresh session starts with a blank screen). */
  fromLine?: number
}) {
  useUi((s) => s.terminalRev) // re-render when the program prints
  const input = useRef<HTMLInputElement>(null)
  const screen = useRef<HTMLDivElement>(null)
  const [line, setLine] = useState({ text: '', caret: 0 })

  const isCmd = app === 'cmd'
  const inst = session.lab.devices[device]
  const isLaptop = inst?.kind === 'laptop' || device.startsWith('laptop')
  const { cli, cmd: hostCmd } = getHostSessions(device)
  const shell = isCmd ? hostCmd : cli
  // While the command prompt holds an SSH/Telnet login, CLI keys (?, Ctrl+Z) go to that remote CLI.
  const ios = isCmd ? hostCmd.remoteCli : cli
  const { connectedDevice, awaitingPassword: password } = cli.consoleState
  const awaitingConfirm = ios?.consoleState.awaitingConfirm ?? null
  const awaitingPassword = isCmd ? (hostCmd.hideInput ? 'remote' : null) : password
  const enabled = isCmd || (connectedDevice !== null && linked)

  useEffect(() => {
    if (enabled && visible) input.current?.focus({ preventScroll: true })
  }, [enabled, visible])
  useLayoutEffect(() => {
    const el = screen.current!
    el.scrollTop = el.scrollHeight
  })

  const sync = () => {
    const el = input.current!
    setLine({ text: el.value, caret: el.selectionStart ?? el.value.length })
  }
  const setValue = (value: string) => {
    const el = input.current!
    el.value = value
    el.setSelectionRange(value.length, value.length)
    sync()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const { value } = e.currentTarget
    const ctrl = e.ctrlKey ? e.key.toLowerCase() : ''
    if (e.key === 'Tab') setValue(shell.complete(value))
    else if (ios && e.key === '?' && !awaitingPassword && !awaitingConfirm) ios.execute(value.trim() ? `${value} ?` : '?')
    else if (ios && ctrl === 'z') {
      setValue('')
      ios.endConfig()
    } else if (ctrl === 'c') {
      shell.interrupt(value)
      setValue('')
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const entry = shell.historyStep(e.key === 'ArrowUp' ? -1 : 1)
      if (entry !== null) setValue(entry)
    } else return
    e.preventDefault()
  }

  const hideTyped = !enabled || awaitingPassword !== null
  const { text, caret } = line
  return (
    <>
      <div
        ref={screen}
        onClick={() => {
          if (enabled && !window.getSelection()?.toString()) {
            input.current!.focus({ preventScroll: true })
            sync()
          }
        }}
        className="mac-scroll console-screen w-full flex-1 min-h-0 overflow-y-auto p-3 font-mono leading-[1.4] text-zinc-200 bg-black cursor-text select-text"
      >
        <pre role="log" className="whitespace-pre-wrap break-words m-0 p-0 font-mono">
          {isCmd ? shell.lines.join('\n') : !linked ? '' : shell.lines.slice(Math.min(fromLine, shell.lines.length)).join('\n')}
        </pre>
        <div aria-hidden="true" className="whitespace-pre-wrap break-words m-0 p-0">
          <span data-testid="prompt">{!isCmd && !linked ? '' : shell.prompt}</span>
          <span>{hideTyped ? '' : text.slice(0, caret)}</span>
          <span className="term-cursor">{(!hideTyped && text[caret]) || ' '}</span>
          <span>{hideTyped ? '' : text.slice(caret + 1)}</span>
        </div>
      </div>
      {/* Invisible input that captures the keyboard. 16px stops iOS from zooming the page. */}
      <form
        autoComplete="off"
        className="fixed -top-24 -left-24 w-px h-px opacity-0 overflow-hidden"
        onSubmit={(e) => {
          e.preventDefault()
          const { value } = input.current!
          setValue('')
          // At the wrong line speed the device can't read what is sent, so nothing runs.
          shell.execute(value)
        }}
      >
        <input
          ref={input}
          aria-label={
            isLaptop
              ? (isCmd ? 'Laptop Command Prompt input' : 'Laptop Console input')
              : (isCmd ? 'Command Prompt input' : 'Console input')
          }
          className="text-[16px]"
          type={awaitingPassword ? 'password' : 'text'}
          disabled={!enabled}
          spellCheck={false}
          autoComplete={awaitingPassword ? 'one-time-code' : 'off'}
          autoCorrect="off"
          autoCapitalize="off"
          onKeyDown={onKeyDown}
          onInput={sync}
          onSelect={sync}
        />
      </form>
    </>
  )
}

/** Network gear consoles run at 9600 8N1, so every session opens at that speed. */
const DEVICE_BAUD = 9600

/** COM ports the host shows: COM1 is the built-in serial port; COM3 appears while a USB console cable is plugged in. */
function serialPorts(device: FocusDevice) {
  const usb = findPort(session.lab, device, 'USB')
  const ports = [{ id: 'COM1', label: 'COM1 (Communications Port)' }]
  if (usb?.peer) ports.push({ id: 'COM3', label: 'COM3 (USB Serial Port)' })
  return ports
}

/** The Terminal app, PuTTY/Tera Term style: pick a serial line first, then the emulator opens on it. */
function SerialTerminal({ device, visible }: { device: FocusDevice; visible: boolean }) {
  useUi((s) => s.devicesRev)
  useUi((s) => s.terminalRev)
  const serial = useDesktops((st) => st.byDevice[device]?.serial ?? null)
  const { cli } = getHostSessions(device)
  const [fromLine, setFromLine] = useState(() => (serial ? 0 : cli.lines.length))
  const setSerial = (next: SerialSession | null) => updateDesktop(device, (d) => ({ ...d, serial: next }))

  if (!serial) {
    return (
      <SerialSetup
        device={device}
        onOpen={(sess) => {
          setFromLine(cli.lines.length)
          setSerial(sess)
        }}
      />
    )
  }

  const linked = serial.port === 'COM3' && !!findPort(session.lab, device, 'USB')?.peer
  // Like PuTTY: the session runs until the window is closed (closing it ends the serial session).
  return <Screen device={device} app="terminal" visible={visible} linked={linked} fromLine={fromLine} />
}

/** Session setup dialog: connection type, serial line and line settings, like PuTTY's Session page. */
function SerialSetup({ device, onOpen }: { device: FocusDevice; onOpen: (s: SerialSession) => void }) {
  // The line is picked for you: the USB console cable (COM3) when it's plugged in, else the built-in COM1.
  const ports = serialPorts(device)
  const port = ports[ports.length - 1]
  // Read-only boxes: the settings are shown but fixed.
  const field = 'w-full rounded-[0.3em] border border-slate-300 bg-slate-50 px-[0.5em] py-[0.3em] text-[0.82em] text-slate-500 cursor-default'
  const label = 'block text-[0.72em] font-medium text-slate-500 mb-[0.25em]'
  return (
    <div className="mac-scroll flex-1 min-h-0 overflow-y-auto bg-white text-slate-800 font-sans select-none grid place-items-center p-[1em]">
      <form
        className="w-full max-w-[22em] flex flex-col gap-[0.8em]"
        onSubmit={(e) => {
          e.preventDefault()
          onOpen({ port: port.id, baud: DEVICE_BAUD })
        }}
      >
        <div>
          <div className="text-[0.95em] font-semibold">New connection</div>
          <div className="text-[0.74em] text-slate-500">Opens the serial line the console cable is on.</div>
        </div>
        <fieldset>
          <legend className={label}>Connection type</legend>
          <div className="flex gap-[1em] text-[0.8em]">
            <label className="flex items-center gap-[0.35em]">
              <input type="radio" checked readOnly className="accent-sky-600" /> Serial
            </label>
            <label className="flex items-center gap-[0.35em] text-slate-400" title="Use the Command Prompt for SSH and Telnet">
              <input type="radio" disabled /> SSH
            </label>
            <label className="flex items-center gap-[0.35em] text-slate-400" title="Use the Command Prompt for SSH and Telnet">
              <input type="radio" disabled /> Telnet
            </label>
          </div>
        </fieldset>
        <div>
          <span className={label}>Serial line</span>
          <div className={field}>{port.label}</div>
        </div>
        <div className="grid grid-cols-2 gap-[0.6em]">
          <div>
            <span className={label}>Speed (baud)</span>
            <div className={field}>{DEVICE_BAUD}</div>
          </div>
          <div>
            <span className={label}>Data / Parity / Stop</span>
            <div className={field}>8 / None / 1</div>
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="px-[1.1em] py-[0.35em] rounded-[0.3em] bg-sky-600 hover:bg-sky-700 text-white text-[0.82em] font-medium cursor-pointer"
          >
            Open
          </button>
        </div>
      </form>
    </div>
  )
}
