import {
  BoxGeometry, type BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, EdgesGeometry, Group, LineSegments, type Material,
  Matrix4, Mesh, PerspectiveCamera, MeshBasicMaterial, MeshStandardMaterial, type Object3D, PlaneGeometry, QuadraticBezierCurve3,
  Quaternion, RingGeometry, type Scene, SphereGeometry, SRGBColorSpace, Sprite, SpriteMaterial, TorusGeometry, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createPortsForDevice } from '../network/lab'
import type { DeviceInstance, DeviceKind, LabPort } from '../network/types'
import type { Collider } from '../physics/cable'
import { DESK_DEPTH, DESK_WIDTH, PLUG_RADIUS } from '../physics/constants'
import { getDeviceSilhouetteMaterial, getHoverOutlineMaterial, getHoverSilhouetteMaterial, getOutlineMaterial, metal, StaticBatch, std } from './batch'
import { createLedGlowTexture, createOakWoodTexture, createSlotVentTexture, createVentGridTexture } from './textures'
import { createVectorText } from './vector-text'

export type MovableDeviceId = string

export interface DevicePose { x: number; y?: number; z: number; rotY: number; rackSlot?: number }
export type DeviceLayout = Record<string, DevicePose>

export const DEFAULT_LAYOUT: Record<DeviceKind, DevicePose> = {
  laptop: { x: -13.8, z: 1.8, rotY: 0.34 },
  pc: { x: -7.1, z: -2.4, rotY: 0.22 },
  switch: { x: 0.4, z: -3.2, rotY: 0 },
  router: { x: 5.9, z: -2.6, rotY: -0.16 },
  hub: { x: -3.2, z: -0.6, rotY: 0 },
  wlc: { x: 10.6, z: -1.3, rotY: -0.28 },
  ap: { x: 14.0, z: 1.0, rotY: -0.36 },
}

export interface DeviceFootprint { cx: number; cz: number; hx: number; hz: number }

// All device dimensions are scaled proportionally to the 19" 1U Switch benchmark
// (a 1RU 8-port switch: 44.5 cm W -> 4.80 units => 0.10787 units/cm; 1RU height = 0.76).
export const DEVICE_FOOTPRINTS: Record<DeviceKind, DeviceFootprint> = {
  switch: { cx: 0, cz: 0, hx: 2.45, hz: 1.2 },
  router: { cx: 0, cz: 0, hx: 2.40, hz: 1.66 },
  hub: { cx: 0, cz: 0, hx: 1.95, hz: 1.16 },
  wlc: { cx: 0, cz: 0, hx: 1.22, hz: 1.50 },
  ap: { cx: 0, cz: 0.06, hx: 1.24, hz: 1.28 },
  pc: { cx: -0.06, cz: 0.04, hx: 4.16, hz: 2.12 },
  laptop: { cx: 0, cz: -0.06, hx: 1.80, hz: 1.32 },
}

export interface PortView {
  id: string
  deviceId: string
  type: LabPort['portType']
  worldPos: Vector3
  worldNormal: Vector3
  led: MeshStandardMaterial
  ledGlowMat: MeshBasicMaterial
  ledGlowMesh: Mesh
  ring: Mesh<RingGeometry, MeshBasicMaterial>
  occupied: boolean
}

export interface PanelView {
  target: Vector3
  normal: Vector3
  width: number
  height: number
}

interface PortBinding {
  view: PortView
  localPos: Vector3
  localNormal: Vector3
}

interface ColliderBinding {
  collider: Collider
  localC: Vector3
  localH: Vector3
  localQ: Quaternion
}

interface DeviceRecord {
  id: string
  /** Visual hover height while a device is being picked up or dropped; never saved. */
  lift?: number
  kind: DeviceKind
  label: string
  root: Group
  hitTargets: Object3D[]
  ports: PortView[]
  portBindings: PortBinding[]
  colliders: Collider[]
  colliderBindings: ColliderBinding[]
  panelFront?: { view: PanelView; localTarget: Vector3 }
  screenMesh?: Mesh<PlaneGeometry, MeshBasicMaterial>
  statusLed?: MeshStandardMaterial
  statusGlow?: { mat: MeshBasicMaterial; mesh: Mesh }
  wifiTopLocal?: Vector3
  pose: DevicePose
  redrawLabel: () => void
  dispose: () => void
}

export interface Hardware {
  ports: PortView[]
  colliders: Collider[]
  addDevice: (
    inst: DeviceInstance,
    devicePorts: LabPort[],
    pose: DevicePose,
    screenMaterial?: MeshBasicMaterial,
  ) => void
  removeDevice: (id: string) => boolean
  getDeviceIds: () => string[]
  getDeviceKind: (id: string) => DeviceKind | undefined
  getHitGroups: () => { id: string; kind: DeviceKind; targets: Object3D[] }[]
  getPanelView: (id: string) => PanelView | undefined
  getFaceView: (id: string, side: 'front' | 'rear') => PanelView | undefined
  getScreenMesh: (id: string) => Mesh<PlaneGeometry, MeshBasicMaterial> | undefined
  setStatusLed: (id: string, color: number, emissive: number, intensity: number) => void
  syncWifiLinks: (associations: { laptopId: string; apId: string }[]) => void
  getWifiCurve: (apId: string, laptopId: string) => QuadraticBezierCurve3 | null
  setDevicePose: (dev: MovableDeviceId, pose: DevicePose) => void
  /** Raises a bench device by `lift` units above its pose (cables and ports follow). */
  setDeviceLift: (dev: MovableDeviceId, lift: number) => void
  getDeviceLift: (dev: MovableDeviceId) => number
  /** Draws one device's outline a touch bolder (null clears it). */
  setHoveredDevice: (dev: string | null) => void
  getDevicePose: (dev: MovableDeviceId) => DevicePose
  setDeviceVisible: (id: string, visible: boolean) => void
  redrawLabels: () => void
}

const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d)
const rbox = (w: number, h: number, d: number, r = 0.045, segs = 3) => new RoundedBoxGeometry(w, h, d, segs, r)
const ledGeo = box(0.065, 0.032, 0.03)
const sideLedGeo = box(0.036, 0.02, 0.008)
const bankedLedGeo = box(0.042, 0.022, 0.014)
const ringGeo = new RingGeometry(0.15, 0.205, 24)
const sideRingGeo = new RingGeometry(0.11, 0.155, 24)
/** Hover glow added to a bench device; fainter than the cabinet's hover tint. */
const BENCH_HOVER_TINT = new Color(0x113a66)
/** Distance between neighbouring Wi-Fi wave marks along a link's arc, in scene units. */
const WIFI_WAVE_SPACING = 0.85

let waveTexture: CanvasTexture | null = null
/** One curved stroke, like a single bar of the Wi-Fi symbol: light blue with a vibrant blue outline. */
function getWaveTexture() {
  if (!waveTexture) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const ctx = canvas.getContext('2d')!
    ctx.lineCap = 'round'
    // Vibrant blue outline, then a lighter blue core on top of it.
    for (const [color, width] of [['#1d5cff', 11], ['#7cc8ff', 7]] as const) {
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.arc(30, 64, 58, -0.75, 0.75)
      ctx.stroke()
    }
    waveTexture = new CanvasTexture(canvas)
    waveTexture.colorSpace = SRGBColorSpace
  }
  return waveTexture
}

const usbShell = metal(0xeef2f6, 0.26)
const recess = std(0x0f172a, 0.9, 0)
const silverFace = metal(0xe2e8f0, 0.32)
const silver = metal(0xdce3ec, 0.28)
// Device shells: same tone, with a half-metal (50%) matte-satin finish, rough enough not to mirror the overhead softbox (colour lifted ~12% to offset the darker diffuse)
const white = std(0xf0f3f7, 0.52, 0.5)
/** The 50% metal device shells. They read their reflections at their own level, so the room can stay dim (dark shadows) while the shells stay white. */
const SHELL_MATERIALS = [
  white,
  std(0xf0f3f7, 0.52, 0.5),
  std(0xeceff4, 0.50, 0.5),
  std(0xe6e9ef, 0.56, 0.5),
  std(0xf2f5f8, 0.48, 0.5),
]
export const SHELL_ENV_INTENSITY = 0.48
export function applyShellEnvironment(env: import('three').Texture | null): void {
  for (const m of SHELL_MATERIALS) {
    m.envMap = env
    m.envMapIntensity = SHELL_ENV_INTENSITY
    m.needsUpdate = true
  }
}
const accent = std(0xcbd5e1, 0.4, 0)
const darkSlate = std(0x334155, 0.55, 0)
const seamMat = std(0xb8c3cf, 0.55, 0)
const boltMat = metal(0xd0d8e2, 0.30)
const edgeCapMat = std(0x2d3748, 0.58, 0)
const brassPin = metal(0xf59e0b, 0.3)
const accentTeal = std(0x0284c7, 0.3, 0)
const foot = std(0x64748b, 0.9)
const pwrLed = new MeshStandardMaterial({ color: 0x22b45a, emissive: 0x179a48, emissiveIntensity: 1.2 })
const skyLed = new MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.2 })
const offLedMat = std(0x94a3b8, 0.25)
const offScreenMat = std(0x0b1220, 0.35, 0)

const glowPlaneGeo = new PlaneGeometry(1, 1)
let glowAssets: {
  tex: ReturnType<typeof createLedGlowTexture>
  pwrMat: MeshBasicMaterial
  skyMat: MeshBasicMaterial
  ringMat: MeshBasicMaterial
} | null = null

function getGlowAssets() {
  if (!glowAssets) {
    const tex = createLedGlowTexture()
    const mk = (color: number, opacity: number) =>
      new MeshBasicMaterial({
        map: tex,
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    glowAssets = {
      tex,
      pwrMat: mk(0x179a48, 0.36),
      skyMat: mk(0x38bdf8, 0.38),
      ringMat: mk(0x38bdf8, 0.44),
    }
  }
  return glowAssets
}

function makeGlowMesh(
  mat: MeshBasicMaterial,
  pos: [number, number, number],
  scale: number | [number, number],
  rot?: [number, number, number],
) {
  const m = new Mesh(glowPlaneGeo, mat)
  m.position.set(...pos)
  if (typeof scale === 'number') m.scale.set(scale, scale, 1)
  else m.scale.set(scale[0], scale[1], 1)
  if (rot) m.rotation.set(...rot)
  m.renderOrder = 2
  m.raycast = () => {}
  return m
}

function syncGlow(mat: MeshBasicMaterial, mesh: Mesh, colorHex: number, intensity: number) {
  if (intensity > 0.05) {
    mesh.visible = true
    mat.color.setHex(colorHex)
    mat.opacity = Math.min(0.46, 0.16 + intensity * 0.12)
  } else {
    mesh.visible = false
    mat.opacity = 0
  }
}

/** Updates a port's LED material and its faint optical halo together. */
export function setPortLed(view: PortView, color: number, emissive: number, intensity: number) {
  view.led.color.setHex(color)
  view.led.emissive.setHex(emissive)
  view.led.emissiveIntensity = intensity
  syncGlow(view.ledGlowMat, view.ledGlowMesh, emissive || color, intensity)
}

let ventMaterials: { grid: MeshStandardMaterial; soft: MeshStandardMaterial; slot: MeshStandardMaterial } | null = null
function getVentMaterials() {
  if (!ventMaterials) {
    ventMaterials = {
      grid: new MeshStandardMaterial({
        map: createVentGridTexture(0.56),
        transparent: true,
        roughness: 0.75,
        metalness: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      soft: new MeshStandardMaterial({
        map: createVentGridTexture(0.36),
        transparent: true,
        roughness: 0.8,
        metalness: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      slot: new MeshStandardMaterial({
        map: createSlotVentTexture(0.72),
        transparent: true,
        roughness: 0.72,
        metalness: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    }
  }
  return ventMaterials
}

function part(
  parent: Object3D,
  geo: BufferGeometry,
  mat: Material,
  pos: [number, number, number],
  shadow: '' | 'c' | 'r' | 'cr' = '',
) {
  const mesh = new Mesh(geo, mat)
  mesh.position.set(...pos)
  mesh.castShadow = shadow.includes('c')
  mesh.receiveShadow = shadow.includes('r')
  parent.add(mesh)
  return mesh
}

interface AssembledDevice {
  root: Group
  hitTargets: Object3D[]
  ports: PortView[]
  portBindings: PortBinding[]
  colliders: Collider[]
  colliderBindings: ColliderBinding[]
  panelFront?: { view: PanelView; localTarget: Vector3 }
  screenMesh?: Mesh<PlaneGeometry, MeshBasicMaterial>
  statusLed?: MeshStandardMaterial
  statusGlow?: { mat: MeshBasicMaterial; mesh: Mesh }
  wifiTopLocal?: Vector3
  redrawLabel: () => void
  dispose: () => void
}

function assembleDevice(opts: {
  id: string
  kind: DeviceKind
  label: string
  devicePorts: LabPort[]
  interactive: boolean
  screenMaterial?: MeshBasicMaterial
}): AssembledDevice {
  const { id, kind, label, devicePorts, interactive, screenMaterial } = opts
  const { grid: ventGridMat, soft: ventSoftMat, slot: ventSlotMat } = getVentMaterials()
  const root = new Group()
  const batch = new StaticBatch()
  const bodyGroup = new Group()
  const hitTargets: Object3D[] = []
  const devPorts: PortView[] = []
  const portBindings: PortBinding[] = []
  const devColliders: Collider[] = []
  const colliderBindings: ColliderBinding[] = []
  const disposables: { dispose(): void }[] = []
  const ownedGeos: BufferGeometry[] = []

  const addCollider = (mesh: Mesh, margin: number) => {
    if (!interactive) return
    mesh.updateWorldMatrix(true, false)
    mesh.geometry.computeBoundingBox()
    const bb = mesh.geometry.boundingBox!
    const localC = bb.getCenter(new Vector3()).applyMatrix4(mesh.matrixWorld)
    const localH = bb.getSize(new Vector3()).multiplyScalar(0.5).addScalar(margin)
    const localQ = mesh.getWorldQuaternion(new Quaternion())
    const collider: Collider = {
      c: { x: 0, y: 0, z: 0 },
      h: { x: localH.x, y: localH.y, z: localH.z },
      m: [1, 0, 0, 0, 1, 0, 0, 0, 1],
      reach: { x: 0, y: 0, z: 0 },
    }
    devColliders.push(collider)
    colliderBindings.push({ collider, localC, localH, localQ })
  }

  const addHitTarget = (mesh: Mesh) => {
    if (!interactive) return
    mesh.updateWorldMatrix(true, false)
    const hit = new Mesh(mesh.geometry)
    hit.visible = false
    hit.matrixAutoUpdate = true
    hit.position.setFromMatrixPosition(mesh.matrixWorld)
    hit.quaternion.setFromRotationMatrix(mesh.matrixWorld)
    root.add(hit)
    hitTargets.push(hit)
  }

  const addNameplate = (x: number, y: number, z: number, rotX = 0, _w = 0.72, h = 0.22, blue = false) => {
    const m = new Matrix4().makeTranslation(x, y, z)
    if (rotX) m.multiply(new Matrix4().makeRotationX(rotX))
    const t = createVectorText({ text: label, fontSize: h * 0.56, blue, matrix: m })
    root.add(t)
    disposables.push(t)
  }

  const findLabPort = (suffix: string) => devicePorts.find((p) => p.portName === suffix)!

  const addPort = (
    portName: string,
    parent: Group,
    x: number,
    y: number,
    z: number,
    portOpts?: { rotY?: number; side?: 'left' | 'right'; banked?: boolean; labelText?: string },
  ) => {
    const lp = findLabPort(portName)
    const usb = lp.portType === 'usb-console'
    const con = lp.portType === 'console'
    const banked = Boolean(portOpts?.banked)
    const g = new Group()
    g.position.set(x, y, z)
    if (portOpts?.rotY) g.rotation.y = portOpts.rotY
    parent.add(g)

    const sideDir = portOpts?.side === 'right' ? -1 : 1
    if (usb && portOpts?.side) {
      part(g, box(0.24, 0.092, 0.01), usbShell, [0, 0, 0.001])
      part(g, box(0.2, 0.064, 0.012), recess, [0, 0, 0.004])
      part(g, box(0.175, 0.018, 0.01), std(0x0284c7, 0.35, 0), [0, 0.013, 0.007])
    } else if (portOpts?.side) {
      // Low-profile flush RJ45 on a thin chassis edge: dark recess, no metal shield.
      part(g, box(0.2, 0.1, 0.01), usbShell, [0, 0, 0.001])
      part(g, box(0.17, 0.072, 0.012), recess, [0, -0.004, 0.004])
      part(g, box(0.06, 0.018, 0.012), recess, [0, -0.044, 0.004])
      for (let i = -3; i <= 3; i++) part(g, box(0.008, 0.02, 0.006), brassPin, [i * 0.018, 0.018, 0.008])
    } else if (usb) {
      part(g, box(0.3, 0.145, 0.08), usbShell, [0, 0, 0])
      part(g, box(0.245, 0.095, 0.086), recess, [0, 0, 0.008])
      part(g, box(0.22, 0.028, 0.072), std(0x0284c7, 0.35, 0), [0, 0.02, 0.018])
    } else if (banked) {
      part(g, box(0.31, 0.24, 0.045), std(0x262d3a, 0.48, 0), [0, 0, 0])
      part(g, box(0.21, 0.155, 0.05), recess, [0, -0.015, 0.004])
      part(g, box(0.095, 0.045, 0.052), recess, [0, 0.068, 0.004])
      for (let i = -3; i <= 3; i++) part(g, box(0.011, 0.036, 0.024), brassPin, [i * 0.022, -0.055, 0.018])
    } else {
      part(g, box(0.27, 0.23, 0.08), con ? std(0x38bdf8, 0.35, 0) : metal(0xcbd5e1, 0.35), [0, 0, 0])
      part(g, box(0.19, 0.16, 0.085), recess, [0, 0, 0.008])
      for (let i = -3; i <= 3; i++) part(g, box(0.012, 0.04, 0.03), brassPin, [i * 0.022, -0.04, 0.032])
    }

    g.updateWorldMatrix(true, true)
    const quat = g.getWorldQuaternion(new Quaternion())

    const labelLocal = new Matrix4().makeTranslation(
      portOpts?.side ? 0.32 * sideDir : 0,
      portOpts?.side ? 0 : usb ? -0.145 : -0.175,
      portOpts?.side ? 0.008 : banked ? 0.026 : 0.046,
    )
    const portLabel = createVectorText({
      text: portOpts?.labelText ?? lp.portName,
      fontSize: portOpts?.side ? 0.048 : banked ? 0.054 : 0.060,
      color: banked ? 0x334155 : undefined,
      blue: !banked && (con || usb),
      matrix: g.matrixWorld.clone().multiply(labelLocal),
    })
    root.add(portLabel)
    disposables.push(portLabel)

    if (!interactive) {
      if (portOpts?.side) part(g, sideLedGeo, offLedMat, [0.165 * sideDir, 0, 0.004])
      else if (banked) {
        part(g, bankedLedGeo, offLedMat, [-0.088, 0.094, 0.025])
        part(g, bankedLedGeo, offLedMat, [0.088, 0.094, 0.025])
      } else part(g, ledGeo, offLedMat, [0, usb ? 0.115 : 0.145, 0.035])
      return
    }

    const led = new MeshStandardMaterial({ color: 0x94a3b8, emissive: 0x000000, emissiveIntensity: 0, roughness: 0.9 })
    disposables.push(led)
    const ledMesh = new Mesh(portOpts?.side ? sideLedGeo : banked ? bankedLedGeo : ledGeo, led)
    if (portOpts?.side) ledMesh.position.set(0.165 * sideDir, 0, 0.004).applyMatrix4(g.matrixWorld)
    else if (banked) {
      part(g, bankedLedGeo, offLedMat, [-0.088, 0.094, 0.025])
      ledMesh.position.set(0.088, 0.094, 0.025).applyMatrix4(g.matrixWorld)
    } else ledMesh.position.set(0, usb ? 0.115 : 0.145, 0.035).applyMatrix4(g.matrixWorld)
    ledMesh.quaternion.copy(quat)
    root.add(ledMesh)

    const { tex: glowTex } = getGlowAssets()
    const ledGlowMat = new MeshBasicMaterial({
      map: glowTex,
      color: 0x10b981,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
    disposables.push(ledGlowMat)
    const glowScale = banked ? 0.15 : portOpts?.side ? 0.12 : 0.18
    const ledGlowMesh = makeGlowMesh(
      ledGlowMat,
      portOpts?.side
        ? [0.165 * sideDir, 0, 0.012]
        : banked
          ? [0.088, 0.094, 0.036]
          : [0, usb ? 0.115 : 0.145, 0.054],
      glowScale,
    )
    ledGlowMesh.position.applyMatrix4(g.matrixWorld)
    ledGlowMesh.quaternion.copy(quat)
    ledGlowMesh.visible = false
    root.add(ledGlowMesh)

    const ringMat = new MeshBasicMaterial({
      color: con || usb ? 0x0284c7 : 0x10b981, side: DoubleSide, transparent: true, opacity: 0, depthWrite: false,
    })
    disposables.push(ringMat)
    const ring = new Mesh(portOpts?.side ? sideRingGeo : ringGeo, ringMat)
    ring.position.set(0, 0, portOpts?.side ? 0.014 : banked ? 0.032 : 0.056).applyMatrix4(g.matrixWorld)
    ring.quaternion.copy(quat)
    ring.visible = false
    root.add(ring)

    const localPos = new Vector3(0, 0, portOpts?.side ? 0.012 : banked ? 0.065 : 0.08).applyMatrix4(g.matrixWorld)
    const localNormal = new Vector3(0, 0, 1).applyQuaternion(quat).normalize()
    const view: PortView = {
      id: lp.id, deviceId: id, type: lp.portType, led, ledGlowMat, ledGlowMesh, ring, occupied: false,
      worldPos: localPos.clone(),
      worldNormal: localNormal.clone(),
    }
    devPorts.push(view)
    portBindings.push({ view, localPos, localNormal })
  }

  let panelFront: DeviceRecord['panelFront']
  let screenMesh: DeviceRecord['screenMesh']
  let statusLed: DeviceRecord['statusLed']
  let statusGlow: DeviceRecord['statusGlow']
  let wifiTopLocal: DeviceRecord['wifiTopLocal']

  const glowAssetsLocal = interactive ? getGlowAssets() : null
  const addStaticGlow = (mat: MeshBasicMaterial, pos: [number, number, number], scale: number | [number, number]) => {
    root.add(makeGlowMesh(mat, pos, scale))
  }
  const createDynamicStatusGlow = (
    pos: [number, number, number],
    scale: number | [number, number],
    colorHex: number,
    intensity: number,
    rot?: [number, number, number],
  ) => {
    const mat = new MeshBasicMaterial({
      map: glowAssetsLocal!.tex,
      color: colorHex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
    disposables.push(mat)
    const mesh = makeGlowMesh(mat, pos, scale, rot)
    syncGlow(mat, mesh, colorHex, intensity)
    root.add(mesh)
    statusGlow = { mat, mesh }
  }

  const addVent = (
    parent: Group,
    w: number,
    h: number,
    pos: [number, number, number],
    rot: [number, number, number] = [0, 0, 0],
    density = 9,
    soft = false,
  ) => {
    const geo = new PlaneGeometry(w, h)
    const uv = geo.attributes.uv
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * w * density, uv.getY(k) * h * density)
    ownedGeos.push(geo)
    const mesh = new Mesh(geo, soft ? ventSoftMat : ventGridMat)
    mesh.position.set(...pos)
    mesh.rotation.set(...rot)
    parent.add(mesh)
    return mesh
  }

  const addBolt = (
    parent: Group,
    pos: [number, number, number],
    rot: [number, number, number] = [Math.PI / 2, 0, 0],
    r = 0.020,
  ) => {
    const m = part(parent, new CylinderGeometry(r, r, 0.014, 10), boltMat, pos)
    m.rotation.set(...rot)
    return m
  }

  const addAcInlet = (parent: Group, x: number, y: number, z: number) => {
    part(parent, box(0.34, 0.22, 0.02), darkSlate, [x, y, z])
    part(parent, box(0.28, 0.16, 0.024), recess, [x, y, z - 0.004])
    part(parent, box(0.02, 0.055, 0.028), brassPin, [x, y + 0.024, z - 0.008])
    part(parent, box(0.02, 0.055, 0.028), brassPin, [x - 0.07, y - 0.02, z - 0.008])
    part(parent, box(0.02, 0.055, 0.028), brassPin, [x + 0.07, y - 0.02, z - 0.008])
  }

  const ledPwr = interactive ? pwrLed : offLedMat
  const ledSky = interactive ? skyLed : offLedMat

  if (kind === 'switch') {
    const swBody = part(bodyGroup, rbox(4.8, 0.76, 2.3, 0.045), std(0xf0f3f7, 0.52, 0.5), [0, 0.42, 0], 'cr')
    const swFace = part(bodyGroup, rbox(4.74, 0.7, 0.06, 0.02), silverFace, [0, 0.42, 1.15], 'r')
    for (const x of [-2.1, 2.1]) for (const z of [-0.9, 0.9]) part(bodyGroup, new CylinderGeometry(0.12, 0.12, 0.05, 12), foot, [x, 0.025, z], 'c')
    addVent(bodyGroup, 4.18, 1.25, [0, 0.803, -0.30], [-Math.PI / 2, 0, 0], 8.5, true)
    addVent(bodyGroup, 1.25, 0.36, [-2.404, 0.42, 0], [0, -Math.PI / 2, 0], 8)
    addVent(bodyGroup, 1.25, 0.36, [2.404, 0.42, 0], [0, Math.PI / 2, 0], 8)
    for (const z of [-0.92, 0, 0.92]) {
      addBolt(bodyGroup, [-2.402, 0.20, z], [0, 0, Math.PI / 2])
      addBolt(bodyGroup, [2.402, 0.20, z], [0, 0, Math.PI / 2])
    }
    part(bodyGroup, new CylinderGeometry(0.032, 0.032, 0.022, 12), boltMat, [-1.92, 0.26, 1.182]).rotation.x = Math.PI / 2
    part(bodyGroup, new SphereGeometry(0.035, 10, 10), ledPwr, [-2.12, 0.56, 1.185])
    part(bodyGroup, new SphereGeometry(0.035, 10, 10), ledSky, [-2.12, 0.4, 1.185])
    part(bodyGroup, new SphereGeometry(0.020, 8, 8), ledPwr, [-1.92, 0.56, 1.185])
    if (glowAssetsLocal) {
      addStaticGlow(glowAssetsLocal.pwrMat, [-2.12, 0.56, 1.198], 0.24)
      addStaticGlow(glowAssetsLocal.skyMat, [-2.12, 0.40, 1.198], 0.24)
      addStaticGlow(glowAssetsLocal.pwrMat, [-1.92, 0.56, 1.198], 0.16)
    }
    addVent(bodyGroup, 1.35, 0.42, [1.20, 0.42, -1.154], [0, Math.PI, 0], 8.5)
    addAcInlet(bodyGroup, -1.72, 0.42, -1.152)
    addBolt(bodyGroup, [-1.22, 0.32, -1.155], [Math.PI / 2, 0, 0], 0.024)
    for (const x of [-2.26, 2.26]) for (const y of [0.16, 0.68]) addBolt(bodyGroup, [x, y, -1.152])

    for (let i = 0; i < 8; i++) addPort(`Fa0/${i + 1}`, bodyGroup, -1.55 + i * 0.42, 0.43, 1.18)
    addPort('CON', bodyGroup, 2.02, 0.43, 1.18)
    addNameplate(-1.95, 0.805, 0.78, -Math.PI / 2, 0.72, 0.22)
    addCollider(swBody, 0.04)
    addHitTarget(swBody)
    addHitTarget(swFace)
    panelFront = {
      localTarget: new Vector3(0.2, 0.43, 1.18),
      view: { target: new Vector3(), normal: new Vector3(0, 0, 1), width: 4.8, height: 0.76 },
    }
  } else if (kind === 'router') {
    const rtrBody = part(bodyGroup, rbox(4.72, 0.76, 3.24, 0.045), white, [0, 0.42, 0], 'cr')
    const rtrFace = part(bodyGroup, rbox(4.66, 0.70, 0.06, 0.02), silverFace, [0, 0.42, 1.62])
    for (const x of [-2.05, 2.05]) for (const z of [-1.32, 1.32]) part(bodyGroup, new CylinderGeometry(0.12, 0.12, 0.05, 12), foot, [x, 0.025, z], 'c')
    for (const x of [-2.345, 2.345]) part(bodyGroup, rbox(0.07, 0.784, 0.16, 0.02), edgeCapMat, [x, 0.42, 1.58])
    addVent(bodyGroup, 1.90, 0.38, [-2.364, 0.42, -0.08], [0, -Math.PI / 2, 0], 8)
    addVent(bodyGroup, 1.90, 0.38, [2.364, 0.42, -0.08], [0, Math.PI / 2, 0], 8)
    for (const z of [-1.32, -0.44, 0.44, 1.32]) {
      addBolt(bodyGroup, [-2.362, 0.18, z], [0, 0, Math.PI / 2])
      addBolt(bodyGroup, [2.362, 0.18, z], [0, 0, Math.PI / 2])
    }
    addVent(bodyGroup, 4.15, 0.055, [0, 0.71, 1.653], [0, 0, 0], 10)
    part(bodyGroup, box(1.10, 0.40, 0.018), seamMat, [-1.30, 0.42, 1.652])
    part(bodyGroup, box(1.06, 0.36, 0.024), silverFace, [-1.30, 0.42, 1.655])
    addVent(bodyGroup, 0.72, 0.10, [-1.30, 0.49, 1.669], [0, 0, 0], 11)
    addVent(bodyGroup, 0.72, 0.10, [-1.30, 0.35, 1.669], [0, 0, 0], 11)
    for (const sx of [-1.75, -0.85]) {
      part(bodyGroup, new CylinderGeometry(0.034, 0.034, 0.038, 10), boltMat, [sx, 0.42, 1.672]).rotation.x = Math.PI / 2
    }
    part(bodyGroup, new SphereGeometry(0.036, 10, 10), ledPwr, [-2.08, 0.56, 1.655])
    part(bodyGroup, new SphereGeometry(0.036, 10, 10), ledSky, [-2.08, 0.39, 1.655])
    if (glowAssetsLocal) {
      addStaticGlow(glowAssetsLocal.pwrMat, [-2.08, 0.56, 1.668], 0.24)
      addStaticGlow(glowAssetsLocal.skyMat, [-2.08, 0.39, 1.668], 0.24)
    }
    for (const bx of [-1.96, 1.56]) addBolt(bodyGroup, [bx, 0.14, 1.652])
    addVent(bodyGroup, 0.98, 0.44, [0.76, 0.42, -1.624], [0, Math.PI, 0], 8.5)
    addVent(bodyGroup, 0.98, 0.44, [1.84, 0.42, -1.624], [0, Math.PI, 0], 8.5)
    addAcInlet(bodyGroup, -1.72, 0.42, -1.622)
    part(bodyGroup, box(0.11, 0.16, 0.02), darkSlate, [-1.38, 0.42, -1.624])
    addBolt(bodyGroup, [-0.95, 0.32, -1.625], [Math.PI / 2, 0, 0], 0.024)
    for (const x of [-2.22, 2.22]) for (const y of [0.16, 0.68]) addBolt(bodyGroup, [x, y, -1.622])

    for (let i = 0; i < 4; i++) addPort(`Gig0/${i}`, bodyGroup, -0.32 + i * 0.48, 0.43, 1.65)
    addPort('CON', bodyGroup, 1.86, 0.43, 1.65)
    addNameplate(-1.66, 0.805, 1.15, -Math.PI / 2, 0.84, 0.24)
    addCollider(rtrBody, 0.04)
    addHitTarget(rtrBody)
    addHitTarget(rtrFace)
    panelFront = {
      localTarget: new Vector3(0.2, 0.43, 1.65),
      view: { target: new Vector3(), normal: new Vector3(0, 0, 1), width: 4.72, height: 0.76 },
    }
  } else if (kind === 'wlc') {
    const wlcBody = part(bodyGroup, rbox(2.36, 0.76, 2.90, 0.045), std(0xeceff4, 0.50, 0.5), [0, 0.42, 0], 'cr')
    const wlcFace = part(bodyGroup, rbox(2.30, 0.70, 0.06, 0.02), silverFace, [0, 0.42, 1.45], 'r')
    part(bodyGroup, rbox(2.22, 0.032, 0.32, 0.012), accentTeal, [0, 0.816, 1.12])
    addVent(bodyGroup, 1.72, 1.15, [0, 0.803, -0.34], [-Math.PI / 2, 0, 0], 8.5, true)
    for (const x of [-0.94, 0.94]) for (const z of [-1.15, 1.15]) part(bodyGroup, new CylinderGeometry(0.1, 0.1, 0.045, 12), foot, [x, 0.022, z], 'c')
    addVent(bodyGroup, 1.60, 0.36, [-1.184, 0.42, -0.08], [0, -Math.PI / 2, 0], 8)
    addVent(bodyGroup, 1.60, 0.36, [1.184, 0.42, -0.08], [0, Math.PI / 2, 0], 8)
    for (const z of [-1.06, 0.96]) {
      addBolt(bodyGroup, [-1.182, 0.18, z], [0, 0, Math.PI / 2])
      addBolt(bodyGroup, [1.182, 0.18, z], [0, 0, Math.PI / 2])
    }
    part(bodyGroup, new SphereGeometry(0.034, 10, 10), ledPwr, [-1.00, 0.58, 1.485])
    part(bodyGroup, new CylinderGeometry(0.075, 0.075, 0.03, 14), darkSlate, [-0.72, 0.38, -1.454]).rotation.x = Math.PI / 2
    part(bodyGroup, new CylinderGeometry(0.040, 0.040, 0.036, 12), recess, [-0.72, 0.38, -1.458]).rotation.x = Math.PI / 2
    part(bodyGroup, box(0.10, 0.045, 0.02), recess, [-0.38, 0.36, -1.454])
    addVent(bodyGroup, 0.88, 0.38, [0.48, 0.42, -1.454], [0, Math.PI, 0], 8.5)
    for (const x of [-1.04, 1.04]) for (const y of [0.16, 0.68]) addBolt(bodyGroup, [x, y, -1.452])

    for (let i = 0; i < 4; i++) addPort(`G${i + 1}`, bodyGroup, -0.68 + i * 0.36, 0.42, 1.48)
    addPort('CON', bodyGroup, 0.86, 0.42, 1.48)
    addNameplate(-0.62, 0.805, 0.65, -Math.PI / 2, 0.64, 0.2, true)
    addCollider(wlcBody, 0.04)
    addHitTarget(wlcBody)
    addHitTarget(wlcFace)

    if (interactive) {
      if (glowAssetsLocal) addStaticGlow(glowAssetsLocal.pwrMat, [-1.00, 0.58, 1.498], 0.23)
      statusLed = new MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 1.1, roughness: 0.25 })
      disposables.push(statusLed)
      const wlcLedMesh = new Mesh(new SphereGeometry(0.034, 10, 10), statusLed)
      ownedGeos.push(wlcLedMesh.geometry)
      wlcLedMesh.position.set(-1.00, 0.40, 1.485)
      root.add(wlcLedMesh)
      createDynamicStatusGlow([-1.00, 0.40, 1.498], 0.23, 0xd97706, 1.1)
    } else {
      part(bodyGroup, new SphereGeometry(0.034, 10, 10), offLedMat, [-1.00, 0.40, 1.485])
    }

    panelFront = {
      localTarget: new Vector3(0.06, 0.42, 1.48),
      view: { target: new Vector3(), normal: new Vector3(0, 0, 1), width: 2.36, height: 0.76 },
    }
  } else if (kind === 'hub') {
    const hubBody = part(bodyGroup, rbox(3.80, 0.62, 2.24, 0.04), white, [0, 0.346, 0], 'cr')
    const hubFace = part(bodyGroup, rbox(3.74, 0.56, 0.036, 0.014), silverFace, [0, 0.346, 1.110], 'r')
    for (const x of [-1.62, 1.62]) for (const z of [-0.88, 0.88]) {
      part(bodyGroup, new CylinderGeometry(0.10, 0.10, 0.036, 12), foot, [x, 0.018, z], 'c')
    }

    // Left/right orthogonal 13x4 rectangular slot vents matching desktop metal chassis
    for (const side of [-1, 1] as const) {
      const ventGeo = new PlaneGeometry(1.56, 0.36)
      const uv = ventGeo.attributes.uv
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 13, uv.getY(k) * 4)
      ownedGeos.push(ventGeo)
      const ventMesh = new Mesh(ventGeo, ventSlotMat)
      ventMesh.position.set(side * 1.903, 0.35, -0.02)
      ventMesh.rotation.set(0, side < 0 ? -Math.PI / 2 : Math.PI / 2, 0)
      bodyGroup.add(ventMesh)
    }
    part(bodyGroup, box(0.012, 0.14, 0.055), darkSlate, [1.903, 0.35, -0.94])
    part(bodyGroup, box(0.016, 0.105, 0.030), recess, [1.903, 0.35, -0.94])

    // Front left: power icon + green Power LED + status LED
    part(bodyGroup, new TorusGeometry(0.034, 0.008, 8, 20, Math.PI * 1.45), darkSlate, [-1.63, 0.25, 1.132]).rotation.z = Math.PI * 0.775
    part(bodyGroup, box(0.014, 0.044, 0.01), darkSlate, [-1.63, 0.272, 1.132])
    part(bodyGroup, new CylinderGeometry(0.042, 0.042, 0.012, 14), darkSlate, [-1.49, 0.25, 1.128]).rotation.x = Math.PI / 2
    part(bodyGroup, new SphereGeometry(0.030, 12, 12), ledPwr, [-1.49, 0.25, 1.132])
    if (interactive) {
      if (glowAssetsLocal) addStaticGlow(glowAssetsLocal.pwrMat, [-1.49, 0.25, 1.144], 0.22)
      statusLed = new MeshStandardMaterial({ color: 0x94a3b8, emissive: 0x000000, emissiveIntensity: 0, roughness: 0.25 })
      disposables.push(statusLed)
      const hubLedMesh = new Mesh(new SphereGeometry(0.026, 10, 10), statusLed)
      ownedGeos.push(hubLedMesh.geometry)
      hubLedMesh.position.set(-1.49, 0.43, 1.132)
      root.add(hubLedMesh)
      createDynamicStatusGlow([-1.49, 0.43, 1.144], 0.18, 0x000000, 0)
    } else {
      part(bodyGroup, new SphereGeometry(0.026, 10, 10), offLedMat, [-1.49, 0.43, 1.132])
    }

    // Rear: DC barrel power inlet + chassis fasteners
    part(bodyGroup, new CylinderGeometry(0.068, 0.068, 0.02, 14), darkSlate, [-1.28, 0.32, -1.124]).rotation.x = Math.PI / 2
    part(bodyGroup, new CylinderGeometry(0.038, 0.038, 0.026, 12), recess, [-1.28, 0.32, -1.126]).rotation.x = Math.PI / 2
    part(bodyGroup, new CylinderGeometry(0.014, 0.014, 0.028, 10), boltMat, [-1.28, 0.32, -1.127]).rotation.x = Math.PI / 2
    for (const x of [-1.74, 1.74]) addBolt(bodyGroup, [x, 0.35, -1.122])

    // Front continuous dark 8-port bay
    part(bodyGroup, box(2.80, 0.285, 0.034), std(0x181d26, 0.52, 0), [0.28, 0.30, 1.124])
    for (let i = 0; i < 8; i++) {
      addPort(`Eth${i + 1}`, bodyGroup, -0.91 + i * 0.34, 0.295, 1.132, { banked: true, labelText: String(i + 1) })
    }

    // Front series print (brand-neutral)
    const hubSeriesBlue = createVectorText({
      text: 'Ethernet Hub',
      fontSize: 0.072,
      color: 0x0284c7,
      anchorX: 'right',
      position: [0.84, 0.545, 1.132],
    })
    const hubSeriesSpec = createVectorText({
      text: '8-Port 100M',
      fontSize: 0.070,
      color: 0x334155,
      anchorX: 'left',
      position: [0.90, 0.545, 1.132],
    })
    root.add(hubSeriesBlue, hubSeriesSpec)
    disposables.push(hubSeriesBlue, hubSeriesSpec)

    addNameplate(-1.38, 0.659, 0.62, -Math.PI / 2, 0.64, 0.19)
    addCollider(hubBody, 0.04)
    addHitTarget(hubBody)
    addHitTarget(hubFace)
    panelFront = {
      localTarget: new Vector3(0.12, 0.33, 1.14),
      view: { target: new Vector3(), normal: new Vector3(0, 0, 1), width: 3.80, height: 0.64 },
    }
  } else if (kind === 'ap') {
    const apBase = part(bodyGroup, new CylinderGeometry(1.06, 1.12, 0.20, 32), std(0xe6e9ef, 0.56, 0.5), [0, 0.10, 0], 'cr')
    const apDisc = part(bodyGroup, new CylinderGeometry(1.16, 1.19, 0.22, 32), std(0xf2f5f8, 0.48, 0.5), [0, 0.30, 0], 'cr')
    const apDome = part(bodyGroup, new CylinderGeometry(0.80, 1.14, 0.13, 32), white, [0, 0.475, 0], 'c')
    const apRing = part(bodyGroup, new TorusGeometry(0.34, 0.018, 10, 32), accent, [0, 0.542, 0])
    apRing.rotation.x = Math.PI / 2
    const apOuterRing = part(bodyGroup, new TorusGeometry(1.145, 0.016, 8, 36), silver, [0, 0.41, 0])
    apOuterRing.rotation.x = Math.PI / 2
    addVent(bodyGroup, 0.65, 0.10, [-1.095, 0.10, 0], [0, -Math.PI / 2, 0], 10, true)
    addVent(bodyGroup, 0.65, 0.10, [1.095, 0.10, 0], [0, Math.PI / 2, 0], 10, true)
    part(bodyGroup, box(0.42, 0.12, 0.18), accent, [0, 0.12, -1.10])
    for (const bx of [-0.14, 0.14]) addBolt(bodyGroup, [bx, 0.12, -1.192])
    const apPortBay = part(bodyGroup, rbox(0.54, 0.44, 0.32, 0.035), silverFace, [0, 0.24, 1.06], 'cr')
    part(bodyGroup, new CylinderGeometry(0.020, 0.020, 0.02, 10), recess, [0.20, 0.14, 1.22]).rotation.x = Math.PI / 2
    addPort('Eth0', bodyGroup, 0, 0.26, 1.22)
    addNameplate(0, 0.548, 0.58, -Math.PI / 2, 0.56, 0.18)
    const apColliderBox = new Mesh(box(2.42, 0.56, 2.52))
    apColliderBox.position.set(0, 0.28, 0.06)
    addCollider(apColliderBox, 0.04)
    for (const m of [apBase, apDisc, apDome, apPortBay]) addHitTarget(m)

    if (interactive) {
      statusLed = new MeshStandardMaterial({ color: 0x94a3b8, emissive: 0x000000, emissiveIntensity: 0, roughness: 0.25 })
      disposables.push(statusLed)
      const apLedMesh = new Mesh(new CylinderGeometry(0.11, 0.11, 0.028, 20), statusLed)
      ownedGeos.push(apLedMesh.geometry)
      apLedMesh.position.set(0, 0.548, 0)
      root.add(apLedMesh)
      createDynamicStatusGlow([0, 0.566, 0], 0.56, 0x000000, 0, [-Math.PI / 2, 0, 0])
    } else {
      part(bodyGroup, new CylinderGeometry(0.11, 0.11, 0.028, 20), offLedMat, [0, 0.548, 0])
    }
    wifiTopLocal = new Vector3(0, 0.62, 0)

    panelFront = {
      localTarget: new Vector3(0, 0.28, 1.20),
      view: { target: new Vector3(), normal: new Vector3(0, 0, 1), width: 2.5, height: 0.72 },
    }
  } else if (kind === 'pc') {
    // Thicker, well-rounded foot in the satin shell finish so its edges shade and it doesn't read as a flat sheet
    const base = part(bodyGroup, rbox(2.35, 0.19, 1.75, 0.085), white, [-1.25, 0.095, 0.15], 'cr')
    // Raised metal hub where the neck meets the foot
    part(bodyGroup, rbox(0.86, 0.09, 0.60, 0.035), silver, [-1.25, 0.225, -0.17], 'c')
    const neck = part(bodyGroup, box(0.42, 1.95, 0.18), silver, [-1.25, 1.05, -0.18], 'c')
    neck.rotation.x = -0.1
    const body = part(bodyGroup, rbox(5.76, 3.44, 0.18, 0.045), white, [-1.25, 2.95, -0.02], 'cr')
    const bezel = part(bodyGroup, box(5.56, 3.26, 0.04), std(0x1e293b, 0.45, 0), [-1.25, 2.95, 0.08])
    part(bodyGroup, box(0.10, 0.026, 0.02), ledPwr, [1.28, 1.36, 0.095])
    if (glowAssetsLocal) addStaticGlow(glowAssetsLocal.pwrMat, [1.28, 1.36, 0.112], 0.24)
    part(bodyGroup, box(1.12, 1.12, 0.07), silver, [-1.25, 2.75, -0.12])
    for (const vx of [-1.68, -0.82]) for (const vy of [2.32, 3.18]) addBolt(bodyGroup, [vx, vy, -0.158])
    addVent(bodyGroup, 2.6, 0.18, [-1.25, 4.18, -0.114], [0, Math.PI, 0], 8, true)

    const tower = part(bodyGroup, rbox(2.05, 4.42, 4.10, 0.06), white, [2.98, 2.25, 0.02], 'cr')
    const face = part(bodyGroup, rbox(1.96, 4.30, 0.06, 0.022), silver, [2.98, 2.25, 2.06])
    for (const fx of [2.16, 3.80]) for (const fz of [-1.68, 1.72]) part(bodyGroup, new CylinderGeometry(0.14, 0.14, 0.06, 12), foot, [fx, 0.03, fz], 'c')
    part(bodyGroup, box(1.56, 0.16, 0.02), seamMat, [2.98, 3.36, 2.088])
    part(bodyGroup, box(1.52, 0.12, 0.024), silverFace, [2.98, 3.36, 2.092])
    addVent(bodyGroup, 1.36, 0.90, [2.98, 2.52, 2.095], [0, 0, 0], 8, true)
    part(bodyGroup, new CylinderGeometry(0.095, 0.095, 0.035, 18), white, [2.98, 3.74, 2.10]).rotation.x = Math.PI / 2
    const pwrRingMat = interactive ? new MeshBasicMaterial({ color: 0x38bdf8, side: DoubleSide }) : offLedMat
    part(bodyGroup, new RingGeometry(0.072, 0.10, 18), pwrRingMat, [2.98, 3.74, 2.124])
    // Power (IEC 5009) symbol on the button face: open arc with a gap at the top, plus a vertical stroke.
    const gap = (70 * Math.PI) / 180
    part(bodyGroup, new RingGeometry(0.034, 0.046, 24, 1, Math.PI / 2 + gap / 2, Math.PI * 2 - gap), pwrRingMat, [2.98, 3.74, 2.13])
    part(bodyGroup, new PlaneGeometry(0.012, 0.05), pwrRingMat, [2.98, 3.764, 2.13])
    part(bodyGroup, new SphereGeometry(0.022, 8, 8), ledPwr, [3.26, 3.74, 2.10])
    if (glowAssetsLocal) {
      addStaticGlow(glowAssetsLocal.pwrMat, [3.26, 3.74, 2.116], 0.18)
    }
    for (const ax of [2.42, 2.58]) {
      part(bodyGroup, new CylinderGeometry(0.028, 0.028, 0.022, 10), darkSlate, [ax, 1.38, 2.10]).rotation.x = Math.PI / 2
    }
    part(bodyGroup, box(1.68, 0.88, 0.025), silverFace, [2.98, 0.60, -2.035])
    part(bodyGroup, box(1.68, 0.02, 0.028), seamMat, [2.98, 1.04, -2.035])
    addAcInlet(bodyGroup, 2.46, 0.58, -2.05)
    addVent(bodyGroup, 0.64, 0.44, [3.34, 0.60, -2.052], [0, Math.PI, 0], 9)
    addVent(bodyGroup, 0.84, 0.84, [3.22, 3.45, -2.036], [0, Math.PI, 0], 9)
    part(bodyGroup, box(0.46, 1.48, 0.026), silver, [2.36, 3.15, -2.035])
    for (let s = 0; s < 3; s++) {
      part(bodyGroup, box(1.06, 0.10, 0.022), accent, [2.92, 1.88 - s * 0.22, -2.035])
      addBolt(bodyGroup, [2.32, 1.88 - s * 0.22, -2.04])
    }
    for (const x of [2.06, 3.90]) for (const y of [0.20, 4.24]) addBolt(bodyGroup, [x, y, -2.034])

    addPort('Eth0', bodyGroup, 2.62, 0.82, 2.09)
    addPort('USB', bodyGroup, 3.34, 0.82, 2.09)
    addNameplate(2.98, 4.14, 2.095, 0, 0.90, 0.25)
    for (const m of [body, bezel, tower, face]) addHitTarget(m)
    for (const [m, margin] of [[base, 0.03], [neck, 0.03], [body, 0.04], [tower, 0.04]] as const) addCollider(m, margin)

    if (interactive && screenMaterial) {
      const monGeo = new PlaneGeometry(5.36, 3.08)
      ownedGeos.push(monGeo)
      screenMesh = new Mesh(monGeo, screenMaterial)
      screenMesh.position.set(-1.25, 2.95, 0.106)
      root.add(screenMesh)
      hitTargets.push(screenMesh)
    } else {
      part(bodyGroup, new PlaneGeometry(5.36, 3.08), offScreenMat, [-1.25, 2.95, 0.106])
    }
  } else if (kind === 'laptop') {
    const laptopBase = part(bodyGroup, rbox(3.50, 0.19, 2.42, 0.045), white, [0, 0.115, 0], 'cr')
    for (const x of [-1.45, 1.45]) for (const z of [-0.95, 0.95]) part(bodyGroup, new CylinderGeometry(0.10, 0.10, 0.024, 10), foot, [x, 0.012, z], 'c')
    part(bodyGroup, box(2.92, 0.018, 0.98), std(0x1e293b, 0.62, 0), [0, 0.214, -0.22])
    for (let row = 0; row < 5; row++) {
      part(bodyGroup, box(2.76, 0.018, 0.125), darkSlate, [0, 0.226, -0.58 + row * 0.18])
    }
    for (const sx of [-1.58, 1.58]) addVent(bodyGroup, 0.12, 0.90, [sx, 0.214, -0.22], [-Math.PI / 2, 0, 0], 11, true)
    part(bodyGroup, box(1.04, 0.012, 0.62), accent, [0, 0.214, 0.68])
    part(bodyGroup, box(0.016, 0.014, 0.16), seamMat, [0, 0.217, 0.90])
    part(bodyGroup, box(0.46, 0.04, 0.02), accent, [0, 0.175, 1.215])
    addVent(bodyGroup, 2.1, 0.08, [0, 0.11, -1.214], [0, Math.PI, 0], 10)
    for (const bx of [-1.42, 1.42]) addBolt(bodyGroup, [bx, 0.11, -1.212])
    const hinge = part(bodyGroup, new CylinderGeometry(0.052, 0.052, 2.82, 12), metal(0x475569, 0.4), [0, 0.23, -1.16])
    hinge.rotation.z = Math.PI / 2
    addPort('USB', bodyGroup, 1.75, 0.115, -0.24, { rotY: Math.PI / 2, side: 'right' })
    addPort('Eth0', bodyGroup, 1.75, 0.115, -0.84, { rotY: Math.PI / 2, side: 'right' })
    addNameplate(-1.12, 0.216, 0.90, -Math.PI / 2, 0.86, 0.22)

    const lid = new Group()
    lid.position.set(0, 0.23, -1.16)
    lid.rotation.x = -0.22
    bodyGroup.add(lid)
    const laptopLid = part(lid, rbox(3.50, 2.30, 0.072, 0.028), white, [0, 1.15, -0.036], 'cr')
    const laptopBezel = part(lid, box(3.38, 2.18, 0.030), std(0x0f172a, 0.42, 0), [0, 1.15, 0.005])
    part(lid, new SphereGeometry(0.026, 8, 8), darkSlate, [0, 2.18, 0.022])
    for (const mx of [-0.12, 0.12]) part(lid, new SphereGeometry(0.012, 6, 6), seamMat, [mx, 2.18, 0.021])
    for (const bx of [-1.45, 1.45]) part(lid, box(0.14, 0.022, 0.012), darkSlate, [bx, 2.22, 0.022])
    part(lid, new CylinderGeometry(0.20, 0.20, 0.012, 20), silver, [0, 1.24, -0.074]).rotation.x = Math.PI / 2

    if (!interactive) {
      part(lid, new PlaneGeometry(3.22, 1.97), offScreenMat, [0, 1.15, 0.026])
    }

    bodyGroup.updateWorldMatrix(true, true)
    for (const m of [laptopBase, laptopLid, laptopBezel]) addHitTarget(m)
    for (const [m, margin] of [[laptopBase, 0.04], [laptopLid, 0.04]] as const) addCollider(m, margin)

    if (interactive) {
      statusLed = new MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 1.1, roughness: 0.25 })
      disposables.push(statusLed)
      const lapLedMesh = new Mesh(box(0.15, 0.032, 0.03), statusLed)
      ownedGeos.push(lapLedMesh.geometry)
      lapLedMesh.position.set(1.32, 0.115, 1.215)
      root.add(lapLedMesh)
      createDynamicStatusGlow([1.32, 0.115, 1.236], [0.32, 0.18], 0xd97706, 1.1)

      if (screenMaterial) {
        const lapGeo = new PlaneGeometry(3.22, 1.97)
        ownedGeos.push(lapGeo)
        screenMesh = new Mesh(lapGeo, screenMaterial)
        screenMesh.position.set(0, 1.15, 0.026).applyMatrix4(lid.matrixWorld)
        screenMesh.quaternion.copy(lid.getWorldQuaternion(new Quaternion()))
        root.add(screenMesh)
        hitTargets.push(screenMesh)
      }
    } else {
      part(bodyGroup, box(0.15, 0.032, 0.03), offLedMat, [1.32, 0.115, 1.215])
    }
    wifiTopLocal = new Vector3(0, 2.26, -0.02).applyMatrix4(lid.matrixWorld)
  }

  batch.addTree(bodyGroup)

  const builtBatch = batch.build()
  root.add(builtBatch)

  return {
    root,
    hitTargets,
    ports: devPorts,
    portBindings,
    colliders: devColliders,
    colliderBindings,
    panelFront,
    screenMesh,
    statusLed,
    statusGlow,
    wifiTopLocal,
    redrawLabel: () => {},
    dispose: () => {
      builtBatch.traverse((o) => {
        if (o instanceof Mesh || o instanceof LineSegments) o.geometry.dispose()
      })
      for (const g of ownedGeos) g.dispose()
      for (const d of disposables) d.dispose()
    },
  }
}

const DISPLAY_LABELS: Record<DeviceKind, string> = {
  pc: 'PC',
  laptop: 'LAPTOP',
  switch: 'Switch',
  router: 'Router',
  hub: 'Hub',
  wlc: 'WLC',
  ap: 'AP',
}

/** Builds a non-interactive 1:1 display model identical to the live workbench hardware. */
export function buildDeviceDisplayModel(kind: DeviceKind): { group: Group; redrawLabel: () => void } {
  const built = assembleDevice({
    id: `display-${kind}`,
    kind,
    label: DISPLAY_LABELS[kind],
    devicePorts: createPortsForDevice(`display-${kind}`, kind, 1),
    interactive: false,
  })
  return { group: built.root, redrawLabel: built.redrawLabel }
}

interface WifiArcEntry {
  laptopId: string
  apId: string
  group: Group
  dots: Sprite[] // Wi-Fi wave marks along the arc
}

export function buildHardware(
  scene: Scene,
  initialDevices: DeviceInstance[],
  labPorts: LabPort[],
  createScreenMaterial: (hostId: string, kind: 'pc' | 'laptop') => MeshBasicMaterial,
): Hardware {
  // ---- Oak workbench top (y = 0, room & undercarriage live in workshop.ts) ----
  const roomBatch = new StaticBatch()
  const room = new Group()
  const edge = std(0x9d6d43, 0.68, 0.02)
  const top = new MeshStandardMaterial({ map: createOakWoodTexture(), roughness: 0.62, metalness: 0.02 })
  const desk = new Mesh(box(DESK_WIDTH, 0.34, DESK_DEPTH), [edge, edge, top, edge, edge, edge])
  desk.position.set(0, -0.17, 0)
  desk.castShadow = desk.receiveShadow = true
  const deskOutline = new LineSegments(new EdgesGeometry(desk.geometry, 28), getOutlineMaterial())
  deskOutline.renderOrder = 1
  deskOutline.raycast = () => {}
  desk.add(deskOutline)
  scene.add(desk)
  part(room, box(DESK_WIDTH + 0.14, 0.05, DESK_DEPTH + 0.14), std(0x8c5e38, 0.72), [0, -0.32, 0])
  roomBatch.addTree(room)
  scene.add(roomBatch.build())

  const ports: PortView[] = []
  const colliders: Collider[] = []
  const records = new Map<string, DeviceRecord>()

  // ---- Dynamic 3D Wi-Fi Link Arcs ----
  const wifiArcsRoot = new Group()
  scene.add(wifiArcsRoot)

  const activeArcs: WifiArcEntry[] = []
  let hoveredDevice: string | null = null

  // Very faint blue hover glow on bench devices (fainter than the cabinet's). A device's materials are shared
  // with others of its kind, so on its first hover it gets its own copies; LEDs keep their materials because
  // their colours are driven separately.
  const tintedMats = new Map<string, { mat: MeshStandardMaterial; base: Color }[]>()
  const tint = (id: string | null, on: boolean) => {
    const rec = id ? records.get(id) : undefined
    if (!rec) return
    let mats = tintedMats.get(rec.id)
    if (!mats) {
      if (!on) return
      const list: { mat: MeshStandardMaterial; base: Color }[] = []
      const leds = new Set<Material>(rec.ports.map((p) => p.led))
      if (rec.statusLed) leds.add(rec.statusLed)
      const own = (m: Material) => {
        if (!(m instanceof MeshStandardMaterial) || leds.has(m)) return m
        const copy = m.clone()
        list.push({ mat: copy, base: copy.emissive.clone() })
        return copy
      }
      rec.root.traverse((o) => {
        if (o instanceof Mesh) o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material)
      })
      tintedMats.set(rec.id, list)
      mats = list
    }
    for (const t of mats) {
      t.mat.emissive.copy(t.base)
      if (on) t.mat.emissive.add(BENCH_HOVER_TINT)
    }
  }

  /** The arc a Wi-Fi link is drawn along, from the AP's antenna top to the laptop's lid top. */
  const wifiCurve = (apId: string, laptopId: string): QuadraticBezierCurve3 | null => {
    const apRec = records.get(apId)
    const lapRec = records.get(laptopId)
    if (!apRec?.wifiTopLocal || !lapRec?.wifiTopLocal) return null
    const apTop = apRec.wifiTopLocal.clone().applyMatrix4(apRec.root.matrixWorld)
    const laptopTop = lapRec.wifiTopLocal.clone().applyMatrix4(lapRec.root.matrixWorld)
    const mid = apTop.clone().lerp(laptopTop, 0.5)
    mid.y = Math.max(apTop.y, laptopTop.y) + 2.65
    mid.z -= 1.2
    return new QuadraticBezierCurve3(apTop, mid, laptopTop)
  }

  const updateArcGeometry = (entry: WifiArcEntry) => {
    const curve = wifiCurve(entry.apId, entry.laptopId)
    if (!curve) return
    // Wi-Fi wave marks at the same spacing on every link (longer links get more), growing toward the laptop and
    // fading in and out at the ends. Each mark is a sprite turned to follow the arc on screen; the turn is worked
    // out just before it's drawn, so orbiting the camera needs no extra work.
    const count = Math.max(3, Math.round(curve.getLength() / WIFI_WAVE_SPACING) - 1)
    while (entry.dots.length > count) {
      const gone = entry.dots.pop()!
      entry.group.remove(gone)
      gone.material.dispose()
    }
    while (entry.dots.length < count) {
      const mark = new Sprite(new SpriteMaterial({ map: getWaveTexture(), transparent: true, depthWrite: false }))
      mark.raycast = () => {}
      mark.onBeforeRender = (_r, _s, camera) => {
        const a = mark.position.clone().project(camera)
        const b = mark.position.clone().add(mark.userData.tangent as Vector3).project(camera)
        const aspect = camera instanceof PerspectiveCamera ? camera.aspect : 1
        mark.material.rotation = Math.atan2(b.y - a.y, (b.x - a.x) * aspect)
      }
      entry.group.add(mark)
      entry.dots.push(mark)
    }
    for (let i = 0; i < count; i++) {
      const u = (i + 1) / (count + 1)
      const mark = entry.dots[i]
      mark.position.copy(curve.getPointAt(u))
      mark.userData.tangent = curve.getTangentAt(u).multiplyScalar(0.05)
      mark.scale.setScalar(0.38 + u * 0.27)
      mark.material.opacity = Math.sin(u * Math.PI) ** 0.6
    }
  }

  const syncWifiLinks = (associations: { laptopId: string; apId: string }[]) => {
    while (activeArcs.length > associations.length) {
      const dead = activeArcs.pop()!
      wifiArcsRoot.remove(dead.group)
    }
    while (activeArcs.length < associations.length) {
      const group = new Group()
      const dots: Sprite[] = []
      wifiArcsRoot.add(group)
      activeArcs.push({ laptopId: '', apId: '', group, dots })
    }
    associations.forEach((assoc, i) => {
      activeArcs[i].laptopId = assoc.laptopId
      activeArcs[i].apId = assoc.apId
      updateArcGeometry(activeArcs[i])
    })
  }

  const updateColliderWorld = (root: Group, b: ColliderBinding) => {
    const c = b.localC.clone().applyMatrix4(root.matrixWorld)
    const q = root.quaternion.clone().multiply(b.localQ)
    const axes = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)].map((v) => v.applyQuaternion(q))
    const h = b.localH
    const reach = (k: 'x' | 'y' | 'z') =>
      (h.x + PLUG_RADIUS) * Math.abs(axes[0][k]) + (h.y + PLUG_RADIUS) * Math.abs(axes[1][k]) + (h.z + PLUG_RADIUS) * Math.abs(axes[2][k])
    b.collider.c.x = c.x
    b.collider.c.y = c.y
    b.collider.c.z = c.z
    b.collider.h.x = h.x
    b.collider.h.y = h.y
    b.collider.h.z = h.z
    b.collider.m = axes.flatMap((a) => [a.x, a.y, a.z])
    b.collider.reach.x = reach('x')
    b.collider.reach.y = reach('y')
    b.collider.reach.z = reach('z')
  }

  const rebuildFlatLists = () => {
    ports.length = 0
    colliders.length = 0
    for (const rec of records.values()) {
      ports.push(...rec.ports)
      colliders.push(...rec.colliders)
    }
  }

  const setDevicePose = (dev: MovableDeviceId, pose: DevicePose) => {
    const rec = records.get(dev)
    if (!rec) return
    const y = (pose.y ?? 0) + (pose.rackSlot === undefined ? rec.lift ?? 0 : 0)
    rec.pose = pose.rackSlot !== undefined
      ? { x: pose.x, y: pose.y ?? 0, z: pose.z, rotY: pose.rotY, rackSlot: pose.rackSlot }
      : { x: pose.x, z: pose.z, rotY: pose.rotY }
    rec.root.position.set(pose.x, y, pose.z)
    rec.root.rotation.y = pose.rotY
    rec.root.updateMatrixWorld(true)

    for (const pb of rec.portBindings) {
      pb.view.worldPos.copy(pb.localPos).applyMatrix4(rec.root.matrixWorld)
      pb.view.worldNormal.copy(pb.localNormal).applyQuaternion(rec.root.quaternion).normalize()
    }
    for (const cb of rec.colliderBindings) updateColliderWorld(rec.root, cb)
    if (rec.panelFront) {
      rec.panelFront.view.target.copy(rec.panelFront.localTarget).applyMatrix4(rec.root.matrixWorld)
      rec.panelFront.view.normal.set(0, 0, 1).applyQuaternion(rec.root.quaternion).normalize()
    }
    if (rec.kind === 'ap' || rec.kind === 'laptop') {
      for (const entry of activeArcs) {
        if (entry.apId === dev || entry.laptopId === dev) updateArcGeometry(entry)
      }
    }
  }

  const addDevice = (
    inst: DeviceInstance,
    devicePorts: LabPort[],
    pose: DevicePose,
    screenMaterial?: MeshBasicMaterial,
  ) => {
    if (records.has(inst.id)) return
    const { id, kind, label } = inst
    const built = assembleDevice({
      id,
      kind,
      label,
      devicePorts,
      interactive: true,
      screenMaterial: screenMaterial ?? (kind === 'pc' || kind === 'laptop' ? createScreenMaterial(id, kind) : undefined),
    })
    scene.add(built.root)

    const rec: DeviceRecord = {
      id,
      kind,
      label,
      root: built.root,
      hitTargets: built.hitTargets,
      ports: built.ports,
      portBindings: built.portBindings,
      colliders: built.colliders,
      colliderBindings: built.colliderBindings,
      panelFront: built.panelFront,
      screenMesh: built.screenMesh,
      statusLed: built.statusLed,
      statusGlow: built.statusGlow,
      wifiTopLocal: built.wifiTopLocal,
      pose: { ...pose },
      redrawLabel: built.redrawLabel,
      dispose: () => {
        scene.remove(built.root)
        built.dispose()
      },
    }
    records.set(id, rec)
    rebuildFlatLists()
    setDevicePose(id, pose)
  }

  const removeDevice = (id: string) => {
    const rec = records.get(id)
    if (!rec) return false
    rec.dispose()
    records.delete(id)
    rebuildFlatLists()
    return true
  }

  for (const inst of initialDevices) {
    const devPorts = labPorts.filter((p) => p.deviceId === inst.id)
    const pose = DEFAULT_LAYOUT[inst.kind as keyof typeof DEFAULT_LAYOUT] ?? { x: 0, z: 0, rotY: 0 }
    addDevice(inst, devPorts, pose)
  }

  return {
    ports,
    colliders,
    addDevice,
    removeDevice,
    getDeviceIds: () => [...records.keys()],
    getDeviceKind: (id) => records.get(id)?.kind,
    getHitGroups: () => [...records.values()].map((r) => ({ id: r.id, kind: r.kind, targets: r.hitTargets })),
    getPanelView: (id) => records.get(id)?.panelFront?.view,
    getFaceView: (id, side) => {
      const rec = records.get(id)
      if (!rec) return undefined
      rec.root.updateMatrixWorld(true)
      const spec: Record<DeviceKind, { y: number; width: number; height: number; halfD: number }> = {
        pc: { y: 2.35, width: 8.2, height: 4.7, halfD: 2.08 },
        laptop: { y: 1.22, width: 3.6, height: 2.5, halfD: 1.22 },
        switch: { y: 0.43, width: 4.8, height: 0.86, halfD: 1.18 },
        router: { y: 0.43, width: 4.72, height: 0.86, halfD: 1.64 },
        hub: { y: 0.346, width: 3.80, height: 0.66, halfD: 1.15 },
        wlc: { y: 0.42, width: 2.36, height: 0.80, halfD: 1.47 },
        ap: { y: 0.30, width: 2.42, height: 0.65, halfD: 1.22 },
      }
      const s = spec[rec.kind]
      return {
        target: new Vector3(0, s.y, side === 'front' ? s.halfD : -s.halfD).applyMatrix4(rec.root.matrixWorld),
        normal: new Vector3(0, 0, side === 'front' ? 1 : -1).applyQuaternion(rec.root.quaternion),
        width: s.width,
        height: s.height,
      }
    },
    getScreenMesh: (id) => records.get(id)?.screenMesh,
    setStatusLed: (id, color, emissive, intensity) => {
      const rec = records.get(id)
      const led = rec?.statusLed
      if (!led) return
      led.color.setHex(color)
      led.emissive.setHex(emissive)
      led.emissiveIntensity = intensity
      if (rec.statusGlow) syncGlow(rec.statusGlow.mat, rec.statusGlow.mesh, emissive || color, intensity)
    },
    syncWifiLinks,
    getWifiCurve: wifiCurve,
    setDevicePose,
    getDeviceLift: (dev) => records.get(dev)?.lift ?? 0,
    setHoveredDevice: (dev) => {
      if (dev === hoveredDevice) return
      const swap = (id: string | null, on: boolean) => {
        const rec = id ? records.get(id) : undefined
        if (!rec) return
        const [line, hull] = on
          ? [getHoverOutlineMaterial(), getHoverSilhouetteMaterial()]
          : [getOutlineMaterial(), getDeviceSilhouetteMaterial()]
        rec.root.traverse((o) => {
          const m = o as Mesh
          if (m.material === getOutlineMaterial() || m.material === getHoverOutlineMaterial()) m.material = line
          else if (m.material === getDeviceSilhouetteMaterial() || m.material === getHoverSilhouetteMaterial()) m.material = hull
        })
      }
      swap(hoveredDevice, false)
      tint(hoveredDevice, false)
      hoveredDevice = dev
      swap(dev, true)
      tint(dev, true)
    },
    setDeviceLift: (dev, lift) => {
      const rec = records.get(dev)
      if (!rec || rec.lift === lift) return
      rec.lift = lift
      setDevicePose(dev, rec.pose)
    },
    getDevicePose: (dev) => ({ ...(records.get(dev)?.pose ?? { x: 0, z: 0, rotY: 0 }) }),
    setDeviceVisible: (id, visible) => {
      const rec = records.get(id)
      if (rec) rec.root.visible = visible
    },
    redrawLabels: () => {
      for (const r of records.values()) r.redrawLabel()
    },
  }
}
