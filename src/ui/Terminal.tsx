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
const MINIMIZE_MS = 110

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
  /** The animation the active window plays on its way out: shrink to the taskbar, or close in place. */
  const [leaving, setLeaving] = useState<'minimize' | 'close' | null>(null)
  const minimizeTimer = useRef(0)
  useEffect(() => () => window.clearTimeout(minimizeTimer.current), [])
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
    window.clearTimeout(minimizeTimer.current)
    setLeaving(null)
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

  /** Shrinks the window toward the taskbar, then hides it. */
  const minimizeActive = () => {
    leave('minimize', hideActive)
  }

  /** Plays an exit animation on the active window, then runs `done`. Skips the animation for reduced motion. */
  const leave = (kind: 'minimize' | 'close', done: () => void) => {
    if (activeApp === 'desktop' || leaving) return
    setStartOpen(false)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      done()
      return
    }
    setLeaving(kind)
    minimizeTimer.current = window.setTimeout(() => {
      setLeaving(null)
      done()
    }, MINIMIZE_MS)
  }

  const hideActive = () => {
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

  const closeActive = () => leave('close', removeActive)

  const removeActive = () => {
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

  const showDesktopItems = activeApp === 'desktop' || !maximized
  const railBtn = (active: boolean) =>
    `relative w-[2.3em] h-[2.3em] grid place-items-center rounded-[0.6em] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#f0b24a] ${
      active ? 'bg-white/14' : 'hover:bg-white/9'
    }`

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
      className={`fixed z-30 flex flex-col overflow-hidden transition-opacity duration-150 select-none font-[Segoe_UI_Variable,Segoe_UI,system-ui,sans-serif] ${shown && visible ? 'opacity-100' : 'opacity-0'}`}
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
            const isOpen = runningApps.has(id)
            return (
              <button
                key={id}
                type="button"
                aria-label={m.label}
                title={m.label}
                aria-pressed={isActive}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => (isActive ? minimizeActive() : setActiveApp(id))}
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
          <button
            type="button"
            aria-label="Network status"
            title={isConnected ? 'Network connected' : 'Network disconnected'}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setActiveApp(isLaptop ? 'wifi' : 'network')}
            className={`${railBtn(false)} text-slate-200`}
          >
            <TrayNetworkIcon isLaptop={isLaptop} connected={isConnected} className="w-[1.05em] h-[1.05em]" />
          </button>
          <span className="text-[0.72em] text-slate-300 tabular-nums leading-none px-[0.2em]">
            {clockText}
          </span>
          <button
            type="button"
            aria-label="Show desktop"
            title="Show desktop"
            onMouseDown={(e) => e.preventDefault()}
            onClick={minimizeActive}
            className="w-[0.42em] h-[1.6em] rounded-full bg-white/12 hover:bg-white/30 transition-colors cursor-pointer"
          />
        </div>
      </nav>

      {/* Workspace */}
      <div ref={workspaceRef} className="relative flex-1 min-w-0 overflow-hidden">
        {showDesktopItems && (
            <div className="absolute left-[0.9em] top-[0.9em] grid grid-flow-col grid-rows-[repeat(4,auto)] gap-[0.4em]">
              {apps.map((id) => {
                const m = APP_META[id]
                return (
                  <button
                    key={id}
                    type="button"
                    aria-label={`Desktop: ${m.label}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setActiveApp(id)}
                    className="w-[5.2em] flex flex-col items-center gap-[0.3em] px-[0.3em] py-[0.45em] rounded-[0.5em] hover:bg-white/12 active:bg-white/18 text-white transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#f0b24a]"
                  >
                    <AppIcon app={id} className="w-[2em] h-[2em] drop-shadow-md" />
                    <span className="text-[0.72em] leading-[1.15] text-center font-medium drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                      {m.label}
                    </span>
                  </button>
                )
              })}
            </div>
        )}

        {/* Active application window */}
        {activeMeta && activeApp !== 'desktop' && (
          <div
            style={
              maximized
                ? undefined
                : {
                    left: '6%',
                    top: '6%',
                    width: '86%',
                    height: '84%',
                    transform: `translate(${winOffset.x}px, ${winOffset.y}px)`,
                  }
            }
            className={`absolute flex flex-col overflow-hidden ${
              maximized ? 'inset-0' : 'rounded-[0.7em] shadow-[0_1.2em_3em_rgba(2,8,20,0.6)] ring-1 ring-black/40'
            } ${leaving === 'minimize' ? 'pointer-events-none animate-[winMinimize_110ms_ease-in_forwards]' : leaving === 'close' ? 'pointer-events-none animate-[winClose_110ms_ease-in_forwards]' : 'motion-safe:animate-[winRestore_110ms_ease-out]'}`}
          >
            <div
              onPointerDown={onTitlePointerDown}
              onDoubleClick={toggleMaximized}
              className={`h-[2.05em] shrink-0 flex items-center justify-between pl-[0.7em] select-none ${
                maximized ? '' : 'cursor-grab active:cursor-grabbing'
              } ${
                activeMeta.dark
                  ? 'bg-[#17202b] text-zinc-100 border-b border-white/8'
                  : 'bg-[#e9eef3] text-slate-800 border-b border-slate-300/70'
              }`}
            >
              <div className="flex items-center gap-[0.45em] min-w-0">
                <AppIcon app={activeApp} className="w-[1em] h-[1em] shrink-0" />
                <span className="text-[0.8em] font-medium truncate">{activeMeta.windowTitle}</span>
                {inst && inst.index >= 2 && (
                  <span
                    className={`text-[0.7em] px-[0.45em] py-[0.06em] rounded font-medium shrink-0 ${
                      activeMeta.dark ? 'bg-white/10 text-zinc-300' : 'bg-white/80 text-slate-600'
                    }`}
                  >
                    {inst.label}
                  </span>
                )}
              </div>

              <div className="flex items-stretch h-full shrink-0">
                {(([
                  ['Minimize window', 'Minimize', minimizeActive, <line key="m" x1="2" y1="6" x2="10" y2="6" />],
                  maximized
                    ? ['Restore window', 'Restore Down', toggleMaximized, <g key="r"><rect x="2" y="3.8" width="6.2" height="6.2" /><path d="M4 3.8V2h6v6H8.2" /></g>]
                    : ['Maximize window', 'Maximize', toggleMaximized, <rect key="x" x="2" y="2" width="8" height="8" />],
                ]) as [string, string, () => void, React.ReactNode][]).map(([aria, title, onClick, glyph]) => (
                  <button
                    key={aria}
                    type="button"
                    aria-label={aria}
                    title={title}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={onClick}
                    className={`w-[2.4em] grid place-items-center transition-colors cursor-pointer ${
                      activeMeta.dark ? 'hover:bg-white/10 text-zinc-300' : 'hover:bg-slate-300/60 text-slate-600'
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
                  onClick={closeActive}
                  className={`w-[2.5em] grid place-items-center transition-colors cursor-pointer hover:bg-[#d92c2c] hover:text-white ${
                    activeMeta.dark ? 'text-zinc-300' : 'text-slate-600'
                  }`}
                >
                  <svg viewBox="0 0 12 12" stroke="currentColor" strokeWidth="1.25" className="w-[0.66em] h-[0.66em]" aria-hidden="true">
                    <line x1="2.5" y1="2.5" x2="9.5" y2="9.5" />
                    <line x1="9.5" y1="2.5" x2="2.5" y2="9.5" />
                  </svg>
                </button>
              </div>
            </div>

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

              <div className="flex-1 min-h-0 overflow-y-auto mac-scroll px-[0.5em] py-[0.5em]">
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
