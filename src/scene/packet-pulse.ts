import { Group, Mesh, MeshBasicMaterial, type Scene, SphereGeometry, Vector3 } from 'three'
import type { TrafficKind } from '../network/traffic'
import { NODES } from '../physics/constants'
import type { CableView } from './cable-view'
import type { PortView } from './devices'
import { playPacketArrive, playPacketSend } from './packet-sound'

export type PulseHop =
  | { kind: 'cable'; cable: CableView; reverse: boolean; fromPort: PortView; toPort: PortView }
  | { kind: 'air'; fromPos: Vector3; toPos: Vector3 }

interface BeadVisual {
  core: Mesh<SphereGeometry, MeshBasicMaterial>
  halo: Mesh<SphereGeometry, MeshBasicMaterial>
  aura: Mesh<SphereGeometry, MeshBasicMaterial>
  tail1: Mesh<SphereGeometry, MeshBasicMaterial>
  tail2: Mesh<SphereGeometry, MeshBasicMaterial>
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

export const pulseHopDuration = (kind: TrafficKind): number => PULSE_STYLE[kind].hopDuration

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
  const f = Math.max(0, Math.min(1, frac)) * (NODES - 1)
  const i0 = Math.min(NODES - 2, Math.floor(f))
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
  private warmupMesh: Mesh<SphereGeometry, MeshBasicMaterial> | null = null

  totalEmitted = 0

  constructor(scene: Scene) {
    const sphereGeo = new SphereGeometry(1, 12, 10)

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
      core.visible = halo.visible = aura.visible = tail1.visible = tail2.visible = false
      this.group.add(aura, halo, tail2, tail1, core)
      const visual: BeadVisual = { core, halo, aura, tail1, tail2 }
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
            },
      )
      const returnDelay = delay + hops.length * PULSE_STYLE[kind].hopDuration + 0.04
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

    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const p = this.pulses[i]
      const style = PULSE_STYLE[p.kind]
      if (p.delay > 0) {
        p.delay -= safeDt
        if (p.delay > 0) continue
        p.t += -p.delay / style.hopDuration
        p.delay = 0
      } else {
        p.t += safeDt / style.hopDuration
      }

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
        p.hopIndex++
        p.t -= 1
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
    }

    for (const [id, blink] of this.blinks) {
      blink.elapsed += safeDt
      if (blink.elapsed >= BLINK_DURATION) {
        this.blinks.delete(id)
        restorePortLed(blink.port)
        continue
      }
      if (blink.elapsed < 0.08) {
        blink.port.led.color.setHex(blink.colorHex)
        blink.port.led.emissive.setHex(blink.colorHex)
        blink.port.led.emissiveIntensity = 4.6
      } else {
        blink.port.led.emissiveIntensity = 0.25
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
    this.freeBeads.push(b)
  }
}
