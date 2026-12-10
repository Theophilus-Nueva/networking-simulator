import {
  CABLE_LENGTH, CABLE_RADIUS, CONSTRAINT_ITERS, DESK_DEPTH, DESK_WIDTH, GRAVITY, nodeCount, PLUG_RADIUS,
} from './constants'

const BOUND_X_MIN = -26.8
const BOUND_X_MAX = DESK_WIDTH / 2 - 0.4
const BOUND_Z_MIN = -(DESK_DEPTH / 2 - 0.3)
const BOUND_Z_MAX = DESK_DEPTH / 2 - 0.4

export interface Vec3 { x: number; y: number; z: number }
/** Where a seated plug holds the cable end. */
export interface Anchor { pos: Vec3; normal: Vec3 }

/** Oriented box. `m` is the row-major world-to-local rotation. */
export interface Collider { c: Vec3; h: Vec3; m: number[]; reach: Vec3 }


export class CableBody {
  /** Node count: proportional to the cable's length, so every cable has the same node spacing. */
  readonly n: number
  /** Offset of the last node's x in `pos`. */
  readonly last: number
  readonly pos: Float64Array
  readonly prev: Float64Array
  readonly anchors: [Anchor | null, Anchor | null] = [null, null]
  readonly anchorDist: [number, number]
  readonly radius: number
  /** Axis-aligned bounds, refreshed every step. */
  readonly min = new Float64Array(3)
  readonly max = new Float64Array(3)
  dragEnd: -1 | 0 | 1 = -1
  /** Interior node index currently grabbed by its wire handle (-1 when none). */
  dragNode = -1
  asleep = false
  /** Moved noticeably in the last sleep window, so it may wake neighbours. */
  moving = true
  quietWindows = 0
  /** Sleep windows since the user last disturbed this cable. */
  age = 0
  readonly snapshot: Float64Array
  readonly segLen: number
  private readonly k2: number
  private readonly k3: number
  /** Hop counts of the bend links: they span ~1.4 and ~2.3 units of cable. */
  private readonly bendNear: number
  private readonly bendFar: number

  constructor(readonly isConsole: boolean, start: Vec3, end: Vec3, readonly length = CABLE_LENGTH) {
    this.n = nodeCount(length)
    this.last = (this.n - 1) * 3
    this.pos = new Float64Array(this.n * 3)
    this.prev = new Float64Array(this.n * 3)
    this.snapshot = new Float64Array(this.n * 3)
    this.segLen = length / (this.n - 1)
    this.bendNear = Math.max(2, Math.round(1.39 / this.segLen))
    this.bendFar = Math.max(this.bendNear + 1, Math.round(2.3 / this.segLen))
    this.radius = isConsole ? 0.021 : CABLE_RADIUS
    this.anchorDist = isConsole ? [0.32, 0.23] : [0.23, 0.23]
    // Bending stiffness: how hard two- and three-hop neighbours resist folding toward each other.
    this.k2 = (isConsole ? 0.4 : 0.75) / CONSTRAINT_ITERS
    this.k3 = (isConsole ? 0.22 : 0.45) / CONSTRAINT_ITERS
    // Lay out initial nodes with length-appropriate slack so cables start untensioned.
    for (let i = 0; i < this.n; i++) {
      const t = i / (this.n - 1)
      const o = i * 3
      const rawZ = length > CABLE_LENGTH
        ? start.z + (end.z - start.z) * t + Math.sin(t * Math.PI * 2) * 2.1 + Math.sin(t * Math.PI) * 0.8
        : start.z + (end.z - start.z) * t + Math.sin(t * Math.PI) * (length === CABLE_LENGTH ? 0.65 : Math.min(0.45, length * 0.06))
      this.pos[o] = start.x + (end.x - start.x) * t
      this.pos[o + 1] = Math.max(this.nodeRadius(i), start.y + (end.y - start.y) * t)
      this.pos[o + 2] = Math.max(BOUND_Z_MIN + 0.4, Math.min(BOUND_Z_MAX - 0.4, rawZ))
    }
    this.prev.set(this.pos)
    this.snapshot.set(this.pos)
    this.updateBounds()
  }

  get maxReach() {
    return this.length * 0.99
  }

  nodeRadius(i: number) {
    return i === 0 || i === this.n - 1 ? PLUG_RADIUS : this.radius
  }

  pinned(end: 0 | 1) {
    return this.anchors[end] !== null || this.dragEnd === end
  }

  wake() {
    if (this.asleep) this.snapshot.set(this.pos)
    this.asleep = false
    this.moving = true
    this.quietWindows = 0
    this.age = 0
  }

  dampen(factor: number) {
    const { pos, prev } = this
    for (let i = 0; i < pos.length; i++) prev[i] = pos[i] - (pos[i] - prev[i]) * factor
  }

  attach(end: 0 | 1, anchor: Anchor) {
    this.anchors[end] = anchor
    this.seat(end)
    // Settle the strain-relief node straight out of the socket and kill whip momentum.
    const o = end === 0 ? 0 : this.last
    const n = end === 0 ? 3 : this.last - 3
    const { pos, prev } = this
    pos[n] = pos[o] + anchor.normal.x * this.segLen
    pos[n + 1] = pos[o + 1] + anchor.normal.y * this.segLen
    pos[n + 2] = pos[o + 2] + anchor.normal.z * this.segLen
    prev[n] = pos[n]
    prev[n + 1] = pos[n + 1]
    prev[n + 2] = pos[n + 2]
    this.dampen(0.08)
    this.wake()
  }

  release(end: 0 | 1) {
    this.anchors[end] = null
    this.stillEnd(end)
    this.wake()
  }

  /** Drops an end's velocity. */
  stillEnd(end: 0 | 1) {
    this.stillNode(end === 0 ? 0 : this.n - 1)
  }

  /** Drops any node's velocity. */
  stillNode(i: number) {
    const o = i * 3
    for (let k = 0; k < 3; k++) this.prev[o + k] = this.pos[o + k]
  }

  private seat(end: 0 | 1) {
    const { pos: p, normal: n } = this.anchors[end]!
    const d = this.anchorDist[end]
    const o = end === 0 ? 0 : this.last
    this.pos[o] = p.x + n.x * d
    this.pos[o + 1] = p.y + n.y * d
    this.pos[o + 2] = p.z + n.z * d
    this.stillEnd(end)
  }

  integrate(dt: number) {
    const { pos, prev } = this
    const g = GRAVITY * dt * dt
    const pin0 = this.pinned(0)
    const pinN = this.pinned(1)
    for (let i = 0; i < this.n; i++) {
      const o = i * 3
      if ((i === 0 && pin0) || (i === this.n - 1 && pinN) || i === this.dragNode) {
        // Keep prev synced so releasing a held end or handle never flings the cable.
        prev[o] = pos[o]
        prev[o + 1] = pos[o + 1]
        prev[o + 2] = pos[o + 2]
        continue
      }
      let vx = (pos[o] - prev[o]) * 0.986
      let vy = (pos[o + 1] - prev[o + 1]) * 0.986
      let vz = (pos[o + 2] - prev[o + 2]) * 0.986
      if (pos[o + 1] <= this.nodeRadius(i) + 0.008) {
        vx *= 0.8
        vz *= 0.8
        if (Math.abs(vx) < 0.00025) vx = 0
        if (Math.abs(vz) < 0.00025) vz = 0
      }
      const sq = vx * vx + vy * vy + vz * vz
      if (sq > 0.085 * 0.085) {
        const s = 0.085 / Math.sqrt(sq)
        vx *= s
        vy *= s
        vz *= s
      }
      prev[o] = pos[o]
      prev[o + 1] = pos[o + 1]
      prev[o + 2] = pos[o + 2]
      pos[o] += vx
      pos[o + 1] += vy + g
      pos[o + 2] += vz
    }
  }

  solve(iter: number, drag: Vec3, colliders: Collider[]) {
    const { pos } = this
    for (const end of [0, 1] as const) {
      const a = this.anchors[end]
      if (!a) continue
      this.seat(end)
      const o = end === 0 ? 0 : this.last
      const n = end === 0 ? 3 : this.last - 3
      pos[n] += (pos[o] + a.normal.x * this.segLen - pos[n]) * 0.45
      pos[n + 1] += (pos[o + 1] + a.normal.y * this.segLen - pos[n + 1]) * 0.45
      pos[n + 2] += (pos[o + 2] + a.normal.z * this.segLen - pos[n + 2]) * 0.45
    }

    if (this.dragEnd !== -1) {
      const end = this.dragEnd
      const o = end === 0 ? 0 : this.last
      let { x, y, z } = drag
      if (this.anchors[end === 0 ? 1 : 0]) {
        // Respect physical reach when the other end is plugged in.
        const q = end === 0 ? this.last : 0
        const dx = x - pos[q]
        const dy = y - pos[q + 1]
        const dz = z - pos[q + 2]
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz)
        const reach = this.length * 0.965
        if (dist > reach) {
          const s = reach / dist
          x = pos[q] + dx * s
          y = pos[q + 1] + dy * s
          z = pos[q + 2] + dz * s
        }
      }
      pos[o] += (x - pos[o]) * 0.55
      pos[o + 1] += (y - pos[o + 1]) * 0.55
      pos[o + 2] += (z - pos[o + 2]) * 0.55
      this.stillEnd(end)
    }

    if (this.dragNode !== -1) {
      const idx = this.dragNode
      const o = idx * 3
      let { x, y, z } = drag
      const clampAnchor = (anchorEnd: 0 | 1) => {
        if (!this.anchors[anchorEnd]) return
        const q = anchorEnd === 0 ? 0 : this.last
        const hops = anchorEnd === 0 ? idx : this.n - 1 - idx
        const reach = hops * this.segLen * 0.97
        const dx = x - pos[q]
        const dy = y - pos[q + 1]
        const dz = z - pos[q + 2]
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz)
        if (dist > reach) {
          const s = reach / dist
          x = pos[q] + dx * s
          y = pos[q + 1] + dy * s
          z = pos[q + 2] + dz * s
        }
      }
      clampAnchor(0)
      clampAnchor(1)
      pos[o] += (x - pos[o]) * 0.55
      pos[o + 1] += (y - pos[o + 1]) * 0.55
      pos[o + 2] += (z - pos[o + 2]) * 0.55
      this.stillNode(idx)
    }

    const pin0 = this.pinned(0)
    const pinN = this.pinned(1)

    // Alternating sweep direction reduces bias.
    const forward = iter % 2 === 0
    for (let s = 0; s < this.n - 1; s++) this.link(forward ? s : this.n - 2 - s, 1, this.segLen, 1, false, pin0, pinN)
    // Longer-range links only push outward, which gives bending stiffness. Their hop counts are
    // chosen so they span about the same length of cable whatever the node count.
    for (let i = 0; i < this.n - this.bendNear; i++) this.link(i, this.bendNear, this.segLen * this.bendNear, this.k2, true, pin0, pinN)
    for (let i = 0; i < this.n - this.bendFar; i++) this.link(i, this.bendFar, this.segLen * this.bendFar, this.k3, true, pin0, pinN)

    for (let i = pin0 ? 1 : 0, e = pinN ? this.n - 1 : this.n; i < e; i++) this.collide(i, colliders)
  }

  private link(i: number, hop: number, rest: number, k: number, onlyShort: boolean, pin0: boolean, pinN: boolean) {
    const { pos } = this
    const a = i * 3
    const b = (i + hop) * 3
    const dx = pos[b] - pos[a]
    const dy = pos[b + 1] - pos[a + 1]
    const dz = pos[b + 2] - pos[a + 2]
    const sq = dx * dx + dy * dy + dz * dz
    if (onlyShort && sq >= rest * rest) return
    const dist = Math.sqrt(sq) || 1e-6
    const diff = ((dist - rest) / dist) * k
    const pa = (i === 0 && pin0) || i === this.dragNode
    const pb = (i + hop === this.n - 1 && pinN) || i + hop === this.dragNode
    const wa = pa ? 0 : pb ? diff : diff * 0.5
    const wb = pb ? 0 : pa ? diff : diff * 0.5
    pos[a] += dx * wa
    pos[a + 1] += dy * wa
    pos[a + 2] += dz * wa
    pos[b] -= dx * wb
    pos[b + 1] -= dy * wb
    pos[b + 2] -= dz * wb
  }

  private collide(i: number, colliders: Collider[]) {
    const { pos } = this
    const o = i * 3
    const r = this.nodeRadius(i)
    if (pos[o + 1] < r) pos[o + 1] = r
    if (pos[o] < BOUND_X_MIN) pos[o] = BOUND_X_MIN
    else if (pos[o] > BOUND_X_MAX) pos[o] = BOUND_X_MAX
    if (pos[o + 2] < BOUND_Z_MIN) pos[o + 2] = BOUND_Z_MIN
    else if (pos[o + 2] > BOUND_Z_MAX) pos[o + 2] = BOUND_Z_MAX

    for (let c = 0; c < colliders.length; c++) {
      const { c: ctr, h, m, reach } = colliders[c]
      const dx = pos[o] - ctr.x
      const dy = pos[o + 1] - ctr.y
      const dz = pos[o + 2] - ctr.z
      // Most nodes are nowhere near a device: reject on the world-space box first.
      if (dx > reach.x || dx < -reach.x || dz > reach.z || dz < -reach.z || dy > reach.y || dy < -reach.y) continue
      let x = m[0] * dx + m[1] * dy + m[2] * dz
      let y = m[3] * dx + m[4] * dy + m[5] * dz
      let z = m[6] * dx + m[7] * dy + m[8] * dz
      const hx = h.x + r
      const hy = h.y + r
      const hz = h.z + r
      const ox = hx - Math.abs(x)
      const oy = hy - Math.abs(y)
      const oz = hz - Math.abs(z)
      if (ox <= 0 || oy <= 0 || oz <= 0) continue
      if (oy <= ox && oy <= oz) y = y >= 0 ? hy : -hy
      else if (ox <= oz) x = x >= 0 ? hx : -hx
      else z = z >= 0 ? hz : -hz
      pos[o] = ctr.x + m[0] * x + m[3] * y + m[6] * z
      pos[o + 1] = Math.max(r, ctr.y + m[1] * x + m[4] * y + m[7] * z)
      pos[o + 2] = ctr.z + m[2] * x + m[5] * y + m[8] * z
    }
  }

  updateBounds() {
    const { pos, min, max } = this
    min.fill(Infinity)
    max.fill(-Infinity)
    for (let i = 0; i < pos.length; i++) {
      const k = i % 3
      if (pos[i] < min[k]) min[k] = pos[i]
      if (pos[i] > max[k]) max[k] = pos[i]
    }
  }
}
