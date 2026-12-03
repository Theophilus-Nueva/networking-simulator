import type { CableBody, Collider, Vec3 } from './cable'
import { CONSTRAINT_ITERS, FIXED_DT, NODES } from './constants'

const SLEEP_WINDOW = 30 // steps (0.25 s)
const SLEEP_WINDOWS = 2
const QUIET = 0.0025 // max drift per window that still counts as resting
const MOVING = 0.02
// Crossing wires can jitter forever. Tolerance for calling that "at rest" grows with
// time since the user last touched the cable, and is unlimited after MAX_AWAKE.
const PATIENCE = 8 // windows (2 s)
const MAX_AWAKE = 40 // windows (10 s)

export class CableWorld {
  readonly cables: CableBody[] = []
  readonly colliders: Collider[] = []
  readonly drag: Vec3 = { x: 0, y: 0, z: 0 }
  private tick = 0

  get awake() {
    return this.cables.some((c) => !c.asleep)
  }

  wakeAll() {
    for (const c of this.cables) c.wake()
  }

  step() {
    const { cables } = this
    for (const c of cables) if (!c.asleep) c.integrate(FIXED_DT)
    for (let iter = 0; iter < CONSTRAINT_ITERS; iter++) {
      for (const c of cables) if (!c.asleep) c.solve(iter, this.drag, this.colliders)
      if (iter === 4 || iter === CONSTRAINT_ITERS - 1) this.collideCables()
    }
    if (++this.tick % SLEEP_WINDOW === 0) for (const c of cables) if (!c.asleep) settle(c)
  }

  private collideCables() {
    const { cables } = this
    for (const c of cables) if (!c.asleep) c.updateBounds()
    for (let a = 0; a < cables.length; a++) {
      for (let b = a; b < cables.length; b++) {
        if (cables[a].asleep && cables[b].asleep) continue
        collidePair(cables[a], cables[b], a === b)
      }
    }
  }
}

function collidePair(A: CableBody, B: CableBody, same: boolean) {
  const minDist = (A.radius + B.radius) * 1.15 + 0.014
  const minSq = minDist * minDist
  // A sleeping cable wakes when a moving one comes near (or leaves from under it).
  const canWake = !same && ((A.asleep && B.moving) || (B.asleep && A.moving))
  const range = canWake ? minDist * 2 : minDist
  const rangeSq = range * range
  if (!same) {
    for (let k = 0; k < 3; k++) if (A.min[k] - range > B.max[k] || B.min[k] - range > A.max[k]) return
  }
  const p = A.pos
  const q = B.pos
  for (let i = 1; i < NODES - 1; i++) {
    const o = i * 3
    if (!same) {
      let out = false
      for (let k = 0; k < 3; k++) if (p[o + k] + range < B.min[k] || p[o + k] - range > B.max[k]) out = true
      if (out) continue
    }
    for (let j = same ? i + 3 : 1; j < NODES - 1; j++) {
      const u = j * 3
      const dx = q[u] - p[o]
      if (dx > range || dx < -range) continue
      const dz = q[u + 2] - p[o + 2]
      if (dz > range || dz < -range) continue
      const dy = q[u + 1] - p[o + 1]
      const sq = dx * dx + dy * dy + dz * dz
      if (sq >= rangeSq || sq <= 1e-8) continue
      if (canWake) {
        if (A.asleep) nudge(A, B)
        if (B.asleep) nudge(B, A)
      }
      if (sq >= minSq) continue
      const dist = Math.sqrt(sq)
      const push = ((minDist - dist) * 0.45) / dist
      const wa = A.asleep ? 0 : B.asleep ? 2 : 1
      const wb = B.asleep ? 0 : A.asleep ? 2 : 1
      if (wa) {
        p[o] -= dx * push * wa
        p[o + 1] = Math.max(A.radius, p[o + 1] - dy * push * wa)
        p[o + 2] -= dz * push * wa
      }
      if (wb) {
        q[u] += dx * push * wb
        q[u + 1] = Math.max(B.radius, q[u + 1] + dy * push * wb)
        q[u + 2] += dz * push * wb
      }
    }
  }
}

/** Wakes a cable by contact; it only counts as moving once it actually moves. */
function nudge(c: CableBody, by: CableBody) {
  const { age } = c
  c.wake()
  c.age = by.dragEnd !== -1 ? 0 : age
  c.moving = false
}

function settle(c: CableBody) {
  const { pos, snapshot } = c
  let worst = 0
  for (let i = 0; i < pos.length; i++) worst = Math.max(worst, Math.abs(pos[i] - snapshot[i]))
  snapshot.set(pos)
  c.moving = c.dragEnd !== -1 || worst > MOVING
  if (c.dragEnd !== -1) c.age = 0
  else c.age++
  const limit = c.age > MAX_AWAKE ? Infinity : QUIET * (1 + Math.max(0, c.age - PATIENCE) * 0.4)
  c.quietWindows = c.dragEnd === -1 && worst < limit ? c.quietWindows + 1 : 0
  if (c.quietWindows >= SLEEP_WINDOWS) {
    c.asleep = true
    c.moving = false
    c.prev.set(pos)
    c.updateBounds()
  }
}
