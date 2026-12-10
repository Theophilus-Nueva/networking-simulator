import type { DevId, Lab, VtyLogin } from './types'

/** Remote logins open right now, per lab and device, for `show users` and `show ssh`. */
const open = new WeakMap<Lab, Map<DevId, VtyLogin[]>>()

function forDevice(lab: Lab, devId: DevId): VtyLogin[] {
  let byDev = open.get(lab)
  if (!byDev) open.set(lab, (byDev = new Map()))
  let list = byDev.get(devId)
  if (!list) byDev.set(devId, (list = []))
  return list
}

/** Open logins on a device, in line order. */
export function vtyLogins(lab: Lab, devId: DevId): readonly VtyLogin[] {
  return [...forDevice(lab, devId)].sort((a, b) => a.line - b.line)
}

/** The lowest free vty line number on a device. */
export function freeVtyLine(lab: Lab, devId: DevId): number {
  const used = new Set(forDevice(lab, devId).map((v) => v.line))
  let n = 0
  while (used.has(n)) n++
  return n
}

export function addVtyLogin(lab: Lab, devId: DevId, login: VtyLogin) {
  forDevice(lab, devId).push(login)
}

export function removeVtyLogin(lab: Lab, devId: DevId, login: VtyLogin) {
  const list = forDevice(lab, devId)
  const i = list.indexOf(login)
  if (i !== -1) list.splice(i, 1)
}

/** How many sessions a device's vty lines allow: 0-4 is five lines, 0-15 is sixteen. */
export function vtyLineCount(lab: Lab, devId: DevId): number {
  const key = Object.keys(lab.configs[devId]?.lines ?? {}).find((k) => k.startsWith('vty'))
  const m = key?.match(/vty (\d+) (\d+)/)
  return m ? Number(m[2]) - Number(m[1]) + 1 : 0
}
