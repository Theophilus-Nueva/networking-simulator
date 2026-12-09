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
        collidePair(cables[a], cables[b], a === b, a, b)
      }
    }
  }
}

function nodeWeight(c: CableBody, idx: number, bary: number, pin0: boolean, pinN: boolean): number {
  if (c.asleep || (idx === 0 && pin0) || (idx === NODES - 1 && pinN) || idx === c.dragNode) return 0
  return bary
}

function liftNode(c: CableBody, idx: number, dy: number) {
  const o = idx * 3
  const nextY = Math.max(c.radius, c.pos[o + 1] + dy)
  const actual = nextY - c.pos[o + 1]
  c.pos[o + 1] = nextY
  if (actual > 0) c.prev[o + 1] += actual * 0.7
  c.prev[o] += (c.pos[o] - c.prev[o]) * 0.14
  c.prev[o + 2] += (c.pos[o + 2] - c.prev[o + 2]) * 0.14
}

function collidePair(A: CableBody, B: CableBody, same: boolean, indexA: number, indexB: number) {
  const hxA = A.isConsole ? 0.072 : A.radius
  const hxB = B.isConsole ? 0.072 : B.radius
  const minXZ = hxA + hxB + 0.012
  const minY = A.radius + B.radius + 0.012

  // A sleeping cable wakes when a moving one comes near during dragging or collides before aging out.
  const aDragging = A.dragEnd !== -1 || A.dragNode !== -1
  const bDragging = B.dragEnd !== -1 || B.dragNode !== -1
  const bCanWakeA = !same && A.asleep && B.moving && (bDragging || B.age < MAX_AWAKE - 4)
  const aCanWakeB = !same && B.asleep && A.moving && (aDragging || A.age < MAX_AWAKE - 4)
  const canWake = bCanWakeA || aCanWakeB
  const wakeHalo = (bCanWakeA && bDragging) || (aCanWakeB && aDragging)
  const rangeXZ = wakeHalo ? minXZ * 1.6 : minXZ
  const rangeY = wakeHalo ? minY * 1.8 : minY
  const rangeXZSq = rangeXZ * rangeXZ

  if (!same) {
    if (A.min[0] - rangeXZ > B.max[0] || B.min[0] - rangeXZ > A.max[0]) return
    if (A.min[1] - rangeY > B.max[1] || B.min[1] - rangeY > A.max[1]) return
    if (A.min[2] - rangeXZ > B.max[2] || B.min[2] - rangeXZ > A.max[2]) return
  }

  const p = A.pos
  const q = B.pos
  const pinA0 = A.pinned(0)
  const pinA1 = A.pinned(1)
  const pinB0 = B.pinned(0)
  const pinB1 = B.pinned(1)

  for (let i = 0; i < NODES - 1; i++) {
    const o0 = i * 3
    const o1 = o0 + 3
    const p0x = p[o0], p0y = p[o0 + 1], p0z = p[o0 + 2]
    const p1x = p[o1], p1y = p[o1 + 1], p1z = p[o1 + 2]

    const aMinX = p0x < p1x ? p0x : p1x, aMaxX = p0x > p1x ? p0x : p1x
    const aMinY = p0y < p1y ? p0y : p1y, aMaxY = p0y > p1y ? p0y : p1y
    const aMinZ = p0z < p1z ? p0z : p1z, aMaxZ = p0z > p1z ? p0z : p1z

    if (!same) {
      if (aMaxX + rangeXZ < B.min[0] || aMinX - rangeXZ > B.max[0]) continue
      if (aMaxY + rangeY < B.min[1] || aMinY - rangeY > B.max[1]) continue
      if (aMaxZ + rangeXZ < B.min[2] || aMinZ - rangeXZ > B.max[2]) continue
    }

    const d1x = p1x - p0x
    const d1y = p1y - p0y
    const d1z = p1z - p0z
    const a = d1x * d1x + d1y * d1y + d1z * d1z

    for (let j = same ? i + 3 : 0; j < NODES - 1; j++) {
      const u0 = j * 3
      const u1 = u0 + 3
      const q0x = q[u0], q0y = q[u0 + 1], q0z = q[u0 + 2]
      const q1x = q[u1], q1y = q[u1 + 1], q1z = q[u1 + 2]

      const bMinX = q0x < q1x ? q0x : q1x, bMaxX = q0x > q1x ? q0x : q1x
      if (aMaxX + rangeXZ < bMinX || bMaxX + rangeXZ < aMinX) continue
      const bMinZ = q0z < q1z ? q0z : q1z, bMaxZ = q0z > q1z ? q0z : q1z
      if (aMaxZ + rangeXZ < bMinZ || bMaxZ + rangeXZ < aMinZ) continue
      const bMinY = q0y < q1y ? q0y : q1y, bMaxY = q0y > q1y ? q0y : q1y
      if (aMaxY + rangeY < bMinY || bMaxY + rangeY < aMinY) continue

      const d2x = q1x - q0x
      const d2y = q1y - q0y
      const d2z = q1z - q0z
      const e = d2x * d2x + d2y * d2y + d2z * d2z

      const rx = p0x - q0x
      const ry = p0y - q0y
      const rz = p0z - q0z
      const f = d2x * rx + d2y * ry + d2z * rz

      let s = 0
      let t = 0
      if (a <= 1e-10 && e <= 1e-10) {
        s = 0
        t = 0
      } else if (a <= 1e-10) {
        s = 0
        t = f / e
        if (t < 0) t = 0
        else if (t > 1) t = 1
      } else {
        const c = d1x * rx + d1y * ry + d1z * rz
        if (e <= 1e-10) {
          t = 0
          s = -c / a
          if (s < 0) s = 0
          else if (s > 1) s = 1
        } else {
          const b = d1x * d2x + d1y * d2y + d1z * d2z
          const denom = a * e - b * b
          if (denom !== 0) {
            s = (b * f - c * e) / denom
            if (s < 0) s = 0
            else if (s > 1) s = 1
          }
          t = (b * s + f) / e
          if (t < 0) {
            t = 0
            s = -c / a
            if (s < 0) s = 0
            else if (s > 1) s = 1
          } else if (t > 1) {
            t = 1
            s = (b - c) / a
            if (s < 0) s = 0
            else if (s > 1) s = 1
          }
        }
      }

      const px = p0x + d1x * s
      const py = p0y + d1y * s
      const pz = p0z + d1z * s
      const qx = q0x + d2x * t
      const qy = q0y + d2y * t
      const qz = q0z + d2z * t

      const dx = qx - px
      const dy = qy - py
      const dz = qz - pz
      const absDy = Math.abs(dy)
      if (absDy >= rangeY) continue
      const distXZSq = dx * dx + dz * dz
      if (distXZSq >= rangeXZSq) continue

      if (canWake) {
        if (bCanWakeA) nudge(A, B)
        if (aCanWakeB) nudge(B, A)
      }
      if (absDy >= minY) continue
      const distXZ = Math.sqrt(distXZSq)
      if (distXZ >= minXZ) continue

      const a0 = nodeWeight(A, i, 1 - s, pinA0, pinA1)
      const a1 = nodeWeight(A, i + 1, s, pinA0, pinA1)
      const b0 = nodeWeight(B, j, 1 - t, pinB0, pinB1)
      const b1 = nodeWeight(B, j + 1, t, pinB0, pinB1)
      const wA = a0 * a0 + a1 * a1
      const wB = b0 * b0 + b1 * b1
      const wTot = wA + wB
      if (wTot <= 1e-8) continue

      // 1) Mid-air hanging segments: separate in 3D
      if (py > A.radius + 0.25 && qy > B.radius + 0.25) {
        const dist3D = Math.hypot(dx, dy, dz)
        const target3D = absDy < minY ? minXZ : minY
        if (dist3D > 1e-6 && dist3D < target3D) {
          const push = ((target3D - dist3D) * 0.55) / (dist3D * Math.max(wTot, 0.35))
          if (a0) { p[o0] -= dx * a0 * push; p[o0 + 1] = Math.max(A.radius, p[o0 + 1] - dy * a0 * push); p[o0 + 2] -= dz * a0 * push }
          if (a1) { p[o1] -= dx * a1 * push; p[o1 + 1] = Math.max(A.radius, p[o1 + 1] - dy * a1 * push); p[o1 + 2] -= dz * a1 * push }
          if (b0) { q[u0] += dx * b0 * push; q[u0 + 1] = Math.max(B.radius, q[u0 + 1] + dy * b0 * push); q[u0 + 2] += dz * b0 * push }
          if (b1) { q[u1] += dx * b1 * push; q[u1 + 1] = Math.max(B.radius, q[u1 + 1] + dy * b1 * push); q[u1 + 2] += dz * b1 * push }
        }
        continue
      }

      // 2) Parallel side-by-side cables on the desk: slide apart horizontally in XZ
      if (a > 1e-10 && e > 1e-10 && distXZ > 0.35 * minXZ) {
        const align = Math.abs(d1x * d2x + d1y * d2y + d1z * d2z) / Math.sqrt(a * e)
        if (align > 0.85) {
          const pushXZ = ((minXZ - distXZ) * 0.45) / (distXZ * Math.max(wTot, 0.35))
          if (a0) { p[o0] -= dx * a0 * pushXZ; p[o0 + 2] -= dz * a0 * pushXZ }
          if (a1) { p[o1] -= dx * a1 * pushXZ; p[o1 + 2] -= dz * a1 * pushXZ }
          if (b0) { q[u0] += dx * b0 * pushXZ; q[u0 + 2] += dz * b0 * pushXZ }
          if (b1) { q[u1] += dx * b1 * pushXZ; q[u1 + 2] += dz * b1 * pushXZ }
          continue
        }
      }

      // 3) Crossing / stacked segments on desk: deterministic over/under vertical lift with contact damping
      const penY = minY - absDy
      const bOverA = absDy > 0.004
        ? dy > 0
        : A.asleep !== B.asleep
          ? A.asleep
          : same
            ? j > i
            : indexB > indexA

      const upperGrounded = bOverA ? (py <= A.radius + 0.015 || A.asleep) : (qy <= B.radius + 0.015 || B.asleep)
      if (bOverA) {
        if (upperGrounded || wA <= 1e-8) {
          const lift = (penY * 0.62) / Math.max(wB, 0.35)
          if (b0) liftNode(B, j, b0 * lift)
          if (b1) liftNode(B, j + 1, b1 * lift)
        } else {
          const push = (penY * 0.62) / Math.max(wTot, 0.35)
          if (a0) liftNode(A, i, -a0 * push)
          if (a1) liftNode(A, i + 1, -a1 * push)
          if (b0) liftNode(B, j, b0 * push)
          if (b1) liftNode(B, j + 1, b1 * push)
        }
      } else if (upperGrounded || wB <= 1e-8) {
        const lift = (penY * 0.62) / Math.max(wA, 0.35)
        if (a0) liftNode(A, i, a0 * lift)
        if (a1) liftNode(A, i + 1, a1 * lift)
      } else {
        const push = (penY * 0.62) / Math.max(wTot, 0.35)
        if (a0) liftNode(A, i, a0 * push)
        if (a1) liftNode(A, i + 1, a1 * push)
        if (b0) liftNode(B, j, -b0 * push)
        if (b1) liftNode(B, j + 1, -b1 * push)
      }
    }
  }
}

/** Wakes a cable by contact; it only counts as moving once it actually moves. */
function nudge(c: CableBody, by: CableBody) {
  const { age } = c
  c.wake()
  c.age = by.dragEnd !== -1 ? 0 : Math.max(age, by.age)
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
