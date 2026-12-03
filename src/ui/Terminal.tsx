import { type KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getHostSessions, session } from '../lab'
import { type FocusDevice, type LaptopApp, type PcApp, type Rect, useUi } from '../store/ui'
import { WifiPanel } from './WifiPanel'
import { WlcBrowser } from './WlcBrowser'

const FADE_MS = 150

const PC_APPS: [PcApp, string][] = [['terminal', 'Terminal'], ['cmd', 'Command Prompt'], ['browser', 'Browser']]
const LAPTOP_APPS: [LaptopApp, string][] = [['wifi', 'Wi-Fi'], ['terminal', 'Terminal'], ['cmd', 'Command Prompt'], ['browser', 'Browser']]

/** The focused device's screen, overlaid on the 3D monitor or laptop. Mounted only while in view. */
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
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(id)
  }, [])

  const inst = session.lab.devices[focusDevice]
  const isLaptop = inst?.kind === 'laptop' || focusDevice.startsWith('laptop')
  const isLight = isLaptop ? (laptopApp === 'wifi' || laptopApp === 'browser') : app === 'browser'
  const prefix = inst && inst.index >= 2 ? `${inst.label} ` : ''
  const label = isLaptop
    ? `${prefix}${
        laptopApp === 'terminal'
          ? 'Laptop Console'
          : laptopApp === 'cmd'
            ? 'Laptop Command Prompt'
            : laptopApp === 'browser'
              ? 'Laptop Browser'
              : 'Laptop Wi-Fi'
      }`
    : `${prefix}${app === 'cmd' ? 'Command Prompt' : app === 'browser' ? 'Browser' : 'Console'}`

  return (
    <section
      aria-label={label}
      inert={!visible}
      style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height, fontSize: rect.fontSize }}
      className={`fixed z-30 flex flex-col overflow-hidden transition-opacity duration-150 ${isLight ? 'bg-[#f4f5f7]' : 'bg-black'} ${shown && visible ? 'opacity-100' : 'opacity-0'}`}
    >
      <div
        role="group"
        aria-label="Programs"
        className={`flex shrink-0 ${isLight ? 'bg-slate-200/80 border-b border-slate-200 font-sans' : 'bg-zinc-900 font-mono'}`}
      >
        {isLaptop
          ? LAPTOP_APPS.map(([id, text]) => (
              <button
                key={id}
                type="button"
                aria-pressed={laptopApp === id}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => useUi.setState({ laptopApp: id })}
                className={`px-[1.1em] py-[0.5em] leading-[1.4] cursor-pointer transition-colors ${
                  isLight
                    ? (laptopApp === id ? 'bg-[#f4f5f7] text-slate-900 font-medium' : 'text-slate-500 hover:text-slate-900')
                    : (laptopApp === id ? 'bg-black text-zinc-100' : 'text-zinc-400 hover:text-zinc-100')
                }`}
              >
                {text}
              </button>
            ))
          : PC_APPS.map(([id, text]) => (
              <button
                key={id}
                type="button"
                aria-pressed={app === id}
                onMouseDown={(e) => e.preventDefault()} // keep typing focus
                onClick={() => useUi.setState({ app: id })}
                className={`px-[1.1em] py-[0.5em] leading-[1.4] cursor-pointer transition-colors ${
                  isLight
                    ? (app === id ? 'bg-[#f4f5f7] text-slate-900 font-medium' : 'text-slate-500 hover:text-slate-900')
                    : (app === id ? 'bg-black text-zinc-100' : 'text-zinc-400 hover:text-zinc-100')
                }`}
              >
                {text}
              </button>
            ))}
        {isLaptop ? (
          <div className="ml-auto flex items-center gap-1 pr-2">
            {inst && inst.index >= 2 && (
              <span className="text-[0.78em] px-[0.5em] py-[0.15em] rounded bg-slate-200/70 text-slate-600 font-medium">
                {inst.label}
              </span>
            )}
          </div>
        ) : (
          inst && inst.index >= 2 && (
            <div className="ml-auto flex items-center pr-2">
              <span className="text-[0.78em] px-[0.5em] py-[0.15em] rounded bg-zinc-800 text-zinc-300 font-mono">
                {inst.label}
              </span>
            </div>
          )
        )}
      </div>
      {isLaptop ? (
        laptopApp === 'wifi'
          ? <WifiPanel device={focusDevice} />
          : laptopApp === 'browser'
            ? <WlcBrowser device={focusDevice} />
            : <Screen key={`${focusDevice}-${laptopApp}`} device={focusDevice} app={laptopApp} visible={visible} />
      ) : (
        app === 'browser'
          ? <WlcBrowser device={focusDevice} />
          : <Screen key={`${focusDevice}-${app}`} device={focusDevice} app={app} visible={visible} />
      )}
    </section>
  )
}

function Screen({ device, app, visible }: { device: FocusDevice; app: PcApp; visible: boolean }) {
  useUi((s) => s.terminalRev) // re-render when the program prints
  const input = useRef<HTMLInputElement>(null)
  const screen = useRef<HTMLDivElement>(null)
  const [line, setLine] = useState({ text: '', caret: 0 })

  const isCmd = app === 'cmd'
  const inst = session.lab.devices[device]
  const isLaptop = inst?.kind === 'laptop' || device.startsWith('laptop')
  const { cli, cmd: hostCmd } = getHostSessions(device)
  const shell = isCmd ? hostCmd : cli
  const { connectedDevice, awaitingConfirm, awaitingPassword: password } = cli.consoleState
  const awaitingPassword = isCmd ? null : password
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
    else if (!isCmd && e.key === '?' && !awaitingPassword && !awaitingConfirm) cli.execute(value.trim() ? `${value} ?` : '?')
    else if (!isCmd && ctrl === 'z') {
      setValue('')
      cli.endConfig()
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
        className="console-screen w-full flex-1 min-h-0 overflow-y-auto p-3 font-mono leading-[1.4] text-zinc-200 bg-black cursor-text"
      >
        <pre role="log" className="whitespace-pre-wrap break-words m-0 p-0 font-mono">{shell.lines.join('\n')}</pre>
        <div aria-hidden="true" className="whitespace-pre-wrap break-words m-0 p-0">
          <span data-testid="prompt">{shell.prompt}</span>
          <span>{hideTyped ? '' : text.slice(0, caret)}</span>
          <span className="term-cursor">{(!hideTyped && text[caret]) || ' '}</span>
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
