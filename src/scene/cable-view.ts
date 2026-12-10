import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, EdgesGeometry, Group, LineSegments, Matrix4, Mesh,
  type MeshBasicMaterial, MeshStandardMaterial, Quaternion, type Scene, Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { CableBody } from '../physics/cable'
import { CABLE_RADIUS, type CableLengthKey, PLUG_RADIUS } from '../physics/constants'
import { getCableOutlineMaterial, getOutlineMaterial, metal, std, tint } from './batch'
import type { PortView } from './devices'

export type CableColor = 'gray' | 'blue' | 'yellow' | 'red' | 'console'
export const CABLE_COLORS: Record<CableColor, { name: string; hex: number; boot: number }> = {
  gray: { name: 'Dark Gray', hex: 0x16191e, boot: 0x0f1114 },
  blue: { name: 'Blue', hex: 0x2c69d1, boot: 0x1e51b6 },
  yellow: { name: 'Yellow', hex: 0xca9c0b, boot: 0xaa8209 },
  red: { name: 'Red', hex: 0xb71d3e, boot: 0x9b1234 },
  console: { name: 'Console', hex: 0x0a56c8, boot: 0x0844a3 },
}

const RAD = 12
const RING = RAD + 1
/** Default midpoint node index along a cable. */
/** The middle node, where a cable's grab handle sits. */
export const handleNode = (body: CableBody) => Math.floor(body.n / 2)

// ---------------------------------------------------------------------------
// Plug parts. Geometry and materials are shared by every plug, so spawning and
// removing cables allocates nothing on the GPU except the tube itself.
// ---------------------------------------------------------------------------
type Place = { at: [number, number, number]; rx?: number; scale?: [number, number, number] }
function place(geo: BufferGeometry, { at, rx = 0, scale }: Place) {
  if (scale) geo.scale(...scale)
  return geo.rotateX(rx).translate(...at)
}
const box = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) =>
  place(new BoxGeometry(w, h, d), { at: [x, y, z], rx })

const once = <T>(fn: () => T) => {
  let v: T | undefined
  return () => (v ??= fn())
}

const usbParts = once(() => {
  const body = mergeGeometries([box(0.155, 0.068, 0.13, 0, 0, -0.055), box(0.245, 0.12, 0.28, 0, 0, 0.13)])
  const tip = box(0.195, 0.078, 0.175, 0, 0, 0.345)
  return {
    body,
    bodyEdges: new EdgesGeometry(body, 28),
    slots: mergeGeometries([0, 1, 2].map((s) => box(0.16, 0.072, 0.014, 0, 0, -0.09 + s * 0.028))),
    dimple: place(new CylinderGeometry(0.052, 0.052, 0.008, 16), { at: [0, 0.061, 0.09], scale: [0.85, 1, 1.35] }),
    tip,
    tipEdges: new EdgesGeometry(tip, 28),
    cutouts: mergeGeometries([-0.048, 0.048].map((x) => box(0.032, 0.012, 0.032, x, 0.038, 0.365))),
    wafer: box(0.165, 0.024, 0.04, 0, -0.012, 0.405),
    tipMat: metal(0xeef2f6, 0.25),
  }
})

const jacketCache = new Map<string, MeshStandardMaterial>()
/** Cable jacket: matte, with a faint self-glow in its own colour so the shadow side never goes muddy. */
function cableJacketMat(hex: number, roughness: number): MeshStandardMaterial {
  const key = `${hex}|${roughness}`
  let m = jacketCache.get(key)
  if (!m) {
    const color = new Color(hex)
    m = new MeshStandardMaterial({ color, roughness, metalness: 0, emissive: color, emissiveIntensity: 0.06, dithering: true })
    // Round-tube shading: darken the jacket towards its silhouette edges and on the side facing away from
    // the key light, so a thin cable reads as a shaded cylinder (the shadow map is too coarse to do this).
    m.customProgramCacheKey = () => 'cable-jacket'
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `float facing = abs( dot( normalize( normal ), normalize( vViewPosition ) ) );
	outgoingLight *= mix( 0.66, 1.0, smoothstep( 0.0, 0.75, facing ) );
	#include <opaque_fragment>`,
      )
    }
    jacketCache.set(key, m)
  }
  return m
}

const STRANDS = [0xf8fafc, 0x38bdf8, 0xf59e0b, 0x22c55e, 0xef4444, 0x1e293b, 0xeab308, 0x92400e]
const rj45Parts = once(() => {
  const head = box(0.165, 0.135, 0.24, 0, 0, 0.17)
  return {
    boot: place(new CylinderGeometry(0.072, 0.048, 0.2, 12), { at: [0, 0, -0.04], rx: Math.PI / 2 }),
    jacket: place(new CylinderGeometry(0.044, 0.044, 0.1, 10), { at: [0, 0, 0.09], rx: Math.PI / 2 }),
    flatEntry: box(0.136, 0.044, 0.09, 0, 0, 0.025),
    strands: mergeGeometries(STRANDS.map((c, w) => tint(box(0.011, 0.018, 0.16, (w - 3.5) * 0.0155, -0.01, 0.145), c))),
    strandMat: new MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }),
    contacts: mergeGeometries(Array.from({ length: 8 }, (_, i) => box(0.011, 0.036, 0.065, (i - 3.5) * 0.017, -0.052, 0.248))),
    head,
    headEdges: new EdgesGeometry(head, 28),
    clip: mergeGeometries([box(0.062, 0.026, 0.18, 0, 0.092, 0.155, 0.24), box(0.072, 0.032, 0.035, 0, 0.118, 0.075)]),
    headMat: new MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.18, metalness: 0, transparent: true, opacity: 0.8 }),
    consoleHeadMat: new MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.18, metalness: 0, transparent: true, opacity: 0.62 }),
  }
})

export function buildPlug(color: CableColor, end: 0 | 1): Group {
  const spec = CABLE_COLORS[color]
  const con = color === 'console'
  const g = new Group()
  const add = (geo: BufferGeometry, mat: MeshStandardMaterial, cast = false) => {
    const m = new Mesh(geo, mat)
    m.castShadow = cast
    m.matrixAutoUpdate = false
    g.add(m)
  }
  const addOutline = (edgesGeo: BufferGeometry) => {
    const l = new LineSegments(edgesGeo, getOutlineMaterial())
    l.matrixAutoUpdate = false
    l.renderOrder = 1
    l.raycast = () => {}
    g.add(l)
  }
  const boot = std(spec.boot, con ? 0.4 : 0.46, 0)
  if (con && end === 0) {
    const p = usbParts()
    add(p.body, boot, true)
    addOutline(p.bodyEdges)
    add(p.slots, std(0x2f75b5, 0.62))
    add(p.dimple, std(0x3b86c8, 0.45))
    add(p.tip, p.tipMat, true)
    addOutline(p.tipEdges)
    add(p.cutouts, std(0x475569, 0.75))
    add(p.wafer, std(0xf1f5f9, 0.35))
    return g
  }
  const p = rj45Parts()
  if (con) {
    add(p.flatEntry, std(spec.hex, 0.44), true)
    add(p.strands, p.strandMat)
  } else {
    add(p.boot, boot, true)
    add(p.jacket, std(spec.hex, 0.55))
  }
  add(p.contacts, metal(0xf59e0b, 0.28))
  const head = con ? p.consoleHeadMat : p.headMat
  add(p.head, head, true)
  addOutline(p.headEdges)
  add(p.clip, head)
  return g
}

/** 2D cross-section (points then outward normals): round Cat6 or flat console ribbon. */
function crossSection(con: boolean) {
  const rx = con ? 0.07 : CABLE_RADIUS
  const ry = con ? 0.021 : CABLE_RADIUS
  const exp = con ? 0.66 : 1
  const pts = new Float32Array(RING * 2)
  const norms = new Float32Array(RING * 2)
  for (let j = 0; j <= RAD; j++) {
    const a = (j / RAD) * Math.PI * 2
    pts[j * 2] = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** exp * rx
    pts[j * 2 + 1] = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** exp * ry
  }
  for (let j = 0; j <= RAD; j++) {
    const prev = (j === 0 ? RAD - 1 : j - 1) * 2
    const next = (j === RAD ? 1 : j + 1) * 2
    const dx = pts[next] - pts[prev]
    const dy = pts[next + 1] - pts[prev + 1]
    const len = Math.hypot(dx, dy) || 1
    norms[j * 2] = dy / len
    norms[j * 2 + 1] = -dx / len
  }
  return { pts, norms }
}
const roundSection = once(() => crossSection(false))
const ribbonSection = once(() => crossSection(true))

/** Triangle indices for a tube of `nodes` rings, shared by every cable with that many nodes. */
const tubeIndices = new Map<number, Uint16Array>()
function tubeIndex(nodes: number) {
  const cached = tubeIndices.get(nodes)
  if (cached) return cached
  const idx: number[] = []
  for (let i = 0; i < nodes - 1; i++) {
    for (let j = 0; j < RAD; j++) {
      const a = i * RING + j
      const b = a + RING
      idx.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }
  const out = new Uint16Array(idx)
  tubeIndices.set(nodes, out)
  return out
}

const UP = new Vector3(0, 1, 0)
const tangent = new Vector3()
const prevT = new Vector3()
const up = new Vector3()
const side = new Vector3()
const dir = new Vector3()
const tmp = new Vector3()
const quat = new Quaternion()
const mat4 = new Matrix4()
const ORIGIN = new Vector3()

let nextCableId = 1

export class CableView {
  readonly id = `cable-${nextCableId++}`
  readonly tube: Mesh<BufferGeometry, MeshStandardMaterial>
  readonly plugs: [Group, Group]
  readonly ports: [PortView | null, PortView | null] = [null, null]
  private readonly outline: Mesh<BufferGeometry, MeshBasicMaterial>
  private readonly positions: Float32Array
  private readonly normals: Float32Array

  constructor(
    readonly color: CableColor,
    readonly body: CableBody,
    private scene: Scene,
    readonly lengthKey: CableLengthKey = 'default',
  ) {
    this.positions = new Float32Array(body.n * RING * 3)
    this.normals = new Float32Array(body.n * RING * 3)
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(this.positions, 3).setUsage(35048))
    geo.setAttribute('normal', new BufferAttribute(this.normals, 3).setUsage(35048))
    geo.setIndex(new BufferAttribute(tubeIndex(body.n), 1))
    this.tube = new Mesh(geo, cableJacketMat(CABLE_COLORS[color].hex, body.isConsole ? 0.44 : 0.58))
    this.tube.castShadow = this.tube.receiveShadow = true
    this.tube.frustumCulled = false
    this.outline = new Mesh(geo, getCableOutlineMaterial())
    this.outline.frustumCulled = false
    this.outline.castShadow = false
    this.outline.receiveShadow = false
    this.outline.raycast = () => {}
    this.plugs = [buildPlug(color, 0), buildPlug(color, 1)]
    scene.add(this.tube, this.outline, ...this.plugs)
  }

  portType(end: 0 | 1) {
    if (!this.body.isConsole) return 'ethernet' as const
    return end === 0 ? ('usb-console' as const) : ('console' as const)
  }

  /** Rebuilds the tube and places the plugs. `hover` is the port a dragged end is lined up with. */
  update(hover: PortView | null) {
    const { pos, isConsole } = this.body
    const { pts, norms } = isConsole ? ribbonSection() : roundSection()
    const P = this.positions
    const N = this.normals

    this.segment(0, 1, prevT)
    up.copy(UP)
    if (Math.abs(prevT.y) > 0.92) up.set(0, 0, 1)
    up.addScaledVector(prevT, -up.dot(prevT)).normalize()

    const last = this.body.n - 1
    for (let i = 0; i <= last; i++) {
      this.segment(Math.max(0, i - 1), Math.min(last, i + 1), tangent)
      if (i > 0) {
        up.applyQuaternion(quat.setFromUnitVectors(prevT, tangent))
        // Level the flat ribbon against world up so it lies flat on the desk.
        if (isConsole && Math.abs(tangent.y) < 0.9) up.lerp(UP, 0.35)
        up.addScaledVector(tangent, -up.dot(tangent)).normalize()
        prevT.copy(tangent)
      }
      side.crossVectors(up, tangent).normalize()
      for (let j = 0; j <= RAD; j++) {
        const o = (i * RING + j) * 3
        const px = pts[j * 2]
        const py = pts[j * 2 + 1]
        const nx = norms[j * 2]
        const ny = norms[j * 2 + 1]
        P[o] = pos[i * 3] + side.x * px + up.x * py
        P[o + 1] = pos[i * 3 + 1] + side.y * px + up.y * py
        P[o + 2] = pos[i * 3 + 2] + side.z * px + up.z * py
        N[o] = side.x * nx + up.x * ny
        N[o + 1] = side.y * nx + up.y * ny
        N[o + 2] = side.z * nx + up.z * ny
      }
    }
    this.tube.geometry.attributes.position.needsUpdate = true
    this.tube.geometry.attributes.normal.needsUpdate = true
    this.placePlug(0, hover)
    this.placePlug(1, hover)
  }

  private segment(a: number, b: number, out: Vector3) {
    const { pos } = this.body
    out.set(pos[b * 3] - pos[a * 3], pos[b * 3 + 1] - pos[a * 3 + 1], pos[b * 3 + 2] - pos[a * 3 + 2])
    if (out.lengthSq() < 1e-8) out.set(0, 0, 1)
    else out.normalize()
  }

  private placePlug(end: 0 | 1, hover: PortView | null) {
    const { body } = this
    const plug = this.plugs[end]
    const last = body.n - 1
    const o = end === 0 ? 0 : last
    const port = this.ports[end]
    const worldUp = tmp.copy(UP)
    plug.position.fromArray(body.pos, o * 3)
    if (port) {
      // Seated: the nose points into the socket.
      plug.position.copy(port.worldPos).addScaledVector(port.worldNormal, body.anchorDist[end] - 0.02)
      dir.copy(port.worldNormal).negate()
    } else if (hover && body.dragEnd === end) {
      dir.copy(hover.worldNormal).negate()
    } else {
      this.segment(end === 0 ? 1 : last - 1, o, dir)
      // Keep a resting plug mostly level on the desk.
      if (plug.position.y <= PLUG_RADIUS + 0.03 && body.dragEnd !== end) {
        dir.y *= 0.25
        dir.normalize()
      }
      if (Math.abs(dir.y) > 0.96) worldUp.set(0, 0, 1)
    }
    plug.quaternion.setFromRotationMatrix(mat4.lookAt(dir, ORIGIN, worldUp))
  }

  dispose() {
    this.scene.remove(this.tube, this.outline, ...this.plugs)
    this.tube.geometry.dispose()
  }
}
