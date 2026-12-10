import { expect, it } from 'vitest'
import { CableBody } from '../physics/cable'
import { CABLE_LENGTH, CABLE_LENGTHS, MAX_CABLES } from '../physics/constants'
import { CableWorld } from '../physics/world'

const loose = (i: number) => {
  const o = (i % 4) * 0.52 - 0.78
  return new CableBody(i % 3 === 2, { x: -4 + o * 0.4, y: 0.142, z: 2.35 + o * 0.38 }, { x: 4 + o * 0.4, y: 0.142, z: 2.55 + o * 0.38 })
}
const length = (c: CableBody) => {
  let t = 0
  for (let i = 0; i < c.n - 1; i++) t += Math.hypot(...[0, 1, 2].map((k) => c.pos[i * 3 + 3 + k] - c.pos[i * 3 + k]))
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
  const mid = Math.floor(c.n / 2)
  const startZ = c.pos[mid * 3 + 2]
  c.dragNode = mid
  c.wake()
  // Pull the loop back toward the plugs: a stiff cable rests against the desk's far edge.
  Object.assign(w.drag, { x: 0, y: 0.5, z: startZ - 2.5 })
  for (let i = 0; i < 90; i++) w.step()
  expect(c.pos[mid * 3 + 2]).toBeLessThan(startZ - 1)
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
}, 240_000)

function minSegCrossSep(A: CableBody, B: CableBody, same: boolean) {
  let crossings = 0
  let minSep = Infinity
  const p = A.pos
  const q = B.pos
  for (let i = 0; i < A.n - 1; i++) {
    const o0 = i * 3
    const ax0 = p[o0], ay0 = p[o0 + 1], az0 = p[o0 + 2]
    const ax1 = p[o0 + 3], ay1 = p[o0 + 4], az1 = p[o0 + 5]
    for (let j = same ? i + 3 : 0; j < B.n - 1; j++) {
      const u0 = j * 3
      const bx0 = q[u0], by0 = q[u0 + 1], bz0 = q[u0 + 2]
      const bx1 = q[u0 + 3], by1 = q[u0 + 4], bz1 = q[u0 + 5]
      // 2D XZ intersection test between segments
      const dax = ax1 - ax0, daz = az1 - az0
      const dbx = bx1 - bx0, dbz = bz1 - bz0
      const den = dax * dbz - daz * dbx
      if (Math.abs(den) < 1e-8) continue
      const rx = bx0 - ax0, rz = bz0 - az0
      const s = (rx * dbz - rz * dbx) / den
      const t = (rx * daz - rz * dax) / den
      if (s < 0 || s > 1 || t < 0 || t > 1) continue
      crossings++
      const py = ay0 + (ay1 - ay0) * s
      const qy = by0 + (by1 - by0) * t
      minSep = Math.min(minSep, Math.abs(qy - py))
    }
  }
  return { crossings, minSep }
}

it('crossing and self-looping console cables separate vertically without overlapping', () => {
  const w = new CableWorld()
  // Two crossing flat console cables on the desk
  const a = new CableBody(true, { x: -3.5, y: 0.021, z: 1.5 }, { x: 3.5, y: 0.021, z: 4.5 }, 10)
  const b = new CableBody(true, { x: -3.5, y: 0.021, z: 4.5 }, { x: 3.5, y: 0.021, z: 1.5 }, 10)
  // Self-looping plugged console cable (alpha curve stays crossed like a plugged cord). It is 10 units
  // long: a stiff 6-unit cable springs out of a loop this tight instead of holding it.
  const loop = new CableBody(true, { x: -1.0, y: 0.021, z: 1.4 }, { x: 1.0, y: 0.021, z: 1.4 }, 10)
  for (let i = 0; i < loop.n; i++) {
    const s = (i / (loop.n - 1)) * 2 - 1
    loop.pos[i * 3] = 2.88 * (s * s * s - 0.45 * s)
    loop.pos[i * 3 + 1] = 0.021
    loop.pos[i * 3 + 2] = 4.28 - 2.88 * s * s
  }
  loop.prev.set(loop.pos)
  loop.snapshot.set(loop.pos)
  loop.updateBounds()
  loop.attach(0, { pos: { x: loop.pos[0], y: 0.021, z: loop.pos[2] - 0.3 }, normal: { x: 0, y: 0, z: 1 } })
  loop.attach(1, { pos: { x: loop.pos[loop.last], y: 0.021, z: loop.pos[loop.last + 2] - 0.3 }, normal: { x: 0, y: 0, z: 1 } })

  w.cables.push(a, b, loop)
  const steps = settleSteps(w, 3600)
  expect(w.awake).toBe(false)
  expect(steps).toBeLessThan(3600)

  const crossAB = minSegCrossSep(a, b, false)
  expect(crossAB.crossings).toBeGreaterThanOrEqual(1)
  expect(crossAB.minSep).toBeGreaterThanOrEqual(2 * 0.021)

  const crossLoop = minSegCrossSep(loop, loop, true)
  expect(crossLoop.crossings).toBeGreaterThanOrEqual(1)
  expect(crossLoop.minSep).toBeGreaterThanOrEqual(2 * 0.021)
})
