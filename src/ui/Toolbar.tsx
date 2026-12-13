import { useEffect, useRef, useState } from 'react'
import { getEngine, session } from '../lab'
import { MAX_DEVICES, MAX_PER_KIND } from '../network/lab'
import type { DeviceKind } from '../network/types'
import { CABLE_LENGTHS, MAX_CABLES } from '../physics/constants'
import { unlockPacketAudio } from '../scene/packet-sound'
import { useUi } from '../store/ui'

type PopoverId = 'end-devices' | 'network' | 'wireless' | 'cables'

const SWATCHES = [
  ['gray', 'Dark Gray Cat6', 'bg-slate-800'],
  ['blue', 'Blue Cat6', 'bg-blue-600'],
  ['yellow', 'Yellow Cat6', 'bg-amber-400'],
  ['red', 'Red Cat6', 'bg-rose-500'],
] as const

interface DeviceItem {
  kind: DeviceKind
  title: string
  spec: string
  accent: string
}

const CATEGORY_GROUPS: Record<'end-devices' | 'network' | 'wireless', { heading: string; items: DeviceItem[] }> = {
  'end-devices': {
    heading: 'End Devices',
    items: [
      { kind: 'pc', title: 'Desktop PC', spec: 'Eth0 · USB Console', accent: 'bg-slate-800 text-white' },
      { kind: 'laptop', title: 'Laptop', spec: 'Wi-Fi 6E · Eth0 · USB Console', accent: 'bg-sky-600 text-white' },
    ],
  },
  network: {
    heading: 'Network',
    items: [
      { kind: 'switch', title: 'Switch', spec: '8× Fa0/1-8 · CON', accent: 'bg-emerald-600 text-white' },
      { kind: 'router', title: 'Router', spec: '4× Gig0/0-3 · CON', accent: 'bg-indigo-600 text-white' },
      { kind: 'hub', title: 'Hub', spec: '8× Eth1-8 · L1 Repeater', accent: 'bg-slate-600 text-white' },
    ],
  },
  wireless: {
    heading: 'Wireless',
    items: [
      { kind: 'wlc', title: 'Wireless LAN Controller', spec: '4× G · CAPWAP · Web UI', accent: 'bg-blue-600 text-white' },
      { kind: 'ap', title: 'Wireless Access Point', spec: 'Eth0 · Dual-Band', accent: 'bg-teal-600 text-white' },
    ],
  },
}

/** Flat rack-style boxes keep the full card; taller devices are inset so they read at a similar size. */
const FLAT_KINDS = new Set<DeviceKind>(['switch', 'router', 'hub'])

const SWATCH_BG: Record<string, string> = {
  gray: 'bg-slate-800',
  blue: 'bg-blue-600',
  yellow: 'bg-amber-400',
  red: 'bg-rose-500',
}

function DeviceIcon({ kind, className = 'w-4 h-4' }: { kind: DeviceKind; className?: string }) {
  switch (kind) {
    case 'pc':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="2.5" y="3.5" width="15" height="10" rx="1.6" />
          <path d="M7.5 16.5h5M10 13.5v3" />
        </svg>
      )
    case 'laptop':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="3.5" y="4" width="13" height="8.5" rx="1.3" />
          <path d="M2 15.5h16" />
        </svg>
      )
    case 'switch':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="2.5" y="5.5" width="15" height="9" rx="1.6" />
          <path d="M5.5 8.5h4M8.5 7l1.5 1.5L8.5 10M14.5 11.5h-4M11.5 10l-1.5 1.5L11.5 13" />
        </svg>
      )
    case 'router':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="10" cy="10" r="7" />
          <path d="M10 5.5v9M5.5 10h9M8.3 7 10 5.5 11.7 7M8.3 13 10 14.5 11.7 13" />
        </svg>
      )
    case 'hub':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="2.5" y="6.5" width="15" height="7" rx="1.5" />
          <path d="M5.5 10h.01M8.5 10h.01M11.5 10h.01M14.5 10h.01" strokeWidth="2.1" />
        </svg>
      )
    case 'wlc':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="2.5" y="10.5" width="15" height="5.5" rx="1.4" />
          <path d="M6.5 13.2h.01M9.5 13.2h.01M10 10.5V7M7.5 6a3.6 3.6 0 0 1 5 0" />
        </svg>
      )
    case 'ap':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="10" cy="15.4" r="1.3" fill="currentColor" stroke="none" />
          <path d="M7.4 12.6a3.7 3.7 0 0 1 5.2 0M4.8 10a7.4 7.4 0 0 1 10.4 0M2.2 7.4a11.1 11.1 0 0 1 15.6 0" />
        </svg>
      )
  }
}

function CableIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect x="2.5" y="12" width="4" height="4.5" rx="0.8" />
      <rect x="13.5" y="3.5" width="4" height="4.5" rx="0.8" />
      <path d="M4.5 12V9.5c0-1.6 1.2-2.5 3-2.5h5c1.8 0 3-.9 3-2.5V8" />
    </svg>
  )
}

const tileBase =
  'relative flex flex-col items-center justify-center gap-0.5 min-w-[68px] sm:min-w-[74px] px-2.5 py-1.5 rounded-xl text-[10px] font-semibold tracking-tight transition active:scale-95 cursor-pointer select-none'
const toolTileBase =
  'relative flex flex-col items-center justify-center gap-0.5 min-w-[54px] sm:min-w-[60px] px-2.5 py-1.5 rounded-xl text-[10px] font-semibold tracking-tight transition active:scale-95 cursor-pointer select-none'

export function Toolbar() {
  const { color, cableLength, cableCount, consoleOpen, status, pduMode, placementKind } = useUi()
  useUi((s) => s.devicesRev)

  const [openMenu, setOpenMenu] = useState<PopoverId | null>(null)
  const dockRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    return useUi.subscribe((s) => {
      if (s.consoleOpen) setOpenMenu(null)
    })
  }, [])

  useEffect(() => {
    if (!openMenu) return
    const onPointerDown = (e: PointerEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) setOpenMenu(null)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null)
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [openMenu])

  const devices = Object.values(session.lab.devices)
  const counts: Partial<Record<DeviceKind, number>> = {}
  for (const d of devices) counts[d.kind] = (counts[d.kind] ?? 0) + 1

  const toggleMenu = (id: PopoverId) => setOpenMenu((cur) => (cur === id ? null : id))

  const isGroupActive = (group: 'end-devices' | 'network' | 'wireless') =>
    openMenu === group || CATEGORY_GROUPS[group].items.some((item) => item.kind === placementKind)

  const activeCategory = openMenu && openMenu !== 'cables' ? CATEGORY_GROUPS[openMenu] : null

  return (
    <div
      ref={dockRef}
      inert={consoleOpen || status !== 'ready'}
      className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-20 transition-all duration-200 w-max max-w-[96vw] ${consoleOpen ? 'opacity-0 pointer-events-none' : ''}`}
    >
      {activeCategory && (
        <div
          role="region"
          aria-label={`${activeCategory.heading} picker`}
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 w-max glass-light rounded-2xl border border-slate-200/90 shadow-xl p-2.5 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold text-slate-800">{activeCategory.heading}</span>
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
              {devices.length} / {MAX_DEVICES}
            </span>
          </div>
          <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${activeCategory.items.length}, 7.5rem)` }}>
            {activeCategory.items.map((item) => {
              const count = counts[item.kind] ?? 0
              const limit = MAX_PER_KIND[item.kind]
              const atLimit = count >= limit || devices.length >= MAX_DEVICES
              const placing = placementKind === item.kind
              return (
                <button
                  key={item.kind}
                  type="button"
                  aria-label={`Place ${item.title}`}
                  aria-pressed={placing}
                  disabled={atLimit}
                  onClick={() => {
                    setOpenMenu(null)
                    getEngine()?.startPlacement(item.kind)
                  }}
                  className={`relative flex flex-col items-center gap-1 px-1.5 pt-1.5 pb-2 rounded-xl border transition ${
                    atLimit
                      ? 'bg-slate-50/80 border-slate-200/70 opacity-50 cursor-not-allowed'
                      : placing
                        ? 'bg-sky-50 border-sky-400 shadow-xs cursor-pointer'
                        : 'bg-white/95 border-slate-200/90 hover:border-sky-300 hover:bg-sky-50/40 shadow-2xs cursor-pointer active:scale-[0.98]'
                  }`}
                >
                  <img src={`/devices/${item.kind}.png`} alt="" draggable={false} className={`w-full aspect-square object-contain pointer-events-none ${FLAT_KINDS.has(item.kind) ? 'px-[8%]' : 'p-[16%]'}`} />
                  <span className="text-[11px] font-semibold text-slate-900 leading-tight text-center">{item.title}</span>
                  <span
                    className={`absolute top-1 right-1 font-mono text-[9px] font-semibold px-1 py-px rounded-md ${
                      atLimit ? 'bg-amber-100 text-amber-800' : 'bg-slate-100/90 text-slate-600'
                    }`}
                  >
                    {count}/{limit}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {openMenu === 'cables' && (
        <div
          role="region"
          aria-label="Cables menu"
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 w-[276px] glass-light rounded-2xl border border-slate-200/90 shadow-xl p-3 flex flex-col gap-2.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-800">Cables</span>
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
              {cableCount} / {MAX_CABLES}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div role="group" aria-label="Cable color" className="flex items-center gap-1.5">
              {SWATCHES.map(([key, label, bg]) => (
                <button
                  key={key}
                  type="button"
                  title={label}
                  aria-label={label}
                  aria-pressed={color === key}
                  onClick={() => useUi.setState({ color: key })}
                  className={`w-5 h-5 rounded-full transition cursor-pointer ${bg} ${color === key ? 'ring-2 ring-offset-2 ring-slate-900' : 'ring-1 ring-slate-300 hover:scale-110'}`}
                />
              ))}
            </div>

            <div role="group" aria-label="Cable length" className="flex items-center gap-0.5 bg-slate-100/90 p-0.5 rounded-lg">
              {(['short', 'default', 'long'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  title={CABLE_LENGTHS[k].title}
                  aria-label={`${CABLE_LENGTHS[k].label} cable`}
                  aria-pressed={cableLength === k}
                  onClick={() => useUi.setState({ cableLength: k })}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                    cableLength === k
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {CABLE_LENGTHS[k].shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => getEngine()?.addCable(color, cableLength)}
              className="rounded-xl py-2 px-2.5 bg-slate-900 hover:bg-slate-800 active:scale-95 text-white text-xs font-medium shadow-xs transition cursor-pointer"
            >
              + Cat6 Cable
            </button>
            <button
              type="button"
              title="Spawn a sky-blue RJ45-to-USB Console Cable"
              onClick={() => getEngine()?.addCable('console', cableLength)}
              className="rounded-xl py-2 px-2.5 bg-sky-500 hover:bg-sky-600 active:scale-95 text-white text-xs font-medium shadow-xs transition cursor-pointer"
            >
              + Console Cable
            </button>
          </div>
        </div>
      )}

      <div className="glass-light rounded-2xl border border-slate-200/80 shadow-lg px-2 py-1.5 flex items-center gap-1 sm:gap-1.5">
        <button
          type="button"
          aria-expanded={openMenu === 'end-devices'}
          onClick={() => toggleMenu('end-devices')}
          className={`${tileBase} ${
            isGroupActive('end-devices')
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-700 hover:bg-white/80 hover:text-slate-900'
          }`}
        >
          <DeviceIcon kind="pc" className="w-[18px] h-[18px]" />
          <span>End Devices</span>
        </button>

        <button
          type="button"
          aria-expanded={openMenu === 'network'}
          onClick={() => toggleMenu('network')}
          className={`${tileBase} ${
            isGroupActive('network')
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-700 hover:bg-white/80 hover:text-slate-900'
          }`}
        >
          <DeviceIcon kind="router" className="w-[18px] h-[18px]" />
          <span>Network</span>
        </button>

        <button
          type="button"
          aria-expanded={openMenu === 'wireless'}
          onClick={() => toggleMenu('wireless')}
          className={`${tileBase} ${
            isGroupActive('wireless')
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-700 hover:bg-white/80 hover:text-slate-900'
          }`}
        >
          <DeviceIcon kind="ap" className="w-[18px] h-[18px]" />
          <span>Wireless</span>
        </button>

        <button
          type="button"
          aria-expanded={openMenu === 'cables'}
          onClick={() => toggleMenu('cables')}
          className={`${tileBase} ${
            openMenu === 'cables'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-700 hover:bg-white/80 hover:text-slate-900'
          }`}
        >
          <span className="relative inline-flex items-center justify-center">
            <CableIcon className="w-[18px] h-[18px]" />
            <span className={`absolute -top-0.5 -right-1.5 w-2 h-2 rounded-full ring-1 ring-white ${SWATCH_BG[color] ?? 'bg-slate-800'}`} />
          </span>
          <span>Cables</span>
        </button>

        <div className="h-7 w-px bg-slate-300/70 mx-0.5" />

        <button
          type="button"
          aria-label="Ping tool"
          aria-pressed={pduMode}
          title="Simple PDU Ping: click a source device, then a destination device"
          onClick={() => {
            setOpenMenu(null)
            unlockPacketAudio()
            getEngine()?.togglePduMode()
          }}
          className={`${toolTileBase} ${
            pduMode
              ? 'bg-sky-600 text-white shadow-sm hover:bg-sky-700'
              : 'text-slate-700 hover:bg-white/80 hover:text-slate-900'
          }`}
        >
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]" aria-hidden="true">
            <rect x="2.5" y="4.5" width="15" height="11" rx="2" />
            <path d="m3.5 6 6.5 4.75L16.5 6" />
          </svg>
          <span>Ping</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setOpenMenu(null)
            getEngine()?.reset()
          }}
          className={`${toolTileBase} text-slate-600 hover:bg-rose-50 hover:text-rose-600`}
        >
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]" aria-hidden="true">
            <path d="M4.5 10a5.5 5.5 0 1 0 1.4-3.7L4.5 7.7" />
            <path d="M4.5 4.2v3.5H8" />
          </svg>
          <span>Reset</span>
        </button>
      </div>
    </div>
  )
}
