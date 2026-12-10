import { type KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getEngine, getHostSessions, session } from '../lab'
import { hostInfo, pcLinkUp } from '../network/reach'
import { activeLaptopAssociation } from '../network/wireless'
import { type FocusDevice, type LaptopApp, type PcApp, type Rect, useUi } from '../store/ui'
import { WifiPanel } from './WifiPanel'
import { AppIcon, NetworkInfoApp, TrayNetworkIcon, WindowsStartIcon } from './WindowsDesktop'
import { APP_META, type DesktopAppId, WINDOWS_WALLPAPER_STYLE } from './windows-meta'
import { WlcBrowser } from './WlcBrowser'

const FADE_MS = 150

const formatClock = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

/** The focused device's Windows-style OS overlay on the 3D monitor or laptop. Mounted only while in view. */
export function Terminal() {
  const rect = useUi((s) => s.consoleRect)
  const [last, setLast] = useState<Rect | null>(null)
  if (rect && rect !== last) setLast(rect)

  useEffect(() => {
    if (rect || !last) return
    const t = setTimeout(() => setLast(null), FADE_MS)
    return () => clearTimeout(t)
  }, [rect, last])

  return last && <TerminalView rect={last} visible={rect !== null} />
}

function TerminalView({ rect, visible }: { rect: Rect; visible: boolean }) {
  const focusDevice = useUi((s) => s.focusDevice)
  const app = useUi((s) => s.app)
  const laptopApp = useUi((s) => s.laptopApp)
  useUi((s) => s.wifiRev)
  useUi((s) => s.terminalRev)

  const [shown, setShown] = useState(false)
  const [openApps, setOpenApps] = useState<Set<DesktopAppId>>(() => new Set())
  const [maximized, setMaximized] = useState(true)
  const [winOffset, setWinOffset] = useState({ x: 0, y: 0 })
  const [startOpen, setStartOpen] = useState(false)
  const [startQuery, setStartQuery] = useState('')
  const [clockText, setClockText] = useState(formatClock)
  const workspaceRef = useRef<HTMLDivElement>(null)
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
    ? ['wifi', 'terminal', 'cmd', 'browser', 'network']
    : ['terminal', 'cmd', 'browser', 'network']

  const host = hostInfo(session.lab, focusDevice)
  const isConnected = isLaptop
    ? !!activeLaptopAssociation(session.lab, focusDevice)
    : pcLinkUp(session.lab, focusDevice)

  const runningApps = new Set(openApps)
  if (activeApp !== 'desktop') runningApps.add(activeApp)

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

  const setActiveApp = (next: PcApp | LaptopApp) => {
    setStartOpen(false)
    if (next !== 'desktop') {
      setOpenApps((prev) => {
        if (prev.has(next)) return prev
        const copy = new Set(prev)
        copy.add(next)
        return copy
      })
    }
    if (isLaptop) useUi.setState({ laptopApp: next as LaptopApp })
    else useUi.setState({ app: next as PcApp })
  }

  const minimizeActive = () => {
    if (activeApp !== 'desktop') {
      setOpenApps((prev) => {
        if (prev.has(activeApp)) return prev
        const copy = new Set(prev)
        copy.add(activeApp)
        return copy
      })
    }
    setStartOpen(false)
    if (isLaptop) useUi.setState({ laptopApp: 'desktop' })
    else useUi.setState({ app: 'desktop' })
  }

  const closeActive = () => {
    if (activeApp !== 'desktop') {
      setOpenApps((prev) => {
        const copy = new Set(prev)
        copy.delete(activeApp)
        return copy
      })
    }
    setStartOpen(false)
    if (isLaptop) useUi.setState({ laptopApp: 'desktop' })
    else useUi.setState({ app: 'desktop' })
  }

  const toggleMaximized = () => {
    setMaximized((was) => {
      if (!was) setWinOffset({ x: 0, y: 0 })
      return !was
    })
  }

  const onTitlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (maximized || e.button !== 0) return
    if ((e.target as HTMLElement).closest('button')) return
    e.preventDefault()
    const ws = workspaceRef.current?.getBoundingClientRect()
    const maxX = ws ? ws.width * 0.068 : 40
    const maxY = ws ? ws.height * 0.068 : 30
    const startX = e.clientX
    const startY = e.clientY
    const originX = winOffset.x
    const originY = winOffset.y

    const onMove = (ev: PointerEvent) => {
      setWinOffset({
        x: Math.max(-maxX, Math.min(maxX, originX + (ev.clientX - startX))),
        y: Math.max(-maxY, Math.min(maxY, originY + (ev.clientY - startY))),
      })
    }
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  const activeMeta = activeApp === 'desktop' ? null : APP_META[activeApp]
  const q = startQuery.trim().toLowerCase()
  const filteredStartApps = apps.filter((id) => {
    if (!q) return true
    const m = APP_META[id]
    return m.label.toLowerCase().includes(q) || m.shortLabel.toLowerCase().includes(q)
  })

  return (
    <section
      aria-label={label}
      inert={!visible}
      style={{
        ...WINDOWS_WALLPAPER_STYLE,
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        fontSize: rect.fontSize,
      }}
      className={`fixed z-30 flex flex-col overflow-hidden transition-opacity duration-150 select-none ${shown && visible ? 'opacity-100' : 'opacity-0'}`}
    >
      {/* Windows Desktop Workspace */}
      <div ref={workspaceRef} className="relative flex-1 min-h-0 overflow-hidden">
        {/* Desktop Shortcut Icons (visible on Desktop or behind restored windows) */}
        {(activeApp === 'desktop' || !maximized) && (
          <div className="p-[0.85em] grid grid-cols-1 gap-[0.55em] w-[5.9em] font-sans">
            {apps.map((id) => {
              const m = APP_META[id]
              return (
                <button
                  key={id}
                  type="button"
                  aria-label={`Desktop: ${m.label}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setActiveApp(id)}
                  className="group flex flex-col items-center gap-[0.28em] px-[0.35em] py-[0.42em] rounded-[0.45em] hover:bg-white/14 active:bg-white/20 text-white transition-colors cursor-pointer"
                >
                  <AppIcon app={id} className="w-[2.05em] h-[2.05em] drop-shadow-md group-hover:scale-105 transition-transform" />
                  <span className="text-[0.72em] leading-[1.15] text-center font-medium text-white/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                    {m.label}
                  </span>
                </button>
              )
            })}
          </div>
        )}

        {/* Active Application Window */}
        {activeMeta && activeApp !== 'desktop' && (
          <div
            style={
              maximized
                ? undefined
                : {
                    left: '7%',
                    top: '7%',
                    width: '86%',
                    height: '86%',
                    transform: `translate(${winOffset.x}px, ${winOffset.y}px)`,
                  }
            }
            className={`absolute flex flex-col overflow-hidden ${
              maximized ? 'inset-0' : 'rounded-[0.65em] shadow-2xl ring-1 ring-black/35'
            }`}
          >
            {/* Windows Title Bar */}
            <div
              onPointerDown={onTitlePointerDown}
              onDoubleClick={toggleMaximized}
              className={`h-[2.05em] shrink-0 flex items-center justify-between pl-[0.65em] font-sans select-none ${
                maximized ? '' : 'cursor-grab active:cursor-grabbing'
              } ${
                activeMeta.dark
                  ? 'bg-[#1c1e24] text-zinc-100 border-b border-white/10'
                  : 'bg-[#eef2f8] text-slate-800 border-b border-slate-200/90'
              }`}
            >
              <div className="flex items-center gap-[0.45em] min-w-0">
                <AppIcon app={activeApp} className="w-[1em] h-[1em] shrink-0" />
                <span className="text-[0.8em] font-medium truncate">{activeMeta.windowTitle}</span>
                {inst && inst.index >= 2 && (
                  <span
                    className={`text-[0.7em] px-[0.45em] py-[0.06em] rounded font-medium shrink-0 ${
                      activeMeta.dark ? 'bg-zinc-800 text-zinc-300' : 'bg-white/80 text-slate-600'
                    }`}
                  >
                    {inst.label}
                  </span>
                )}
              </div>

              <div className="flex items-stretch h-full shrink-0">
                <button
                  type="button"
                  aria-label="Minimize window"
                  title="Minimize"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={minimizeActive}
                  className={`w-[2.4em] grid place-items-center text-[0.78em] transition-colors cursor-pointer ${
                    activeMeta.dark ? 'hover:bg-white/10 text-zinc-300' : 'hover:bg-slate-200/80 text-slate-600'
                  }`}
                >
                  <svg viewBox="0 0 12 12" className="w-[0.85em] h-[0.85em]" aria-hidden="true">
                    <line x1="2" y1="6" x2="10" y2="6" stroke="currentColor" strokeWidth="1.2" />
                  </svg>
                </button>
                <button
                  type="button"
                  aria-label={maximized ? 'Restore window' : 'Maximize window'}
                  title={maximized ? 'Restore Down' : 'Maximize'}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={toggleMaximized}
                  className={`w-[2.4em] grid place-items-center text-[0.78em] transition-colors cursor-pointer ${
                    activeMeta.dark ? 'hover:bg-white/10 text-zinc-300' : 'hover:bg-slate-200/80 text-slate-600'
                  }`}
                >
                  {maximized ? (
                    <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.1" className="w-[0.85em] h-[0.85em]" aria-hidden="true">
                      <rect x="2" y="3.8" width="6.2" height="6.2" />
                      <path d="M4 3.8V2h6v6H8.2" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.1" className="w-[0.85em] h-[0.85em]" aria-hidden="true">
                      <rect x="2" y="2" width="8" height="8" />
                    </svg>
                  )}
                </button>
                <button
                  type="button"
                  aria-label="Close window"
                  title="Close"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={closeActive}
                  className={`w-[2.5em] grid place-items-center text-[0.78em] transition-colors cursor-pointer hover:bg-[#e81123] hover:text-white ${
                    activeMeta.dark ? 'text-zinc-300' : 'text-slate-600'
                  }`}
                >
                  <svg viewBox="0 0 12 12" stroke="currentColor" strokeWidth="1.25" className="w-[0.85em] h-[0.85em]" aria-hidden="true">
                    <line x1="2.5" y1="2.5" x2="9.5" y2="9.5" />
                    <line x1="9.5" y1="2.5" x2="2.5" y2="9.5" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Application Content Body */}
            <div className={`flex-1 min-h-0 flex flex-col overflow-hidden ${activeMeta.dark ? 'bg-black' : 'bg-[#f4f5f7]'}`}>
              {activeApp === 'wifi' ? (
                <WifiPanel device={focusDevice} />
              ) : activeApp === 'browser' ? (
                <WlcBrowser device={focusDevice} />
              ) : activeApp === 'network' ? (
                <NetworkInfoApp device={focusDevice} isLaptop={isLaptop} onLaunch={setActiveApp} />
              ) : (
                <Screen key={`${focusDevice}-${activeApp}`} device={focusDevice} app={activeApp} visible={visible} />
              )}
            </div>
          </div>
        )}

        {/* Windows 11 Start Menu Overlay */}
        {startOpen && (
          <>
            <div
              className="absolute inset-0 z-20"
              onClick={() => setStartOpen(false)}
              aria-hidden="true"
            />
            <div
              role="dialog"
              aria-label="Start menu"
              className="absolute bottom-[0.55em] left-1/2 -translate-x-1/2 z-30 w-[23em] max-w-[92%] rounded-[0.75em] bg-[#161e2e]/95 backdrop-blur-xl border border-white/15 shadow-2xl text-white p-[0.95em] font-sans flex flex-col gap-[0.8em]"
            >
              <form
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
                  placeholder="Type here to search apps"
                  aria-label="Search apps"
                  className="w-full rounded-[0.5em] bg-[#0c1220] border border-white/15 px-[0.75em] py-[0.42em] text-[0.82em] text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
                />
              </form>

              <div>
                <div className="text-[0.72em] font-semibold uppercase tracking-wider text-slate-400 px-[0.25em] mb-[0.45em]">
                  Pinned
                </div>
                {filteredStartApps.length === 0 ? (
                  <div className="text-[0.8em] text-slate-400 py-[1em] text-center">No matching apps</div>
                ) : (
                  <div className="grid grid-cols-3 gap-[0.45em]">
                    {filteredStartApps.map((id) => {
                      const m = APP_META[id]
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-label={`Launch ${m.label}`}
                          onClick={() => setActiveApp(id)}
                          className="flex flex-col items-center gap-[0.3em] px-[0.4em] py-[0.55em] rounded-[0.5em] hover:bg-white/10 active:bg-white/15 transition-colors cursor-pointer"
                        >
                          <AppIcon app={id} className="w-[1.85em] h-[1.85em]" />
                          <span className="text-[0.74em] text-slate-100 text-center leading-tight">{m.label}</span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="pt-[0.65em] border-t border-white/10 flex items-center justify-between gap-[0.5em] text-[0.76em]">
                <div className="flex items-center gap-[0.45em] min-w-0">
                  <span className="w-[1.65em] h-[1.65em] rounded-full bg-sky-500/25 text-sky-300 font-semibold grid place-items-center shrink-0">
                    {host.hostname.slice(0, 1)}
                  </span>
                  <span className="text-slate-200 truncate">{host.hostname} · {host.ip}</span>
                </div>
                <button
                  type="button"
                  aria-label="Exit screen"
                  title="Step back from screen"
                  onClick={() => getEngine()?.closeConsole()}
                  className="p-[0.38em] rounded-[0.42em] hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-[1.1em] h-[1.1em]" aria-hidden="true">
                    <path d="M12 2v10" />
                    <path d="M18.4 6.6a9 9 0 1 1-12.77.04" />
                  </svg>
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Windows 11 Taskbar */}
      <div className="h-[2.45em] shrink-0 z-30 flex items-center justify-between px-[0.55em] bg-[#0f172a]/92 backdrop-blur-md border-t border-white/12 text-slate-100 font-sans">
        {/* Left: Host Pill */}
        <div className="hidden sm:flex items-center gap-[0.35em] px-[0.45em] py-[0.2em] rounded-[0.38em] bg-white/6 text-[0.72em] text-slate-300">
          <span className={`w-[0.45em] h-[0.45em] rounded-full ${isConnected ? 'bg-emerald-400' : 'bg-slate-400'}`} />
          <span className="font-medium truncate max-w-[7em]">{inst?.label ?? host.hostname}</span>
        </div>

        {/* Center: Start + Taskbar Programs */}
        <div className="flex items-center gap-[0.22em] mx-auto">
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
            className={`p-[0.42em] rounded-[0.42em] transition-colors cursor-pointer ${
              startOpen ? 'bg-white/16' : 'hover:bg-white/10'
            }`}
          >
            <WindowsStartIcon className="w-[1.05em] h-[1.05em]" />
          </button>

          <div role="group" aria-label="Programs" className="flex items-center gap-[0.18em]">
            {apps.map((id) => {
              const m = APP_META[id]
              const isActive = activeApp === id
              const isOpen = runningApps.has(id)
              return (
                <button
                  key={id}
                  type="button"
                  aria-label={m.label}
                  title={m.label}
                  aria-pressed={isActive}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setActiveApp(id)}
                  className={`relative flex items-center gap-[0.38em] px-[0.55em] py-[0.32em] rounded-[0.42em] transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-white/14 text-white'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <AppIcon app={id} className="w-[1.05em] h-[1.05em] shrink-0" />
                  <span className="text-[0.74em] font-medium leading-none">{m.shortLabel}</span>
                  {isOpen && (
                    <span
                      aria-hidden="true"
                      className={`absolute bottom-[0.1em] left-1/2 -translate-x-1/2 h-[0.14em] rounded-full transition-all ${
                        isActive ? 'w-[1.15em] bg-sky-400' : 'w-[0.42em] bg-slate-400/75'
                      }`}
                    />
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Right: System Tray + Show Desktop */}
        <div className="flex items-center gap-[0.42em]">
          <button
            type="button"
            aria-label="Network status"
            title={isConnected ? 'Network connected' : 'Network disconnected'}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setActiveApp(isLaptop ? 'wifi' : 'network')}
            className="p-[0.35em] rounded-[0.38em] hover:bg-white/10 text-slate-200 transition-colors cursor-pointer"
          >
            <TrayNetworkIcon isLaptop={isLaptop} connected={isConnected} className="w-[0.95em] h-[0.95em]" />
          </button>
          <span className="text-[0.7em] text-slate-200 tabular-nums leading-none pr-[0.15em]">{clockText}</span>
          <button
            type="button"
            aria-label="Show desktop"
            title="Show desktop"
            onMouseDown={(e) => e.preventDefault()}
            onClick={minimizeActive}
            className="w-[0.42em] h-[1.45em] border-l border-white/20 hover:bg-white/15 rounded-r-[0.2em] transition-colors cursor-pointer"
          />
        </div>
      </div>
    </section>
  )
}

function Screen({ device, app, visible }: { device: FocusDevice; app: 'terminal' | 'cmd'; visible: boolean }) {
  useUi((s) => s.terminalRev) // re-render when the program prints
  const input = useRef<HTMLInputElement>(null)
  const screen = useRef<HTMLDivElement>(null)
  const [line, setLine] = useState({ text: '', caret: 0 })

  const isCmd = app === 'cmd'
  const inst = session.lab.devices[device]
  const isLaptop = inst?.kind === 'laptop' || device.startsWith('laptop')
  const { cli, cmd: hostCmd } = getHostSessions(device)
  const shell = isCmd ? hostCmd : cli
  // While the command prompt holds an SSH/Telnet login, IOS keys (?, Ctrl+Z) go to that remote CLI.
  const ios = isCmd ? hostCmd.remoteCli : cli
  const { connectedDevice, awaitingPassword: password } = cli.consoleState
  const awaitingConfirm = ios?.consoleState.awaitingConfirm ?? null
  const awaitingPassword = isCmd ? (hostCmd.hideInput ? 'remote' : null) : password
  const enabled = isCmd || connectedDevice !== null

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
        className="console-screen w-full flex-1 min-h-0 overflow-y-auto p-3 font-mono leading-[1.4] text-zinc-200 bg-black cursor-text select-text"
      >
        <pre role="log" className="whitespace-pre-wrap break-words m-0 p-0 font-mono">{shell.lines.join('\n')}</pre>
        <div aria-hidden="true" className="whitespace-pre-wrap break-words m-0 p-0">
          <span data-testid="prompt">{shell.prompt}</span>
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
