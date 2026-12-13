import {
  BoxGeometry, type BufferGeometry, Color, Group, type Material, Mesh,
  MeshStandardMaterial, type Object3D, Quaternion, type Scene, Vector3,
} from 'three'
import { MAX_DEVICES, MAX_PER_KIND } from '../network/lab'
import type { DeviceKind } from '../network/types'
import { metal, StaticBatch, std } from './batch'
import { buildDeviceDisplayModel, type PanelView } from './devices'
import { createVectorText } from './vector-text'
import { WORKSHOP_FLOOR_Y } from './workshop'

/** Faint blue glow added to a cabinet device while it's hovered. */
const HOVER_TINT = new Color(0x1a5a9a)

export interface CabinetBay {
  kind: DeviceKind
  group: Group
  baseY: number
  hitTargets: Object3D[]
  /** Turns the faint blue hover tint on the shelf model on or off. */
  setTint: (on: boolean) => void
  worldCenter: Vector3
}

export interface PhysicalCabinet {
  root: Group
  bays: Record<DeviceKind, CabinetBay>
  frameTargets: Object3D[]
  frontView: PanelView
  setHoverBay: (kind: DeviceKind | null) => void
  updateStock: (counts: Partial<Record<DeviceKind, number>>, total: number) => void
  redrawLabels: () => void
}

const CABINET_POS: [number, number, number] = [37.2, -0.36, 0.0]
const CABINET_ROT_Y = -Math.PI / 2

const SHELF_SPECS: {
  kind: DeviceKind
  label: string
  x: number
  y: number
  tall?: boolean
  blue?: boolean
  bayW?: number
  barW?: number
}[] = [
  { kind: 'pc', label: 'PC HOST', x: -4.4, y: 6.35, tall: true },
  { kind: 'laptop', label: 'LAPTOP', x: 4.4, y: 6.35, tall: true },
  { kind: 'switch', label: 'SWITCH', x: -4.4, y: 3.35 },
  { kind: 'router', label: 'ROUTER', x: 4.4, y: 3.35 },
  { kind: 'wlc', label: 'WLC 2504', x: -6.5, y: 0.65, blue: true, bayW: 3.6, barW: 3.4 },
  { kind: 'hub', label: 'HUB', x: -2.2, y: 0.65, bayW: 4.2, barW: 4.0 },
  { kind: 'ap', label: 'AP 2702', x: 4.4, y: 0.65 },
]

export function buildPhysicalCabinet(scene: Scene): PhysicalCabinet {
  const root = new Group()
  root.position.set(...CABINET_POS)
  root.rotation.y = CABINET_ROT_Y
  scene.add(root)

  const oakLight = std(0xc5823f, 0.62, 0)
  const oakEdge = std(0xae6c32, 0.68, 0)
  const steel = std(0x334155, 0.42, 0)
  const silver = metal(0xdce3ec, 0.28)
  const backMat = std(0xb9783a, 0.72, 0)
  const ledStrip = new MeshStandardMaterial({
    color: 0xfffbeb, emissive: 0xfef3c7, emissiveIntensity: 0.95, roughness: 0.3,
  })

  const part = (
    parent: Object3D, geo: BufferGeometry, mat: Material, pos: [number, number, number], shadow: '' | 'c' | 'r' | 'cr' = '',
  ) => {
    const mesh = new Mesh(geo, mat)
    mesh.position.set(...pos)
    mesh.castShadow = shadow.includes('c')
    mesh.receiveShadow = shadow.includes('r')
    parent.add(mesh)
    return mesh
  }

  const frameBatch = new StaticBatch()
  const frameGroup = new Group()
  const frameTargets: Object3D[] = []

  // Full 1:1 lab cabinet carcass: W = 18.0, H = 12.4, D = 5.0
  const backWall = part(frameGroup, new BoxGeometry(17.64, 12.06, 0.18), backMat, [0, 6.18, -2.41], 'r')
  const leftSide = part(frameGroup, new BoxGeometry(0.24, 12.12, 4.96), oakLight, [-8.88, 6.16, 0], 'cr')
  const rightSide = part(frameGroup, new BoxGeometry(0.24, 12.12, 4.96), oakLight, [8.88, 6.16, 0], 'cr')
  const topCap = part(frameGroup, new BoxGeometry(18.28, 0.28, 5.14), oakEdge, [0, 12.28, 0.04], 'cr')
  const plinth = part(frameGroup, new BoxGeometry(18.02, 0.42, 4.74), steel, [0, 0.21, -0.02], 'cr')
  // Lower floor-standing workshop storage base (grounds cabinet down to WORKSHOP_FLOOR_Y)
  const baseFloorY = WORKSHOP_FLOOR_Y - CABINET_POS[1] // -7.44
  const kickH = 0.44
  const lowerH = Math.abs(baseFloorY) - kickH // 7.00
  const lowerCY = -lowerH / 2
  part(frameGroup, new BoxGeometry(17.56, kickH, 4.56), steel, [0, baseFloorY + kickH / 2, -0.04], 'cr')
  part(frameGroup, new BoxGeometry(18.00, lowerH, 4.96), oakLight, [0, lowerCY, 0], 'cr')
  part(frameGroup, new BoxGeometry(18.20, 0.22, 5.12), oakEdge, [0, -0.11, 0.02], 'cr')
  for (const side of [-1, 1] as const) {
    part(frameGroup, new BoxGeometry(8.72, lowerH - 0.36, 0.14), std(0x475569, 0.55, 0), [side * 4.44, lowerCY - 0.08, 2.48], 'cr')
    part(frameGroup, new BoxGeometry(0.14, 1.35, 0.12), silver, [side * 0.52, lowerCY + 1.6, 2.60])
  }
  // Vertical center divider between left/right shelf bays
  part(frameGroup, new BoxGeometry(0.18, 11.20, 4.66), oakEdge, [0, 6.15, -0.08], 'cr')

  // Front vertical steel rails + header fascia
  for (const x of [-8.76, 8.76]) {
    part(frameGroup, new BoxGeometry(0.22, 11.68, 0.22), steel, [x, 6.22, 2.38], 'c')
  }
  part(frameGroup, new BoxGeometry(17.74, 0.72, 0.22), steel, [0, 11.78, 2.38], 'c')

  // Three horizontal full-scale shelves + warm LED ceiling strips
  const shelfRows: [sy: number, roofOffset: number][] = [
    [0.55, 2.52],
    [3.25, 2.82],
    [6.25, 5.10],
  ]
  for (const [sy, roofOff] of shelfRows) {
    part(frameGroup, new BoxGeometry(17.52, 0.20, 4.78), oakLight, [0, sy, -0.01], 'cr')
    part(frameGroup, new BoxGeometry(17.52, 0.22, 0.14), steel, [0, sy, 2.38], 'r')
    part(frameGroup, new BoxGeometry(16.4, 0.09, 0.22), ledStrip, [0, sy + roofOff, 1.92])
  }

  // Labels: header plaque + shelf bay lip plaques on bright slate backing plates
  part(frameGroup, new BoxGeometry(4.4, 0.52, 0.03), std(0xe2e8f0, 0.45, 0), [0, 11.78, 2.495])
  root.add(createVectorText({ text: 'CABINET', fontSize: 0.30, position: [0, 11.78, 2.52] }))
  for (const spec of SHELF_SPECS) {
    part(frameGroup, new BoxGeometry(spec.bayW ? 2.4 : 2.8, 0.24, 0.03), std(0xe2e8f0, 0.45, 0), [spec.x, spec.y - 0.10, 2.455])
    root.add(createVectorText({ text: spec.label, fontSize: 0.155, blue: !!spec.blue, position: [spec.x, spec.y - 0.10, 2.48] }))
  }

  frameBatch.addTree(frameGroup)
  root.add(frameBatch.build())

  for (const m of [backWall, leftSide, rightSide, topCap, plinth]) {
    m.updateWorldMatrix(true, false)
    const hit = new Mesh(m.geometry)
    hit.visible = false
    hit.position.setFromMatrixPosition(m.matrixWorld)
    hit.quaternion.setFromRotationMatrix(m.matrixWorld)
    root.add(hit)
    frameTargets.push(hit)
  }

  // ---- Build full 1:1 scale 3D hardware bays using the exact workbench models ----
  const bayGeoShort = new BoxGeometry(8.2, 2.45, 4.4)
  const bayGeoTall = new BoxGeometry(8.4, 5.10, 4.4)
  const deviceLabelRedraws: (() => void)[] = []

  const bays = {} as Record<DeviceKind, CabinetBay>
  for (const spec of SHELF_SPECS) {
    const bayGroup = new Group()
    bayGroup.position.set(spec.x, spec.y, 0.06)
    root.add(bayGroup)

    const { group: model, redrawLabel } = buildDeviceDisplayModel(spec.kind)
    if (spec.kind === 'pc') model.position.set(0.06, 0, 0.04)
    else if (spec.kind === 'laptop') model.position.set(0, 0, 0.35)
    bayGroup.add(model)
    deviceLabelRedraws.push(redrawLabel)

    const hitGeo = spec.bayW ? new BoxGeometry(spec.bayW, 2.45, 4.4) : spec.tall ? bayGeoTall : bayGeoShort
    const hit = new Mesh(hitGeo)
    hit.visible = false
    hit.position.set(spec.x, spec.y + (spec.tall ? 2.5 : 1.18), 0.16)
    root.add(hit)

    // Hover tint: the shelf model gets its own material copies (so bench devices are untouched) and a faint
    // blue glow is added on top of each one's own emissive.
    const tinted: { mat: MeshStandardMaterial; base: Color }[] = []
    model.traverse((o) => {
      if (!(o instanceof Mesh)) return
      const own = (m: Material) => {
        if (!(m instanceof MeshStandardMaterial)) return m
        const copy = m.clone()
        tinted.push({ mat: copy, base: copy.emissive.clone() })
        return copy
      }
      o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material)
    })
    const setTint = (on: boolean) => {
      for (const t of tinted) {
        t.mat.emissive.copy(t.base)
        if (on) t.mat.emissive.add(HOVER_TINT)
      }
    }

    root.updateMatrixWorld(true)
    const worldCenter = new Vector3(spec.x, spec.y + (spec.tall ? 1.85 : 0.95), 0.35).applyMatrix4(root.matrixWorld)

    bays[spec.kind] = {
      kind: spec.kind,
      group: bayGroup,
      baseY: spec.y,
      hitTargets: [hit],
      setTint,
      worldCenter,
    }
  }

  root.updateMatrixWorld(true)
  const frontTarget = new Vector3(0, 6.2, 2.35).applyMatrix4(root.matrixWorld)
  const frontNormal = new Vector3(0, 0, 1).applyQuaternion(root.getWorldQuaternion(new Quaternion())).normalize()
  const frontView: PanelView = {
    target: frontTarget,
    normal: frontNormal,
    width: 19.2,
    height: 13.0,
  }

  let hovered: DeviceKind | null = null
  const setHoverBay = (kind: DeviceKind | null) => {
    if (hovered === kind) return
    hovered = kind
    for (const k of Object.keys(bays) as DeviceKind[]) {
      const bay = bays[k]
      const on = k === kind
      bay.setTint(on)
      bay.group.position.y = bay.baseY + (on && bay.group.visible ? 0.14 : 0)
    }
  }

  const updateStock = (counts: Partial<Record<DeviceKind, number>>, total: number) => {
    for (const k of Object.keys(bays) as DeviceKind[]) {
      const bay = bays[k]
      const available = (counts[k] ?? 0) < MAX_PER_KIND[k] && total < MAX_DEVICES
      bay.group.visible = available
      if (!available) bay.group.position.y = bay.baseY
    }
  }

  // The cabinet casts no shadow: at the room edge its shadow was clipped and looked broken.
  root.traverse((o) => { o.castShadow = false })

  return {
    root,
    bays,
    frameTargets,
    frontView,
    setHoverBay,
    updateStock,
    redrawLabels: () => {
      for (const fn of deviceLabelRedraws) fn()
    },
  }
}
