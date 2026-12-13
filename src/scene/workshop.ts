import {
  BoxGeometry, type BufferGeometry, CatmullRomCurve3, CylinderGeometry, Group, type Material, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, type Object3D, PlaneGeometry, type Scene, TubeGeometry, Vector3,
} from 'three'
import { CABLE_RADIUS, DESK_DEPTH, DESK_WIDTH } from '../physics/constants'
import { getCableOutlineMaterial, metal, StaticBatch, std } from './batch'
import { buildPlug, CABLE_COLORS, type CableColor } from './cable-view'
import {
  createPlasterWallTexture, createVentGridTexture, createWorkshopFloorTexture,
} from './textures'

export const WORKSHOP_FLOOR_Y = -7.8

const ROOM_X0 = -40
const ROOM_X1 = 40
const ROOM_W = ROOM_X1 - ROOM_X0 // 80
const ROOM_CX = (ROOM_X0 + ROOM_X1) / 2 // 0
const ROOM_Z0 = -32
const ROOM_Z1 = 32
const ROOM_D = ROOM_Z1 - ROOM_Z0 // 64
const ROOM_CZ = (ROOM_Z0 + ROOM_Z1) / 2 // 0
const CEIL_Y = 24
const WALL_H = CEIL_Y - WORKSHOP_FLOOR_Y // 31.8
const WALL_CY = (CEIL_Y + WORKSHOP_FLOOR_Y) / 2 // 8.1

const backZ = (off: number) => ROOM_Z0 + off
const frontZ = (off: number) => ROOM_Z1 - off

const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d)

/** One patch cord hanging on the pegboard: an invisible click target plus its hover animation. */
export interface WallCable {
  color: CableColor
  target: Mesh
  /** Starts or ends the hover animation; `redraw` is asked for a frame while it moves. */
  setHover: (on: boolean, redraw: () => void) => void
}

export function buildWorkshop(scene: Scene): { wallCables: WallCable[] } {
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

  // Cool grey plaster walls separated by hue & level from device tops, paired with a cooler mid-slate dado
  const wallMats = new Map<number, MeshStandardMaterial>()
  const wallMatFor = (w: number) => {
    let m = wallMats.get(w)
    if (!m) {
      const tex = createPlasterWallTexture('#e1e6ec')
      tex.repeat.set(w / 8, WALL_H / 8)
      m = new MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0 })
      wallMats.set(w, m)
    }
    return m
  }
  const wallDado = std(0x7a8591, 0.88, 0)
  const ceilingMat = std(0xd8dde3, 0.92, 0)
  const steelDark = std(0x334155, 0.45, 0)
  const steelMid = std(0x64748b, 0.42, 0)
  const aluminum = metal(0xdce3ec, 0.30)
  const oakTrim = std(0x96754d, 0.62, 0)
  const rubber = std(0x1e293b, 0.85, 0)
  const crateSlate = std(0x475569, 0.55, 0)
  const toolboxRed = std(0xb91c1c, 0.45, 0)
  const pwrGlow = new MeshBasicMaterial({ color: 0x10b981 })
  const lampGlow = new MeshBasicMaterial({ color: 0xfffef8 })
  const windowGlow = new MeshBasicMaterial({ color: 0xf4f9ff })

  // Textured concrete floor (separate mesh to preserve repeating UV floor grid cleanly)
  const floorTex = createWorkshopFloorTexture()
  const floorMat = new MeshStandardMaterial({ map: floorTex, roughness: 0.84, metalness: 0 })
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
    part(wg, box(w, WALL_H, 0.3), wallMatFor(w), [0, cy, 0], 'r')
    part(wg, box(w, dadoH, 0.34), wallDado, [0, dadoCY, 0.04], 'r')
    part(wg, box(w, 0.24, 0.40), oakTrim, [0, dadoTopY, 0.06], 'r')
    part(wg, box(w, 0.56, 0.38), steelDark, [0, WORKSHOP_FLOOR_Y + 0.28, 0.06], 'r')
  }

  buildWall(ROOM_W, ROOM_CX, WALL_CY, ROOM_Z0, 0) // Back wall (z = -32)
  buildWall(ROOM_W, ROOM_CX, WALL_CY, ROOM_Z1, Math.PI) // Front wall behind camera (z = +32)
  buildWall(ROOM_D, ROOM_X0, WALL_CY, ROOM_CZ, Math.PI / 2) // Left wall (x = -40)
  buildWall(ROOM_D, ROOM_X1, WALL_CY, ROOM_CZ, -Math.PI / 2) // Right wall (x = +40)

  // Ceiling slab + industrial steel roof I-beams
  part(root, box(ROOM_W, 0.3, ROOM_D), ceilingMat, [ROOM_CX, CEIL_Y + 0.15, ROOM_CZ])
  for (const bz of [-18, 0, 18]) {
    part(root, box(ROOM_W - 0.6, 0.65, 0.52), steelDark, [ROOM_CX, CEIL_Y - 0.35, bz])
    part(root, box(ROOM_W - 0.6, 0.14, 0.88), steelDark, [ROOM_CX, CEIL_Y - 0.72, bz])
  }

  // Suspended linear aluminum LED shop lights directly centered above the workbench
  for (const lx of [-9.0, 9.0]) {
    for (const dx of [-5.2, 5.2]) {
      part(root, new CylinderGeometry(0.055, 0.055, 4.0, 8), steelMid, [lx + dx, 22.0, 0])
    }
    part(root, box(13.2, 0.28, 1.05), aluminum, [lx, 20.0, 0])
    part(root, box(12.8, 0.06, 0.84), lampGlow, [lx, 19.84, 0])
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

  // ---- Back Wall Props ----
  // 1) Industrial Pegboard Cable & Tool Wall (center-back: x = -1, y = 8.0)
  const pegW = 21.0
  const pegH = 10.4
  part(root, box(pegW + 0.4, pegH + 0.4, 0.22), steelDark, [-1.0, 8.0, backZ(0.28)], 'r')
  part(root, box(pegW, pegH, 0.24), std(0x475569, 0.72, 0), [-1.0, 8.0, backZ(0.30)], 'r')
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
  pegOverlay.position.set(-1.0, 8.0, backZ(0.44))
  scene.add(pegOverlay)

  // Hanging coiled spare patch cords at exact 1:1 workbench cable & plug scale
  const pegColors: CableColor[] = ['gray', 'blue', 'yellow', 'red', 'console']
  const wallCables: WallCable[] = []
  const pegY = 11.45
  const archTopY = pegY + 0.36
  const r = 0.46
  const z0 = backZ(0.58)
  const z1 = backZ(0.685)
  const z2 = backZ(0.79)
  pegColors.forEach((color, idx) => {
    const isCon = color === 'console'
    const hx = -8.6 + idx * 3.8
    // Each cord hangs from its own pivot at the peg so it can lift and swing on hover.
    const pivot = new Group()
    pivot.position.set(hx, pegY + 0.255, 0)
    const cord = new Group()
    cord.position.set(-hx, -(pegY + 0.255), 0)
    pivot.add(cord)
    scene.add(pivot)
    // Compact aluminum peg positioned so the inner underside of the 1:1 cable arches rests directly on it
    part(root, new CylinderGeometry(0.11, 0.11, 0.05, 12), steelDark, [hx, pegY + 0.255, backZ(0.47)]).rotation.x = Math.PI / 2
    part(root, new CylinderGeometry(0.065, 0.065, 0.48, 10), aluminum, [hx, pegY + 0.255, backZ(0.68)], 'c').rotation.x = Math.PI / 2
    part(root, new CylinderGeometry(0.085, 0.085, 0.04, 10), aluminum, [hx, pegY + 0.275, backZ(0.92)]).rotation.x = Math.PI / 2

    const leftTailY = pegY - 4.35
    const rightTailY = pegY - 5.15
    const addArch = (pts: Vector3[], topY: number, z: number) => {
      pts.push(
        new Vector3(hx - r, topY - 0.46, z),
        new Vector3(hx - r * 0.72, topY - 0.10, z),
        new Vector3(hx, topY, z),
        new Vector3(hx + r * 0.72, topY - 0.10, z),
        new Vector3(hx + r, topY - 0.46, z),
      )
    }
    const addBottomCoil = (pts: Vector3[], botY: number, za: number, zb: number) => {
      const zm = (za + zb) / 2
      pts.push(
        new Vector3(hx + r, botY + 0.50, za),
        new Vector3(hx + r * 0.72, botY + 0.12, za * 0.65 + zb * 0.35),
        new Vector3(hx, botY, zm),
        new Vector3(hx - r * 0.72, botY + 0.12, za * 0.35 + zb * 0.65),
        new Vector3(hx - r, botY + 0.50, zb),
      )
    }
    const pts: Vector3[] = [new Vector3(hx - r, leftTailY, z0), new Vector3(hx - r, pegY - 1.5, z0)]
    addArch(pts, archTopY, z0)
    addBottomCoil(pts, pegY - 3.35, z0, z1)
    addArch(pts, archTopY + 0.015, z1)
    addBottomCoil(pts, pegY - 3.70, z1, z2)
    addArch(pts, archTopY + 0.008, z2)
    pts.push(new Vector3(hx + r, pegY - 1.6, z2), new Vector3(hx + r, rightTailY, z2))

    const curve = new CatmullRomCurve3(pts, false, 'centripetal', 0.5)
    const cableMat = std(CABLE_COLORS[color].hex, isCon ? 0.44 : 0.54, 0)
    const tubeGeo = new TubeGeometry(curve, 128, isCon ? 0.036 : CABLE_RADIUS, 8, false)
    part(cord, tubeGeo, cableMat, [0, 0, 0], 'c')
    const outline = new Mesh(tubeGeo, getCableOutlineMaterial())
    outline.raycast = () => {}
    cord.add(outline)

    const attachTip = (end: 0 | 1, x: number, tailY: number, z: number) => {
      const plug = buildPlug(color, end)
      plug.rotation.x = Math.PI / 2
      plug.position.set(x, tailY - (isCon && end === 1 ? 0.04 : 0.11), z)
      cord.add(plug)
    }
    attachTip(0, hx - r, leftTailY, z0)
    attachTip(1, hx + r, rightTailY, z2)

    // Clicking the hanging cord (peg to plug tips) takes a cable of that colour to the bench.
    const target = new Mesh(new BoxGeometry(r * 2 + 0.5, pegY + 0.7 - (rightTailY - 0.4), 0.7))
    target.position.set(hx, (pegY + 0.7 + rightTailY - 0.4) / 2, backZ(0.68))
    target.visible = false
    scene.add(target)

    // Hover: the cord lifts slightly off the peg and gives a small, fading swing.
    let hovered = false
    let start = 0
    let frame = 0
    const tick = (redraw: () => void) => {
      const t = (performance.now() - start) / 1000
      const lift = hovered ? Math.min(1, t / 0.18) : Math.max(0, 1 - t / 0.18)
      pivot.position.y = pegY + 0.255 + 0.12 * (1 - (1 - lift) ** 3)
      const swing = 0.05 * Math.exp(-t * 3.2) * Math.sin(t * 9)
      pivot.rotation.z = hovered ? swing : swing * 0.5
      redraw()
      frame = t < 1.4 ? requestAnimationFrame(() => tick(redraw)) : 0
      if (!frame) pivot.rotation.z = 0
    }
    const setHover = (on: boolean, redraw: () => void) => {
      if (on === hovered) return
      hovered = on
      start = performance.now()
      cancelAnimationFrame(frame)
      tick(redraw)
    }
    wallCables.push({ color, target, setHover })
  })
  // Floating oak parts shelf above pegboard with boxed spares
  part(root, box(18.0, 0.30, 2.5), oakTrim, [-1.0, 14.3, backZ(1.42)], 'cr')
  for (const bx of [-7.5, -1.0, 5.5]) part(root, box(0.22, 0.9, 1.8), steelDark, [bx, 13.7, backZ(1.08)])
  part(root, box(4.2, 1.9, 1.8), aluminum, [-6.0, 15.4, backZ(1.40)], 'c')
  part(root, box(3.4, 1.5, 1.8), crateSlate, [-1.2, 15.2, backZ(1.40)], 'c')
  part(root, box(4.8, 1.3, 1.8), std(0xd4d8dc, 0.5, 0), [4.2, 15.1, backZ(1.40)], 'c')

  // 3) Studio Topology Whiteboard (right-back: x = +18.5, y = 8.2)
  part(root, box(12.4, 7.6, 0.20), aluminum, [18.5, 8.2, backZ(0.28)], 'r')
  part(root, box(12.2, 0.24, 0.65), aluminum, [18.5, 4.35, backZ(0.58)], 'c')
  // Clean board: plain white surface, no drawings.
  const wbMesh = new Mesh(new PlaneGeometry(11.9, 7.1), new MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }))
  wbMesh.position.set(18.5, 8.2, backZ(0.40))
  scene.add(wbMesh)

  // ---- Front Wall (visible when viewing rear of workbench) ----
  // Workshop steel double-height entry door & frosted vision glass
  part(root, box(7.6, 20.0, 0.36), steelDark, [-10, WORKSHOP_FLOOR_Y + 10.0, frontZ(0.24)], 'r')
  part(root, box(7.0, 19.4, 0.30), std(0x64748b, 0.52, 0), [-10, WORKSHOP_FLOOR_Y + 9.7, frontZ(0.30)], 'r')
  part(root, new PlaneGeometry(3.2, 4.6), windowGlow, [-10, WORKSHOP_FLOOR_Y + 14.5, frontZ(0.48)]).rotation.y = Math.PI
  part(root, box(0.16, 1.3, 0.26), aluminum, [-12.6, WORKSHOP_FLOOR_Y + 9.2, frontZ(0.55)])
  // Wall-mounted bulk cable spool rack on front-right wall
  part(root, box(8.0, 0.32, 2.0), oakTrim, [12, 5.5, frontZ(1.20)], 'cr')
  for (const [sx, hex] of [[9.8, 0x2563eb], [12.0, 0x23272e], [14.2, 0xeab308]] as const) {
    const spool = part(root, new CylinderGeometry(0.95, 0.95, 1.4, 18), std(hex, 0.55, 0), [sx, 6.65, frontZ(1.20)], 'c')
    spool.rotation.z = Math.PI / 2
    part(root, new CylinderGeometry(1.18, 1.18, 0.10, 18), steelDark, [sx - 0.72, 6.65, frontZ(1.20)]).rotation.z = Math.PI / 2
    part(root, new CylinderGeometry(1.18, 1.18, 0.10, 18), steelDark, [sx + 0.72, 6.65, frontZ(1.20)]).rotation.z = Math.PI / 2
  }

  batch.addTree(root)
  scene.add(batch.build())

  return { wallCables }
}
