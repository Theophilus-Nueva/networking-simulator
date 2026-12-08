import { useEffect, useRef } from 'react'
import { getEngine, session, startEngine } from '../lab'
import type { DeviceKind } from '../network/types'
import { useUi } from '../store/ui'
import { Cabinet } from './Cabinet'
import { ContextMenu } from './ContextMenu'
import { DirectCli } from './DirectCli'
import { RackPanel } from './RackPanel'
import { Terminal } from './Terminal'
import { Toast } from './Toast'
import { Toolbar } from './Toolbar'

const DEVICE_TITLES: Record<DeviceKind, string> = {
  pc: 'Desktop PC',
  laptop: 'Wireless Laptop',
  switch: 'Catalyst Switch',
  router: 'Cisco Router',
  hub: 'Ethernet Hub',
  wlc: 'WLC 2504',
  ap: 'AP 2702',
}

let started = false

export function App() {
  const container = useRef<HTMLDivElement>(null)
  const status = useUi((s) => s.status)
  const consoleOpen = useUi((s) => s.consoleOpen)
  const zoomedDevice = useUi((s) => s.zoomedDevice)
  const cabinetOpen = useUi((s) => s.cabinetOpen)
  const rackOpen = useUi((s) => s.rackOpen)
  const pduMode = useUi((s) => s.pduMode)
  const pduSource = useUi((s) => s.pduSource)
  const placementKind = useUi((s) => s.placementKind)
  const pduSourceLabel = pduSource ? (session.lab.devices[pduSource]?.label ?? pduSource) : null

  useEffect(() => {
    if (!started) {
      started = true
      void startEngine(container.current!)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const ui = useUi.getState()
      if (ui.contextMenu) useUi.setState({ contextMenu: null })
      else if (ui.placementKind) useUi.setState({ placementKind: null })
      else if (ui.pduMode) useUi.setState({ pduMode: false, pduSource: null })
      else if (ui.directCliDevice) useUi.setState({ directCliDevice: null })
      else getEngine()?.closeConsole()
    }
    const preventContextMenu = (e: MouseEvent) => e.preventDefault()
    window.addEventListener('keydown', onKey)
    window.addEventListener('contextmenu', preventContextMenu)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('contextmenu', preventContextMenu)
    }
  }, [])

  return (
    <main>
      <h1 className="sr-only">Interactive 3D Network Lab Simulator</h1>
      <div ref={container} className="fixed inset-0 touch-none" />
      {status === 'loading' && (
        <p role="status" className="fixed inset-0 grid place-items-center text-xs font-medium text-slate-500">Setting up the workbench…</p>
      )}
      {status === 'unsupported' && (
        <p role="alert" className="fixed inset-0 grid place-items-center p-8 text-center text-sm text-slate-700">
          The 3D lab could not start. Turn on hardware acceleration (WebGL 2) or update your browser, then reload.
        </p>
      )}
      <Toolbar />
      <Cabinet />
      <RackPanel />
      {status === 'ready' && pduMode && !consoleOpen && (
        <div
          role="region"
          aria-label="Ping tool prompt"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-40 px-3.5 py-2 rounded-2xl glass-light border border-sky-200 shadow-lg flex items-center gap-2.5 text-xs font-medium text-slate-800 select-none"
        >
          <span className="w-6 h-6 rounded-lg bg-sky-600 text-white grid place-items-center shrink-0">
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5" aria-hidden="true">
              <rect x="2.5" y="4.5" width="15" height="11" rx="2" />
              <path d="m3.5 6 6.5 4.75L16.5 6" />
            </svg>
          </span>
          <span>
            {pduSourceLabel
              ? `Ping from ${pduSourceLabel} -> Click destination device`
              : 'Click a source device to ping from'}
          </span>
          <button
            type="button"
            onClick={() => useUi.setState({ pduMode: false, pduSource: null })}
            className="ml-1 px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-medium cursor-pointer transition"
          >
            Cancel
          </button>
        </div>
      )}
      {status === 'ready' && placementKind && !consoleOpen && (
        <div
          role="region"
          aria-label="Device placement prompt"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-40 px-3.5 py-2 rounded-2xl glass-light border border-sky-200 shadow-lg flex items-center gap-2.5 text-xs font-medium text-slate-800 select-none"
        >
          <span className="w-6 h-6 rounded-lg bg-sky-600 text-white grid place-items-center shrink-0">
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5" aria-hidden="true">
              <path d="M10 4v12M4 10h12" />
            </svg>
          </span>
          <span>
            {placementKind === 'switch' || placementKind === 'router' || placementKind === 'hub'
              ? `Click workbench or 19" Rack to place ${DEVICE_TITLES[placementKind]}`
              : `Click workbench to place ${DEVICE_TITLES[placementKind]}`}
          </span>
          <button
            type="button"
            onClick={() => useUi.setState({ placementKind: null })}
            className="ml-1 px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-medium cursor-pointer transition"
          >
            Cancel
          </button>
        </div>
      )}
      {(consoleOpen || zoomedDevice || cabinetOpen || rackOpen) && (
        <button
          type="button"
          onClick={() => getEngine()?.closeConsole()}
          className="fixed top-4 right-4 z-40 px-3.5 py-2 rounded-xl glass-light text-xs font-medium text-slate-800 hover:bg-white active:scale-95 transition cursor-pointer"
        >
          Step Back (Esc)
        </button>
      )}
      <Terminal />
      <DirectCli />
      <ContextMenu />
      <Toast />
    </main>
  )
}
