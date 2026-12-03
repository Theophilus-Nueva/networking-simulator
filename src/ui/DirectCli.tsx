import { type KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getDirectCliSession, session } from '../lab'
import { useUi } from '../store/ui'

export function DirectCli() {
  const deviceId = useUi((s) => s.directCliDevice)
  useUi((s) => s.devicesRev)
  if (!deviceId || !session.lab.devices[deviceId]) return null
  return <DirectCliModal key={deviceId} deviceId={deviceId} />
}

function DirectCliModal({ deviceId }: { deviceId: string }) {
  useUi((s) => s.terminalRev)
  const input = useRef<HTMLInputElement>(null)
  const screen = useRef<HTMLDivElement>(null)
  const [line, setLine] = useState({ text: '', caret: 0 })

  const inst = session.lab.devices[deviceId]!
  const cli = getDirectCliSession(deviceId)
  const { awaitingConfirm, awaitingPassword } = cli.consoleState
  const cfg = session.lab.configs[deviceId]
  const wlc = session.lab.wireless.wlcs[deviceId]
  const subLabel = cfg ? `${cfg.hostname} · ${cfg.model}` : wlc ? `${wlc.hostname} · ${wlc.model}` : inst.id

  useEffect(() => {
    input.current?.focus({ preventScroll: true })
  }, [deviceId])

  useLayoutEffect(() => {
    const el = screen.current
    if (el) el.scrollTop = el.scrollHeight
  })

  const sync = () => {
    const el = input.current
    if (!el) return
    setLine({ text: el.value, caret: el.selectionStart ?? el.value.length })
  }

  const setValue = (value: string) => {
    const el = input.current
    if (!el) return
    el.value = value
    el.setSelectionRange(value.length, value.length)
    sync()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const { value } = e.currentTarget
    const ctrl = e.ctrlKey ? e.key.toLowerCase() : ''
    if (e.key === 'Tab') setValue(cli.complete(value))
    else if (e.key === '?' && !awaitingPassword && !awaitingConfirm) cli.execute(value.trim() ? `${value} ?` : '?')
    else if (ctrl === 'z') {
      setValue('')
      cli.endConfig()
    } else if (ctrl === 'c') {
      cli.interrupt(value)
      setValue('')
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const entry = cli.historyStep(e.key === 'ArrowUp' ? -1 : 1)
      if (entry !== null) setValue(entry)
    } else return
    e.preventDefault()
  }

  const hideTyped = awaitingPassword !== null
  const { text, caret } = line

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) useUi.setState({ directCliDevice: null })
      }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/35 backdrop-blur-[2px] p-4"
    >
      <section
        role="dialog"
        aria-label="Direct CLI"
        aria-modal="true"
        className="w-full max-w-3xl h-[min(520px,78vh)] rounded-2xl bg-zinc-950 text-zinc-200 border border-white/15 shadow-2xl overflow-hidden flex flex-col text-[12px]"
      >
        <div className="flex items-center justify-between gap-3 px-4 py-2 bg-zinc-900 border-b border-white/10 select-none">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-zinc-100">{inst.label}</span>
            <span className="text-zinc-400 truncate">· {subLabel}</span>
            <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[10px] font-medium">
              Direct CLI
            </span>
          </div>
          <button
            type="button"
            onClick={() => useUi.setState({ directCliDevice: null })}
            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-zinc-200 text-[11px] font-medium transition cursor-pointer"
          >
            Close
          </button>
        </div>

        <div
          ref={screen}
          onClick={() => {
            if (!window.getSelection()?.toString()) {
              input.current?.focus({ preventScroll: true })
              sync()
            }
          }}
          className="console-screen w-full flex-1 min-h-0 overflow-y-auto p-3.5 font-mono leading-[1.42] text-zinc-200 bg-black cursor-text"
        >
          <pre role="log" className="whitespace-pre-wrap break-words m-0 p-0 font-mono">{cli.lines.join('\n')}</pre>
          <div aria-hidden="true" className="whitespace-pre-wrap break-words m-0 p-0">
            <span data-testid="direct-cli-prompt">{cli.prompt}</span>
            <span>{hideTyped ? '' : text.slice(0, caret)}</span>
            <span className="term-cursor">{(!hideTyped && text[caret]) || ' '}</span>
            <span>{hideTyped ? '' : text.slice(caret + 1)}</span>
          </div>
        </div>

        <form
          autoComplete="off"
          className="fixed -top-24 -left-24 w-px h-px opacity-0 overflow-hidden"
          onSubmit={(e) => {
            e.preventDefault()
            const { value } = input.current!
            setValue('')
            cli.execute(value)
          }}
        >
          <input
            ref={input}
            aria-label="Direct CLI input"
            className="text-[16px]"
            type={awaitingPassword ? 'password' : 'text'}
            spellCheck={false}
            autoComplete={awaitingPassword ? 'one-time-code' : 'off'}
            autoCorrect="off"
            autoCapitalize="off"
            onKeyDown={onKeyDown}
            onInput={sync}
            onSelect={sync}
          />
        </form>
      </section>
    </div>
  )
}
