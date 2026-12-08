import { getEngine, session } from '../lab'
import { MAX_DEVICES, MAX_PER_KIND } from '../network/lab'
import { MAX_CABLES } from '../physics/constants'
import { RACK_SLOT_COUNT } from '../scene/rack-mesh'
import { useUi } from '../store/ui'

export function RackPanel() {
  const { rackOpen, consoleOpen, status, selectedRackSlot, color, cableCount } = useUi()
  useUi((s) => s.devicesRev)

  if (!rackOpen || consoleOpen || status !== 'ready') return null

  const engine = getEngine()
  const slotMap = engine?.getRackSlotMap() ?? {}
  const occupiedCount = Object.keys(slotMap).length
  const rackFull = occupiedCount >= RACK_SLOT_COUNT

  const allDevices = Object.values(session.lab.devices)
  const swCount = allDevices.filter((d) => d.kind === 'switch').length
  const rtrCount = allDevices.filter((d) => d.kind === 'router').length
  const hubCount = allDevices.filter((d) => d.kind === 'hub').length
  const canSpawnSw = !rackFull && allDevices.length < MAX_DEVICES && swCount < MAX_PER_KIND.switch
  const canSpawnRtr = !rackFull && allDevices.length < MAX_DEVICES && rtrCount < MAX_PER_KIND.router
  const canSpawnHub = !rackFull && allDevices.length < MAX_DEVICES && hubCount < MAX_PER_KIND.hub

  const benchMountable = allDevices.filter(
    (d): d is typeof d & { kind: 'switch' | 'router' | 'hub' } =>
      (d.kind === 'switch' || d.kind === 'router' || d.kind === 'hub')
      && !(d.id in Object.fromEntries(Object.values(slotMap).map((id) => [id, true]))),
  )

  return (
    <section
      aria-label="Server Rack"
      className="fixed top-4 left-4 z-30 w-64 max-h-[calc(100vh-7rem)] overflow-y-auto flex flex-col gap-2 select-none"
    >
      <div className="glass-light rounded-2xl border border-slate-200/80 shadow-lg px-3.5 py-2.5 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold text-slate-900">19" Server Rack</h2>
          <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 whitespace-nowrap shrink-0">
            {occupiedCount} / {RACK_SLOT_COUNT} U
          </span>
        </div>
        <p className="text-[11px] text-slate-500 leading-snug">
          Click a mounted unit to inspect ports, right-click for CLI, or drag cables into ports.
        </p>

        <div className="flex flex-col gap-1 mt-0.5">
          {Array.from({ length: RACK_SLOT_COUNT }, (_, idx) => RACK_SLOT_COUNT - 1 - idx).map((slot) => {
            const devId = slotMap[slot]
            const inst = devId ? session.lab.devices[devId] : null
            const selected = !inst && selectedRackSlot === slot
            return (
              <div
                key={slot}
                className={`flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1 text-[11px] transition ${
                  inst
                    ? 'bg-white border-slate-200 shadow-2xs'
                    : selected
                      ? 'bg-emerald-50/90 border-emerald-400'
                      : 'bg-slate-50/80 border-slate-200/70'
                }`}
              >
                <span className="font-mono text-[10px] font-semibold text-slate-500 w-6 shrink-0">{slot + 1}U</span>
                {inst ? (
                  <>
                    <button
                      type="button"
                      onClick={() => engine?.zoomToPorts(inst.id)}
                      className="flex-1 text-left font-medium text-slate-800 hover:text-sky-600 truncate cursor-pointer"
                    >
                      {inst.label}
                    </button>
                    {inst.kind !== 'hub' && (
                      <button
                        type="button"
                        onClick={() => engine?.openDeviceCli(inst.id)}
                        className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-mono text-[10px] cursor-pointer"
                      >
                        CLI
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={`Unmount ${inst.label}`}
                      title={`Move ${inst.label} back to workbench`}
                      onClick={() => engine?.unmountFromRack(inst.id)}
                      className="text-slate-400 hover:text-rose-600 font-semibold leading-none cursor-pointer px-1"
                    >
                      ×
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    aria-label={`Select slot ${slot + 1}U`}
                    aria-pressed={selected}
                    onClick={() => engine?.selectRackSlot(slot)}
                    className={`flex-1 text-left cursor-pointer ${
                      selected ? 'font-semibold text-emerald-700' : 'text-slate-400 hover:text-slate-700'
                    }`}
                  >
                    {selected ? 'Target slot' : 'Empty'}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {benchMountable.length > 0 && !rackFull && (
        <div className="glass-light rounded-2xl border border-slate-200/80 shadow-lg px-3 py-2 flex flex-col gap-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Mount from Workbench
          </div>
          <div className="flex flex-wrap gap-1.5">
            {benchMountable.map((d) => (
              <button
                key={d.id}
                type="button"
                onPointerEnter={() => engine?.previewRackMount(d.kind, d.id)}
                onPointerLeave={() => engine?.previewRackMount(null)}
                onClick={() => {
                  engine?.previewRackMount(null)
                  engine?.mountInRack(d.id, selectedRackSlot)
                }}
                className="px-2 py-1 rounded-lg bg-white border border-slate-200 hover:border-sky-400 hover:text-sky-700 text-[11px] font-medium text-slate-800 shadow-2xs transition cursor-pointer"
              >
                Mount {d.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="glass-light rounded-2xl border border-slate-200/80 shadow-lg px-3 py-2 flex flex-col gap-1.5">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          Load New to Rack
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!canSpawnSw}
            onPointerEnter={() => engine?.previewRackMount('switch')}
            onPointerLeave={() => engine?.previewRackMount(null)}
            onClick={() => engine?.spawnInRack('switch', selectedRackSlot)}
            className="flex-1 py-1.5 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-[11px] font-medium transition cursor-pointer disabled:cursor-not-allowed"
          >
            + Switch
          </button>
          <button
            type="button"
            disabled={!canSpawnRtr}
            onPointerEnter={() => engine?.previewRackMount('router')}
            onPointerLeave={() => engine?.previewRackMount(null)}
            onClick={() => engine?.spawnInRack('router', selectedRackSlot)}
            className="flex-1 py-1.5 px-2 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-[11px] font-medium transition cursor-pointer disabled:cursor-not-allowed"
          >
            + Router
          </button>
          <button
            type="button"
            disabled={!canSpawnHub}
            onPointerEnter={() => engine?.previewRackMount('hub')}
            onPointerLeave={() => engine?.previewRackMount(null)}
            onClick={() => engine?.spawnInRack('hub', selectedRackSlot)}
            className="flex-1 py-1.5 px-2 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-[11px] font-medium transition cursor-pointer disabled:cursor-not-allowed"
          >
            + Hub
          </button>
        </div>
        <button
          type="button"
          disabled={cableCount >= MAX_CABLES}
          onClick={() => engine?.addCable(color, 'short')}
          className="w-full py-1.5 px-2 rounded-lg bg-white border border-slate-200 hover:border-sky-400 hover:text-sky-700 disabled:opacity-50 text-slate-800 text-[11px] font-medium transition cursor-pointer disabled:cursor-not-allowed"
        >
          + Short Patch Cable
        </button>
      </div>
    </section>
  )
}
