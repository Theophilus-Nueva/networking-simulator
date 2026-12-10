import { CmdSession } from './cli/cmd'
import { CliSession } from './cli/session'
import { createConsoleState } from './network/lab'
import type { LabEngine } from './scene/engine'
import { useUi } from './store/ui'

export const session = new CliSession()
/** The primary laptop's serial console session, sharing the same network and configs. */
export const laptopSession = new CliSession(session.lab, 'laptop')
session.linkPeer(laptopSession)
/** The primary PC's command prompt, on the same network. */
export const cmd = new CmdSession(session.lab, 'pc')
cmd.onNetwork = () => session.notifyWirelessChanged()
/** The primary wireless laptop's command prompt, on the same network. */
export const laptopCmd = new CmdSession(session.lab, 'laptop')
laptopCmd.onNetwork = () => session.notifyWirelessChanged()

export interface HostSessions {
  cli: CliSession
  cmd: CmdSession
}

const extraSessions = new Map<string, HostSessions>()
const directCliSessions = new Map<string, CliSession>()
let sessionHooks: {
  onNetwork: () => void
  onHostChanged: (hostId: string) => void
  onExit: () => void
} | null = null

export function setExtraSessionHooks(hooks: typeof sessionHooks) {
  sessionHooks = hooks
  for (const [hostId, pair] of extraSessions) bindHostCallbacks(hostId, pair)
  for (const cli of directCliSessions.values()) bindDirectCliCallbacks(cli)
}

function bindDirectCliCallbacks(cli: CliSession) {
  cli.onNetwork = () => sessionHooks?.onNetwork()
  cli.onTerminal = () => useUi.setState((s) => ({ terminalRev: s.terminalRev + 1 }))
}

function bindHostCallbacks(hostId: string, pair: HostSessions) {
  if (!sessionHooks) return
  pair.cli.onNetwork = sessionHooks.onNetwork
  pair.cmd.onNetwork = () => session.notifyWirelessChanged()
  pair.cli.onTerminal = pair.cmd.onTerminal = () => sessionHooks?.onHostChanged(hostId)
  pair.cmd.onExit = sessionHooks.onExit
}

export function getHostSessions(hostId: string): HostSessions {
  if (hostId === 'pc') return { cli: session, cmd }
  if (hostId === 'laptop') return { cli: laptopSession, cmd: laptopCmd }
  let pair = extraSessions.get(hostId)
  if (!pair) {
    const cli = new CliSession(session.lab, hostId)
    const hostCmd = new CmdSession(session.lab, hostId)
    session.linkPeer(cli)
    pair = { cli, cmd: hostCmd }
    bindHostCallbacks(hostId, pair)
    extraSessions.set(hostId, pair)
  }
  return pair
}

export function getDirectCliSession(devId: string): CliSession {
  let cli = directCliSessions.get(devId)
  if (!cli) {
    cli = new CliSession(session.lab, `direct:${devId}`, devId)
    session.linkPeer(cli)
    bindDirectCliCallbacks(cli)
    directCliSessions.set(devId, cli)
  }
  return cli
}

export function removeHostSessions(hostId: string) {
  const direct = directCliSessions.get(hostId)
  if (direct) {
    session.unlinkPeer(direct)
    direct.reset()
    directCliSessions.delete(hostId)
  }
  if (hostId === 'pc') {
    // Do NOT call session.reset() here: when host === 'pc', CliSession.reset() resets the entire lab.
    session.lines.length = 0
    Object.assign(session.consoleState, createConsoleState())
    cmd.reset()
    return
  }
  if (hostId === 'laptop') {
    laptopSession.reset()
    laptopCmd.reset()
    return
  }
  const pair = extraSessions.get(hostId)
  if (!pair) return
  session.unlinkPeer(pair.cli)
  pair.cmd.reset()
  pair.cli.reset()
  extraSessions.delete(hostId)
}

export function resetExtraHostSessions() {
  for (const id of [...extraSessions.keys()]) removeHostSessions(id)
  for (const id of [...directCliSessions.keys()]) removeHostSessions(id)
}

let engine: LabEngine | null = null
export const getEngine = () => engine

/** Three.js loads in its own chunk so the interface paints first. */
export async function startEngine(container: HTMLElement) {
  const { LabEngine } = await import('./scene/engine')
  try {
    engine = new LabEngine(container, session, cmd, laptopSession, laptopCmd)
    useUi.setState({ status: 'ready' })
    if (location.search.includes('debug')) Object.assign(window, { lab: engine })
  } catch (err) {
    console.error(err)
    useUi.setState({ status: 'unsupported' })
  }
}
