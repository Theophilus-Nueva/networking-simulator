import { useEffect, useRef } from 'react'
import { getEngine, session } from '../lab'
import { useUi } from '../store/ui'

const KIND_NAMES: Record<string, string> = {
  pc: 'Desktop PC',
  laptop: 'Wireless Laptop',
  switch: '8-Port Managed Switch',
  router: '4-Port Edge Router',
  hub: 'Layer-1 Ethernet Hub',
  wlc: '2504 Wireless Controller',
  ap: 'Wireless Access Point',
}

export function ContextMenu() {
  const menu = useUi((s) => s.contextMenu)
  useUi((s) => s.devicesRev)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menu) return
    const closeOnOutside = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        useUi.setState({ contextMenu: null })
      }
    }
    const dismiss = () => useUi.setState({ contextMenu: null })
    window.addEventListener('pointerdown', closeOnOutside, { capture: true })
    window.addEventListener('wheel', dismiss, { passive: true })
    window.addEventListener('resize', dismiss)
    return () => {
      window.removeEventListener('pointerdown', closeOnOutside, { capture: true })
      window.removeEventListener('wheel', dismiss)
      window.removeEventListener('resize', dismiss)
    }
  }, [menu])

  if (!menu) return null

  const itemCls =
    'w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left text-[12px] font-medium text-slate-800 hover:bg-slate-900/5 active:bg-slate-900/10 transition cursor-pointer'

  if (menu.kind === 'cable') {
    const info = getEngine()?.getCableSummary(menu.cableId)
    if (!info) return null
    const title = info.isConsole ? 'Console Cable' : `${info.colorName} Cat6 Cable`
    const subtitle = info.connectedEnds.length === 2
      ? `${info.connectedEnds[0]} ↔ ${info.connectedEnds[1]}`
      : info.connectedEnds.length === 1
        ? `${info.connectedEnds[0]} (1 end seated)`
        : 'Unplugged'
    const left = Math.max(12, Math.min(menu.x, window.innerWidth - 228))
    const top = Math.max(12, Math.min(menu.y, window.innerHeight - 180))

    return (
      <div
        ref={menuRef}
        role="menu"
        aria-label="Cable actions"
        onContextMenu={(e) => e.preventDefault()}
        style={{ left, top }}
        className="fixed z-50 w-54 p-1.5 rounded-2xl glass-light shadow-xl border border-slate-200/80 select-none"
      >
        <div className="px-3 py-1.5 mb-1 border-b border-slate-200/70">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-slate-900">{title}</span>
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-slate-900/5 text-slate-500">
              {info.lengthLabel}
            </span>
          </div>
          <p className="text-[10px] text-slate-500 truncate mt-0.5">{subtitle}</p>
        </div>

        {info.hasSeatedEnd && (
          <>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                useUi.setState({ contextMenu: null })
                getEngine()?.unplugCable(menu.cableId)
              }}
              className={itemCls}
            >
              <span>Unplug Cable</span>
              <span className="text-[10px] text-slate-400 font-normal">Release</span>
            </button>
            <div className="my-1 border-t border-slate-200/70" />
          </>
        )}

        <button
          type="button"
          role="menuitem"
          onClick={() => {
            useUi.setState({ contextMenu: null })
            getEngine()?.removeCable(menu.cableId)
          }}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left text-[12px] font-semibold text-rose-600 hover:bg-rose-500/10 active:bg-rose-500/15 transition cursor-pointer"
        >
          <span>Delete Cable</span>
        </button>
      </div>
    )
  }

  const inst = session.lab.devices[menu.deviceId]
  if (!inst) return null

  const hasCli = inst.kind !== 'ap' && inst.kind !== 'hub'
  const isBase = inst.index === 1
  const rackSlot = (inst.kind === 'switch' || inst.kind === 'router' || inst.kind === 'hub')
    ? (getEngine()?.isDeviceInRack(inst.id) ?? null)
    : null
  const host = session.lab.hosts[inst.id]
  const ios = session.lab.configs[inst.id]
  const wlc = session.lab.wireless.wlcs[inst.id]
  const subtitle = host
    ? `${KIND_NAMES[inst.kind]} · ${host.ip}`
    : ios
      ? `${KIND_NAMES[inst.kind]} · ${ios.hostname}`
      : wlc
        ? `${KIND_NAMES[inst.kind]} · ${wlc.mgmtIp}`
        : KIND_NAMES[inst.kind] ?? inst.kind

  const left = Math.max(12, Math.min(menu.x, window.innerWidth - 228))
  const top = Math.max(12, Math.min(menu.y, window.innerHeight - 290))

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Device actions"
      onContextMenu={(e) => e.preventDefault()}
      style={{ left, top }}
      className="fixed z-50 w-54 p-1.5 rounded-2xl glass-light shadow-xl border border-slate-200/80 select-none"
    >
      <div className="px-3 py-1.5 mb-1 border-b border-slate-200/70">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-semibold text-slate-900">{inst.label}</span>
          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-slate-900/5 text-slate-500">
            {rackSlot !== null ? `Rack ${rackSlot + 1}U` : isBase ? 'Primary' : 'Cabinet'}
          </span>
        </div>
        <p className="text-[10px] text-slate-500 truncate mt-0.5">{subtitle}</p>
      </div>

      <button type="button" role="menuitem" onClick={() => getEngine()?.zoomToFace(inst.id, 'front')} className={itemCls}>
        <span>View Front</span>
        <span className="text-[10px] text-slate-400 font-normal">Front</span>
      </button>

      <button type="button" role="menuitem" onClick={() => getEngine()?.zoomToFace(inst.id, 'rear')} className={itemCls}>
        <span>View Rear</span>
        <span className="text-[10px] text-slate-400 font-normal">Rear</span>
      </button>

      {hasCli && (
        <button type="button" role="menuitem" onClick={() => getEngine()?.openDeviceCli(inst.id)} className={itemCls}>
          <span>Open CLI</span>
          <span className="text-[10px] text-slate-400 font-normal">
            {inst.kind === 'pc' || inst.kind === 'laptop' ? 'Cmd' : 'CLI'}
          </span>
        </button>
      )}

      {inst.kind === 'laptop' && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            useUi.setState({ contextMenu: null, networkPageRequest: 'wifi' })
            getEngine()?.openLaptop('network', inst.id)
          }}
          className={itemCls}
        >
          <span>Open Wi-Fi</span>
          <span className="text-[10px] text-slate-400 font-normal">WLAN</span>
        </button>
      )}

      {(inst.kind === 'switch' || inst.kind === 'router' || inst.kind === 'hub') && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            useUi.setState({ contextMenu: null })
            if (rackSlot !== null) getEngine()?.unmountFromRack(inst.id)
            else getEngine()?.mountInRack(inst.id)
          }}
          className={itemCls}
        >
          <span>{rackSlot !== null ? 'Move to Workbench' : 'Mount in Rack'}</span>
          <span className="text-[10px] text-slate-400 font-normal">
            {rackSlot !== null ? 'Desk' : '19" U'}
          </span>
        </button>
      )}

      {rackSlot === null && (
        <>
          <div className="my-1 border-t border-slate-200/70" />

          <button type="button" role="menuitem" onClick={() => getEngine()?.rotateDevice90(inst.id)} className={itemCls}>
            <span>Rotate 90°</span>
            <span className="text-[10px] text-slate-400 font-normal">Yaw</span>
          </button>
        </>
      )}

      <div className="my-1 border-t border-slate-200/70" />

      <button
        type="button"
        role="menuitem"
        title={`Remove ${inst.label}`}
        onClick={() => {
          useUi.setState({ contextMenu: null })
          getEngine()?.removeDevice(inst.id)
        }}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left text-[12px] font-semibold text-rose-600 hover:bg-rose-500/10 active:bg-rose-500/15 transition cursor-pointer"
      >
        <span>Remove Device</span>
      </button>
    </div>
  )
}
