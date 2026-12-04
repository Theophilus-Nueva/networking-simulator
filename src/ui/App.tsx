import { useEffect, useRef } from 'react'
import { getEngine, startEngine } from '../lab'
import { useUi } from '../store/ui'
import { Cabinet } from './Cabinet'
import { ContextMenu } from './ContextMenu'
import { DirectCli } from './DirectCli'
import { RackPanel } from './RackPanel'
import { Terminal } from './Terminal'
import { Toast } from './Toast'
import { Toolbar } from './Toolbar'

let started = false

export function App() {
  const container = useRef<HTMLDivElement>(null)
  const status = useUi((s) => s.status)
  const consoleOpen = useUi((s) => s.consoleOpen)
  const zoomedDevice = useUi((s) => s.zoomedDevice)
  const cabinetOpen = useUi((s) => s.cabinetOpen)
  const rackOpen = useUi((s) => s.rackOpen)
  const directCliDevice = useUi((s) => s.directCliDevice)

  useEffect(() => {
    if (!started) {
      started = true
      void startEngine(container.current!)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const ui = useUi.getState()
      if (ui.contextMenu) useUi.setState({ contextMenu: null })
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
      {status === 'ready' && !consoleOpen && !zoomedDevice && !cabinetOpen && !rackOpen && !directCliDevice && (
        <div
          aria-label="Camera controls"
          className="fixed top-4 left-4 z-20 px-3 py-1.5 rounded-xl glass-light text-[11px] font-medium text-slate-600 pointer-events-none select-none hidden sm:flex items-center gap-2"
        >
          <span className="font-mono text-slate-800">WASD</span>
          <span>Move</span>
          <span className="text-slate-300">·</span>
          <span className="font-mono text-slate-800">Q/E</span>
          <span>Height</span>
          <span className="text-slate-300">·</span>
          <span>Drag to look</span>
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
