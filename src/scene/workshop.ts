import {
  BoxGeometry, type BufferGeometry, CylinderGeometry, Group, type Material, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, type Object3D, PlaneGeometry, type Scene, TorusGeometry,
} from 'three'
import { DESK_DEPTH, DESK_WIDTH } from '../physics/constants'
import { StaticBatch, std } from './batch'
import {
  createVentGridTexture, createWhiteboardTexture, createWindowViewTexture, createWorkshopFloorTexture,
} from './textures'

export const WORKSHOP_FLOOR_Y = -7.8

const ROOM_X0 = -36
const ROOM_X1 = 44
const ROOM_W = ROOM_X1 - ROOM_X0 // 80
const ROOM_CX = (ROOM_X0 + ROOM_X1) / 2 // 4
const ROOM_Z0 = -20
const ROOM_Z1 = 44
const ROOM_D = ROOM_Z1 - ROOM_Z0 // 64
const ROOM_CZ = (ROOM_Z0 + ROOM_Z1) / 2 // 12
const CEIL_Y = 24
const WALL_H = CEIL_Y - WORKSHOP_FLOOR_Y // 31.8
const WALL_CY = (CEIL_Y + WORKSHOP_FLOOR_Y) / 2 // 8.1

const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d)

export function buildWorkshop(scene: Scene) {
  const batch = new StaticBatch()
  const root = new Group()

  const part = (
    parent: Object3D,
    geo: BufferGeometry,
    mat: Material,
    pos: [number, number, number],
    shadow: '' | 'c' | 'r' | 'cr' = '',
  ) => {
    const m = new Mesh(geo, mat)
    m.position.set(...pos)
    m.castShadow = shadow.includes('c')
    m.receiveShadow = shadow.includes('r')
    parent.add(m)
    return m
  }

  // Shared understated workshop palette
  const wallUpper = std(0xebeef2, 0.92, 0.01)
  const wallDado = std(0xd5dce4, 0.88, 0.02)
  const ceilingMat = std(0xe2e6eb, 0.92, 0.02)
  const steelDark = std(0x334155, 0.45, 0.35)
  const steelMid = std(0x64748b, 0.42, 0.38)
  const aluminum = std(0xdbe3ec, 0.30, 0.48)
  const oakTrim = std(0xc5823f, 0.62, 0.02)
  const rubber = std(0x1e293b, 0.85, 0.05)
  const crateSlate = std(0x475569, 0.55, 0.12)
  const toolboxRed = std(0xb91c1c, 0.45, 0.18)
  const pwrGlow = new MeshBasicMaterial({ color: 0x10b981 })
  const skyLed = new MeshBasicMaterial({ color: 0x38bdf8 })
  const lampGlow = new MeshBasicMaterial({ color: 0xfffef8 })
  const windowGlow = new MeshBasicMaterial({ color: 0xf4f9ff })

  // Textured concrete floor (separate mesh to preserve repeating UV floor grid cleanly)
  const floorTex = createWorkshopFloorTexture()
  const floorMat = new MeshStandardMaterial({ map: floorTex, roughness: 0.84, metalness: 0.04 })
  const floorMesh = new Mesh(new PlaneGeometry(ROOM_W, ROOM_D), floorMat)
  floorMesh.rotation.x = -Math.PI / 2
  floorMesh.position.set(ROOM_CX, WORKSHOP_FLOOR_Y, ROOM_CZ)
  floorMesh.receiveShadow = true
  scene.add(floorMesh)

  // ---- Outer Studio Workshop Room Shell (no shadow casting so sunlight fills bench) ----
  const dadoH = 6.6 // -7.8 to -1.2 (cleanly below workbench tabletop y = 0)
  const dadoTopY = WORKSHOP_FLOOR_Y + dadoH // -1.2
  const dadoCY = WORKSHOP_FLOOR_Y + dadoH / 2 // -4.5

  const buildWall = (w: number, cx: number, cy: number, cz: number, rotY = 0) => {
    const wg = new Group()
    wg.position.set(cx, 0, cz)
    wg.rotation.y = rotY
    root.add(wg)
    part(wg, box(w, WALL_H, 0.3), wallUpper, [0, cy, 0], 'r')
    part(wg, box(w, dadoH, 0.34), wallDado, [0, dadoCY, 0.04], 'r')
    part(wg, box(w, 0.24, 0.40), oakTrim, [0, dadoTopY, 0.06], 'r')
    part(wg, box(w, 0.56, 0.38), steelDark, [0, WORKSHOP_FLOOR_Y + 0.28, 0.06], 'r')
  }

  buildWall(ROOM_W, ROOM_CX, WALL_CY, ROOM_Z0, 0) // Back wall (z = -20)
  buildWall(ROOM_W, ROOM_CX, WALL_CY, ROOM_Z1, Math.PI) // Front wall behind camera (z = +44)
  buildWall(ROOM_D, ROOM_X0, WALL_CY, ROOM_CZ, Math.PI / 2) // Left wall (x = -36)
  buildWall(ROOM_D, ROOM_X1, WALL_CY, ROOM_CZ, -Math.PI / 2) // Right wall (x = +44)

  // Ceiling slab + industrial steel roof I-beams
  part(root, box(ROOM_W, 0.3, ROOM_D), ceilingMat, [ROOM_CX, CEIL_Y + 0.15, ROOM_CZ])
  for (const bz of [-10, 8, 26]) {
    part(root, box(ROOM_W - 0.6, 0.65, 0.52), steelDark, [ROOM_CX, CEIL_Y - 0.35, bz])
    part(root, box(ROOM_W - 0.6, 0.14, 0.88), steelDark, [ROOM_CX, CEIL_Y - 0.72, bz])
  }

  // Suspended linear aluminum LED shop lights above the workbench
  for (const lx of [-8.5, 9.5]) {
    for (const dx of [-5.2, 5.2]) {
      part(root, new CylinderGeometry(0.055, 0.055, 4.0, 8), steelMid, [lx + dx, 22.0, -0.5])
    }
    part(root, box(13.2, 0.28, 1.05), aluminum, [lx, 20.0, -0.5])
    part(root, box(12.8, 0.06, 0.84), lampGlow, [lx, 19.84, -0.5])
  }

  // ---- Heavy-Duty Oak & Steel Workbench Undercarriage (y = -7.8 to -0.34) ----
  const legInsetX = DESK_WIDTH / 2 - 1.15 // 17.85
  const legInsetZ = DESK_DEPTH / 2 - 1.05 // 6.45
  const legH = -0.34 - WORKSHOP_FLOOR_Y // 7.46
  const legCY = WORKSHOP_FLOOR_Y + legH / 2 // -4.07
  for (const lx of [-legInsetX, legInsetX]) {
    for (const lz of [-legInsetZ, legInsetZ]) {
      part(root, box(0.68, legH, 0.68), steelDark, [lx, legCY, lz], 'cr')
      part(root, new CylinderGeometry(0.42, 0.46, 0.22, 12), rubber, [lx, WORKSHOP_FLOOR_Y + 0.11, lz], 'cr')
    }
  }
  // Upper steel apron frame directly beneath oak tabletop
  part(root, box(legInsetX * 2, 0.42, 0.42), steelDark, [0, -0.55, legInsetZ], 'cr')
  part(root, box(legInsetX * 2, 0.42, 0.42), steelDark, [0, -0.55, -legInsetZ], 'cr')
  for (const lx of [-legInsetX, 0, legInsetX]) {
    part(root, box(0.42, 0.42, legInsetZ * 2), steelDark, [lx, -0.55, 0], 'cr')
  }
  // Lower steel shelf + stretchers + organized under-bench storage bins & toolbox
  const shelfY = -5.8
  part(root, box(legInsetX * 2 + 0.3, 0.24, legInsetZ * 2 + 0.3), steelDark, [0, shelfY, 0], 'cr')
  part(root, box(4.2, 1.85, 3.2), toolboxRed, [-12.5, shelfY + 1.05, 0.4], 'cr')
  part(root, box(3.6, 0.14, 0.16), aluminum, [-12.5, shelfY + 1.55, 2.02])
  part(root, box(4.6, 2.1, 3.6), crateSlate, [8.5, shelfY + 1.18, -0.5], 'cr')
  part(root, box(4.8, 0.20, 3.8), aluminum, [8.5, shelfY + 2.32, -0.5], 'c')
  part(root, box(4.6, 2.1, 3.6), crateSlate, [13.8, shelfY + 1.18, -0.5], 'cr')
  part(root, box(4.8, 0.20, 3.8), aluminum, [13.8, shelfY + 2.32, -0.5], 'c')

  // Under-desk rackmount power distribution bar along rear edge
  part(root, box(14.0, 0.46, 0.46), steelDark, [0, -0.68, -legInsetZ - 0.18], 'c')
  part(root, box(0.22, 0.16, 0.04), pwrGlow, [-6.1, -0.68, -legInsetZ + 0.07])

  // ---- Back Wall (z = -19.8) Props ----
  // 1) Industrial Daylight Windows with outdoor scenic views & oak sills
  const addWindow = (
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    rotY = 0,
    variant: 'back' | 'side' = 'back',
  ) => {
    const wg = new Group()
    wg.position.set(cx, cy, cz)
    wg.rotation.y = rotY
    root.add(wg)
    part(wg, box(w + 0.36, h + 0.36, 0.26), steelDark, [0, 0, 0])
    for (const mx of [-w / 6, w / 6]) part(wg, box(0.18, h, 0.22), steelDark, [mx, 0, 0.16])
    part(wg, box(w, 0.18, 0.22), steelDark, [0, 0, 0.16])
    part(wg, box(w + 0.8, 0.26, 0.85), oakTrim, [0, -h / 2 - 0.22, 0.34], 'cr')

    const viewGroup = new Group()
    viewGroup.position.set(cx, cy, cz)
    viewGroup.rotation.y = rotY
    const viewMesh = new Mesh(
      new PlaneGeometry(w - 0.08, h - 0.08),
      new MeshBasicMaterial({ map: createWindowViewTexture(variant) }),
    )
    viewMesh.position.z = 0.145
    viewGroup.add(viewMesh)
    scene.add(viewGroup)
  }
  addWindow(-23.5, 11.2, -19.72, 16.0, 13.0, 0, 'back')
  addWindow(-35.72, 11.2, 10.0, 15.0, 13.0, Math.PI / 2, 'side')

  // 2) Industrial Pegboard Cable & Tool Wall (center-back: x = -1, y = 8.0)
  const pegW = 21.0
  const pegH = 10.4
  part(root, box(pegW + 0.4, pegH + 0.4, 0.22), steelDark, [-1.0, 8.0, -19.72], 'r')
  part(root, box(pegW, pegH, 0.24), std(0x475569, 0.72, 0.2), [-1.0, 8.0, -19.70], 'r')
  const pegTex = createVentGridTexture(0.55)
  pegTex.repeat = pegTex.repeat.set(pegW * 2.2, pegH * 2.2)
  const pegMat = new MeshStandardMaterial({
    map: pegTex,
    transparent: true,
    roughness: 0.75,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  })
  const pegOverlay = new Mesh(new PlaneGeometry(pegW, pegH), pegMat)
  pegOverlay.position.set(-1.0, 8.0, -19.56)
  scene.add(pegOverlay)

  // Hanging coiled spare patch cords + small pegboard shelf
  const hookColors = [0x1e293b, 0x2563eb, 0xeab308, 0xe11d48, 0x56a8ec]
  hookColors.forEach((hex, idx) => {
    const hx = -8.6 + idx * 3.8
    part(root, new CylinderGeometry(0.08, 0.08, 0.55, 8), aluminum, [hx, 9.6, -19.32]).rotation.x = Math.PI / 2
    const coil = part(root, new TorusGeometry(0.95, 0.075, 10, 26), std(hex, 0.52, 0.05), [hx, 8.5, -19.22], 'c')
    coil.scale.set(0.86, 1.18, 1)
  })
  // Floating oak parts shelf above pegboard with boxed spares
  part(root, box(18.0, 0.30, 2.5), oakTrim, [-1.0, 14.3, -18.58], 'cr')
  for (const bx of [-7.5, -1.0, 5.5]) part(root, box(0.22, 0.9, 1.8), steelDark, [bx, 13.7, -18.92])
  part(root, box(4.2, 1.9, 1.8), aluminum, [-6.0, 15.4, -18.6], 'c')
  part(root, box(3.4, 1.5, 1.8), crateSlate, [-1.2, 15.2, -18.6], 'c')
  part(root, box(4.8, 1.3, 1.8), std(0xe2e8f0, 0.5, 0.1), [4.2, 15.1, -18.6], 'c')

  // 3) Studio Topology Whiteboard (right-back: x = +18.5, y = 8.2)
  part(root, box(12.4, 7.6, 0.20), aluminum, [18.5, 8.2, -19.72], 'r')
  part(root, box(12.2, 0.24, 0.65), aluminum, [18.5, 4.35, -19.42], 'c')
  const wbTex = createWhiteboardTexture()
  const wbMesh = new Mesh(new PlaneGeometry(11.9, 7.1), new MeshStandardMaterial({ map: wbTex, roughness: 0.35 }))
  wbMesh.position.set(18.5, 8.2, -19.60)
  scene.add(wbMesh)

  // ---- Left Corner: 42U Open 19" Network Server Rack ----
  const rackX = -31.5
  const rackZ = -11.5
  const rackH = 21.8 // -7.8 to +14.0
  const rackCY = WORKSHOP_FLOOR_Y + rackH / 2 // +3.1
  part(root, box(5.4, 0.55, 5.4), steelDark, [rackX, WORKSHOP_FLOOR_Y + 0.28, rackZ], 'cr')
  part(root, box(5.4, 0.45, 5.4), steelDark, [rackX, WORKSHOP_FLOOR_Y + rackH - 0.22, rackZ], 'cr')
  for (const px of [-2.45, 2.45]) {
    for (const pz of [-2.45, 2.45]) {
      part(root, box(0.32, rackH, 0.32), steelDark, [rackX + px, rackCY, rackZ + pz], 'cr')
    }
  }
  // 5 Mounted 19" rack chassis units with subtle status LEDs
  for (const [ry, rh] of [[-2.0, 1.1], [0.2, 0.85], [2.4, 1.5], [5.4, 0.85], [7.8, 1.1]] as const) {
    part(root, box(4.76, rh, 4.5), std(0xe2e8f0, 0.42, 0.28), [rackX, ry, rackZ], 'cr')
    part(root, box(4.70, rh - 0.1, 0.14), steelDark, [rackX + 2.38, ry, rackZ])
    part(root, box(0.06, 0.12, 0.12), pwrGlow, [rackX + 2.46, ry, rackZ - 1.85])
    part(root, box(0.06, 0.12, 0.12), skyLed, [rackX + 2.46, ry, rackZ - 1.55])
  }

  // ---- Front Wall (z = +43.8, visible when viewing rear of workbench) ----
  // Workshop steel double-height entry door & frosted vision glass
  part(root, box(7.6, 20.0, 0.36), steelDark, [-10, WORKSHOP_FLOOR_Y + 10.0, 43.76], 'r')
  part(root, box(7.0, 19.4, 0.30), std(0x64748b, 0.52, 0.25), [-10, WORKSHOP_FLOOR_Y + 9.7, 43.70], 'r')
  part(root, new PlaneGeometry(3.2, 4.6), windowGlow, [-10, WORKSHOP_FLOOR_Y + 14.5, 43.52]).rotation.y = Math.PI
  part(root, box(0.16, 1.3, 0.26), aluminum, [-12.6, WORKSHOP_FLOOR_Y + 9.2, 43.45])
  // Wall-mounted bulk cable spool rack on front-right wall
  part(root, box(8.0, 0.32, 2.0), oakTrim, [12, 5.5, 42.8], 'cr')
  for (const [sx, hex] of [[9.8, 0x2563eb], [12.0, 0x23272e], [14.2, 0xeab308]] as const) {
    const spool = part(root, new CylinderGeometry(0.95, 0.95, 1.4, 18), std(hex, 0.55, 0.05), [sx, 6.65, 42.8], 'c')
    spool.rotation.z = Math.PI / 2
    part(root, new CylinderGeometry(1.18, 1.18, 0.10, 18), steelDark, [sx - 0.72, 6.65, 42.8]).rotation.z = Math.PI / 2
    part(root, new CylinderGeometry(1.18, 1.18, 0.10, 18), steelDark, [sx + 0.72, 6.65, 42.8]).rotation.z = Math.PI / 2
  }

  batch.addTree(root)
  scene.add(batch.build())
}
