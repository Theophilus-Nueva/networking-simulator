import { getEngine } from '../lab'
import { CABLE_LENGTHS, MAX_CABLES } from '../physics/constants'
import { useUi } from '../store/ui'

const SWATCHES = [
  ['gray', 'Dark Gray Cat6', 'bg-slate-800'],
  ['blue', 'Blue Cat6', 'bg-blue-600'],
  ['yellow', 'Yellow Cat6', 'bg-amber-400'],
  ['red', 'Red Cat6', 'bg-rose-500'],
] as const

const button = 'rounded-xl active:scale-95 text-xs font-medium shadow-sm transition cursor-pointer py-1.5'
const solid = `${button} px-3 text-white`
const outline = `${button} px-2.5 bg-white border border-slate-200`

export function Toolbar() {
  const { color, cableLength, cableCount, consoleOpen, status, wifiConnected, cabinetOpen, rackOpen } = useUi()
  return (
    <div
      inert={consoleOpen || status !== 'ready'}
      className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-20 transition-all duration-200 w-max max-w-[96vw] ${consoleOpen ? 'opacity-0 pointer-events-none' : ''}`}
    >
      <div className="glass-light rounded-2xl px-3 py-2 flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
        <div role="group" aria-label="Cable color" className="flex items-center gap-1.5 pr-1 border-r border-slate-200/80">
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

        <div role="group" aria-label="Cable length" className="flex items-center gap-0.5 pr-1 border-r border-slate-200/80">
          {(['short', 'default', 'long'] as const).map((k) => (
            <button
              key={k}
              type="button"
              title={CABLE_LENGTHS[k].title}
              aria-label={`${CABLE_LENGTHS[k].label} cable`}
              aria-pressed={cableLength === k}
              onClick={() => useUi.setState({ cableLength: k })}
              className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                cableLength === k
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {CABLE_LENGTHS[k].shortLabel}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => getEngine()?.addCable(color, cableLength)} className={`${solid} bg-slate-900 hover:bg-slate-800`}>
            + Add Cable
          </button>
          <button
            type="button"
            title="Spawn a sky-blue RJ45-to-USB Console Cable"
            onClick={() => getEngine()?.addCable('console', cableLength)}
            className={`${solid} bg-sky-500 hover:bg-sky-600`}
          >
            + Console Cable
          </button>
          <span className="font-mono text-[10px] text-slate-500 hidden sm:inline">{cableCount} / {MAX_CABLES}</span>
        </div>

        <div className="h-5 w-px bg-slate-200/80 hidden sm:block" />

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-pressed={cabinetOpen}
            title="Walk up to the 3D Equipment Cabinet to add more devices"
            onClick={() => getEngine()?.toggleCabinet()}
            className={cabinetOpen ? `${solid} bg-slate-900 hover:bg-slate-800` : `${outline} hover:bg-slate-100 text-slate-800`}
          >
            Cabinet
          </button>
          <button
            type="button"
            aria-pressed={rackOpen}
            title='Inspect the 19" Server Rack to mount and wire switches & routers'
            onClick={() => getEngine()?.toggleRack()}
            className={rackOpen ? `${solid} bg-slate-900 hover:bg-slate-800` : `${outline} hover:bg-slate-100 text-slate-800`}
          >
            Rack
          </button>
          <button type="button" title="Terminal: switch and router console" onClick={() => getEngine()?.openConsole('terminal')} className={`${outline} font-mono hover:bg-slate-100 text-slate-800`}>
            &gt;_ Console
          </button>
          <button
            type="button"
            title="Command Prompt: ping and ipconfig from the PC"
            onClick={() => getEngine()?.openConsole('cmd')}
            className={`${outline} font-mono hover:bg-slate-100 text-slate-800`}
          >
            C:\ CMD
          </button>
          <button
            type="button"
            title="Wireless Laptop: Wi-Fi settings and Command Prompt"
            onClick={() => getEngine()?.openLaptop()}
            className={`${outline} inline-flex items-center gap-1.5 hover:bg-slate-100 text-slate-800`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${wifiConnected ? 'bg-emerald-500' : 'bg-slate-400'}`} />
            Laptop
          </button>
          <button type="button" onClick={() => getEngine()?.autoWire()} className={`${outline} hover:bg-slate-100 text-slate-700`}>
            Auto-Wire
          </button>
          <button
            type="button"
            onClick={() => getEngine()?.reset()}
            className={`${outline} hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-slate-600`}
          >
            Reset
          </button>
        </div>
      </div>
    </div>
  )
}
