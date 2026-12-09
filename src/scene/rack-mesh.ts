import {
  BoxGeometry, type BufferGeometry, Group, type Material, Mesh,
  MeshBasicMaterial, type Object3D, PlaneGeometry, Quaternion, type Scene, Vector3,
} from 'three'
import { Text } from 'troika-three-text'
import { metal, StaticBatch, std } from './batch'
import { buildDeviceDisplayModel, type DevicePose, type PanelView } from './devices'
import { createLedGlowTexture } from './textures'
import { createVectorText } from './vector-text'
import { WORKSHOP_FLOOR_Y } from './workshop'

export const RACK_SLOT_COUNT = 6
export const RACK_POS: [number, number, number] = [-22.8, 0, -2.2]
export const RACK_ROT_Y = 0.38
export const RACK_SLOT_YS = [0.45, 1.60, 2.75, 3.90, 5.05, 6.20] as const

export interface RackSlot {
  slot: number
  y: number
  hitTargets: Object3D[]
  worldCenter: Vector3
}

export type RackMountKind = 'switch' | 'router' | 'hub'

export interface PhysicalRack {
  root: Group
  slots: RackSlot[]
  frameTargets: Object3D[]
  frontView: PanelView
  getSlotPose: (slot: number, kind: RackMountKind) => DevicePose
  setHoverSlot: (slot: number | null, kind?: RackMountKind, allowOccupied?: boolean) => void
  setSelectedSlot: (slot: number | null, kind?: RackMountKind) => void
  updateOccupancy: (occupiedSlots: Set<number>) => void
  redrawLabels: () => void
}

/** Builds the 19" 6-slot interactive Network Server Rack beside the left workbench edge. */
export function buildPhysicalRack(scene: Scene): PhysicalRack {
  const root = new Group()
  root.position.set(...RACK_POS)
  root.rotation.y = RACK_ROT_Y
  scene.add(root)

  const steelDark = std(0x1e293b, 0.46, 0)
  const steelFrame = std(0x334155, 0.44, 0)
  const steelShelf = std(0x475569, 0.48, 0)
  const aluminum = metal(0xdce3ec, 0.30)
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
  const rackGlowTex = createLedGlowTexture()
  const rackGlowGeo = new PlaneGeometry(1, 1)
  for (const [gx, color] of [[-1.95, 0x10b981], [-1.62, 0x38bdf8]] as const) {
    const gm = new Mesh(
      rackGlowGeo,
      new MeshBasicMaterial({
        map: rackGlowTex,
        color,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    )
    gm.position.set(gx, -5.45, 2.126)
    gm.scale.set(0.42, 0.42, 1)
    gm.renderOrder = 2
    gm.raycast = () => {}
    root.add(gm)
  }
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
  root.add(createVectorText({ text: '19" SERVER RACK', fontSize: 0.20, position: [0, 7.26, 2.32] }))
  for (let s = 0; s < RACK_SLOT_COUNT; s++) {
    const sy = RACK_SLOT_YS[s]
    // Full-depth shelf tray & rear/side support rails for each 1U mounting bay
    part(frameGroup, new BoxGeometry(4.90, 0.08, 3.92), steelShelf, [0, sy - 0.04, 0.07], 'cr')
    part(frameGroup, new BoxGeometry(0.14, 0.18, 3.92), steelDark, [-2.40, sy + 0.05, 0.04], 'r')
    part(frameGroup, new BoxGeometry(0.14, 0.18, 3.92), steelDark, [2.40, sy + 0.05, 0.04], 'r')
    part(frameGroup, new BoxGeometry(0.42, 0.26, 0.03), aluminum, [-2.59, sy + 0.40, 2.22])
    root.add(createVectorText({ text: `${s + 1}U`, fontSize: 0.145, blue: true, position: [-2.59, sy + 0.40, 2.242] }))
  }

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
  const slots: RackSlot[] = []
  root.updateMatrixWorld(true)

  for (let s = 0; s < RACK_SLOT_COUNT; s++) {
    const sy = RACK_SLOT_YS[s]
    const hit = new Mesh(slotGeo)
    hit.visible = false
    hit.position.set(0, sy + 0.44, 0.06)
    root.add(hit)

    const worldCenter = new Vector3(0, sy + 0.42, 1.92).applyMatrix4(root.matrixWorld)
    slots.push({ slot: s, y: sy, hitTargets: [hit], worldCenter })
  }

  // Translucent 3D ghost previews showing where a dragged/selected Switch, Router, or Hub will mount
  const GHOST_OPACITY = 0.44
  const ghostMatCache = new Map<Material, Material>()
  const isDecalMat = (mat: Material) =>
    mat.transparent && 'map' in mat && Boolean((mat as { map?: unknown }).map)

  const toGhostMat = (src: Material): Material => {
    const cached = ghostMatCache.get(src)
    if (cached) return cached
    const clone = src.clone()
    const isDecal = isDecalMat(src)
    clone.transparent = true
    clone.opacity = (src.transparent ? src.opacity : 1) * GHOST_OPACITY
    clone.depthWrite = !isDecal
    clone.needsUpdate = true
    ghostMatCache.set(src, clone)
    return clone
  }

  const makeGhost = (kind: RackMountKind) => {
    const { group } = buildDeviceDisplayModel(kind)
    group.traverse((o) => {
      if (o instanceof Text) {
        ;(o as Text & { fillOpacity: number }).fillOpacity = GHOST_OPACITY
        o.renderOrder = 3
        return
      }
      if (!(o instanceof Mesh)) return
      o.castShadow = false
      o.receiveShadow = false
      const decal = Array.isArray(o.material)
        ? o.material.some((m) => isDecalMat(m))
        : isDecalMat(o.material)
      o.material = Array.isArray(o.material)
        ? o.material.map((m) => toGhostMat(m))
        : toGhostMat(o.material)
      o.renderOrder = decal ? 2 : 1
    })
    group.visible = false
    root.add(group)
    return group
  }

  const ghosts: Record<RackMountKind, Group> = {
    switch: makeGhost('switch'),
    router: makeGhost('router'),
    hub: makeGhost('hub'),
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
  let hoverKind: RackMountKind = 'switch'
  let hoverAllowOccupied = false
  let selectedSlot: number | null = null
  let selectedKind: RackMountKind = 'switch'
  const occupiedSet = new Set<number>()

  const localZFor = (k: RackMountKind) => (k === 'switch' ? 0.74 : k === 'hub' ? 0.77 : 0.30)

  const refreshGhost = () => {
    const showHover = hoveredSlot !== null && (hoverAllowOccupied || !occupiedSet.has(hoveredSlot))
    const showSelect = !showHover && selectedSlot !== null && !occupiedSet.has(selectedSlot)
    if (!showHover && !showSelect) {
      ghosts.switch.visible = false
      ghosts.router.visible = false
      ghosts.hub.visible = false
      return
    }
    const activeSlot = showHover ? hoveredSlot! : selectedSlot!
    const activeKind = showHover ? hoverKind : selectedKind
    for (const k of ['switch', 'router', 'hub'] as const) {
      const g = ghosts[k]
      g.visible = k === activeKind
      if (g.visible) {
        g.position.set(0, RACK_SLOT_YS[activeSlot], localZFor(k))
      }
    }
  }

  const setHoverSlot = (slot: number | null, kind: RackMountKind = 'switch', allowOccupied = false) => {
    if (hoveredSlot === slot && hoverKind === kind && hoverAllowOccupied === allowOccupied) return
    hoveredSlot = slot
    hoverKind = kind
    hoverAllowOccupied = allowOccupied
    refreshGhost()
  }

  const setSelectedSlot = (slot: number | null, kind: RackMountKind = 'switch') => {
    if (selectedSlot === slot && selectedKind === kind) return
    selectedSlot = slot
    selectedKind = kind
    refreshGhost()
  }

  const updateOccupancy = (occupied: Set<number>) => {
    occupiedSet.clear()
    for (const s of occupied) occupiedSet.add(s)
    refreshGhost()
  }

  const getSlotPose = (slot: number, kind: RackMountKind): DevicePose => {
    const clamped = Math.max(0, Math.min(RACK_SLOT_COUNT - 1, slot))
    // Keep front panel flush near localZ = +1.92 so ports align cleanly inside the front rails
    const world = new Vector3(0, RACK_SLOT_YS[clamped], localZFor(kind)).applyMatrix4(root.matrixWorld)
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
    redrawLabels: () => {},
  }
}
