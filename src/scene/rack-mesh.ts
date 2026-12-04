import {
  BoxGeometry, type BufferGeometry, Group, type Material, Matrix4, Mesh, MeshBasicMaterial,
  type Object3D, PlaneGeometry, Quaternion, type Scene, Vector3,
} from 'three'
import { StaticBatch, std } from './batch'
import type { DevicePose, PanelView } from './devices'
import { createLabelAtlas } from './textures'
import { WORKSHOP_FLOOR_Y } from './workshop'

export const RACK_SLOT_COUNT = 6
export const RACK_POS: [number, number, number] = [-22.8, 0, -2.2]
export const RACK_ROT_Y = 0.38
export const RACK_SLOT_YS = [0.45, 1.60, 2.75, 3.90, 5.05, 6.20] as const

export interface RackSlot {
  slot: number
  y: number
  hitTargets: Object3D[]
  highlightBar: Mesh<BoxGeometry, MeshBasicMaterial>
  worldCenter: Vector3
}

export interface PhysicalRack {
  root: Group
  slots: RackSlot[]
  frameTargets: Object3D[]
  frontView: PanelView
  getSlotPose: (slot: number, kind: 'switch' | 'router') => DevicePose
  setHoverSlot: (slot: number | null) => void
  setSelectedSlot: (slot: number | null) => void
  updateOccupancy: (occupiedSlots: Set<number>) => void
  redrawLabels: () => void
}

/** Builds the 19" 6-slot interactive Network Server Rack beside the left workbench edge. */
export function buildPhysicalRack(scene: Scene): PhysicalRack {
  const root = new Group()
  root.position.set(...RACK_POS)
  root.rotation.y = RACK_ROT_Y
  scene.add(root)

  const steelDark = std(0x1e293b, 0.46, 0.38)
  const steelFrame = std(0x334155, 0.44, 0.35)
  const steelShelf = std(0x475569, 0.48, 0.32)
  const aluminum = std(0xdbe3ec, 0.30, 0.46)
  const pwrGlow = new MeshBasicMaterial({ color: 0x10b981 })
  const skyGlow = new MeshBasicMaterial({ color: 0x38bdf8 })

  const part = (
    parent: Object3D,
    geo: BufferGeometry,
    mat: Material,
    pos: [number, number, number],
    shadow: '' | 'c' | 'r' | 'cr' = '',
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

  // 19" inner bay width = 4.92 (posts at x = +-2.59, width 0.26 -> clear [-2.46, +2.46] for 4.80 Switch & 4.72 Router)
  const rackTopY = 7.75
  const totalH = rackTopY - WORKSHOP_FLOOR_Y // 15.55
  const totalCY = WORKSHOP_FLOOR_Y + totalH / 2 // -0.025

  // 4 vertical corner posts grounded from concrete workshop floor to top ventilated cap
  for (const px of [-2.59, 2.59]) {
    for (const pz of [-2.06, 2.06]) {
      part(frameGroup, new BoxGeometry(0.26, totalH, 0.26), steelDark, [px, totalCY, pz], 'cr')
    }
  }

  // Heavy base plinth, lower floor-standing cabinet housing + UPS/PDU + front cable deck flush at y = 0
  const baseH = 0 - WORKSHOP_FLOOR_Y // 7.8
  part(frameGroup, new BoxGeometry(5.64, 0.42, 4.62), steelDark, [0, WORKSHOP_FLOOR_Y + 0.21, 0], 'cr')
  part(frameGroup, new BoxGeometry(5.32, baseH - 0.56, 4.02), steelFrame, [0, WORKSHOP_FLOOR_Y + 0.42 + (baseH - 0.56) / 2, -0.04], 'cr')
  // Top deck of lower enclosure at y = 0.0, jutting slightly forward for resting patch cables
  const cableDeck = part(frameGroup, new BoxGeometry(5.52, 0.16, 4.76), steelShelf, [0, -0.08, 0.24], 'cr')

  // Lower enclosure: 3U rack UPS + 1U rack PDU (visual grounding)
  part(frameGroup, new BoxGeometry(4.76, 1.9, 0.14), steelDark, [0, -5.8, 2.02], 'r')
  part(frameGroup, new BoxGeometry(0.18, 0.10, 0.04), pwrGlow, [-1.95, -5.45, 2.10])
  part(frameGroup, new BoxGeometry(0.18, 0.10, 0.04), skyGlow, [-1.62, -5.45, 2.10])
  part(frameGroup, new BoxGeometry(4.76, 0.62, 0.14), steelDark, [0, -1.35, 2.02], 'r')
  for (let i = 0; i < 6; i++) {
    part(frameGroup, new BoxGeometry(0.24, 0.24, 0.04), steelShelf, [-1.4 + i * 0.56, -1.35, 2.10])
  }

  // Upper 6U rack bay frame: rear cross-braces, side stiffening rails, ventilated top cap, header fascia
  const topCap = part(frameGroup, new BoxGeometry(5.60, 0.28, 4.56), steelFrame, [0, rackTopY - 0.10, 0], 'cr')
  const headerBar = part(frameGroup, new BoxGeometry(5.44, 0.48, 0.08), steelDark, [0, 7.26, 2.235], 'c')
  const leftSideBrace = part(frameGroup, new BoxGeometry(0.10, 7.2, 3.84), steelFrame, [-2.68, 3.8, 0], 'cr')
  const rightSideBrace = part(frameGroup, new BoxGeometry(0.10, 7.2, 3.84), steelFrame, [2.68, 3.8, 0], 'cr')
  part(frameGroup, new BoxGeometry(5.10, 0.22, 0.14), steelFrame, [0, 3.8, -2.06], 'cr')
  part(frameGroup, new BoxGeometry(5.10, 0.22, 0.14), steelFrame, [0, 7.2, -2.06], 'cr')

  // Front cable-management D-rings on left & right rails
  for (const sy of [1.2, 3.5, 5.8]) {
    for (const sx of [-2.56, 2.56]) {
      part(frameGroup, new BoxGeometry(0.16, 0.08, 0.28), steelShelf, [sx, sy + 0.14, 2.26])
      part(frameGroup, new BoxGeometry(0.16, 0.08, 0.28), steelShelf, [sx, sy - 0.14, 2.26])
      part(frameGroup, new BoxGeometry(0.08, 0.34, 0.08), steelShelf, [sx, sy, 2.38])
    }
  }

  // Header nameplate & 1U..6U rail labels
  part(frameGroup, new BoxGeometry(3.8, 0.36, 0.03), aluminum, [0, 7.26, 2.295])
  const labels: { text: string; blue: boolean }[] = [{ text: '19" RACK', blue: false }]
  const labelSpots: { geo: PlaneGeometry; matrix: Matrix4 }[] = [
    { geo: new PlaneGeometry(2.6, 0.36), matrix: new Matrix4().makeTranslation(0, 7.26, 2.32) },
  ]
  for (let s = 0; s < RACK_SLOT_COUNT; s++) {
    const sy = RACK_SLOT_YS[s]
    // Full-depth shelf tray & rear/side support rails for each 1U mounting bay
    part(frameGroup, new BoxGeometry(4.90, 0.08, 3.92), steelShelf, [0, sy - 0.04, 0.07], 'cr')
    part(frameGroup, new BoxGeometry(0.14, 0.18, 3.92), steelDark, [-2.40, sy + 0.05, 0.04], 'r')
    part(frameGroup, new BoxGeometry(0.14, 0.18, 3.92), steelDark, [2.40, sy + 0.05, 0.04], 'r')
    part(frameGroup, new BoxGeometry(0.42, 0.26, 0.03), aluminum, [-2.59, sy + 0.40, 2.22])
    labels.push({ text: `${s + 1}U`, blue: true })
    labelSpots.push({
      geo: new PlaneGeometry(0.28, 0.20),
      matrix: new Matrix4().makeTranslation(-2.59, sy + 0.40, 2.242),
    })
  }

  const atlas = createLabelAtlas(labels)
  const labelMat = new MeshBasicMaterial({ map: atlas.tex, transparent: true, depthWrite: false })
  labelSpots.forEach(({ geo, matrix }, i) => {
    const uv = geo.attributes.uv
    for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / labels.length)
    frameBatch.add(geo, labelMat, matrix)
  })

  frameBatch.addTree(frameGroup)
  root.add(frameBatch.build())

  for (const m of [cableDeck, topCap, headerBar, leftSideBrace, rightSideBrace]) {
    m.updateWorldMatrix(true, false)
    const hit = new Mesh(m.geometry)
    hit.visible = false
    hit.position.setFromMatrixPosition(m.matrixWorld)
    hit.quaternion.setFromRotationMatrix(m.matrixWorld)
    root.add(hit)
    frameTargets.push(hit)
  }

  const slotGeo = new BoxGeometry(4.84, 0.94, 3.84)
  const barGeo = new BoxGeometry(4.84, 0.08, 0.10)
  const slots: RackSlot[] = []
  root.updateMatrixWorld(true)

  for (let s = 0; s < RACK_SLOT_COUNT; s++) {
    const sy = RACK_SLOT_YS[s]
    const hit = new Mesh(slotGeo)
    hit.visible = false
    hit.position.set(0, sy + 0.44, 0.06)
    root.add(hit)

    const hlMat = new MeshBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0 })
    const highlightBar = new Mesh(barGeo, hlMat)
    highlightBar.position.set(0, sy - 0.03, 2.06)
    highlightBar.visible = false
    root.add(highlightBar)

    const worldCenter = new Vector3(0, sy + 0.42, 1.92).applyMatrix4(root.matrixWorld)
    slots.push({ slot: s, y: sy, hitTargets: [hit], highlightBar, worldCenter })
  }

  const frontTarget = new Vector3(0, 3.55, 1.95).applyMatrix4(root.matrixWorld)
  const frontNormal = new Vector3(0, 0, 1).applyQuaternion(root.getWorldQuaternion(new Quaternion())).normalize()
  const frontView: PanelView = {
    target: frontTarget,
    normal: frontNormal,
    width: 5.8,
    height: 7.5,
  }

  let hoveredSlot: number | null = null
  let selectedSlot: number | null = null
  const occupiedSet = new Set<number>()

  const refreshBars = () => {
    for (const s of slots) {
      const isSelected = selectedSlot === s.slot && !occupiedSet.has(s.slot)
      const isHovered = hoveredSlot === s.slot && !occupiedSet.has(s.slot)
      s.highlightBar.visible = isSelected || isHovered
      if (isSelected) {
        s.highlightBar.material.color.setHex(0x10b981)
        s.highlightBar.material.opacity = 0.95
      } else if (isHovered) {
        s.highlightBar.material.color.setHex(0x0284c7)
        s.highlightBar.material.opacity = 0.85
      }
    }
  }

  const setHoverSlot = (slot: number | null) => {
    if (hoveredSlot === slot) return
    hoveredSlot = slot
    refreshBars()
  }

  const setSelectedSlot = (slot: number | null) => {
    if (selectedSlot === slot) return
    selectedSlot = slot
    refreshBars()
  }

  const updateOccupancy = (occupied: Set<number>) => {
    occupiedSet.clear()
    for (const s of occupied) occupiedSet.add(s)
    refreshBars()
  }

  const getSlotPose = (slot: number, kind: 'switch' | 'router'): DevicePose => {
    const clamped = Math.max(0, Math.min(RACK_SLOT_COUNT - 1, slot))
    // Keep front panel flush near localZ = +1.92 so ports align cleanly inside the front rails
    const localZ = kind === 'switch' ? 0.74 : 0.30
    const world = new Vector3(0, RACK_SLOT_YS[clamped], localZ).applyMatrix4(root.matrixWorld)
    return {
      x: world.x,
      y: RACK_SLOT_YS[clamped],
      z: world.z,
      rotY: RACK_ROT_Y,
      rackSlot: clamped,
    }
  }

  return {
    root,
    slots,
    frameTargets,
    frontView,
    getSlotPose,
    setHoverSlot,
    setSelectedSlot,
    updateOccupancy,
    redrawLabels: () => atlas.draw(),
  }
}
