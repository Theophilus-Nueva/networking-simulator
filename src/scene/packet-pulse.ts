import { Group, Mesh, MeshBasicMaterial, type QuadraticBezierCurve3, type Scene, SphereGeometry, TorusGeometry, Vector3 } from 'three'
import type { TrafficKind } from '../network/traffic'
import { CABLE_LENGTH } from '../physics/constants'
import type { CableView } from './cable-view'
import { type PortView, setPortLed } from './devices'
import { playPacketArrive, playPacketSend } from './packet-sound'

export type PulseHop =
  | { kind: 'cable'; cable: CableView; reverse: boolean; fromPort: PortView; toPort: PortView }
  /** `curve` is the drawn Wi-Fi arc (AP -> laptop); `reverse` runs it laptop -> AP. */
  | { kind: 'air'; fromPos: Vector3; toPos: Vector3; curve?: QuadraticBezierCurve3; reverse?: boolean }

interface BeadVisual {
  core: Mesh<SphereGeometry, MeshBasicMaterial>
  halo: Mesh<SphereGeometry, MeshBasicMaterial>
  aura: Mesh<SphereGeometry, MeshBasicMaterial>
  tail1: Mesh<SphereGeometry, MeshBasicMaterial>
  tail2: Mesh<SphereGeometry, MeshBasicMaterial>
  /** Radio wavefront rings, shown only while the packet is in the air. */
  waves: Mesh<TorusGeometry, MeshBasicMaterial>[]
}

interface PulseStyle {
  core: number
  halo: number
  aura: number
  coreScale: number
  haloScale: number
  haloOpacity: number
  auraScale: number
  auraOpacity: number
  tail1Scale: number
  tail1Opacity: number
  tail2Scale: number
  tail2Opacity: number
  hopDuration: number
  priority: boolean
}

interface ActivePulse {
  hops: PulseHop[]
  kind: TrafficKind
  delay: number
  hopIndex: number
  t: number
  startedHop: boolean
  bead: BeadVisual | null
}

interface PortBlink {
  port: PortView
  elapsed: number
  colorHex: number
}

const MAX_BEADS = 28
const BLINK_DURATION = 0.32

/** A 2.8 m cable takes one style `hopDuration` (1.4x the old speed); this sets the constant bead speed. */
const REFERENCE_HOP_LENGTH = CABLE_LENGTH * 1.4
/** Shortest hop time, so a bead on a very short cable is still visible. */
const MIN_HOP_DURATION = 0.14

/** Length of a hop in scene units: the cable's own length, or a straight line for air. */
export const hopLength = (hop: PulseHop): number =>
  hop.kind === 'air' ? (hop.curve ? hop.curve.getLength() : hop.fromPos.distanceTo(hop.toPos)) : hop.cable.body.length

/** Seconds for one hop: every bead of a kind moves at the same speed, whatever the cable length. */
export const pulseHopDuration = (hop: PulseHop, kind: TrafficKind): number =>
  Math.max(MIN_HOP_DURATION, (hopLength(hop) / REFERENCE_HOP_LENGTH) * PULSE_STYLE[kind].hopDuration)

/** Seconds for a bead to cross every hop in order. */
export const pulsePathDuration = (hops: PulseHop[], kind: TrafficKind): number =>
  hops.reduce((sum, h) => sum + pulseHopDuration(h, kind), 0)

const PULSE_STYLE: Record<TrafficKind, PulseStyle> = {
  'icmp-req': {
    core: 0x38bdf8,
    halo: 0x0284c7,
    aura: 0x7dd3fc,
    coreScale: 0.165,
    haloScale: 0.28,
    haloOpacity: 0.82,
    auraScale: 0.40,
    auraOpacity: 0.34,
    tail1Scale: 0.105,
    tail1Opacity: 0.90,
    tail2Scale: 0.075,
    tail2Opacity: 0.68,
    hopDuration: 1.45,
    priority: true,
  },
  'icmp-rep': {
    core: 0x22c55e,
    halo: 0x059669,
    aura: 0x86efac,
    coreScale: 0.165,
    haloScale: 0.28,
    haloOpacity: 0.82,
    auraScale: 0.40,
    auraOpacity: 0.34,
    tail1Scale: 0.105,
    tail1Opacity: 0.90,
    tail2Scale: 0.075,
    tail2Opacity: 0.68,
    hopDuration: 1.45,
    priority: true,
  },
  'icmp-fail': {
    core: 0xf97316,
    halo: 0xc2410c,
    aura: 0xfdba74,
    coreScale: 0.145,
    haloScale: 0.24,
    haloOpacity: 0.78,
    auraScale: 0.34,
    auraOpacity: 0.28,
    tail1Scale: 0.09,
    tail1Opacity: 0.84,
    tail2Scale: 0.065,
    tail2Opacity: 0.58,
    hopDuration: 1.30,
    priority: true,
  },
  tracert: {
    core: 0xa855f7,
    halo: 0x7e22ce,
    aura: 0xd8b4fe,
    coreScale: 0.15,
    haloScale: 0.26,
    haloOpacity: 0.80,
    auraScale: 0.36,
    auraOpacity: 0.30,
    tail1Scale: 0.095,
    tail1Opacity: 0.85,
    tail2Scale: 0.068,
    tail2Opacity: 0.60,
    hopDuration: 1.35,
    priority: true,
  },
  capwap: {
    core: 0x06b6d4,
    halo: 0x0e7490,
    aura: 0x67e8f9,
    coreScale: 0.10,
    haloScale: 0.165,
    haloOpacity: 0.56,
    auraScale: 0,
    auraOpacity: 0,
    tail1Scale: 0.06,
    tail1Opacity: 0.66,
    tail2Scale: 0.044,
    tail2Opacity: 0.40,
    hopDuration: 1.05,
    priority: false,
  },
}

const sampleCablePoint = (pos: Float64Array, frac: number, out: Vector3) => {
  const nodes = pos.length / 3
  const f = Math.max(0, Math.min(1, frac)) * (nodes - 1)
  const i0 = Math.min(nodes - 2, Math.floor(f))
  const alpha = f - i0
  const o0 = i0 * 3
  const o1 = (i0 + 1) * 3
  out.set(
    pos[o0] + (pos[o1] - pos[o0]) * alpha,
    pos[o0 + 1] + (pos[o1 + 1] - pos[o0 + 1]) * alpha,
    pos[o0 + 2] + (pos[o1 + 2] - pos[o0 + 2]) * alpha,
  )
}

const sampleHopPoint = (hop: PulseHop, progress: number, out: Vector3) => {
  const clamped = Math.max(0, Math.min(1, progress))
  if (hop.kind === 'cable') {
    sampleCablePoint(hop.cable.body.pos, hop.reverse ? 1 - clamped : clamped, out)
    return
  }
  if (hop.curve) {
    hop.curve.getPointAt(hop.reverse ? 1 - clamped : clamped, out)
    return
  }
  out.lerpVectors(hop.fromPos, hop.toPos, clamped)
  out.y += Math.sin(clamped * Math.PI) * 1.4
}

/** Pooled 3D glowing packet beads & port link LED blink animator (zero runtime GPU allocations). */
export class PacketPulseSystem {
  private readonly group = new Group()
  private readonly beads: BeadVisual[] = []
  private readonly freeBeads: BeadVisual[] = []
  private readonly pulses: ActivePulse[] = []
  private readonly blinks = new Map<string, PortBlink>()
  private readonly tmp = new Vector3()
  private readonly ahead = new Vector3()
  private clock = 0
  private warmupMesh: Mesh<SphereGeometry, MeshBasicMaterial> | null = null

  totalEmitted = 0

  constructor(scene: Scene) {
    const sphereGeo = new SphereGeometry(1, 12, 10)
    const waveGeo = new TorusGeometry(1, 0.06, 6, 28)

    for (let i = 0; i < MAX_BEADS; i++) {
      const core = new Mesh(sphereGeo, new MeshBasicMaterial({ color: 0x38bdf8 }))
      const halo = new Mesh(
        sphereGeo,
        new MeshBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.82, depthWrite: false }),
      )
      const aura = new Mesh(
        sphereGeo,
        new MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.34, depthWrite: false }),
      )
      const tail1 = new Mesh(
        sphereGeo,
        new MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.90, depthWrite: false }),
      )
      const tail2 = new Mesh(
        sphereGeo,
        new MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.68, depthWrite: false }),
      )
      const waves = [0, 1, 2].map(() => {
        const w = new Mesh(waveGeo, new MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0, depthWrite: false }))
        w.visible = false
        return w
      })
      core.visible = halo.visible = aura.visible = tail1.visible = tail2.visible = false
      this.group.add(aura, halo, tail2, tail1, core, ...waves)
      const visual: BeadVisual = { core, halo, aura, tail1, tail2, waves }
      this.beads.push(visual)
      this.freeBeads.push(visual)
    }

    // Upload the shared sphere geometry on the initial frame so runtime pulses never add geometry entries.
    const warmup = new Mesh(sphereGeo, this.beads[0].core.material)
    warmup.position.set(0, -50, 0)
    warmup.scale.setScalar(0.0001)
    warmup.frustumCulled = false
    this.group.add(warmup)
    this.warmupMesh = warmup

    scene.add(this.group)
  }

  finishFirstRender() {
    if (!this.warmupMesh) return
    this.warmupMesh.visible = false
    this.group.remove(this.warmupMesh)
    this.warmupMesh = null
  }

  get active(): boolean {
    return this.pulses.length > 0 || this.blinks.size > 0
  }

  get activeCount(): number {
    return this.pulses.length
  }

  spawn(
    hops: PulseHop[],
    kind: TrafficKind,
    opts?: { delay?: number; roundTrip?: boolean; returnKind?: TrafficKind },
  ) {
    if (hops.length === 0) return
    const delay = opts?.delay ?? 0
    this.totalEmitted++
    this.pulses.push({
      hops,
      kind,
      delay,
      hopIndex: 0,
      t: 0,
      startedHop: false,
      bead: null,
    })

    if (opts?.roundTrip) {
      const returnHops: PulseHop[] = [...hops].reverse().map((h) =>
        h.kind === 'cable'
          ? {
              kind: 'cable',
              cable: h.cable,
              reverse: !h.reverse,
              fromPort: h.toPort,
              toPort: h.fromPort,
            }
          : {
              kind: 'air',
              fromPos: h.toPos.clone(),
              toPos: h.fromPos.clone(),
              curve: h.curve,
              reverse: !h.reverse,
            },
      )
      const returnDelay = delay + pulsePathDuration(hops, kind) + 0.04
      const returnKind = opts.returnKind ?? 'icmp-rep'
      this.totalEmitted++
      this.pulses.push({
        hops: returnHops,
        kind: returnKind,
        delay: returnDelay,
        hopIndex: 0,
        t: 0,
        startedHop: false,
        bead: null,
      })
    }
  }

  blinkPort(port: PortView, colorHex = 0x34d399) {
    this.blinks.set(port.id, { port, elapsed: 0, colorHex })
  }

  update(
    dt: number,
    isCableLive: (c: CableView) => boolean,
    restorePortLed: (p: PortView) => void,
  ): boolean {
    const safeDt = Math.min(Math.max(dt, 0), 0.05)
    this.clock += safeDt

    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const p = this.pulses[i]
      const style = PULSE_STYLE[p.kind]
      let step = safeDt
      if (p.delay > 0) {
        p.delay -= safeDt
        if (p.delay > 0) continue
        step = -p.delay
        p.delay = 0
      }
      if (p.hopIndex < p.hops.length) p.t += step / pulseHopDuration(p.hops[p.hopIndex], p.kind)

      // Advance across completed hops
      let dropped = false
      while (p.hopIndex < p.hops.length) {
        const hop = p.hops[p.hopIndex]
        if (hop.kind === 'cable' && !isCableLive(hop.cable)) {
          dropped = true
          break
        }
        if (!p.startedHop) {
          p.startedHop = true
          if (hop.kind === 'cable') this.blinkPort(hop.fromPort, style.core)
          playPacketSend(p.kind, p.hopIndex)
        }
        if (p.t < 1) break
        if (hop.kind === 'cable') this.blinkPort(hop.toPort, style.core)
        playPacketArrive(p.kind, p.hopIndex === p.hops.length - 1)
        // Carry the leftover time (not fraction) into the next hop so speed stays constant.
        const leftover = (p.t - 1) * pulseHopDuration(hop, p.kind)
        p.hopIndex++
        p.t = p.hopIndex < p.hops.length ? leftover / pulseHopDuration(p.hops[p.hopIndex], p.kind) : 0
        p.startedHop = false
      }

      if (dropped || p.hopIndex >= p.hops.length) {
        this.releaseBead(p)
        this.pulses.splice(i, 1)
        continue
      }

      if (!p.bead) p.bead = this.allocBead(p.kind)
      if (!p.bead) continue

      const hop = p.hops[p.hopIndex]
      const b = p.bead
      this.applyBeadStyle(b, style)

      sampleHopPoint(hop, p.t, this.tmp)
      b.core.position.copy(this.tmp)
      b.halo.position.copy(this.tmp)
      b.aura.position.copy(this.tmp)

      sampleHopPoint(hop, p.t - 0.055, this.tmp)
      b.tail1.position.copy(this.tmp)

      sampleHopPoint(hop, p.t - 0.11, this.tmp)
      b.tail2.position.copy(this.tmp)

      const breath = 0.92 + Math.sin(p.t * Math.PI) * 0.24
      b.halo.scale.setScalar(breath * style.haloScale)
      b.aura.scale.setScalar((0.90 + Math.sin(p.t * Math.PI) * 0.28) * style.auraScale)
      b.core.visible = true
      b.halo.visible = true
      b.aura.visible = style.auraScale > 0
      b.tail1.visible = p.t > 0.055
      b.tail2.visible = p.t > 0.11

      if (hop.kind === 'air') this.styleWireless(b, hop, p.t, style)
      else for (const w of b.waves) w.visible = false
    }

    for (const [id, blink] of this.blinks) {
      blink.elapsed += safeDt
      if (blink.elapsed >= BLINK_DURATION) {
        this.blinks.delete(id)
        restorePortLed(blink.port)
        continue
      }
      if (blink.elapsed < 0.08) {
        setPortLed(blink.port, blink.colorHex, blink.colorHex, 4.6)
      } else {
        setPortLed(blink.port, blink.colorHex, blink.colorHex, 0.25)
      }
    }

    return this.active
  }

  clear(restorePortLed: (p: PortView) => void) {
    for (const p of this.pulses) this.releaseBead(p)
    this.pulses.length = 0
    for (const blink of this.blinks.values()) restorePortLed(blink.port)
    this.blinks.clear()
    for (const b of this.beads) {
      b.core.visible = b.halo.visible = b.aura.visible = b.tail1.visible = b.tail2.visible = false
      for (const w of b.waves) w.visible = false
    }
  }

  /**
   * In the air a packet is the same bead as on a cable, minus its tails, plus wavefront
   * rings that face the direction of travel and swell then fade behind it.
   */
  private styleWireless(b: BeadVisual, hop: PulseHop, t: number, style: PulseStyle) {
    // Core, halo and aura keep exactly the size they have on a cable; only the tails go.
    b.tail1.visible = b.tail2.visible = false

    sampleHopPoint(hop, t + 0.02, this.ahead)
    const here = b.core.position
    for (let i = 0; i < b.waves.length; i++) {
      const w = b.waves[i]
      const phase = (this.clock * 2.6 + i / b.waves.length) % 1
      sampleHopPoint(hop, t - phase * 0.07, w.position)
      w.lookAt(this.ahead.x + w.position.x - here.x, this.ahead.y + w.position.y - here.y, this.ahead.z + w.position.z - here.z)
      w.scale.setScalar(style.coreScale * (1.1 + phase * 1.6))
      w.material.color.setHex(style.aura)
      w.material.opacity = 0.75 * (1 - phase) * Math.min(1, t * 12)
      w.renderOrder = (style.priority ? 5 : 3) + 1
      w.visible = true
    }
  }

  private applyBeadStyle(b: BeadVisual, style: PulseStyle) {
    const baseOrder = style.priority ? 5 : 3
    b.core.material.color.setHex(style.core)
    b.core.scale.setScalar(style.coreScale)
    b.core.renderOrder = baseOrder + 1

    b.halo.material.color.setHex(style.halo)
    b.halo.material.opacity = style.haloOpacity
    b.halo.renderOrder = baseOrder

    b.aura.material.color.setHex(style.aura)
    b.aura.material.opacity = style.auraOpacity
    b.aura.renderOrder = baseOrder - 1

    b.tail1.material.color.setHex(style.core)
    b.tail1.material.opacity = style.tail1Opacity
    b.tail1.scale.setScalar(style.tail1Scale)
    b.tail1.renderOrder = baseOrder

    b.tail2.material.color.setHex(style.core)
    b.tail2.material.opacity = style.tail2Opacity
    b.tail2.scale.setScalar(style.tail2Scale)
    b.tail2.renderOrder = baseOrder
  }

  private allocBead(kind: TrafficKind): BeadVisual | null {
    const b = this.freeBeads.pop() ?? null
    if (!b) return null
    this.applyBeadStyle(b, PULSE_STYLE[kind])
    return b
  }

  private releaseBead(p: ActivePulse) {
    if (!p.bead) return
    const b = p.bead
    p.bead = null
    b.core.visible = b.halo.visible = b.aura.visible = b.tail1.visible = b.tail2.visible = false
    for (const w of b.waves) w.visible = false
    this.freeBeads.push(b)
  }
}
