import { getEngine, session } from '../lab'
import { MAX_DEVICES, MAX_PER_KIND } from '../network/lab'
import type { DeviceKind } from '../network/types'
import { useUi } from '../store/ui'

const META: Record<DeviceKind, { title: string; spec: string }> = {
  pc: { title: 'Desktop PC', spec: 'Eth0 · USB Console' },
  laptop: { title: 'Wireless Laptop', spec: 'Wi-Fi 6E · USB Console' },
  switch: { title: 'Catalyst Switch', spec: '8× Fa0/1-8 · CON' },
  router: { title: 'Cisco Router', spec: '4× Gig0/0-3 · CON' },
  wlc: { title: 'Wireless Controller', spec: 'AIR-CT2504 · 4× G · CON' },
  ap: { title: 'Access Point', spec: 'AIR-CAP2702I · Eth0 · CAPWAP' },
}

export function Cabinet() {
  const { cabinetOpen, consoleOpen, status, hoveredCabinetKind } = useUi()
  useUi((s) => s.devicesRev)

  if (!cabinetOpen || consoleOpen || status !== 'ready') return null

  const devices = Object.values(session.lab.devices)
  const extraDevices = devices.filter((d) => d.index >= 2)
  const counts: Partial<Record<DeviceKind, number>> = {}
  for (const d of devices) counts[d.kind] = (counts[d.kind] ?? 0) + 1

  const hoverMeta = hoveredCabinetKind ? META[hoveredCabinetKind] : null
  const hoverCount = hoveredCabinetKind ? (counts[hoveredCabinetKind] ?? 0) : 0
  const hoverLimit = hoveredCabinetKind ? MAX_PER_KIND[hoveredCabinetKind] : 0
  const hoverFull = hoverCount >= hoverLimit || devices.length >= MAX_DEVICES

  return (
    <>
      <section
        aria-label="Equipment Cabinet"
        className="fixed top-4 left-4 z-30 max-w-xs flex flex-col gap-2 pointer-events-none select-none"
      >
        <div className="glass-light rounded-2xl border border-slate-200/80 shadow-lg px-3.5 py-2.5 pointer-events-auto">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xs font-semibold text-slate-900">Equipment Cabinet</h2>
            <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 whitespace-nowrap shrink-0">
              {devices.length} / {MAX_DEVICES}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1 leading-snug">
            Click any 3D device on the shelves to place it onto the workbench.
          </p>
        </div>

        {extraDevices.length > 0 && (
          <div className="glass-light rounded-2xl border border-slate-200/80 shadow-lg px-3 py-2 pointer-events-auto flex flex-col gap-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Added Hardware ({extraDevices.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {extraDevices.map((d) => (
                <div
                  key={d.id}
                  className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-2 py-1 text-[11px] shadow-2xs"
                >
                  <button
                    type="button"
                    onClick={() => getEngine()?.focusDevice(d.id)}
                    className="font-medium text-slate-800 hover:text-sky-600 cursor-pointer"
                  >
                    {d.label}
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${d.label}`}
                    onClick={() => getEngine()?.removeDevice(d.id)}
                    className="ml-0.5 text-slate-400 hover:text-rose-600 font-semibold leading-none cursor-pointer px-0.5"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {hoverMeta && (
        <div
          role="region"
          aria-label="Hovered equipment"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-30 pointer-events-none glass-light rounded-full border border-slate-200/90 shadow-lg px-4 py-1.5 flex items-center gap-2.5 text-xs select-none"
        >
          <span className="font-semibold text-slate-900">{hoverMeta.title}</span>
          <span className="text-slate-400">·</span>
          <span className="text-slate-500 font-mono text-[11px]">{hoverMeta.spec}</span>
          <span className="text-slate-400">·</span>
          <span className="font-mono text-[11px] text-slate-600">{hoverCount}/{hoverLimit} on bench</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${hoverFull ? 'bg-amber-100 text-amber-800' : 'bg-sky-500 text-white'}`}>
            {hoverFull ? 'Limit reached' : 'Click to add'}
          </span>
        </div>
      )}
    </>
  )
}
