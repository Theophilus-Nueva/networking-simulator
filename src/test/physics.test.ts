import { expect, it } from 'vitest'
import { CableBody } from '../physics/cable'
import { CABLE_LENGTH, CABLE_LENGTHS, MAX_CABLES, NODES } from '../physics/constants'
import { CableWorld } from '../physics/world'

const loose = (i: number) => {
  const o = (i % 4) * 0.52 - 0.78
  return new CableBody(i % 3 === 2, { x: -4 + o * 0.4, y: 0.142, z: 2.35 + o * 0.38 }, { x: 4 + o * 0.4, y: 0.142, z: 2.55 + o * 0.38 })
}
const length = (c: CableBody) => {
  let t = 0
  for (let i = 0; i < NODES - 1; i++) t += Math.hypot(...[0, 1, 2].map((k) => c.pos[i * 3 + 3 + k] - c.pos[i * 3 + k]))
  return t
}
const settleSteps = (w: CableWorld, max: number) => {
  let n = 0
  while (w.awake && n < max) { w.step(); n++ }
  return n
}

it.each([1, 2, 4, MAX_CABLES])('%i loose cables come to rest and sleep', (n) => {
  const w = new CableWorld()
  for (let i = 0; i < n; i++) w.cables.push(loose(i))
  const steps = settleSteps(w, 3600)
  console.log(n, 'loose cables slept after', (steps / 120).toFixed(1), 's')
  expect(w.awake).toBe(false)
  for (const c of w.cables) {
    expect(c.pos.every(Number.isFinite)).toBe(true)
    expect(Math.abs(length(c) - CABLE_LENGTH)).toBeLessThan(0.6)
  }
})

it.each([
  ['short', CABLE_LENGTHS.short.length, -2.4, 2.4, 0.6],
  ['default', CABLE_LENGTHS.default.length, -4, 4, 0.6],
  ['long', CABLE_LENGTHS.long.length, -12.4, 12.4, 1.2],
] as const)('%s cable (%d units) settles to rest and keeps target length', (_, len, x0, x1, tol) => {
  const w = new CableWorld()
  const c = new CableBody(false, { x: x0, y: 0.142, z: 3.6 }, { x: x1, y: 0.142, z: 3.8 }, len)
  w.cables.push(c)
  const steps = settleSteps(w, 3600)
  expect(w.awake).toBe(false)
  expect(steps).toBeLessThan(3600)
  expect(c.pos.every(Number.isFinite)).toBe(true)
  expect(Math.abs(length(c) - len)).toBeLessThan(tol)
})

it('plugged cables sleep, and dragging one wakes its neighbours', () => {
  const w = new CableWorld()
  const a = loose(0), b = loose(1)
  w.cables.push(a, b)
  a.attach(0, { pos: { x: -3, y: 0.5, z: -1 }, normal: { x: 0, y: 0, z: 1 } })
  a.attach(1, { pos: { x: 3, y: 0.5, z: -1 }, normal: { x: 0, y: 0, z: 1 } })
  const steps = settleSteps(w, 3600)
  console.log('plugged slept after', (steps / 120).toFixed(1), 's')
  expect(w.awake).toBe(false)
  b.dragEnd = 0
  b.wake()
  Object.assign(w.drag, { x: 0, y: 0.1, z: -0.4 })
  let woke = false
  for (let i = 0; i < 480; i++) { w.step(); woke ||= !a.asleep }
  expect(woke).toBe(true)
  b.dragEnd = -1
  settleSteps(w, 3600)
  expect(w.awake).toBe(false)
})

it('drags a plugged cable by its midpoint handle and settles cleanly', () => {
  const w = new CableWorld()
  const c = loose(0)
  w.cables.push(c)
  c.attach(0, { pos: { x: -3, y: 0.5, z: -1 }, normal: { x: 0, y: 0, z: 1 } })
  c.attach(1, { pos: { x: 3, y: 0.5, z: -1 }, normal: { x: 0, y: 0, z: 1 } })
  settleSteps(w, 3600)
  const mid = Math.floor(NODES / 2)
  const startZ = c.pos[mid * 3 + 2]
  c.dragNode = mid
  c.wake()
  Object.assign(w.drag, { x: 0, y: 0.5, z: startZ + 2.5 })
  for (let i = 0; i < 90; i++) w.step()
  expect(c.pos[mid * 3 + 2]).toBeGreaterThan(startZ + 1)
  // Both ends stay anchored
  expect(c.anchors[0]).not.toBeNull()
  expect(c.anchors[1]).not.toBeNull()
  c.dragNode = -1
  c.dampen(0.18)
  c.stillNode(mid)
  c.wake()
  settleSteps(w, 3600)
  expect(w.awake).toBe(false)
})

// Device boxes matching the bench: switch, PC tower, monitor, router.
const COLLIDERS = ([
  [0.25, 0.42, -2.45, 2.44, 0.42, 1.19, 0],
  [-3.553, 1.16, -1.992, 0.63, 1.18, 1.16, 0.3],
  [-5.648, 1.62, -1.386, 1.415, 0.9, 0.11, 0.3],
  [4.85, 0.47, -1.65, 1.64, 0.47, 1.14, -0.28],
] as const).map(([x, y, z, hx, hy, hz, r]) => {
  const c = Math.cos(r), s = Math.sin(r)
  return {
    c: { x, y, z }, h: { x: hx, y: hy, z: hz }, m: [c, 0, -s, 0, 1, 0, s, 0, c],
    reach: { x: (hx + 0.1) * Math.abs(c) + (hz + 0.1) * Math.abs(s), y: hy + 0.1, z: (hx + 0.1) * Math.abs(s) + (hz + 0.1) * Math.abs(c) },
  }
})

it('always comes to rest after random drags and drops', () => {
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const times: number[] = []
  for (let trial = 0; trial < 60; trial++) {
    const w = new CableWorld()
    w.colliders.push(...COLLIDERS)
    const n = 2 + Math.floor(rnd() * 7)
    for (let i = 0; i < n; i++) w.cables.push(loose(i))
    for (let k = 0; k < 3; k++) {
      const c = w.cables[Math.floor(rnd() * n)]
      const end = rnd() < 0.5 ? 0 : 1
      c.anchors[end] = null
      c.dragEnd = end
      c.wake()
      Object.assign(w.drag, { x: rnd() * 16 - 8, y: 0.2 + rnd() * 2, z: rnd() * 9 - 4.5 })
      for (let i = 0; i < 90; i++) w.step()
      c.dragEnd = -1
      if (rnd() < 0.6) c.attach(end, { pos: { x: -1.3 + rnd() * 3, y: 0.43, z: -1.19 }, normal: { x: 0, y: 0, z: 1 } })
      c.dampen(0.18)
      c.wake()
    }
    const s = settleSteps(w, 120 * 30)
    times.push(+(s / 120).toFixed(1))
    expect(w.cables.every((c) => c.pos.every(Number.isFinite))).toBe(true)
  }
  times.sort((a, b) => a - b)
  console.error('settle seconds', times.join(' '))
  expect(times.at(-1)).toBeLessThan(13)
}, 60_000)
