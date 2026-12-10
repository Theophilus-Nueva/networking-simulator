import {
  CanvasTexture, Color, ColorManagement, DirectionalLight, Fog,
  Group, HemisphereLight, LinearFilter, MathUtils,
  MeshBasicMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, Plane, Quaternion, Raycaster, Scene, Sphere,
  SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from 'three'
import type { CmdSession } from '../cli/cmd'
import type { CliSession } from '../cli/session'
import { isValidIPv4 } from '../cli/utils'
import { getHostSessions, removeHostSessions, resetExtraHostSessions, setExtraSessionHooks } from '../lab'
import {
  addLabDevice, createPorts, MAX_DEVICES, MAX_PER_KIND, removeLabDevice,
} from '../network/lab'
import {
  canReachWlc, hostInfo, hubNeighbors, pcLinkUp, pingFromLaptop, pingFromPc, pingFromWlc, sameNet,
  switchVlanNeighbors,
} from '../network/reach'
import { findPort, isPortLinkUp, ledState, type LedState, vlanAllowedOnSwitchPort } from '../network/topology'
import { emitTraffic, onTraffic, type TrafficEvent, type TrafficKind } from '../network/traffic'
import type { DeviceKind } from '../network/types'
import { activeLaptopAssociation, rssiToPercent, scanWifiNetworks } from '../network/wireless'
import { CableBody, type Vec3 } from '../physics/cable'
import {
  CABLE_LENGTHS, type CableLengthKey, DESK_DEPTH, DESK_WIDTH, FIXED_DT, MAX_CABLES, MAX_STEPS_PER_FRAME,
  PLUG_RADIUS,
} from '../physics/constants'
import { CableWorld } from '../physics/world'
import { clearSavedLab, loadLab, saveLab, type SavedCable, type SavedExtraDevice } from '../store/save'
import { type FocusDevice, type LaptopApp, type PcApp, type PortFocusDevice, showToast, useUi } from '../store/ui'
import { buildPhysicalCabinet, type PhysicalCabinet } from './cabinet-mesh'
import { CABLE_COLORS, CableView, handleNode, type CableColor } from './cable-view'
import {
  buildHardware, DEFAULT_LAYOUT, DEVICE_FOOTPRINTS, type DeviceLayout, type DevicePose, type Hardware,
  type MovableDeviceId, type PortView, setPortLed,
  applyShellEnvironment,
} from './devices'
import { OrbitCamera } from './orbit-camera'
import { PacketPulseSystem, type PulseHop, pulseHopDuration } from './packet-pulse'
import { playCablePlug, playCableUnplug, playUsbPlug, unlockPacketAudio } from './packet-sound'
import { buildPhysicalRack, RACK_SLOT_COUNT, type PhysicalRack, type RackMountKind } from './rack-mesh'
import { createSoftStudioEnvironment, installStudioShaders } from './studio-shaders'
import { setTextureMaxAnisotropy } from './textures'
import { setVectorTextInvalidator } from './vector-text'
import { releaseHostLease, setHostStatic, validateStaticSettings } from '../network/dhcp'
import { buildGhostModel } from './ghost-model'
import { buildWorkshop } from './workshop'

/** Device kinds left on the workbench after Reset. */
const RESET_KINDS = new Set<DeviceKind>(['pc', 'switch', 'router'])
const SNAP_MOUSE = 46 // px from cursor to port
const SNAP_TOUCH = 60
const GRAB_RADIUS = 0.3
const WIRE_GRAB_RADIUS = 0.22
const GLIDE_SECONDS = 0.55
const WIN_TITLE_H = 26 // px on the 640x384 canvas
const WIN_TASKBAR_H = 34
const WIN_BODY_BOTTOM = 384 - WIN_TASKBAR_H

const PDU_CURSOR_SVG = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">',
  '<rect x="12" y="14" width="19" height="14" rx="2.6" fill="#0f172a" fill-opacity="0.22"/>',
  '<rect x="11" y="12.5" width="19" height="14" rx="2.5" fill="#ffffff"/>',
  '<polygon points="12.2,25.5 20.5,19.4 28.8,25.5" fill="#e0f2fe"/>',
  '<path d="M12.2 13.6 L20.5 20.2 L28.8 13.6 Z" fill="#bae6fd" fill-opacity="0.6"/>',
  '<path d="M12.2 25.3 L17.6 20.6 M28.8 25.3 L23.4 20.6" stroke="#93c5fd" stroke-width="1.2" stroke-linecap="round"/>',
  '<path d="M12 13.8 L20.5 20.4 L29 13.8" fill="none" stroke="#0284c7" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"/>',
  '<rect x="11" y="12.5" width="19" height="14" rx="2.5" fill="none" stroke="#0f172a" stroke-width="1.75"/>',
  '<path d="M7 2.5 V11.5 M2.5 7 H11.5" stroke="#0f172a" stroke-width="4.2" stroke-linecap="round"/>',
  '<path d="M7 2.5 V11.5 M2.5 7 H11.5" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/>',
  '<circle cx="7" cy="7" r="1.05" fill="#0284c7"/>',
  '</svg>',
].join('')
const PDU_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(PDU_CURSOR_SVG)}") 7 7, crosshair`

const LEDS: Record<LedState, [color: number, emissive: number, intensity: number]> = {
  down: [0xf01c2c, 0xd00a1c, 1.6],
  console: [0x0aa6f5, 0x0070e0, 1.8],
  up: [0x007a24, 0x007a1f, 1.15],
  pending: [0xf59e0b, 0xd97706, 1.1],
  off: [0x94a3b8, 0x000000, 0],
}

const isRackMountable = (kind: DeviceKind): kind is RackMountKind =>
  kind === 'switch' || kind === 'router' || kind === 'hub'

type Drag =
  | { kind: 'plug'; cable: CableView; end: 0 | 1; hover: PortView | null; pointerId: number; touch: boolean }
  | { kind: 'wire'; cable: CableView; node: number; pointerId: number; touch: boolean }
interface DevicePress {
  dev: MovableDeviceId
  kind: DeviceKind
  x: number
  y: number
  time: number
  pointerId: number
  dragging: boolean
  offsetX: number
  offsetZ: number
  stickyRackSlot: number | null
}
interface Glide { t: number; fromPos: Vector3; toPos: Vector3; fromTarget: Vector3; toTarget: Vector3; done: () => void }
interface ScreenSurface {
  kind: 'pc' | 'laptop'
  canvas: HTMLCanvasElement
  tex: CanvasTexture
  mat: MeshBasicMaterial
  dirty: boolean
}

// The design was tuned without color management; keep it off so colors match exactly.
ColorManagement.enabled = false
installStudioShaders()

export class LabEngine {
  private readonly scene = new Scene()
  private readonly camera = new PerspectiveCamera(42, 1, 0.1, 110)
  private readonly renderer: WebGLRenderer
  private readonly controls: OrbitCamera
  private readonly world = new CableWorld()
  private readonly cables: CableView[] = []
  private readonly hw: Hardware
  private readonly cabinet: PhysicalCabinet
  private readonly rack: PhysicalRack
  private readonly pulses: PacketPulseSystem
  private readonly placementGhost: Group
  private readonly placementModels = new Map<DeviceKind, Group>()
  private readonly screens = new Map<string, ScreenSurface>()

  private width = 1
  private height = 1
  private frame = 0
  private lastTime = 0
  private accumulator = 0
  private drag: Drag | null = null
  private glide: Glide | null = null
  private home: { pos: Vector3; target: Vector3 } | null = null
  private devicePress: DevicePress | null = null
  private cabinetPress: { kind: DeviceKind | null; x: number; y: number; time: number; pointerId: number } | null = null
  private rackPress: { slot: number | null; x: number; y: number; time: number; pointerId: number } | null = null
  private bgPress: { x: number; y: number; time: number; pointerId: number } | null = null
  private rightPress: { x: number; y: number } | null = null
  private readonly touches = new Map<number, { x: number; y: number }>()
  private twoFingerTouch: { midX: number; midY: number; span: number } | null = null
  private touchEmptyPress: { x: number; y: number; time: number; pointerId: number } | null = null
  private lastEmptyTouchTap: { x: number; y: number; time: number } | null = null
  private longPress: { timer: number; pointerId: number; x: number; y: number } | null = null
  private showedMoveTip = false
  private saveTimer = 0
  private ghostHiddenDevice: string | null = null
  private initialized = false
  private readonly prevApJoined = new Map<string, string | null>()

  // Adaptive resolution: drops only while things move on a slow GPU.
  private scale = 1
  private slow = 0
  private fast = 0

  /** Frames drawn so far (used by the performance tests). */
  frames = 0

  private readonly raycaster = new Raycaster()
  private readonly ndc = new Vector2()
  private readonly dragPlane = new Plane()
  private readonly deskPlane = new Plane(new Vector3(0, 1, 0), -0.62)
  private readonly floorPlane = new Plane(new Vector3(0, 1, 0), 0)
  private readonly v = new Vector3()
  private readonly q = new Quaternion()
  private readonly sphere = new Sphere(new Vector3(), GRAB_RADIUS)
  private readonly wireSphere = new Sphere(new Vector3(), WIRE_GRAB_RADIUS)

  constructor(
    private readonly container: HTMLElement,
    private readonly session: CliSession,
    private readonly cmd: CmdSession,
    private readonly laptopSession: CliSession,
    private readonly laptopCmd: CmdSession,
  ) {
    const { scene, camera } = this
    scene.background = new Color(0xe3e9f0)
    scene.fog = new Fog(0xe3e9f0, 62, 150)
    camera.position.set(1.0, 11.4, 26.8)

    const r = (this.renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }))
    r.outputColorSpace = SRGBColorSpace
    r.shadowMap.enabled = true
    r.shadowMap.type = PCFShadowMap
    r.shadowMap.autoUpdate = false // refreshed only when a shadow caster moves
    r.toneMapping = NeutralToneMapping
    r.toneMappingExposure = 0.5
    setTextureMaxAnisotropy(r.capabilities.getMaxAnisotropy())
    container.appendChild(r.domElement)
    scene.environment = createSoftStudioEnvironment(r)
    applyShellEnvironment(scene.environment)
    scene.environmentIntensity = 0.38

    const c = (this.controls = new OrbitCamera(camera, {
      domElement: r.domElement,
      onChange: this.invalidate,
      isBlocked: () => {
        const ui = useUi.getState()
        return ui.consoleOpen || ui.directCliDevice !== null || this.drag !== null || this.glide !== null || this.devicePress !== null
      },
      isKeyPanBlocked: () => {
        const ui = useUi.getState()
        return ui.zoomedDevice !== null || ui.cabinetOpen || ui.rackOpen
      },
      onInteraction: () => {
        if (useUi.getState().contextMenu) useUi.setState({ contextMenu: null })
      },
    }))
    c.syncFromLookAt(new Vector3(0.8, 1.4, 3.9))

    const hemi = new HemisphereLight(0xe4eeff, 0xc8d1db, 0.16 * Math.PI)
    const key = new DirectionalLight(0xf3f7ff, 1.02 * Math.PI)
    key.position.set(8.5, 15.5, 9.5)
    key.castShadow = true
    key.shadow.mapSize.set(4096, 4096)
    Object.assign(key.shadow.camera, { near: 4, far: 64, left: -30, right: 41, top: 31, bottom: -22 })
    key.shadow.radius = 1.8
    key.shadow.intensity = 1.0
    key.shadow.bias = -0.00012
    key.shadow.normalBias = 0.008
    const fill = new DirectionalLight(0xc6daff, 0.14 * Math.PI)
    fill.position.set(-11, 10, -5)
    const rim = new DirectionalLight(0xdce8ff, 0.12 * Math.PI)
    rim.position.set(-2, 9, -15)
    scene.add(hemi, key, fill, rim)

    setVectorTextInvalidator(this.invalidate)
    this.hw = buildHardware(
      scene,
      Object.values(session.lab.devices),
      session.lab.ports,
      (hostId, kind) => this.createScreenSurface(hostId, kind),
    )
    this.cabinet = buildPhysicalCabinet(scene)
    this.rack = buildPhysicalRack(scene)
    this.pulses = new PacketPulseSystem(scene)
    this.placementGhost = new Group()
    this.placementGhost.name = 'placement-ghost'
    this.placementGhost.visible = false
    scene.add(this.placementGhost)
    buildWorkshop(scene)
    this.world.colliders.push(...this.hw.colliders)
    onTraffic((e) => this.handleTraffic(e))

    session.onNetwork = laptopSession.onNetwork = this.networkChanged
    session.onTerminal = cmd.onTerminal = this.terminalChanged
    laptopSession.onTerminal = laptopCmd.onTerminal = this.laptopScreenChanged
    cmd.onExit = laptopCmd.onExit = this.closeConsole
    setExtraSessionHooks({
      onNetwork: this.networkChanged,
      onHostChanged: (hostId) => this.markHostDirty(hostId),
      onExit: this.closeConsole,
    })

    useUi.subscribe((now, was) => {
      if (now.app !== was.app) {
        this.markScreensByKind('pc')
        this.invalidate()
      }
      if (now.laptopApp !== was.laptopApp) {
        this.markScreensByKind('laptop')
        this.invalidate()
      }
      if (now.pduMode !== was.pduMode || now.placementKind !== was.placementKind) {
        if (!now.placementKind) {
          this.placementGhost.visible = false
          this.setRackPreview(null)
          this.invalidate()
        }
        this.renderer.domElement.style.cursor = now.pduMode
          ? PDU_CURSOR
          : now.placementKind
            ? 'crosshair'
            : 'default'
      }
    })

    if (!this.restore()) this.spawnStarters()
    this.linksChanged()
    this.initialized = true
    this.syncCabinetStock()
    this.syncRackDisplay()

    this.bindPointer()
    new ResizeObserver(this.resize).observe(container)
    this.resize()
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.flushSave()
      else this.invalidate()
    })
    window.addEventListener('pagehide', this.flushSave)
    window.addEventListener('keydown', this.onKeyDown)
    r.domElement.addEventListener('webglcontextrestored', () => {
      this.scene.environment?.dispose()
      this.scene.environment = createSoftStudioEnvironment(this.renderer)
      applyShellEnvironment(this.scene.environment)
      this.renderer.shadowMap.needsUpdate = true
      this.invalidate()
    })

    // Canvas text does not trigger font loading by itself.
    const font = '"JetBrains Mono Variable"'
    void Promise.all([document.fonts.load(`600 28px ${font}`), document.fonts.load(`400 13px ${font}`)])
      .catch(() => {})
      .then(() => {
        this.hw.redrawLabels()
        this.cabinet.redrawLabels()
        this.rack.redrawLabels()
        for (const s of this.screens.values()) s.dirty = true
        this.invalidate()
      })
  }

  private createScreenSurface(hostId: string, kind: 'pc' | 'laptop'): MeshBasicMaterial {
    const existing = this.screens.get(hostId)
    if (existing) return existing.mat
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 384
    const tex = new CanvasTexture(canvas)
    tex.colorSpace = SRGBColorSpace
    tex.minFilter = tex.magFilter = LinearFilter
    tex.generateMipmaps = false
    const mat = new MeshBasicMaterial({ map: tex })
    this.screens.set(hostId, { kind, canvas, tex, mat, dirty: true })
    return mat
  }

  private disposeScreenSurface(hostId: string) {
    const s = this.screens.get(hostId)
    if (!s) return
    s.tex.dispose()
    s.mat.dispose()
    this.screens.delete(hostId)
  }

  private markHostDirty(hostId: string) {
    const s = this.screens.get(hostId)
    if (s) s.dirty = true
    useUi.setState((st) => ({ terminalRev: st.terminalRev + 1 }))
    this.invalidate()
  }

  private markScreensByKind(kind: 'pc' | 'laptop') {
    for (const s of this.screens.values()) if (s.kind === kind) s.dirty = true
  }

  // ------------------------------------------------------------------ actions

  addCable(color: CableColor, lengthKey: CableLengthKey = useUi.getState().cableLength) {
    if (this.cables.length >= MAX_CABLES) {
      showToast(`Maximum ${MAX_CABLES} cables on workbench`)
      return
    }
    const o = (this.cables.length % 4) * 0.52 - 0.78
    const y = PLUG_RADIUS + 0.05
    if (useUi.getState().rackOpen) {
      if (lengthKey === 'long') {
        this.spawn(color, { x: -20.6 + o * 0.25, y, z: -0.5 + o * 0.25 }, { x: -11.5 + o * 0.3, y, z: 2.8 + o * 0.3 }, lengthKey)
      } else if (lengthKey === 'short') {
        this.spawn(color, { x: -20.6 + o * 0.25, y, z: -0.4 + o * 0.25 }, { x: -18.2 + o * 0.25, y, z: -1.1 + o * 0.25 }, lengthKey)
      } else if (color === 'console') {
        this.spawn(color, { x: -20.4 + o * 0.25, y, z: -0.3 + o * 0.25 }, { x: -18.2 + o * 0.25, y, z: -1.1 + o * 0.25 }, lengthKey)
      } else {
        this.spawn(color, { x: -20.6 + o * 0.25, y, z: -0.5 + o * 0.25 }, { x: -18.4 + o * 0.25, y, z: -1.3 + o * 0.25 }, lengthKey)
      }
    } else if (lengthKey === 'short') {
      this.spawn(color, { x: -2.4 + o * 0.4, y, z: 3.9 + o * 0.35 }, { x: 2.4 + o * 0.4, y, z: 4.0 + o * 0.35 }, lengthKey)
    } else if (lengthKey === 'long') {
      this.spawn(color, { x: -12.4 + o * 0.4, y, z: 3.7 + o * 0.35 }, { x: 12.4 + o * 0.4, y, z: 4.0 + o * 0.35 }, lengthKey)
    } else if (color === 'console') {
      this.spawn(color, { x: -5.4 + o * 0.4, y, z: 4.1 + o * 0.45 }, { x: 5.4 + o * 0.4, y, z: 3.9 + o * 0.45 }, lengthKey)
    } else {
      this.spawn(color, { x: -5.2 + o * 0.5, y, z: 3.8 + o * 0.45 }, { x: 5.6 + o * 0.5, y, z: 4.1 + o * 0.45 }, lengthKey)
    }
    const baseName = color === 'console' ? (lengthKey === 'default' ? 'RJ45-to-USB Console Cable' : 'Console Cable') : `${CABLE_COLORS[color].name} Cat6 Cable`
    showToast(lengthKey === 'default' ? `Added ${baseName}` : `Added ${CABLE_LENGTHS[lengthKey].label} ${baseName}`)
    this.linksChanged()
  }

  autoWire() {
    this.clearCables()
    const pickByKind = (kind: DeviceKind) =>
      Object.values(this.session.lab.devices)
        .filter((d) => d.kind === kind)
        .sort((a, b) => a.index - b.index)[0]
    const pcDev = pickByKind('pc')
    const swDev = pickByKind('switch')
    const rtrDev = pickByKind('router')
    const wlcDev = pickByKind('wlc')
    const apDev = pickByKind('ap')
    const findDevPort = (devId: string | undefined, portName: string) => {
      if (!devId) return undefined
      const labPort = this.session.lab.ports.find((p) => p.deviceId === devId && p.portName === portName)
      return labPort ? this.port(labPort.id) : undefined
    }

    const links: [CableColor, PortView | undefined, PortView | undefined][] = [
      ['gray', findDevPort(pcDev?.id, 'Eth0'), findDevPort(swDev?.id, 'Fa0/1')],
      ['gray', findDevPort(swDev?.id, 'Fa0/8'), findDevPort(rtrDev?.id, 'Gig0/1')],
      ['console', findDevPort(pcDev?.id, 'USB'), findDevPort(swDev?.id, 'CON')],
      ['blue', findDevPort(wlcDev?.id, 'G1'), findDevPort(swDev?.id, 'Fa0/6')],
      ['yellow', findDevPort(apDev?.id, 'Eth0'), findDevPort(swDev?.id, 'Fa0/7')],
    ]
    let wired = 0
    for (const [color, pa, pb] of links) {
      if (!pa || !pb) continue
      const cable = this.spawn(color, pa.worldPos, pb.worldPos)
      this.seat(cable, 0, pa)
      this.seat(cable, 1, pb)
      wired++
    }
    this.linksChanged()
    if (wired > 0) playCablePlug()
    if (wired === 0) showToast('Add devices from the Cabinet to auto-wire')
    else if (wired === 5) showToast('Auto-wired LAN, WLC, AP & Console')
    else showToast(`Auto-wired ${wired} link${wired === 1 ? '' : 's'}`)
  }

  reset() {
    this.initialized = false
    this.pulses.clear((p) => this.restorePortLed(p))
    this.clearCables()
    this.prevApJoined.clear()
    this.placementGhost.visible = false
    this.setRackPreview(null)
    this.closeConsole()
    for (const id of this.hw.getDeviceIds()) {
      const inst = this.session.lab.devices[id]
      if (!inst || inst.index > 1 || !RESET_KINDS.has(inst.kind)) {
        this.hw.removeDevice(id)
        this.disposeScreenSurface(id)
      }
    }
    resetExtraHostSessions()
    this.session.reset()
    this.session.lab.ports = createPorts()
    this.laptopSession.reset()
    this.cmd.reset()
    this.laptopCmd.reset()
    const existingIds = new Set(this.hw.getDeviceIds())
    for (const inst of Object.values(this.session.lab.devices)) {
      if (!existingIds.has(inst.id)) {
        const devPorts = this.session.lab.ports.filter((p) => p.deviceId === inst.id)
        const screenMat = (inst.kind === 'pc' || inst.kind === 'laptop')
          ? this.createScreenSurface(inst.id, inst.kind)
          : undefined
        this.hw.addDevice(inst, devPorts, DEFAULT_LAYOUT[inst.kind], screenMat)
      }
    }
    this.world.colliders.length = 0
    this.world.colliders.push(...this.hw.colliders)
    for (const dev of Object.keys(DEFAULT_LAYOUT) as (keyof typeof DEFAULT_LAYOUT)[]) {
      this.hw.setDevicePose(dev, DEFAULT_LAYOUT[dev])
    }
    // A reset workbench starts with only a PC, a Switch and a Router; everything else goes back to the cabinet.
    for (const inst of Object.values(this.session.lab.devices)) {
      if (!RESET_KINDS.has(inst.kind)) this.removeDevice(inst.id)
    }
    this.renderer.shadowMap.needsUpdate = true
    this.spawnStarters()
    this.linksChanged()
    this.initialized = true
    this.markScreensByKind('pc')
    this.markScreensByKind('laptop')
    useUi.setState((s) => ({
      devicesRev: s.devicesRev + 1,
      contextMenu: null,
      directCliDevice: null,
      pduMode: false,
      pduSource: null,
      placementKind: null,
    }))
    this.syncCabinetStock()
    this.syncRackDisplay()
    this.cancelSave()
    clearSavedLab()
    showToast('Workbench reset')
  }

  private syncCabinetStock() {
    const devices = Object.values(this.session.lab.devices)
    const counts: Partial<Record<DeviceKind, number>> = {}
    for (const d of devices) counts[d.kind] = (counts[d.kind] ?? 0) + 1
    this.cabinet.updateStock(counts, devices.length)
    this.invalidate()
  }

  /** Spawns an additional equipment unit from the cabinet onto the 3D workbench. */
  spawnDevice(kind: DeviceKind, dropAt?: { clientX: number; clientY: number }): string | null {
    const allCount = Object.keys(this.session.lab.devices).length
    if (allCount >= MAX_DEVICES) {
      showToast(`Workbench limit reached (${MAX_DEVICES} devices)`)
      return null
    }
    const kindCount = Object.values(this.session.lab.devices).filter((d) => d.kind === kind).length
    const limit = MAX_PER_KIND[kind]
    if (kindCount >= limit) {
      showToast(`Maximum ${limit} of that device type on workbench`)
      return null
    }

    const { instance, ports } = addLabDevice(this.session.lab, kind)
    let rawX = 0
    let rawZ = 1.8
    if (dropAt) {
      const rect = this.renderer.domElement.getBoundingClientRect()
      this.ndc.set(((dropAt.clientX - rect.left) / rect.width) * 2 - 1, -((dropAt.clientY - rect.top) / rect.height) * 2 + 1)
      this.raycaster.setFromCamera(this.ndc, this.camera)
      const hit = this.raycaster.ray.intersectPlane(this.floorPlane, this.v)
      if (hit) {
        rawX = hit.x
        rawZ = hit.z
      } else {
        const spot = this.findOpenSpot(kind)
        rawX = spot.x
        rawZ = spot.z
      }
    } else {
      const spot = this.findOpenSpot(kind)
      rawX = spot.x
      rawZ = spot.z
    }

    const screenMat = (kind === 'pc' || kind === 'laptop') ? this.createScreenSurface(instance.id, kind) : undefined
    this.hw.addDevice(instance, ports, { x: rawX, z: rawZ, rotY: 0 }, screenMat)
    const pose = this.resolveDevicePose(instance.id, rawX, rawZ, 0)
    this.hw.setDevicePose(instance.id, pose)
    this.world.colliders.length = 0
    this.world.colliders.push(...this.hw.colliders)

    if (kind === 'pc' || kind === 'laptop') getHostSessions(instance.id)
    this.world.wakeAll()
    this.renderer.shadowMap.needsUpdate = true
    this.syncCabinetStock()
    useUi.setState((s) => ({ devicesRev: s.devicesRev + 1 }))
    this.networkChanged()
    const host = this.session.lab.hosts[instance.id]
    showToast(host ? `Added ${instance.label} (${host.ip})` : `Added ${instance.label}`)
    return instance.id
  }

  /** Removes any device from the 3D workbench. */
  removeDevice(id: string): boolean {
    const inst = this.session.lab.devices[id]
    if (!inst) return false

    const ui = useUi.getState()
    if (ui.zoomedDevice === id || (ui.consoleOpen && ui.focusDevice === id)) this.closeConsole()
    useUi.setState((s) => ({
      contextMenu: s.contextMenu?.kind === 'device' && s.contextMenu.deviceId === id ? null : s.contextMenu,
      directCliDevice: s.directCliDevice === id ? null : s.directCliDevice,
    }))

    for (const cable of this.cables) {
      if (cable.ports[0]?.deviceId === id) this.unseat(cable, 0)
      if (cable.ports[1]?.deviceId === id) this.unseat(cable, 1)
    }

    this.hw.removeDevice(id)
    this.disposeScreenSurface(id)
    removeHostSessions(id)
    removeLabDevice(this.session.lab, id)

    this.world.colliders.length = 0
    this.world.colliders.push(...this.hw.colliders)
    this.linksChanged()
    this.world.wakeAll()
    this.renderer.shadowMap.needsUpdate = true
    this.syncCabinetStock()
    this.syncRackDisplay()
    useUi.setState((s) => ({ devicesRev: s.devicesRev + 1 }))
    showToast(`Returned ${inst.label} to cabinet`)
    return true
  }

  /** Returns the 0-based U-slot if `id` is mounted in the server rack, otherwise `null`. */
  isDeviceInRack(id: string): number | null {
    const slot = this.hw.getDevicePose(id)?.rackSlot
    return typeof slot === 'number' ? slot : null
  }

  /** Map of occupied 0-based rack slot -> device ID. */
  getRackSlotMap(): Record<number, string> {
    const map: Record<number, string> = {}
    for (const id of this.hw.getDeviceIds()) {
      const slot = this.hw.getDevicePose(id)?.rackSlot
      if (typeof slot === 'number' && slot >= 0 && slot < RACK_SLOT_COUNT) map[slot] = id
    }
    return map
  }

  private firstOpenRackSlot(preferred?: number | null): number | null {
    const map = this.getRackSlotMap()
    if (typeof preferred === 'number' && preferred >= 0 && preferred < RACK_SLOT_COUNT && !(preferred in map)) {
      return preferred
    }
    for (let s = 0; s < RACK_SLOT_COUNT; s++) {
      if (!(s in map)) return s
    }
    return null
  }

  private syncRackDisplay() {
    const map = this.getRackSlotMap()
    const occupied = new Set(Object.keys(map).map(Number))
    this.rack.updateOccupancy(occupied)
    const curSel = useUi.getState().selectedRackSlot
    if (curSel !== null && occupied.has(curSel)) {
      useUi.setState({ selectedRackSlot: null })
      this.rack.setSelectedSlot(null)
    } else {
      this.rack.setSelectedSlot(curSel)
    }
    this.invalidate()
  }

  selectRackSlot(slot: number | null) {
    const next = useUi.getState().selectedRackSlot === slot ? null : slot
    useUi.setState({ selectedRackSlot: next })
    this.rack.setSelectedSlot(next)
    this.invalidate()
  }

  private setRackPreview(slot: number | null, kind?: RackMountKind, hideDeviceId: string | null = null) {
    this.rack.setHoverSlot(slot, kind, hideDeviceId !== null)
    const nextHidden = slot !== null ? hideDeviceId : null
    if (this.ghostHiddenDevice !== nextHidden) {
      if (this.ghostHiddenDevice) this.hw.setDeviceVisible(this.ghostHiddenDevice, true)
      this.ghostHiddenDevice = nextHidden
      if (nextHidden) this.hw.setDeviceVisible(nextHidden, false)
      this.renderer.shadowMap.needsUpdate = true
      this.invalidate()
    }
  }

  /** Shows or clears a translucent ghost preview of a Switch, Router, or Hub in the target rack U-slot. */
  previewRackMount(kind: RackMountKind | null, deviceId?: string | null) {
    if (!kind) {
      this.setRackPreview(null)
    } else {
      const slot = this.firstOpenRackSlot(useUi.getState().selectedRackSlot)
      this.setRackPreview(slot, kind, deviceId ?? null)
    }
    this.invalidate()
  }

  /** Mounts an existing workbench switch, router, or hub into an open 19" Server Rack U-slot. */
  mountInRack(id: string, preferredSlot?: number | null): boolean {
    const inst = this.session.lab.devices[id]
    if (!inst || !isRackMountable(inst.kind)) return false
    const curSlot = this.isDeviceInRack(id)
    if (curSlot !== null && (preferredSlot === undefined || preferredSlot === null || preferredSlot === curSlot)) return true
    const slot = this.firstOpenRackSlot(preferredSlot ?? useUi.getState().selectedRackSlot)
    if (slot === null) {
      showToast(`Server rack is full (${RACK_SLOT_COUNT} / ${RACK_SLOT_COUNT} U)`)
      return false
    }
    this.setRackPreview(null)
    this.hw.setDevicePose(id, this.rack.getSlotPose(slot, inst.kind))
    this.renderer.shadowMap.needsUpdate = true
    this.updateCablesAfterDeviceMove(id)
    this.syncRackDisplay()
    useUi.setState((s) => ({ devicesRev: s.devicesRev + 1 }))
    this.scheduleSave()
    showToast(`Mounted ${inst.label} in Rack (${slot + 1}U)`)
    return true
  }

  /** Moves a rack-mounted switch or router back down onto the workbench. */
  unmountFromRack(id: string): boolean {
    const inst = this.session.lab.devices[id]
    if (!inst || this.isDeviceInRack(id) === null) return false
    const spot = this.findOpenSpot(inst.kind)
    this.moveDevice(id, spot.x, spot.z, 0)
    this.syncRackDisplay()
    useUi.setState((s) => ({ devicesRev: s.devicesRev + 1 }))
    this.scheduleSave()
    showToast(`Moved ${inst.label} to workbench`)
    return true
  }

  /** Spawns a new switch, router, or hub from stock and loads it directly into the 19" Server Rack. */
  spawnInRack(kind: RackMountKind, preferredSlot?: number | null): string | null {
    const slot = this.firstOpenRackSlot(preferredSlot ?? useUi.getState().selectedRackSlot)
    if (slot === null) {
      showToast(`Server rack is full (${RACK_SLOT_COUNT} / ${RACK_SLOT_COUNT} U)`)
      return null
    }
    const id = this.spawnDevice(kind)
    if (!id) return null
    this.mountInRack(id, slot)
    return id
  }

  /** Focuses the camera on any device (screen for PC/Laptop, front ports for Switch/Router/WLC/AP). */
  focusDevice(id: string) {
    const kind = this.hw.getDeviceKind(id)
    if (!kind) return
    useUi.setState({ cabinetOpen: false, rackOpen: false, selectedRackSlot: null, hoveredCabinetKind: null })
    this.cabinet.setHoverBay(null)
    this.setRackPreview(null)
    this.rack.setSelectedSlot(null)
    if (kind === 'pc') this.openConsole(undefined, id)
    else if (kind === 'laptop') this.openLaptop(undefined, id)
    else this.zoomToPorts(id)
  }

  private findOpenSpot(kind: DeviceKind): { x: number; z: number } {
    const fp = DEVICE_FOOTPRINTS[kind]
    const existing = this.hw.getDeviceIds()
      .map((id) => ({ id, pose: this.hw.getDevicePose(id) }))
      .filter((e) => e.pose.rackSlot === undefined)
    let bestX = 0
    let bestZ = 2.0
    let bestScore = -Infinity
    const maxZ = DESK_DEPTH / 2 - 1.5
    const maxX = DESK_WIDTH / 2 - 1.5
    for (let z = maxZ; z >= -maxZ; z -= 1.3) {
      for (let x = -maxX; x <= maxX; x += 2.3) {
        if (Math.abs(x) + fp.hx > DESK_WIDTH / 2 - 0.5 || Math.abs(z) + fp.hz > DESK_DEPTH / 2 - 0.5) continue
        let minDist = Infinity
        for (const e of existing) {
          const d = Math.hypot(x - e.pose.x, z - e.pose.z)
          if (d < minDist) minDist = d
        }
        if (minDist > bestScore) {
          bestScore = minDist
          bestX = x
          bestZ = z
        }
      }
    }
    return { x: bestX, z: bestZ }
  }

  private updateCablesAfterDeviceMove(dev: MovableDeviceId) {
    let unplugged = false
    for (const cable of this.cables) {
      const [p0, p1] = cable.ports
      const touches = p0?.deviceId === dev || p1?.deviceId === dev
      if (!touches) continue
      if (p0 && p1 && p0.worldPos.distanceTo(p1.worldPos) > cable.body.maxReach) {
        const end: 0 | 1 = p0.deviceId === dev ? 0 : 1
        this.unseat(cable, end)
        unplugged = true
      } else {
        cable.body.wake()
      }
    }
    if (unplugged) {
      playCableUnplug()
      showToast('Cable unplugged (out of reach)')
    }
    this.world.wakeAll()
    this.renderer.shadowMap.needsUpdate = true
    this.invalidate()
  }

  /** Moves and/or rotates a device on the oak workbench, keeping it on the desk and non-overlapping. */
  moveDevice(dev: MovableDeviceId, x: number, z: number, rotY = this.hw.getDevicePose(dev).rotY) {
    const pose = this.resolveDevicePose(dev, x, z, rotY)
    this.hw.setDevicePose(dev, pose)
    this.updateCablesAfterDeviceMove(dev)
    return pose
  }

  private resolveDevicePose(dev: MovableDeviceId, x: number, z: number, rotY: number): DevicePose {
    const boxOf = (id: MovableDeviceId, px: number, pz: number, r: number) => {
      const kind = this.hw.getDeviceKind(id) ?? 'pc'
      const fp = DEVICE_FOOTPRINTS[kind]
      const c = Math.cos(r)
      const s = Math.sin(r)
      const cx = px + fp.cx * c + fp.cz * s
      const cz = pz - fp.cx * s + fp.cz * c
      const rx = fp.hx * Math.abs(c) + fp.hz * Math.abs(s)
      const rz = fp.hx * Math.abs(s) + fp.hz * Math.abs(c)
      return { cx, cz, rx, rz, offX: cx - px, offZ: cz - pz }
    }
    const clampToDesk = (px: number, pz: number) => {
      const b = boxOf(dev, px, pz, rotY)
      const maxX = DESK_WIDTH / 2 - 0.35 - b.rx
      const maxZ = DESK_DEPTH / 2 - 0.35 - b.rz
      return {
        x: MathUtils.clamp(b.cx, -maxX, maxX) - b.offX,
        z: MathUtils.clamp(b.cz, -maxZ, maxZ) - b.offZ,
      }
    }

    let pos = clampToDesk(x, z)
    const others = this.hw.getDeviceIds().filter((id) => id !== dev && this.hw.getDevicePose(id).rackSlot === undefined)
    const gap = 0.16
    for (let pass = 0; pass < 3; pass++) {
      for (const otherId of others) {
        const op = this.hw.getDevicePose(otherId)
        const a = boxOf(dev, pos.x, pos.z, rotY)
        const b = boxOf(otherId, op.x, op.z, op.rotY)
        const ox = a.rx + b.rx + gap - Math.abs(a.cx - b.cx)
        const oz = a.rz + b.rz + gap - Math.abs(a.cz - b.cz)
        if (ox <= 0 || oz <= 0) continue
        if (ox < oz) pos.x += a.cx >= b.cx ? ox : -ox
        else pos.z += a.cz >= b.cz ? oz : -oz
      }
      pos = clampToDesk(pos.x, pos.z)
    }
    return { x: pos.x, z: pos.z, rotY }
  }

  /** Steps up to a PC, showing `app` or whatever was on screen last. */
  openConsole = (app: PcApp = useUi.getState().app, hostId?: string) => {
    if (useUi.getState().consoleOpen || this.drag) return
    const targetId =
      (hostId && this.hw.getScreenMesh(hostId) ? hostId : null)
      ?? (this.hw.getScreenMesh('pc') ? 'pc' : Object.values(this.session.lab.devices).find((d) => d.kind === 'pc')?.id)
    if (!targetId) {
      showToast('No Desktop PC on workbench — add one from the Cabinet')
      return
    }
    const ui = useUi.getState()
    const wasAway = ui.zoomedDevice !== null || ui.cabinetOpen || ui.rackOpen
    useUi.setState({ focusDevice: targetId, zoomedDevice: null, cabinetOpen: false, rackOpen: false, selectedRackSlot: null, hoveredCabinetKind: null, pduMode: false, pduSource: null, app })
    this.cabinet.setHoverBay(null)
    this.setRackPreview(null)
    this.rack.setSelectedSlot(null)
    if (!this.glide && !wasAway) this.home = { pos: this.camera.position.clone(), target: this.controls.target.clone() }
    useUi.setState({ consoleOpen: true })
    const pose = this.screenPose(targetId)
    this.startGlide(pose.pos, pose.target, () => {
      if (useUi.getState().consoleOpen) useUi.setState({ consoleRect: this.screenRect(targetId) })
    })
  }

  /** Steps up to a wireless laptop screen. */
  openLaptop = (laptopApp: LaptopApp = useUi.getState().laptopApp, hostId?: string) => {
    if (useUi.getState().consoleOpen || this.drag) return
    const targetId =
      (hostId && this.hw.getScreenMesh(hostId) ? hostId : null)
      ?? (this.hw.getScreenMesh('laptop') ? 'laptop' : Object.values(this.session.lab.devices).find((d) => d.kind === 'laptop')?.id)
    if (!targetId) {
      showToast('No Wireless Laptop on workbench — add one from the Cabinet')
      return
    }
    const ui = useUi.getState()
    const wasAway = ui.zoomedDevice !== null || ui.cabinetOpen || ui.rackOpen
    useUi.setState({ focusDevice: targetId, zoomedDevice: null, cabinetOpen: false, rackOpen: false, selectedRackSlot: null, hoveredCabinetKind: null, pduMode: false, pduSource: null, laptopApp })
    this.cabinet.setHoverBay(null)
    this.setRackPreview(null)
    this.rack.setSelectedSlot(null)
    if (!this.glide && !wasAway) this.home = { pos: this.camera.position.clone(), target: this.controls.target.clone() }
    useUi.setState({ consoleOpen: true })
    const pose = this.screenPose(targetId)
    this.startGlide(pose.pos, pose.target, () => {
      if (useUi.getState().consoleOpen) useUi.setState({ consoleRect: this.screenRect(targetId) })
    })
  }

  /** Zooms into the front ports of a switch, router, WLC, or AP while keeping cable dragging active. */
  zoomToPorts = (dev: PortFocusDevice) => {
    if (useUi.getState().consoleOpen || this.drag || !this.hw.getDeviceKind(dev) || !this.hw.getPanelView(dev)) return
    const ui = useUi.getState()
    const wasAway = ui.zoomedDevice !== null || ui.cabinetOpen || ui.rackOpen
    if (!this.glide && !wasAway) this.home = { pos: this.camera.position.clone(), target: this.controls.target.clone() }
    useUi.setState({ zoomedDevice: dev, cabinetOpen: false, rackOpen: false, selectedRackSlot: null, hoveredCabinetKind: null, contextMenu: null })
    this.cabinet.setHoverBay(null)
    this.setRackPreview(null)
    this.rack.setSelectedSlot(null)
    const pose = this.panelPose(dev)
    this.startGlide(pose.pos, pose.target, () => {
      this.controls.enabled = true
    })
  }

  /** Zooms the camera directly to face the front or rear panel of any workbench device. */
  zoomToFace = (dev: string, side: 'front' | 'rear') => {
    if (this.drag || !this.hw.getDeviceKind(dev)) return
    const ui = useUi.getState()
    const wasAway = ui.zoomedDevice !== null || ui.cabinetOpen || ui.rackOpen || ui.consoleOpen
    if (!this.glide && !wasAway) this.home = { pos: this.camera.position.clone(), target: this.controls.target.clone() }
    useUi.setState({
      consoleOpen: false,
      consoleRect: null,
      zoomedDevice: dev,
      cabinetOpen: false,
      rackOpen: false,
      selectedRackSlot: null,
      hoveredCabinetKind: null,
      contextMenu: null,
      directCliDevice: null,
    })
    this.cabinet.setHoverBay(null)
    this.setRackPreview(null)
    this.rack.setSelectedSlot(null)
    const pose = side === 'front' && this.hw.getPanelView(dev) ? this.panelPose(dev) : this.facePose(dev, side)
    this.startGlide(pose.pos, pose.target, () => {
      this.controls.enabled = true
    })
  }

  /** Opens a CLI view for the chosen workbench device (Command Prompt for hosts, Direct CLI for IOS/WLC). */
  openDeviceCli = (dev: string) => {
    useUi.setState({ contextMenu: null })
    const kind = this.hw.getDeviceKind(dev)
    if (!kind) return
    if (kind === 'pc') this.openConsole('cmd', dev)
    else if (kind === 'laptop') this.openLaptop('cmd', dev)
    else if (kind === 'switch' || kind === 'router' || kind === 'wlc') {
      useUi.setState({ directCliDevice: dev, cabinetOpen: false, hoveredCabinetKind: null })
    }
  }

  /** Rotates a workbench device by 90 degrees and persists its pose. */
  rotateDevice90 = (dev: string) => {
    useUi.setState({ contextMenu: null })
    const cur = this.hw.getDevicePose(dev)
    if (cur.rackSlot !== undefined) return
    this.moveDevice(dev, cur.x, cur.z, cur.rotY + Math.PI / 2)
    this.scheduleSave()
  }

  /** Glides the camera over to the physical 3D Equipment Cabinet beside the workbench. */
  openCabinet = () => {
    if (useUi.getState().consoleOpen || this.drag || this.glide) return
    const ui = useUi.getState()
    const wasAway = ui.zoomedDevice !== null || ui.cabinetOpen || ui.rackOpen
    if (!wasAway) this.home = { pos: this.camera.position.clone(), target: this.controls.target.clone() }
    useUi.setState({ cabinetOpen: true, rackOpen: false, selectedRackSlot: null, zoomedDevice: null, hoveredCabinetKind: null, contextMenu: null, pduMode: false, pduSource: null, placementKind: null })
    this.setRackPreview(null)
    this.rack.setSelectedSlot(null)
    const pose = this.cabinetPose()
    this.startGlide(pose.pos, pose.target, () => {
      this.controls.enabled = true
    })
  }

  toggleCabinet = () => {
    if (useUi.getState().cabinetOpen) this.closeConsole()
    else this.openCabinet()
  }

  /** Glides the camera to face the interactive 19" Server Rack beside the left workbench edge. */
  openRack = () => {
    if (useUi.getState().consoleOpen || this.drag || this.glide) return
    const ui = useUi.getState()
    const wasAway = ui.zoomedDevice !== null || ui.cabinetOpen || ui.rackOpen
    if (!wasAway) this.home = { pos: this.camera.position.clone(), target: this.controls.target.clone() }
    useUi.setState({ rackOpen: true, cabinetOpen: false, hoveredCabinetKind: null, zoomedDevice: null, contextMenu: null, directCliDevice: null, pduMode: false, pduSource: null, placementKind: null })
    this.cabinet.setHoverBay(null)
    const pose = this.rackPose()
    this.startGlide(pose.pos, pose.target, () => {
      this.controls.enabled = true
    })
  }

  toggleRack = () => {
    if (useUi.getState().rackOpen) this.closeConsole()
    else this.openRack()
  }

  /** Enters single-drop click-to-place mode for the chosen device kind. */
  startPlacement = (kind: DeviceKind) => {
    const allCount = Object.keys(this.session.lab.devices).length
    if (allCount >= MAX_DEVICES) {
      showToast(`Workbench limit reached (${MAX_DEVICES} devices)`)
      return
    }
    const kindCount = Object.values(this.session.lab.devices).filter((d) => d.kind === kind).length
    const limit = MAX_PER_KIND[kind]
    if (kindCount >= limit) {
      showToast(`Maximum ${limit} of that device type on workbench`)
      return
    }
    const ui = useUi.getState()
    const needStepBack = ui.consoleOpen || ui.cabinetOpen || ui.zoomedDevice || (ui.rackOpen && !isRackMountable(kind))
    if (needStepBack) this.closeConsole()
    useUi.setState({ placementKind: kind, pduMode: false, pduSource: null, contextMenu: null })
  }

  private updatePlacementGhost(kind: DeviceKind) {
    if (isRackMountable(kind)) {
      const slot = this.pickRackSlot() ?? (this.pickRackFrame() ? this.firstOpenRackSlot() : null)
      if (slot !== null) {
        this.placementGhost.visible = false
        this.setRackPreview(slot, kind)
        this.renderer.domElement.style.cursor = 'copy'
        this.invalidate()
        return
      }
      this.setRackPreview(null)
    }

    const hit = this.raycaster.ray.intersectPlane(this.floorPlane, this.v)
    if (!hit) {
      this.placementGhost.visible = false
      this.renderer.domElement.style.cursor = 'crosshair'
      this.invalidate()
      return
    }
    const fp = DEVICE_FOOTPRINTS[kind]
    const maxX = DESK_WIDTH / 2 - 0.35 - fp.hx
    const maxZ = DESK_DEPTH / 2 - 0.35 - fp.hz
    const cx = MathUtils.clamp(hit.x + fp.cx, -maxX, maxX)
    const cz = MathUtils.clamp(hit.z + fp.cz, -maxZ, maxZ)
    this.showPlacementModel(kind)
    // Same pose the device gets when dropped: model origin = footprint centre minus its offset, no rotation.
    this.placementGhost.position.set(cx - fp.cx, 0, cz - fp.cz)
    this.placementGhost.visible = true
    this.renderer.domElement.style.cursor = 'copy'
    this.invalidate()
  }

  /** Swaps the placement ghost to a translucent copy of the device model being placed. */
  private showPlacementModel(kind: DeviceKind) {
    let model = this.placementModels.get(kind)
    if (!model) {
      model = buildGhostModel(kind)
      this.placementModels.set(kind, model)
      this.placementGhost.add(model)
    }
    for (const [k, m] of this.placementModels) m.visible = k === kind
  }

  private handlePlacementClick(kind: DeviceKind, e: PointerEvent) {
    if (isRackMountable(kind)) {
      const slot = this.pickRackSlot() ?? (this.pickRackFrame() ? this.firstOpenRackSlot() : null)
      if (slot !== null) {
        this.spawnInRack(kind, slot)
        useUi.setState({ placementKind: null })
        return
      }
    }
    this.spawnDevice(kind, { clientX: e.clientX, clientY: e.clientY })
    useUi.setState({ placementKind: null })
  }

  /** Toggles two-click Simple PDU (Mail icon) ping mode. */
  togglePduMode = () => {
    const ui = useUi.getState()
    if (ui.pduMode) {
      useUi.setState({ pduMode: false, pduSource: null })
      return
    }
    if (ui.consoleOpen || ui.cabinetOpen || ui.zoomedDevice) this.closeConsole()
    useUi.setState({ pduMode: true, pduSource: null, placementKind: null, contextMenu: null })
  }

  private devicePrimaryIp(id: string, fromId?: string): string | null {
    const { lab } = this.session
    const inst = lab.devices[id]
    if (!inst) return null
    if (inst.kind === 'pc' || inst.kind === 'laptop') return hostInfo(lab, id).ip
    if (inst.kind === 'wlc') return lab.wireless.wlcs[id]?.mgmtIp ?? null
    if (inst.kind === 'ap') return lab.wireless.aps[id]?.ip ?? null
    const cfg = lab.configs[id]
    if (!cfg) return null
    if (inst.kind === 'switch') {
      const s1 = cfg.svis[1]
      if (s1?.adminUp && isValidIPv4(s1.ip)) return s1.ip
      const anySvi = Object.values(cfg.svis).find((s) => s.adminUp && isValidIPv4(s.ip))
      return anySvi ? anySvi.ip : null
    }
    if (fromId) {
      const linked = lab.ports.find((p) => p.deviceId === id && p.portType === 'ethernet' && p.peer?.deviceId === fromId)
      const linkedCfg = linked ? cfg.ports[linked.portName] : null
      if (linkedCfg?.adminUp && isValidIPv4(linkedCfg.ip)) return linkedCfg.ip
    }
    const g1 = cfg.ports['Gig0/1']
    if (g1?.adminUp && isValidIPv4(g1.ip)) return g1.ip
    const anyPort = Object.values(cfg.ports).find((p) => p.adminUp && isValidIPv4(p.ip))
    return anyPort ? anyPort.ip : null
  }

  private canIosDevicePing(devId: string, target: string): boolean {
    const { lab } = this.session
    const cfg = lab.configs[devId]
    if (!cfg) return false
    for (const p of Object.values(cfg.ports)) {
      if (p.adminUp && p.ip === target) return true
    }
    if (cfg.type === 'switch') {
      for (const svi of Object.values(cfg.svis)) {
        if (svi.adminUp && svi.ip === target) return true
      }
      const s1 = cfg.svis[1]
      if (!s1?.adminUp || !sameNet(s1.ip, target, s1.mask)) return false
      if (devId === 'switch' && target === '192.168.1.1' && lab.network.switchToRouter) return true
      if (devId === 'switch' && target === '192.168.1.10' && lab.network.pcToSwitch) return true
      return switchVlanNeighbors(lab, devId, 1).some((n) => n.ip === target)
    }
    for (const p of Object.values(cfg.ports)) {
      if (!p.adminUp || !sameNet(p.ip, target, p.mask)) continue
      const link = findPort(lab, devId, p.name)
      if (!link?.peer || !isPortLinkUp(lab, link)) continue
      const peerId = link.peer.deviceId
      const peerKind = lab.devices[peerId]?.kind
      if (peerKind === 'pc') {
        const h = hostInfo(lab, peerId)
        if (h.ip === target && sameNet(p.ip, h.ip, h.mask)) return true
      }
      if (peerKind === 'wlc' && lab.wireless.wlcs[peerId]?.mgmtIp === target) return true
      if (peerKind === 'ap' && lab.wireless.aps[peerId]?.ip === target) return true
      if (peerKind === 'router' && lab.configs[peerId]?.ports[link.peer.portName]?.ip === target) return true
      if (peerKind === 'hub' && hubNeighbors(lab, peerId, devId).some((n) => n.ip === target)) return true
      if (peerKind === 'switch') {
        const swCfg = lab.configs[peerId]
        const swPort = swCfg.ports[link.peer.portName]
        for (const vid of Object.keys(swCfg.vlans).map(Number)) {
          if (vlanAllowedOnSwitchPort(swPort, vid) && switchVlanNeighbors(lab, peerId, vid).some((n) => n.ip === target)) {
            return true
          }
        }
      }
    }
    if (target === '203.0.113.1' && cfg.ports['Gig0/0']?.adminUp) return true
    if (target === '8.8.8.8' && cfg.ports['Gig0/0']?.adminUp && cfg.staticRoutes.some((r) => r.dest === '0.0.0.0')) return true
    return false
  }

  private handlePduClick(devId: string) {
    const ui = useUi.getState()
    const inst = this.session.lab.devices[devId]
    if (!inst) return
    if (!ui.pduSource) {
      if (inst.kind === 'ap' || inst.kind === 'hub') {
        showToast('Select a PC, Laptop, Switch, Router, or WLC as ping source')
        return
      }
      useUi.setState({ pduSource: devId })
      return
    }
    useUi.setState({ pduMode: false, pduSource: null })
    this.sendSimplePdu(ui.pduSource, devId)
  }

  private sendSimplePdu(srcId: string, dstId: string) {
    const { lab } = this.session
    const src = lab.devices[srcId]
    const dst = lab.devices[dstId]
    if (!src || !dst) return
    const dstIp = this.devicePrimaryIp(dstId, srcId)
    if (!dstIp) {
      showToast(`Ping Failed: ${dst.label} has no IP address configured`)
      return
    }
    let ok = false
    let ms = 1
    let reason = 'Unreachable'
    if (src.kind === 'pc' || src.kind === 'laptop' || src.kind === 'wlc') {
      const echo =
        src.kind === 'laptop'
          ? pingFromLaptop(lab, dstIp, srcId)
          : src.kind === 'wlc'
            ? pingFromWlc(lab, dstIp, srcId)
            : pingFromPc(lab, dstIp, srcId)
      ok = echo.kind === 'reply'
      ms = echo.kind === 'reply' ? echo.ms : 0
      reason = echo.kind === 'failed' ? 'No link' : echo.kind === 'timeout' ? 'Timed out' : 'Unreachable'
    } else {
      ok = this.canIosDevicePing(srcId, dstIp)
      ms = 1
      reason = 'Unreachable'
    }

    emitTraffic({
      kind: ok ? 'icmp-req' : 'icmp-fail',
      fromDeviceId: srcId,
      targetIp: dstIp,
      toDeviceId: dstId,
      roundTrip: ok,
    })

    if (ok) {
      showToast(`Ping Successful: ${src.label} -> ${dst.label} (${dstIp}) · ${ms < 1 ? '<1' : ms}ms`)
    } else {
      showToast(`Ping Failed: ${src.label} -> ${dst.label} (${dstIp}) — ${reason}`)
    }
  }

  closeConsole = () => {
    const { consoleOpen, zoomedDevice, cabinetOpen, rackOpen } = useUi.getState()
    if (!consoleOpen && !zoomedDevice && !cabinetOpen && !rackOpen) return
    useUi.setState({
      consoleOpen: false,
      consoleRect: null,
      zoomedDevice: null,
      cabinetOpen: false,
      rackOpen: false,
      selectedRackSlot: null,
      hoveredCabinetKind: null,
    })
    this.cabinet.setHoverBay(null)
    this.setRackPreview(null)
    this.rack.setSelectedSlot(null)
    if (!this.home) {
      this.controls.enabled = true
      return
    }
    const { pos, target } = this.home
    this.startGlide(pos, target, () => {
      this.controls.enabled = true
    })
  }

  // ------------------------------------------------------------------- cables

  private port(id: string) {
    return this.hw.ports.find((p) => p.id === id)!
  }

  private spawn(color: CableColor, start: Vec3, end: Vec3, lengthKey: CableLengthKey = 'default') {
    const body = new CableBody(color === 'console', start, end, CABLE_LENGTHS[lengthKey].length)
    const cable = new CableView(color, body, this.scene, lengthKey)
    this.world.cables.push(body)
    this.cables.push(cable)
    this.world.wakeAll()
    useUi.setState({ cableCount: this.cables.length })
    this.invalidate()
    return cable
  }

  private spawnStarters() {
    const y = PLUG_RADIUS
    this.spawn('gray', { x: -4.2, y, z: 3.4 }, { x: 6.2, y, z: 3.4 })
    this.spawn('console', { x: -4.4, y, z: 4.5 }, { x: 6.0, y, z: 4.5 })
  }

  private clearCables() {
    this.cancelDrag()
    this.pulses.clear((p) => this.restorePortLed(p))
    for (const cable of this.cables) {
      for (const p of cable.ports) if (p) p.occupied = false
      cable.dispose()
    }
    this.cables.length = this.world.cables.length = 0
  }

  private seat(cable: CableView, end: 0 | 1, port: PortView) {
    cable.ports[end] = port
    port.occupied = true
    cable.body.attach(end, { pos: port.worldPos, normal: port.worldNormal })
  }

  private unseat(cable: CableView, end: 0 | 1) {
    const port = cable.ports[end]
    if (!port) return
    port.occupied = false
    cable.ports[end] = null
    cable.body.release(end)
    this.linksChanged()
  }

  private releaseCableEnds(cable: CableView): boolean {
    let wasSeated = false
    for (const end of [0, 1] as const) {
      const port = cable.ports[end]
      if (!port) continue
      wasSeated = true
      port.occupied = false
      cable.ports[end] = null
      cable.body.release(end)
    }
    return wasSeated
  }

  /** Describes a cable for the right-click wire context menu. */
  getCableSummary(cableId: string) {
    const cable = this.cables.find((c) => c.id === cableId)
    if (!cable) return null
    const connectedEnds: string[] = []
    for (const port of cable.ports) {
      if (!port) continue
      const devLabel = this.session.lab.devices[port.deviceId]?.label ?? port.deviceId
      const lp = this.session.lab.ports.find((p) => p.id === port.id)
      connectedEnds.push(lp ? `${devLabel} ${lp.portName}` : devLabel)
    }
    return {
      id: cable.id,
      color: cable.color,
      colorName: CABLE_COLORS[cable.color].name,
      lengthLabel: CABLE_LENGTHS[cable.lengthKey].label,
      isConsole: cable.body.isConsole,
      connectedEnds,
      hasSeatedEnd: connectedEnds.length > 0,
    }
  }

  /** Unplugs both ends of a cable, leaving it loose on the workbench. */
  unplugCable(cableId: string): boolean {
    const cable = this.cables.find((c) => c.id === cableId)
    if (!cable || !this.releaseCableEnds(cable)) return false
    playCableUnplug()
    this.linksChanged()
    this.world.wakeAll()
    this.renderer.shadowMap.needsUpdate = true
    useUi.setState((s) => ({
      contextMenu: s.contextMenu?.kind === 'cable' && s.contextMenu.cableId === cableId ? null : s.contextMenu,
    }))
    this.scheduleSave()
    this.invalidate()
    showToast('Unplugged cable')
    return true
  }

  /** Completely deletes a cable/wire from the workbench, network topology, physics world, and GPU. */
  removeCable(cableId: string): boolean {
    const idx = this.cables.findIndex((c) => c.id === cableId)
    if (idx < 0) return false
    const cable = this.cables[idx]
    if (this.drag?.cable === cable) this.cancelDrag()
    const wasSeated = this.releaseCableEnds(cable)
    this.cables.splice(idx, 1)
    const bodyIdx = this.world.cables.indexOf(cable.body)
    if (bodyIdx >= 0) this.world.cables.splice(bodyIdx, 1)
    cable.dispose()
    this.linksChanged()
    this.world.wakeAll()
    this.renderer.shadowMap.needsUpdate = true
    if (wasSeated) playCableUnplug()
    useUi.setState((s) => ({
      cableCount: this.cables.length,
      contextMenu: s.contextMenu?.kind === 'cable' && s.contextMenu.cableId === cableId ? null : s.contextMenu,
    }))
    this.scheduleSave()
    this.invalidate()
    showToast(`Removed ${cable.body.isConsole ? 'Console' : CABLE_COLORS[cable.color].name} cable`)
    return true
  }

  private linksChanged() {
    this.session.setLinks(
      this.cables.map((c) => ({ console: c.body.isConsole, ends: [c.ports[0]?.id ?? null, c.ports[1]?.id ?? null] })),
    )
  }

  private restorePortLed(view: PortView) {
    const lp = this.session.lab.ports.find((p) => p.id === view.id)
    if (!lp) return
    const [color, emissive, intensity] = LEDS[ledState(this.session.lab, lp)]
    setPortLed(view, color, emissive, intensity)
  }

  private findDeviceByIp(ip: string): string | null {
    const { lab } = this.session
    for (const [id, host] of Object.entries(lab.hosts)) {
      if (host.ip === ip) return id
    }
    for (const [id, wlc] of Object.entries(lab.wireless.wlcs)) {
      if (wlc.mgmtIp === ip) return id
    }
    for (const [id, ap] of Object.entries(lab.wireless.aps)) {
      if (ap.ip === ip) return id
    }
    for (const [id, cfg] of Object.entries(lab.configs)) {
      for (const p of Object.values(cfg.ports)) {
        if (p.adminUp && p.ip === ip) return id
      }
      for (const svi of Object.values(cfg.svis)) {
        if (svi.adminUp && svi.ip === ip) return id
      }
    }
    return null
  }

  private tracePulseHops(fromDeviceId: string, toDeviceId: string | null): PulseHop[] {
    if (toDeviceId && fromDeviceId === toDeviceId) return []
    const { lab } = this.session
    const adj = new Map<string, { nextId: string; hop: PulseHop }[]>()
    const addEdge = (a: string, b: string, hop: PulseHop) => {
      let list = adj.get(a)
      if (!list) {
        list = []
        adj.set(a, list)
      }
      list.push({ nextId: b, hop })
    }

    const portById = new Map(lab.ports.map((p) => [p.id, p]))
    for (const cable of this.cables) {
      if (cable.body.isConsole) continue
      const [p0, p1] = cable.ports
      if (!p0 || !p1) continue
      const lp0 = portById.get(p0.id)
      const lp1 = portById.get(p1.id)
      if (!lp0 || !lp1 || !isPortLinkUp(lab, lp0) || !isPortLinkUp(lab, lp1)) continue
      addEdge(p0.deviceId, p1.deviceId, { kind: 'cable', cable, reverse: false, fromPort: p0, toPort: p1 })
      addEdge(p1.deviceId, p0.deviceId, { kind: 'cable', cable, reverse: true, fromPort: p1, toPort: p0 })
    }

    for (const lapId of Object.keys(lab.wireless.laptops)) {
      const assoc = activeLaptopAssociation(lab, lapId)
      if (!assoc) continue
      const lp = this.hw.getDevicePose(lapId)
      const ap = this.hw.getDevicePose(assoc.apId)
      const lapPos = new Vector3(lp.x, (lp.y ?? 0) + 1.0, lp.z)
      const apPos = new Vector3(ap.x, (ap.y ?? 0) + 0.55, ap.z)
      addEdge(lapId, assoc.apId, { kind: 'air', fromPos: lapPos, toPos: apPos })
      addEdge(assoc.apId, lapId, { kind: 'air', fromPos: apPos.clone(), toPos: lapPos.clone() })
    }

    if (toDeviceId) {
      const queue = [fromDeviceId]
      const visited = new Set<string>([fromDeviceId])
      const prev = new Map<string, { from: string; hop: PulseHop }>()
      for (let q = 0; q < queue.length; q++) {
        const cur = queue[q]
        if (cur === toDeviceId) {
          const path: PulseHop[] = []
          let node = toDeviceId
          while (node !== fromDeviceId) {
            const step = prev.get(node)!
            path.push(step.hop)
            node = step.from
          }
          path.reverse()
          return path
        }
        for (const edge of adj.get(cur) ?? []) {
          if (visited.has(edge.nextId)) continue
          visited.add(edge.nextId)
          prev.set(edge.nextId, { from: cur, hop: edge.hop })
          queue.push(edge.nextId)
        }
      }
    }

    const first = adj.get(fromDeviceId)?.[0]
    return first ? [first.hop] : []
  }

  private spawnHubFloods(hops: PulseHop[], kind: TrafficKind, baseDelay: number) {
    const { lab } = this.session
    const portById = new Map(lab.ports.map((p) => [p.id, p]))
    const stepDur = pulseHopDuration(kind)
    for (let i = 0; i < hops.length; i++) {
      const hop = hops[i]
      if (hop.kind !== 'cable') continue
      const hubId = hop.toPort.deviceId
      if (lab.devices[hubId]?.kind !== 'hub') continue
      const nextHop = hops[i + 1]
      const nextCable = nextHop?.kind === 'cable' ? nextHop.cable : null
      const arriveDelay = baseDelay + (i + 1) * stepDur
      for (const cable of this.cables) {
        if (cable.body.isConsole || cable === hop.cable || cable === nextCable) continue
        const [p0, p1] = cable.ports
        if (!p0 || !p1) continue
        const endIdx: 0 | 1 | null = p0.deviceId === hubId ? 0 : p1.deviceId === hubId ? 1 : null
        if (endIdx === null) continue
        const lp0 = portById.get(p0.id)
        const lp1 = portById.get(p1.id)
        if (!lp0 || !lp1 || !isPortLinkUp(lab, lp0) || !isPortLinkUp(lab, lp1)) continue
        const floodHop: PulseHop = endIdx === 0
          ? { kind: 'cable', cable, reverse: false, fromPort: p0, toPort: p1 }
          : { kind: 'cable', cable, reverse: true, fromPort: p1, toPort: p0 }
        this.pulses.spawn([floodHop], kind, { delay: arriveDelay })
      }
    }
  }

  private handleTraffic(e: TrafficEvent) {
    const { lab } = this.session
    let toDeviceId = e.toDeviceId ?? (e.targetIp ? this.findDeviceByIp(e.targetIp) : null)
    if (!toDeviceId && e.targetIp) {
      const gwIp = lab.hosts[e.fromDeviceId]?.gateway ?? lab.wireless.wlcs[e.fromDeviceId]?.mgmtGateway
      const gwDev = gwIp ? this.findDeviceByIp(gwIp) : null
      toDeviceId = gwDev ?? Object.entries(lab.devices).find(([, d]) => d.kind === 'router')?.[0] ?? null
    }
    const hops = this.tracePulseHops(e.fromDeviceId, toDeviceId)
    if (hops.length === 0) return
    const returnKind = 'icmp-rep'
    const baseDelay = e.delay ?? 0
    const roundTrip = Boolean(e.roundTrip && toDeviceId !== null)
    this.pulses.spawn(hops, e.kind, {
      delay: baseDelay,
      roundTrip,
      returnKind,
    })
    this.spawnHubFloods(hops, e.kind, baseDelay)
    if (roundTrip) {
      const returnHops: PulseHop[] = [...hops].reverse().map((h) =>
        h.kind === 'cable'
          ? { kind: 'cable', cable: h.cable, reverse: !h.reverse, fromPort: h.toPort, toPort: h.fromPort }
          : { kind: 'air', fromPos: h.toPos.clone(), toPos: h.fromPos.clone() },
      )
      const returnDelay = baseDelay + hops.length * pulseHopDuration(e.kind) + 0.04
      this.spawnHubFloods(returnHops, returnKind, returnDelay)
    }
    this.invalidate()
  }

  private networkChanged = () => {
    const { lab } = this.session
    for (const p of lab.ports) {
      const view = this.port(p.id)
      if (!view) continue
      const [color, emissive, intensity] = LEDS[ledState(lab, p)]
      setPortLed(view, color, emissive, intensity)
    }

    const net = lab.network
    for (const dev of Object.values(lab.devices)) {
      if (dev.kind !== 'hub') continue
      const activeLinks = lab.ports.filter((p) => p.deviceId === dev.id && p.portType === 'ethernet' && isPortLinkUp(lab, p)).length
      const [hc, he, hi] = activeLinks >= 2 ? LEDS.up : activeLinks === 1 ? LEDS.pending : LEDS.off
      this.hw.setStatusLed(dev.id, hc, he, hi)
    }
    for (const wlcId of Object.keys(lab.wireless.wlcs)) {
      const hasAp = Object.values(net.apJoinedWlcId).includes(wlcId)
      const [wc, we, wi] = hasAp ? LEDS.up : net.wlcConnectedIds[wlcId] ? LEDS.console : LEDS.pending
      this.hw.setStatusLed(wlcId, wc, we, wi)
    }
    for (const [apId, ap] of Object.entries(lab.wireless.aps)) {
      const joined = net.apJoinedWlcId[apId] !== null
      const hasClient = Object.keys(lab.wireless.laptops).some((lid) => activeLaptopAssociation(lab, lid)?.apId === apId)
      const [ac, ae, ai] = !net.apConnectedIds[apId]
        ? LEDS.off
        : !joined
          ? LEDS.pending
          : !ap.radioEnabled
            ? LEDS.down
            : hasClient
              ? LEDS.console
              : LEDS.up
      this.hw.setStatusLed(apId, ac, ae, ai)
    }
    const associations: { laptopId: string; apId: string }[] = []
    for (const [lapId, lapState] of Object.entries(lab.wireless.laptops)) {
      const assoc = activeLaptopAssociation(lab, lapId)
      if (assoc) associations.push({ laptopId: lapId, apId: assoc.apId })
      const [lc, le, li] = !lapState.radioOn ? LEDS.off : assoc ? LEDS.up : LEDS.pending
      this.hw.setStatusLed(lapId, lc, le, li)
    }
    this.hw.syncWifiLinks(associations)

    if (this.initialized) {
      for (const [apId, wlcId] of Object.entries(net.apJoinedWlcId)) {
        if (wlcId && this.prevApJoined.get(apId) !== wlcId) {
          for (let i = 0; i < 2; i++) {
            this.handleTraffic({ kind: 'capwap', fromDeviceId: apId, toDeviceId: wlcId, roundTrip: true, delay: i * 0.24 })
          }
        }
      }
    }

    this.prevApJoined.clear()
    for (const [apId, wlcId] of Object.entries(net.apJoinedWlcId)) this.prevApJoined.set(apId, wlcId)

    const anyWifiConnected = associations.length > 0
    useUi.setState((s) => ({ wifiConnected: anyWifiConnected, wifiRev: s.wifiRev + 1 }))
    for (const s of this.screens.values()) s.dirty = true
    this.terminalChanged()
    this.scheduleSave()
  }

  private terminalChanged = () => {
    useUi.setState((s) => ({ terminalRev: s.terminalRev + 1 }))
    this.markScreensByKind('pc')
    this.invalidate()
  }

  private laptopScreenChanged = () => {
    useUi.setState((s) => ({ terminalRev: s.terminalRev + 1 }))
    this.markScreensByKind('laptop')
    this.invalidate()
  }

  // ------------------------------------------------------------------- saving

  private scheduleSave() {
    this.cancelSave()
    this.saveTimer = window.setTimeout(this.flushSave, 800)
  }

  private cancelSave() {
    clearTimeout(this.saveTimer)
    this.saveTimer = 0
  }

  private flushSave = () => {
    if (!this.saveTimer) return
    this.cancelSave()
    const layout: DeviceLayout = {}
    const devices: SavedExtraDevice[] = []
    const extraDevices: SavedExtraDevice[] = []
    for (const id of this.hw.getDeviceIds()) {
      layout[id] = this.hw.getDevicePose(id)
      const inst = this.session.lab.devices[id]
      if (!inst) continue
      const entry: SavedExtraDevice = { id: inst.id, kind: inst.kind, index: inst.index }
      devices.push(entry)
      if (inst.index >= 2) extraDevices.push(entry)
    }
    saveLab({
      configs: this.session.lab.configs,
      wireless: this.session.lab.wireless,
      layout,
      devices,
      extraDevices,
      hostIp: Object.fromEntries(
        Object.values(this.session.lab.hosts).map((h) => [h.id, { ipMode: h.ipMode, staticConfig: h.staticConfig }]),
      ),
      cables: this.cables.map((c): SavedCable => ({
        color: c.color,
        length: c.lengthKey,
        ends: [c.ports[0]?.id ?? null, c.ports[1]?.id ?? null],
        pos: Array.from(c.body.pos, (n) => Math.round(n * 1e4) / 1e4),
      })),
    })
  }

  private restore(): boolean {
    const saved = loadLab()
    if (!saved) return false

    if (Array.isArray(saved.devices)) {
      const savedIds = new Set(saved.devices.map((d) => d.id))
      for (const id of this.hw.getDeviceIds()) {
        if (savedIds.has(id)) continue
        this.hw.removeDevice(id)
        this.disposeScreenSurface(id)
        removeHostSessions(id)
        removeLabDevice(this.session.lab, id)
      }
      for (const d of saved.devices) {
        if (this.session.lab.devices[d.id]) continue
        const { instance, ports } = addLabDevice(this.session.lab, d.kind, d.index)
        const pose = saved.layout?.[instance.id] ?? DEFAULT_LAYOUT[d.kind]
        const screenMat = (d.kind === 'pc' || d.kind === 'laptop')
          ? this.createScreenSurface(instance.id, d.kind)
          : undefined
        this.hw.addDevice(instance, ports, pose, screenMat)
        if (d.kind === 'pc' || d.kind === 'laptop') getHostSessions(instance.id)
      }
      this.world.colliders.length = 0
      this.world.colliders.push(...this.hw.colliders)
    } else if (saved.extraDevices?.length) {
      for (const extra of saved.extraDevices) {
        const { instance, ports } = addLabDevice(this.session.lab, extra.kind, extra.index)
        const pose = saved.layout?.[instance.id] ?? { x: 0, z: 2, rotY: 0 }
        this.hw.addDevice(instance, ports, pose)
        if (extra.kind === 'pc' || extra.kind === 'laptop') getHostSessions(instance.id)
      }
      this.world.colliders.length = 0
      this.world.colliders.push(...this.hw.colliders)
    }

    for (const [id, cfg] of Object.entries(saved.configs)) {
      if (this.session.lab.devices[id]) this.session.lab.configs[id] = cfg
    }
    for (const [id, ipCfg] of Object.entries(saved.hostIp ?? {})) {
      if (!this.session.lab.hosts[id] || validateStaticSettings(ipCfg.staticConfig)) continue
      setHostStatic(this.session.lab, id, ipCfg.staticConfig)
      if (ipCfg.ipMode === 'dhcp') {
        // Start unaddressed; the lease is taken once the restored cables bring the link up.
        releaseHostLease(this.session.lab, id)
        const host = this.session.lab.hosts[id]
        host.ipMode = 'dhcp'
        host.dhcpReleased = false
      }
    }
    if (saved.wireless) {
      this.session.setWireless(saved.wireless)
      for (const id of Object.keys(this.session.lab.wireless.wlcs)) {
        if (!this.session.lab.devices[id]) delete this.session.lab.wireless.wlcs[id]
      }
      for (const id of Object.keys(this.session.lab.wireless.aps)) {
        if (!this.session.lab.devices[id]) delete this.session.lab.wireless.aps[id]
      }
      for (const id of Object.keys(this.session.lab.wireless.laptops)) {
        if (!this.session.lab.devices[id]) delete this.session.lab.wireless.laptops[id]
      }
    }
    if (saved.layout) {
      for (const dev of this.hw.getDeviceIds()) {
        const pose = saved.layout[dev]
        if (!pose) continue
        const kind = this.hw.getDeviceKind(dev)
        if (pose.rackSlot !== undefined && kind && isRackMountable(kind) && pose.rackSlot >= 0 && pose.rackSlot < RACK_SLOT_COUNT) {
          this.hw.setDevicePose(dev, this.rack.getSlotPose(pose.rackSlot, kind))
        } else {
          this.hw.setDevicePose(dev, this.resolveDevicePose(dev, pose.x, pose.z, pose.rotY))
        }
      }
      this.renderer.shadowMap.needsUpdate = true
    }
    for (const s of saved.cables.slice(0, MAX_CABLES)) {
      if (!Object.hasOwn(CABLE_COLORS, s.color)) continue
      const lengthKey: CableLengthKey = s.length === 'short' || s.length === 'long' ? s.length : 'default'
      const cable = this.spawn(s.color as CableColor, { x: -4, y: PLUG_RADIUS, z: 2.15 }, { x: 4, y: PLUG_RADIUS, z: 2.15 }, lengthKey)
      const pos = Array.isArray(s.pos) && s.pos.every(Number.isFinite) ? resampleNodes(s.pos, cable.body.n) : null
      if (pos) {
        cable.body.pos.set(pos)
        cable.body.prev.set(pos)
      }
      for (const end of [0, 1] as const) {
        const port = this.hw.ports.find((p) => p.id === s.ends?.[end])
        if (port && !port.occupied && port.type === cable.portType(end)) this.seat(cable, end, port)
      }
    }
    useUi.setState((s) => ({ devicesRev: s.devicesRev + 1 }))
    return true
  }

  // --------------------------------------------------------------- frame loop

  /** Requests a frame. Nothing is drawn while the bench is at rest. */
  invalidate = () => {
    if (!this.frame) this.frame = requestAnimationFrame(this.tick)
  }

  private tick = (now: number) => {
    this.frame = 0
    const gap = this.lastTime ? (now - this.lastTime) / 1000 : 0
    const dt = this.lastTime ? Math.min(gap, 0.05) : 1 / 60
    this.adapt(gap)

    let active = false
    if (this.world.awake) {
      active = true
      const was = this.world.cables.map((b) => !b.asleep)
      this.accumulator += dt
      for (let i = 0; this.accumulator >= FIXED_DT && i < MAX_STEPS_PER_FRAME; i++) {
        this.world.step()
        this.accumulator -= FIXED_DT
      }
      this.cables.forEach((c, i) => {
        if (was[i] || !c.body.asleep) {
          c.update(this.drag?.kind === 'plug' && this.drag.cable === c ? this.drag.hover : null)
        }
      })
      this.renderer.shadowMap.needsUpdate = true
      if (!this.world.awake) this.scheduleSave()
    }

    if (this.glide) {
      this.advanceGlide(dt)
      active = true
    } else if (this.controls.enabled && this.controls.update(dt)) active = true

    if (
      this.pulses.update(
        dt,
        (c) => this.cables.includes(c) && Boolean(c.ports[0] && c.ports[1]),
        (p) => this.restorePortLed(p),
      )
    ) {
      active = true
    }

    for (const [hostId, surf] of this.screens) {
      if (!surf.dirty) continue
      surf.dirty = false
      if (surf.kind === 'pc') this.drawPcSurface(hostId, surf)
      else this.drawLaptopSurface(hostId, surf)
      surf.tex.needsUpdate = true
    }

    // The last frame before resting is always drawn at full resolution.
    if (!active && this.scale < 1) this.setScale(1)
    this.renderer.render(this.scene, this.camera)
    if (this.frames === 0) this.pulses.finishFirstRender()
    this.frames++

    this.lastTime = active ? now : 0
    if (active) this.invalidate()
    else this.slow = this.fast = 0
  }

  private adapt(gap: number) {
    if (!gap || gap > 0.25) return
    if (gap > 1 / 40) this.slow++
    else if (gap < 1 / 55) this.fast++
    if (this.slow > 24) {
      if (this.scale > 0.5) this.setScale(Math.max(0.5, this.scale - 0.15))
      this.slow = this.fast = 0
    } else if (this.slow + this.fast > 60) this.slow = this.fast = 0
  }

  private setScale(scale: number) {
    this.scale = scale
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * scale)
  }

  private resize = () => {
    this.width = Math.max(1, this.container.clientWidth)
    this.height = Math.max(1, this.container.clientHeight)
    this.camera.aspect = this.width / this.height
    this.camera.updateProjectionMatrix()
    this.setScale(this.scale)
    this.renderer.setSize(this.width, this.height)

    const ui = useUi.getState()
    if (ui.consoleOpen && this.hw.getScreenMesh(ui.focusDevice)) {
      const pose = this.screenPose(ui.focusDevice)
      if (this.glide) {
        this.glide.toPos.copy(pose.pos)
      } else {
        this.camera.position.copy(pose.pos)
        this.controls.syncFromLookAt(pose.target)
        this.camera.updateMatrixWorld()
        useUi.setState({ consoleRect: this.screenRect(ui.focusDevice) })
      }
    }
    // Resizing clears the canvas, so redraw in the same task to avoid a flash.
    this.renderer.render(this.scene, this.camera)
    this.invalidate()
  }

  private drawPcSurface(hostId: string, surf: ScreenSurface) {
    const ctx = surf.canvas.getContext('2d')!
    const { app } = useUi.getState()
    const pcTabs = [['terminal', 'Terminal'], ['cmd', 'CMD'], ['browser', 'Browser'], ['network', 'Network']] as const
    const connected = pcLinkUp(this.session.lab, hostId)

    if (app === 'desktop') {
      this.drawDesktopWallpaper(ctx, pcTabs, hostId, false, connected)
      return
    }
    if (app === 'network') {
      this.drawNetworkInfoPreview(ctx, pcTabs, hostId, false, connected)
      return
    }
    if (app === 'browser') {
      this.drawBrowserPreview(ctx, pcTabs, hostId, false, connected)
      return
    }
    const { cli, cmd } = getHostSessions(hostId)
    ctx.fillStyle = '#000000'
    ctx.fillRect(0, 0, 640, WIN_BODY_BOTTOM)
    this.drawWindowsTitleBar(ctx, app === 'cmd' ? 'Command Prompt — C:\\' : 'Terminal — Serial Console', true)
    ctx.font = '400 13px "JetBrains Mono Variable", "JetBrains Mono", monospace'
    ctx.fillStyle = '#e4e4e7'
    const screen = app === 'cmd' ? cmd : cli
    let y = WIN_TITLE_H + 22
    const rows: string[] = []
    for (const line of screen.lines.slice(-36)) {
      if (!line) rows.push('')
      for (let i = 0; i < line.length; i += 72) rows.push(line.slice(i, i + 72))
    }
    for (const row of rows.slice(-14)) {
      ctx.fillText(row, 14, y)
      y += 19
    }
    const { prompt } = screen
    ctx.fillText(prompt, 14, y)
    ctx.fillRect(14 + ctx.measureText(prompt).width, Math.min(y - 11, WIN_BODY_BOTTOM - 16), 8, 14)
    this.drawWindowsTaskbar(ctx, pcTabs, app, connected)
  }

  private drawLaptopSurface(hostId: string, surf: ScreenSurface) {
    const ctx = surf.canvas.getContext('2d')!
    const { laptopApp } = useUi.getState()
    const lapTabs = [
      ['wifi', 'Wi-Fi'],
      ['terminal', 'Terminal'],
      ['cmd', 'CMD'],
      ['browser', 'Browser'],
      ['network', 'Network'],
    ] as const
    const lapState = this.session.lab.wireless.laptops[hostId]
    const host = hostInfo(this.session.lab, hostId)
    const assoc = activeLaptopAssociation(this.session.lab, hostId)
    const connected = !!assoc

    if (laptopApp === 'desktop') {
      this.drawDesktopWallpaper(ctx, lapTabs, hostId, true, connected)
      return
    }
    if (laptopApp === 'network') {
      this.drawNetworkInfoPreview(ctx, lapTabs, hostId, true, connected)
      return
    }
    if (laptopApp === 'browser') {
      this.drawBrowserPreview(ctx, lapTabs, hostId, true, connected)
      return
    }

    if (laptopApp === 'cmd' || laptopApp === 'terminal') {
      const { cli, cmd } = getHostSessions(hostId)
      ctx.fillStyle = '#09090b'
      ctx.fillRect(0, 0, 640, WIN_BODY_BOTTOM)
      this.drawWindowsTitleBar(
        ctx,
        laptopApp === 'cmd' ? 'Command Prompt — C:\\' : 'Terminal — Serial Console',
        true,
      )
      ctx.font = '400 13px "JetBrains Mono Variable", "JetBrains Mono", monospace'
      const screen = laptopApp === 'cmd' ? cmd : cli
      ctx.fillStyle = '#e4e4e7'
      let y = WIN_TITLE_H + 22
      const rows: string[] = []
      for (const line of screen.lines.slice(-36)) {
        if (!line) rows.push('')
        for (let i = 0; i < line.length; i += 72) rows.push(line.slice(i, i + 72))
      }
      for (const row of rows.slice(-14)) {
        ctx.fillText(row, 14, y)
        y += 19
      }
      const { prompt } = screen
      ctx.fillText(prompt, 14, y)
      ctx.fillRect(14 + ctx.measureText(prompt).width, Math.min(y - 11, WIN_BODY_BOTTOM - 16), 8, 14)
      this.drawWindowsTaskbar(ctx, lapTabs, laptopApp, connected)
    } else {
      const networks = scanWifiNetworks(this.session.lab, hostId)
      const radioOn = lapState?.radioOn ?? true
      const sans = '"Inter Variable", "Inter", system-ui, sans-serif'
      const mono = '"JetBrains Mono Variable", "JetBrains Mono", monospace'

      ctx.fillStyle = '#f4f5f7'
      ctx.fillRect(0, 0, 640, WIN_BODY_BOTTOM)
      this.drawWindowsTitleBar(ctx, 'Settings — Wi-Fi', false)

      const card = (x: number, y: number, w: number, h: number) => {
        ctx.fillStyle = '#ffffff'
        ctx.strokeStyle = '#e2e8f0'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.roundRect(x, y, w, h, 12)
        ctx.fill()
        ctx.stroke()
      }

      card(20, 42, 600, 74)
      ctx.fillStyle = connected ? '#10b981' : radioOn ? '#0ea5e9' : '#cbd5e1'
      ctx.beginPath()
      ctx.roundRect(36, 59, 40, 40, 10)
      ctx.fill()
      ctx.fillStyle = '#0f172a'
      ctx.font = `600 17px ${sans}`
      ctx.fillText(`Wi-Fi · ${host.hostname}`, 90, 76)
      ctx.fillStyle = connected ? '#047857' : '#64748b'
      ctx.font = `500 13px ${sans}`
      ctx.fillText(
        connected ? `Connected · ${assoc.wlan.ssid}` : radioOn ? 'Not connected' : 'Wi-Fi is turned off',
        90,
        97,
      )
      ctx.fillStyle = radioOn ? '#0ea5e9' : '#cbd5e1'
      ctx.beginPath()
      ctx.roundRect(558, 67, 44, 24, 12)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(radioOn ? 590 : 570, 79, 9, 0, Math.PI * 2)
      ctx.fill()

      const rssi = lapState?.rssi ?? -42
      if (connected && assoc) {
        card(20, 132, 600, 128)
        ctx.fillStyle = '#0f172a'
        ctx.font = `600 15px ${sans}`
        ctx.fillText(assoc.wlan.ssid, 38, 160)
        ctx.fillStyle = '#64748b'
        ctx.font = `400 12px ${sans}`
        ctx.fillText(`${assoc.wlan.security} · ${assoc.wlan.band} · Channel ${assoc.wlan.channel} · ${rssiToPercent(rssi)}%`, 38, 180)
        ctx.strokeStyle = '#f1f5f9'
        ctx.beginPath()
        ctx.moveTo(20, 194)
        ctx.lineTo(620, 194)
        ctx.stroke()
        ctx.font = `500 13px ${mono}`
        ctx.fillStyle = '#334155'
        ctx.fillText(`IPv4: ${host.ip}`, 38, 220)
        ctx.fillText(`Mask: ${host.mask}`, 320, 220)
        ctx.fillText(`Gateway: ${host.gateway}`, 38, 244)
        ctx.fillText(`MAC: ${host.mac}`, 320, 244)
      } else {
        ctx.fillStyle = '#94a3b8'
        ctx.font = `600 11px ${sans}`
        ctx.fillText('NETWORKS', 26, 146)
        const first = networks[0]
        card(20, 156, 600, 74)
        ctx.fillStyle = '#0f172a'
        ctx.font = `600 15px ${sans}`
        ctx.fillText(first ? first.ssid : 'No networks in range', 38, 188)
        ctx.fillStyle = '#64748b'
        ctx.font = `400 12px ${sans}`
        ctx.fillText(
          first
            ? `${first.security} · ${first.band} · Ch ${first.channel} · ${first.signalPct}%`
            : 'Wire an AP and WLC to the Switch so AP joins via CAPWAP.',
          38,
          209,
        )
        if (first) {
          ctx.fillStyle = '#0ea5e9'
          ctx.beginPath()
          ctx.roundRect(522, 178, 80, 28, 7)
          ctx.fill()
          ctx.fillStyle = '#ffffff'
          ctx.font = `600 12px ${sans}`
          ctx.fillText('Connect', 538, 196)
        }
      }
      this.drawWindowsTaskbar(ctx, lapTabs, laptopApp, connected)
    }
  }

  private drawWindowsTitleBar(ctx: CanvasRenderingContext2D, title: string, dark: boolean) {
    const sans = '"Inter Variable", "Inter", system-ui, sans-serif'
    ctx.fillStyle = dark ? '#1c1e24' : '#eef2f8'
    ctx.fillRect(0, 0, 640, WIN_TITLE_H)
    ctx.fillStyle = dark ? '#f4f4f5' : '#1e293b'
    ctx.font = `500 11.5px ${sans}`
    ctx.fillText(title, 14, 17)
    ctx.fillStyle = dark ? '#a1a1aa' : '#64748b'
    ctx.font = `500 12px ${sans}`
    ctx.fillText('—   □   ×', 574, 17)
  }

  private drawWindowsTaskbar(
    ctx: CanvasRenderingContext2D,
    apps: readonly (readonly [string, string])[],
    active: string,
    connected: boolean,
  ) {
    const sans = '"Inter Variable", "Inter", system-ui, sans-serif'
    const y = WIN_BODY_BOTTOM
    ctx.fillStyle = '#0f172a'
    ctx.fillRect(0, y, 640, WIN_TASKBAR_H)
    ctx.fillStyle = 'rgba(255,255,255,0.12)'
    ctx.fillRect(0, y, 640, 1)

    // Start logo + centered app pills
    ctx.font = `500 11px ${sans}`
    const totalW = 30 + apps.reduce((acc, [, label]) => acc + ctx.measureText(label).width + 24, 0)
    let tx = (640 - totalW) / 2

    // 4-pane Start icon
    ctx.fillStyle = '#38bdf8'
    ctx.fillRect(tx + 4, y + 9, 7, 7)
    ctx.fillRect(tx + 13, y + 9, 7, 7)
    ctx.fillStyle = '#0284c7'
    ctx.fillRect(tx + 4, y + 18, 7, 7)
    ctx.fillStyle = '#60a5fa'
    ctx.fillRect(tx + 13, y + 18, 7, 7)
    tx += 30

    for (const [id, label] of apps) {
      const w = ctx.measureText(label).width + 20
      if (id === active) {
        ctx.fillStyle = 'rgba(255,255,255,0.14)'
        ctx.beginPath()
        ctx.roundRect(tx, y + 5, w, 24, 5)
        ctx.fill()
        ctx.fillStyle = '#38bdf8'
        ctx.beginPath()
        ctx.roundRect(tx + w * 0.28, y + 29, w * 0.44, 2.5, 1)
        ctx.fill()
      }
      ctx.fillStyle = id === active ? '#f8fafc' : '#94a3b8'
      ctx.fillText(label, tx + 10, y + 21)
      tx += w + 4
    }

    // System tray network indicator dot + clock
    ctx.fillStyle = connected ? '#34d399' : '#fbbf24'
    ctx.beginPath()
    ctx.arc(572, y + 17, 4, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#cbd5e1'
    ctx.font = `500 11px ${sans}`
    ctx.fillText('11:00', 586, y + 21)
  }

  private drawDesktopWallpaper(
    ctx: CanvasRenderingContext2D,
    apps: readonly (readonly [string, string])[],
    hostId: string,
    _isLaptop: boolean,
    connected: boolean,
  ) {
    const sans = '"Inter Variable", "Inter", system-ui, sans-serif'
    const grad = ctx.createLinearGradient(0, 0, 640, WIN_BODY_BOTTOM)
    grad.addColorStop(0, '#071329')
    grad.addColorStop(0.55, '#0f2d64')
    grad.addColorStop(1, '#091836')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 640, WIN_BODY_BOTTOM)

    const bloom = ctx.createRadialGradient(350, 170, 20, 350, 170, 210)
    bloom.addColorStop(0, 'rgba(56, 189, 248, 0.52)')
    bloom.addColorStop(0.5, 'rgba(37, 99, 235, 0.25)')
    bloom.addColorStop(1, 'rgba(15, 23, 42, 0)')
    ctx.fillStyle = bloom
    ctx.fillRect(0, 0, 640, WIN_BODY_BOTTOM)

    // Desktop shortcut tiles on left column
    apps.forEach(([, label], idx) => {
      const sy = 20 + idx * 62
      ctx.fillStyle = 'rgba(255,255,255,0.14)'
      ctx.beginPath()
      ctx.roundRect(24, sy, 34, 34, 7)
      ctx.fill()
      ctx.fillStyle = '#38bdf8'
      ctx.beginPath()
      ctx.roundRect(30, sy + 6, 22, 22, 4)
      ctx.fill()
      ctx.fillStyle = '#f8fafc'
      ctx.font = `500 11px ${sans}`
      ctx.fillText(label, 18, sy + 49)
    })

    const host = hostInfo(this.session.lab, hostId)
    ctx.fillStyle = 'rgba(248,250,252,0.55)'
    ctx.font = `500 12px ${sans}`
    ctx.fillText(`${host.hostname} · ${host.ip}`, 470, 32)
    this.drawWindowsTaskbar(ctx, apps, 'desktop', connected)
  }

  private drawNetworkInfoPreview(
    ctx: CanvasRenderingContext2D,
    apps: readonly (readonly [string, string])[],
    hostId: string,
    isLaptop: boolean,
    connected: boolean,
  ) {
    const sans = '"Inter Variable", "Inter", system-ui, sans-serif'
    const mono = '"JetBrains Mono Variable", "JetBrains Mono", monospace'
    const host = hostInfo(this.session.lab, hostId)
    ctx.fillStyle = '#f4f5f7'
    ctx.fillRect(0, 0, 640, WIN_BODY_BOTTOM)
    this.drawWindowsTitleBar(ctx, 'Settings — Network & Internet', false)

    ctx.fillStyle = '#ffffff'
    ctx.strokeStyle = '#e2e8f0'
    ctx.beginPath()
    ctx.roundRect(24, 46, 592, 74, 10)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = '#0f766e'
    ctx.beginPath()
    ctx.roundRect(40, 63, 40, 40, 9)
    ctx.fill()
    ctx.fillStyle = '#0f172a'
    ctx.font = `600 16px ${sans}`
    ctx.fillText(`${host.hostname} · ${isLaptop ? 'Laptop' : 'Workstation'}`, 94, 80)
    ctx.fillStyle = connected ? '#047857' : '#64748b'
    ctx.font = `500 12.5px ${sans}`
    ctx.fillText(connected ? 'Connected' : 'Disconnected', 94, 100)

    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.roundRect(24, 136, 592, 126, 10)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#0f172a'
    ctx.font = `600 14px ${sans}`
    ctx.fillText('IPv4 Configuration', 42, 164)
    ctx.fillStyle = '#334155'
    ctx.font = `500 13px ${mono}`
    ctx.fillText(`IPv4: ${host.ip}`, 42, 198)
    ctx.fillText(`Mask: ${host.mask}`, 320, 198)
    ctx.fillText(`Gateway: ${host.gateway}`, 42, 226)
    ctx.fillText(`MAC: ${host.mac}`, 320, 226)

    this.drawWindowsTaskbar(ctx, apps, 'network', connected)
  }

  private drawBrowserPreview(
    ctx: CanvasRenderingContext2D,
    tabs: readonly (readonly [string, string])[],
    hostId: string,
    _isLaptop: boolean,
    connected: boolean,
  ) {
    const sans = '"Inter Variable", "Inter", system-ui, sans-serif'
    const mono = '"JetBrains Mono Variable", "JetBrains Mono", monospace'
    const wlcEntry = Object.entries(this.session.lab.wireless.wlcs)[0]
    const host = hostInfo(this.session.lab, hostId)

    ctx.fillStyle = '#f8fafc'
    ctx.fillRect(0, 0, 640, WIN_BODY_BOTTOM)
    this.drawWindowsTitleBar(ctx, 'Edge Browser — WLC Management', false)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, WIN_TITLE_H, 640, 34)
    ctx.strokeStyle = '#e2e8f0'
    ctx.beginPath()
    ctx.moveTo(0, WIN_TITLE_H + 34)
    ctx.lineTo(640, WIN_TITLE_H + 34)
    ctx.stroke()
    ctx.fillStyle = '#f1f5f9'
    ctx.beginPath()
    ctx.roundRect(16, WIN_TITLE_H + 6, 480, 22, 6)
    ctx.fill()
    ctx.font = `400 12px ${mono}`
    ctx.fillStyle = '#334155'

    if (!wlcEntry) {
      ctx.fillText('https://192.168.1.5', 26, WIN_TITLE_H + 21)
      ctx.fillStyle = '#0f172a'
      ctx.font = `600 18px ${sans}`
      ctx.fillText('No WLC on workbench', 44, 146)
      ctx.fillStyle = '#64748b'
      ctx.font = `400 13px ${sans}`
      ctx.fillText('Add a Wireless Controller from the Cabinet to open WLC UI.', 44, 174)
      this.drawWindowsTaskbar(ctx, tabs, 'browser', connected)
      return
    }

    const [wlcId, wlc] = wlcEntry
    const reachable = canReachWlc(this.session.lab, hostId, wlc.mgmtIp)
    const apJoined = Object.values(this.session.lab.network.apJoinedWlcId).includes(wlcId)

    ctx.fillText(`https://${wlc.mgmtIp}`, 26, WIN_TITLE_H + 21)

    if (!reachable) {
      ctx.fillStyle = '#0f172a'
      ctx.font = `600 18px ${sans}`
      ctx.fillText("This site can't be reached", 44, 146)
      ctx.fillStyle = '#64748b'
      ctx.font = `400 13px ${sans}`
      ctx.fillText(`${wlc.mgmtIp} is unreachable from ${host.hostname}.`, 44, 174)
      this.drawWindowsTaskbar(ctx, tabs, 'browser', connected)
      return
    }
    ctx.fillStyle = '#0284c7'
    ctx.fillRect(0, WIN_TITLE_H + 34, 640, 44)
    ctx.fillStyle = '#ffffff'
    ctx.font = `600 15px ${sans}`
    ctx.fillText(`Cisco ${wlc.hostname} · Wireless LAN Controller`, 22, WIN_TITLE_H + 61)
    ctx.fillStyle = '#ffffff'
    ctx.strokeStyle = '#e2e8f0'
    ctx.beginPath()
    ctx.roundRect(22, 122, 596, 120, 10)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#0f172a'
    ctx.font = `600 14px ${sans}`
    ctx.fillText(`WLANs (${wlc.wlans.length}) · ${apJoined ? 'AP Joined (CAPWAP)' : 'No AP Joined'}`, 38, 152)
    ctx.font = `400 12px ${mono}`
    ctx.fillStyle = '#475569'
    wlc.wlans.slice(0, 3).forEach((w, i) => {
      ctx.fillText(`#${w.id}  ${w.ssid}  [${w.security}]  VLAN ${w.vlan}  ${w.enabled ? 'Enabled' : 'Disabled'}`, 38, 180 + i * 20)
    })
    this.drawWindowsTaskbar(ctx, tabs, 'browser', connected)
  }

  // ------------------------------------------------------------------- camera

  private rackPose() {
    const view = this.rack.frontView
    const target = view.target.clone()
    const halfV = Math.tan(MathUtils.degToRad(this.camera.fov) / 2)
    const halfH = halfV * Math.max(0.45, this.width / this.height)
    const dist = Math.max(view.width / 0.50 / (2 * halfH), view.height / 0.72 / (2 * halfV), 14.0)
    const pos = target.clone().addScaledVector(view.normal, dist)
    pos.y += 0.3
    return { target, pos }
  }

  private cabinetPose() {
    const view = this.cabinet.frontView
    const target = view.target.clone()
    const halfV = Math.tan(MathUtils.degToRad(this.camera.fov) / 2)
    const halfH = halfV * Math.max(0.45, this.width / this.height)
    const dist = Math.max(view.width / 0.74 / (2 * halfH), view.height / 0.76 / (2 * halfV), 21.5)
    const pos = target.clone().addScaledVector(view.normal, dist)
    pos.y += 1.6
    return { target, pos }
  }

  private panelPose(dev: PortFocusDevice) {
    const panel = this.hw.getPanelView(dev)!
    const kind = this.hw.getDeviceKind(dev)
    const target = panel.target.clone()
    const halfV = Math.tan(MathUtils.degToRad(this.camera.fov) / 2)
    const halfH = halfV * Math.max(0.45, this.width / this.height)
    const fill = this.width >= 1024 ? 0.68 : 0.84
    const minDist = kind === 'switch' || kind === 'router' || kind === 'hub' ? 3.8 : kind === 'ap' ? 3.2 : 3.0
    const dist = Math.max(panel.width / fill / (2 * halfH), panel.height / 0.42 / (2 * halfV), minDist)
    const pos = target.clone().addScaledVector(panel.normal, dist)
    pos.y += kind === 'switch' || kind === 'router' || kind === 'hub' ? 0.65 : kind === 'ap' ? 1.05 : 0.6
    return { target, pos }
  }

  private facePose(dev: string, side: 'front' | 'rear') {
    const face = this.hw.getFaceView(dev, side)!
    const target = face.target.clone()
    const halfV = Math.tan(MathUtils.degToRad(this.camera.fov) / 2)
    const halfH = halfV * Math.max(0.45, this.width / this.height)
    const fill = this.width >= 1024 ? 0.62 : 0.8
    const dist = Math.max(face.width / fill / (2 * halfH), face.height / 0.42 / (2 * halfV), 3.6)
    const pos = target.clone().addScaledVector(face.normal, dist)
    pos.y += 0.85
    return { target, pos }
  }

  private screenPose(dev: FocusDevice) {
    const mesh = this.hw.getScreenMesh(dev)!
    const kind = this.hw.getDeviceKind(dev)
    mesh.updateWorldMatrix(true, false)
    const isLaptop = kind === 'laptop'
    const bodyW = isLaptop ? 3.50 : 5.76
    const bodyH = isLaptop ? 2.30 : 3.44
    const target = mesh.getWorldPosition(new Vector3())
    const quat = mesh.getWorldQuaternion(this.q)
    const normal = new Vector3(0, 0, 1).applyQuaternion(quat)
    const halfV = Math.tan(MathUtils.degToRad(this.camera.fov) / 2)
    const halfH = halfV * Math.max(0.45, this.width / this.height)
    const w = this.width
    const fill = w >= 1400 ? 0.5 : w >= 1024 ? 0.58 : w >= 768 ? 0.68 : 0.84
    const dist = Math.max(bodyW / fill / (2 * halfH), bodyH / 0.72 / (2 * halfV), isLaptop ? 2.8 : 4.2)
    return { target, pos: target.clone().addScaledVector(normal, dist) }
  }

  /** Screen rectangle covered by the focused 3D screen. */
  private screenRect(dev: FocusDevice) {
    const mesh = this.hw.getScreenMesh(dev)!
    const isLaptop = this.hw.getDeviceKind(dev) === 'laptop'
    mesh.updateWorldMatrix(true, false)
    const halfW = isLaptop ? 1.61 : 2.68
    const halfH = isLaptop ? 0.985 : 1.54
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    this.camera.updateMatrixWorld()
    for (const sx of [-halfW, halfW]) {
      for (const sy of [-halfH, halfH]) {
        const p = this.v.set(sx, sy, 0).applyMatrix4(mesh.matrixWorld).project(this.camera)
        const x = (p.x * 0.5 + 0.5) * this.width
        const y = (-p.y * 0.5 + 0.5) * this.height
        x0 = Math.min(x0, x)
        x1 = Math.max(x1, x)
        y0 = Math.min(y0, y)
        y1 = Math.max(y1, y)
      }
    }
    const width = Math.max(280, x1 - x0)
    const height = Math.max(200, y1 - y0)
    return {
      width, height,
      left: MathUtils.clamp(x0, 8, Math.max(8, this.width - width - 8)),
      top: MathUtils.clamp(y0, 8, Math.max(8, this.height - height - 8)),
      fontSize: MathUtils.clamp(width / 58, 9.5, 13),
    }
  }

  private startGlide(toPos: Vector3, toTarget: Vector3, done: () => void) {
    this.controls.enabled = false
    this.glide = {
      t: 0, toPos: toPos.clone(), toTarget: toTarget.clone(),
      fromPos: this.camera.position.clone(), fromTarget: this.controls.target.clone(), done,
    }
    this.invalidate()
  }

  private advanceGlide(dt: number) {
    const g = this.glide!
    g.t = Math.min(1, g.t + dt / GLIDE_SECONDS)
    const e = g.t < 0.5 ? 4 * g.t ** 3 : 1 - (-2 * g.t + 2) ** 3 / 2
    this.camera.position.lerpVectors(g.fromPos, g.toPos, e)
    this.controls.target.lerpVectors(g.fromTarget, g.toTarget, e)
    this.camera.lookAt(this.controls.target)
    if (g.t >= 1) {
      this.glide = null
      this.controls.syncFromLookAt(g.toTarget)
      g.done()
    }
  }

  // ------------------------------------------------------------------ pointer

  private aim(e: { clientX: number; clientY: number }) {
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(this.ndc, this.camera)
  }

  /** Nearest plug under the pointer (generous sphere around each connector). */
  private pickPlug(): { cable: CableView; end: 0 | 1 } | null {
    const { ray } = this.raycaster
    let best: { cable: CableView; end: 0 | 1 } | null = null
    let bestSq = Infinity
    for (const cable of this.cables) {
      for (const end of [0, 1] as const) {
        const plug = cable.plugs[end]
        this.sphere.center.set(0, 0, 0.14).applyQuaternion(plug.quaternion).add(plug.position)
        if (!ray.intersectSphere(this.sphere, this.v)) continue
        const sq = this.v.distanceToSquared(ray.origin)
        if (sq < bestSq) {
          bestSq = sq
          best = { cable, end }
        }
      }
    }
    return best
  }

  /** Nearest invisible grab handle along any cable's interior nodes. */
  private pickWire(): { cable: CableView; node: number } | null {
    const { ray } = this.raycaster
    let best: { cable: CableView; node: number } | null = null
    let bestSq = Infinity
    for (const cable of this.cables) {
      const { pos } = cable.body
      for (let node = 2; node <= cable.body.n - 3; node++) {
        this.wireSphere.center.fromArray(pos, node * 3)
        if (!ray.intersectSphere(this.wireSphere, this.v)) continue
        const sq = this.v.distanceToSquared(ray.origin)
        if (sq < bestSq) {
          bestSq = sq
          best = { cable, node }
        }
      }
    }
    return best
  }

  private pickDevice(): { id: string; kind: DeviceKind } | null {
    let best: { id: string; kind: DeviceKind } | null = null
    let bestDist = Infinity
    for (const g of this.hw.getHitGroups()) {
      const hit = this.raycaster.intersectObjects(g.targets, false)[0]
      if (hit && hit.distance < bestDist) {
        bestDist = hit.distance
        best = { id: g.id, kind: g.kind }
      }
    }
    return best
  }

  private pickCabinetBay(): DeviceKind | null {
    let best: DeviceKind | null = null
    let bestDist = Infinity
    for (const bay of Object.values(this.cabinet.bays)) {
      if (!bay.group.visible) continue
      const hit = this.raycaster.intersectObjects(bay.hitTargets, false)[0]
      if (hit && hit.distance < bestDist) {
        bestDist = hit.distance
        best = bay.kind
      }
    }
    return best
  }

  private pickCabinetFrame(): boolean {
    return this.raycaster.intersectObjects(this.cabinet.frameTargets, false).length > 0
  }

  private pickRackSlot(ignoreDeviceId?: string): number | null {
    const occupied = this.getRackSlotMap()
    let best: number | null = null
    let bestDist = Infinity
    for (const s of this.rack.slots) {
      if (s.slot in occupied && occupied[s.slot] !== ignoreDeviceId) continue
      const hit = this.raycaster.intersectObjects(s.hitTargets, false)[0]
      if (hit && hit.distance < bestDist) {
        bestDist = hit.distance
        best = s.slot
      }
    }
    return best
  }

  private pickRackFrame(): boolean {
    return this.raycaster.intersectObjects(this.rack.frameTargets, false).length > 0
  }

  private highlight(type: string | null, hover: PortView | null = null) {
    for (const p of this.hw.ports) {
      const on = p.type === type && !p.occupied
      p.ring.visible = on
      p.ring.material.opacity = p === hover ? 0.98 : 0.42
      p.ring.scale.setScalar(p === hover ? 1.32 : 1)
    }
    this.invalidate()
  }

  private snapPort(e: PointerEvent, d: Extract<Drag, { kind: 'plug' }>): PortView | null {
    const rect = this.renderer.domElement.getBoundingClientRect()
    const radius = d.touch ? SNAP_TOUCH : SNAP_MOUSE
    const type = d.cable.portType(d.end)
    const other = d.cable.ports[d.end === 0 ? 1 : 0]
    let best: PortView | null = null
    let bestScore = Infinity
    for (const p of this.hw.ports) {
      if (p.occupied || p.type !== type) continue
      if (other && p.worldPos.distanceTo(other.worldPos) > d.cable.body.maxReach) continue
      const s = this.v.copy(p.worldPos).project(this.camera)
      if (s.z < -1 || s.z > 1) continue
      const px = Math.hypot(
        e.clientX - rect.left - (s.x * 0.5 + 0.5) * rect.width,
        e.clientY - rect.top - (-s.y * 0.5 + 0.5) * rect.height,
      )
      const score = px + s.z * 2
      if (px <= radius && score < bestScore) {
        bestScore = score
        best = p
      }
    }
    return best
  }

  private freeDrag(e: PointerEvent) {
    this.aim(e)
    const { ray } = this.raycaster
    const hit = this.v
    const halfW = DESK_WIDTH / 2
    const halfD = DESK_DEPTH / 2
    const inRack = useUi.getState().rackOpen
    const onDesk =
      !inRack && ray.direction.y < -0.14 && ray.intersectPlane(this.deskPlane, hit) && Math.abs(hit.x) <= halfW && Math.abs(hit.z) <= halfD + 0.6
    if (!onDesk && !ray.intersectPlane(this.dragPlane, hit)) return
    const { drag } = this.world
    drag.x = MathUtils.clamp(hit.x, -26.5, halfW - 0.6)
    drag.y = MathUtils.clamp(hit.y, PLUG_RADIUS + 0.08, onDesk ? Infinity : 8.2)
    drag.z = MathUtils.clamp(hit.z, -(halfD - 0.6), halfD - 0.7)
  }

  private bindPointer() {
    const dom = this.renderer.domElement
    dom.style.touchAction = 'none'
    dom.addEventListener('pointerdown', this.onDown, { capture: true })
    dom.addEventListener('pointermove', this.onMove)
    window.addEventListener('pointerup', this.onUp)
    window.addEventListener('pointercancel', this.onUp)
    window.addEventListener('blur', this.onWindowBlur)
    dom.addEventListener('contextmenu', this.onContextMenu)
  }

  private onWindowBlur = () => {
    const dom = this.renderer.domElement
    this.controls.cancelDrag()
    if (this.drag) this.cancelDrag()
    this.clearLongPress()
    this.rightPress = null
    this.bgPress = null
    this.rackPress = null
    this.touchEmptyPress = null
    this.twoFingerTouch = null
    this.touches.clear()
    if (this.devicePress) {
      try { dom.releasePointerCapture(this.devicePress.pointerId) } catch { /* already released */ }
      this.devicePress = null
      this.setRackPreview(null)
    }
    if (this.cabinetPress) {
      try { dom.releasePointerCapture(this.cabinetPress.pointerId) } catch { /* already released */ }
      this.cabinetPress = null
    }
    this.controls.enabled = true
    dom.style.cursor = 'default'
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const press = this.devicePress
    if (!press?.dragging) return
    const key = e.key.toLowerCase()
    if (key === 'r') {
      const cur = this.hw.getDevicePose(press.dev)
      const delta = e.shiftKey ? Math.PI / 12 : -Math.PI / 12
      this.moveDevice(press.dev, cur.x, cur.z, cur.rotY + delta)
      e.preventDefault()
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      const inst = this.session.lab.devices[press.dev]
      if (inst) {
        this.devicePress = null
        this.controls.enabled = true
        this.renderer.domElement.style.cursor = 'default'
        try { this.renderer.domElement.releasePointerCapture(press.pointerId) } catch { /* already released */ }
        this.setRackPreview(null)
        this.removeDevice(press.dev)
        e.preventDefault()
      }
    }
  }

  private touchGesture(): { midX: number; midY: number; span: number } | null {
    if (this.touches.size < 2) return null
    const it = this.touches.values()
    const a = it.next().value!
    const b = it.next().value!
    return { midX: (a.x + b.x) / 2, midY: (a.y + b.y) / 2, span: Math.hypot(a.x - b.x, a.y - b.y) }
  }

  private clearLongPress() {
    if (!this.longPress) return
    window.clearTimeout(this.longPress.timer)
    this.longPress = null
  }

  private startLongPress(pointerId: number, x: number, y: number, onTrigger: () => void) {
    this.clearLongPress()
    const timer = window.setTimeout(() => {
      if (this.longPress?.pointerId !== pointerId || this.touches.size !== 1) return
      this.longPress = null
      onTrigger()
    }, 450)
    this.longPress = { timer, pointerId, x, y }
  }

  private cancelSingleTouchForTwoFingerLook() {
    const dom = this.renderer.domElement
    this.clearLongPress()
    this.touchEmptyPress = null
    this.controls.cancelDrag()
    if (this.drag?.touch) this.cancelDrag()
    if (this.devicePress) {
      try { dom.releasePointerCapture(this.devicePress.pointerId) } catch { /* already released */ }
      this.devicePress = null
      this.setRackPreview(null)
    }
    if (this.cabinetPress) {
      try { dom.releasePointerCapture(this.cabinetPress.pointerId) } catch { /* already released */ }
      this.cabinetPress = null
    }
    this.rackPress = null
    this.bgPress = null
    this.controls.enabled = true
    dom.style.cursor = 'default'
  }

  private onDown = (e: PointerEvent) => {
    unlockPacketAudio()
    if (e.pointerType === 'touch') {
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (this.touches.size === 2) {
        if (!this.glide && !useUi.getState().consoleOpen) {
          this.cancelSingleTouchForTwoFingerLook()
          this.twoFingerTouch = this.touchGesture()
        }
        return
      }
      if (this.touches.size > 2) return
    }
    if (e.button === 2 && e.pointerType === 'mouse') {
      const ui = useUi.getState()
      if (ui.placementKind) {
        useUi.setState({ placementKind: null })
        return
      }
      if (ui.pduMode) {
        useUi.setState({ pduMode: false, pduSource: null })
        return
      }
      this.rightPress = { x: e.clientX, y: e.clientY }
      if (this.controls.enabled && !this.drag && !this.glide && !this.devicePress) {
        if (e.shiftKey) this.controls.beginPan(e, 6)
        else this.controls.beginOrbit(e, 6)
      }
      return
    }
    if (e.button === 1 && e.pointerType === 'mouse') {
      if (this.controls.enabled && !this.drag && !this.glide && !this.devicePress) {
        this.controls.beginPan(e, 2)
      }
      return
    }
    if (useUi.getState().contextMenu) useUi.setState({ contextMenu: null })
    if (this.drag || this.glide || this.devicePress) return
    if (useUi.getState().consoleOpen) {
      this.closeConsole()
      return
    }
    if (e.button !== 0 && e.pointerType === 'mouse') return
    this.aim(e)

    const downUi = useUi.getState()
    if (downUi.placementKind) {
      this.handlePlacementClick(downUi.placementKind, e)
      return
    }
    if (downUi.pduMode) {
      const dev = this.pickDevice()
      if (dev) this.handlePduClick(dev.id)
      return
    }

    const grab = this.pickPlug()
    if (grab) {
      const { cable, end } = grab
      const wasSeated = cable.ports[end] !== null
      this.unseat(cable, end)
      if (wasSeated) playCableUnplug()
      cable.body.dragEnd = end
      cable.body.wake()
      this.drag = { kind: 'plug', cable, end, hover: null, pointerId: e.pointerId, touch: e.pointerType === 'touch' }
      this.controls.enabled = false
      const tip = this.v.fromArray(cable.body.pos, end === 0 ? 0 : cable.body.last)
      Object.assign(this.world.drag, { x: tip.x, y: tip.y, z: tip.z })
      this.dragPlane.setFromNormalAndCoplanarPoint(this.camera.getWorldDirection(new Vector3()).negate(), tip)
      this.highlight(cable.portType(end))
      this.renderer.domElement.style.cursor = 'grabbing'
      try {
        this.renderer.domElement.setPointerCapture(e.pointerId)
      } catch { /* pointer already gone */ }
      if (e.pointerType === 'touch') {
        this.startLongPress(e.pointerId, e.clientX, e.clientY, () => {
          if (this.drag?.kind === 'wire' && this.drag.pointerId === e.pointerId) {
            this.cancelDrag()
            useUi.setState({ contextMenu: { kind: 'cable', cableId: cable.id, x: e.clientX, y: e.clientY } })
          }
        })
      }
      return
    }
    const wire = this.pickWire()
    if (wire) {
      const { cable, node } = wire
      this.bgPress = null
      cable.body.dragNode = node
      cable.body.wake()
      this.drag = { kind: 'wire', cable, node, pointerId: e.pointerId, touch: e.pointerType === 'touch' }
      this.controls.enabled = false
      const pt = this.v.fromArray(cable.body.pos, node * 3)
      Object.assign(this.world.drag, { x: pt.x, y: pt.y, z: pt.z })
      this.dragPlane.setFromNormalAndCoplanarPoint(this.camera.getWorldDirection(new Vector3()).negate(), pt)
      this.renderer.domElement.style.cursor = 'grabbing'
      this.invalidate()
      try {
        this.renderer.domElement.setPointerCapture(e.pointerId)
      } catch { /* pointer already gone */ }
      if (e.pointerType === 'touch') {
        this.startLongPress(e.pointerId, e.clientX, e.clientY, () => {
          if (this.drag?.kind === 'wire' && this.drag.pointerId === e.pointerId) {
            this.cancelDrag()
            useUi.setState({ contextMenu: { kind: 'cable', cableId: cable.id, x: e.clientX, y: e.clientY } })
          }
        })
      }
      return
    }
    const dev = this.pickDevice()
    const ui = useUi.getState()
    const zoomed = ui.zoomedDevice !== null
    const inCab = ui.cabinetOpen
    const inRack = ui.rackOpen
    if (dev) {
      this.bgPress = null
      const pose = this.hw.getDevicePose(dev.id)
      const startRackSlot = typeof pose.rackSlot === 'number' ? pose.rackSlot : null
      const hit = this.raycaster.ray.intersectPlane(this.floorPlane, this.v)
      this.devicePress = {
        dev: dev.id,
        kind: dev.kind,
        x: e.clientX,
        y: e.clientY,
        time: performance.now(),
        pointerId: e.pointerId,
        dragging: false,
        offsetX: startRackSlot === null && hit ? pose.x - hit.x : 0,
        offsetZ: startRackSlot === null && hit ? pose.z - hit.z : 0,
        stickyRackSlot: startRackSlot,
      }
      if (!zoomed && !inCab && !inRack) {
        this.controls.enabled = false
        try {
          this.renderer.domElement.setPointerCapture(e.pointerId)
        } catch { /* pointer already gone */ }
      }
      if (e.pointerType === 'touch' && !inCab) {
        this.startLongPress(e.pointerId, e.clientX, e.clientY, () => {
          if (this.devicePress && this.devicePress.pointerId === e.pointerId && !this.devicePress.dragging) {
            const dom = this.renderer.domElement
            this.devicePress = null
            this.controls.enabled = true
            dom.style.cursor = 'default'
            try { dom.releasePointerCapture(e.pointerId) } catch { /* already released */ }
            useUi.setState({ contextMenu: { kind: 'device', deviceId: dev.id, x: e.clientX, y: e.clientY } })
          }
        })
      }
      return
    }
    const cabBay = this.pickCabinetBay()
    const onCabFrame = !cabBay && this.pickCabinetFrame()
    if (cabBay || onCabFrame) {
      this.bgPress = null
      this.cabinetPress = { kind: cabBay, x: e.clientX, y: e.clientY, time: performance.now(), pointerId: e.pointerId }
      if (cabBay) {
        this.controls.enabled = false
        try {
          this.renderer.domElement.setPointerCapture(e.pointerId)
        } catch { /* pointer already gone */ }
      }
    } else {
      const rackSlot = this.pickRackSlot()
      const onRackFrame = rackSlot === null && this.pickRackFrame()
      if (rackSlot !== null || onRackFrame) {
        this.bgPress = null
        this.rackPress = { slot: rackSlot, x: e.clientX, y: e.clientY, time: performance.now(), pointerId: e.pointerId }
      } else {
        if (zoomed || inCab || inRack) {
          this.bgPress = { x: e.clientX, y: e.clientY, time: performance.now(), pointerId: e.pointerId }
        } else if (e.pointerType === 'touch') {
          this.touchEmptyPress = { x: e.clientX, y: e.clientY, time: performance.now(), pointerId: e.pointerId }
        }
        if (this.controls.enabled) {
          const dz = zoomed || inCab || inRack ? 8 : 2
          if (e.pointerType === 'touch') this.controls.beginOrbit(e, dz)
          else this.controls.beginPan(e, dz)
        }
      }
    }
  }

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault()
    const rp = this.rightPress
    this.rightPress = null
    if (rp && Math.hypot(e.clientX - rp.x, e.clientY - rp.y) >= 6) return
    const ui = useUi.getState()
    if (ui.consoleOpen || ui.cabinetOpen || this.drag || this.glide || this.devicePress) return
    this.aim(e)
    const plug = this.pickPlug()
    const wire = plug ? null : this.pickWire()
    if (plug || wire) {
      useUi.setState({ contextMenu: { kind: 'cable', cableId: (plug ?? wire)!.cable.id, x: e.clientX, y: e.clientY } })
      return
    }
    const dev = this.pickDevice()
    if (!dev) {
      if (ui.contextMenu) useUi.setState({ contextMenu: null })
      return
    }
    useUi.setState({ contextMenu: { kind: 'device', deviceId: dev.id, x: e.clientX, y: e.clientY } })
  }

  private onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch' && this.touches.has(e.pointerId)) {
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (this.twoFingerTouch && this.touches.size >= 2) {
        const g = this.touchGesture()
        if (g) {
          const dx = g.midX - this.twoFingerTouch.midX
          const dy = g.midY - this.twoFingerTouch.midY
          const dSpan = g.span - this.twoFingerTouch.span
          this.twoFingerTouch = g
          if (!this.glide && !useUi.getState().consoleOpen) {
            this.controls.panBy(dx, dy)
            if (Math.abs(dSpan) > 0.5) this.controls.zoomBy(-dSpan * 1.4)
          }
        }
        return
      }
      if (this.longPress?.pointerId === e.pointerId && Math.hypot(e.clientX - this.longPress.x, e.clientY - this.longPress.y) >= 8) {
        this.clearLongPress()
      }
      if (this.touchEmptyPress?.pointerId === e.pointerId && Math.hypot(e.clientX - this.touchEmptyPress.x, e.clientY - this.touchEmptyPress.y) >= 8) {
        this.touchEmptyPress = null
      }
    }
    const d = this.drag
    if (d) {
      if (e.pointerId !== d.pointerId) return
      if (d.kind === 'wire') {
        if (d.touch && this.longPress?.pointerId === e.pointerId) return
        this.freeDrag(e)
        d.cable.body.wake()
        this.invalidate()
        return
      }
      const snap = this.snapPort(e, d)
      if (snap) {
        const off = d.cable.portType(d.end) === 'usb-console' ? 0.52 : 0.42
        const t = this.v.copy(snap.worldPos).addScaledVector(snap.worldNormal, off)
        Object.assign(this.world.drag, { x: t.x, y: t.y, z: t.z })
      } else this.freeDrag(e)
      if (snap !== d.hover) {
        d.hover = snap
        this.highlight(d.cable.portType(d.end), snap)
      }
      return
    }
    const cabPress = this.cabinetPress
    if (cabPress) {
      if (e.pointerId !== cabPress.pointerId) return
      if (cabPress.kind && !useUi.getState().cabinetOpen && Math.hypot(e.clientX - cabPress.x, e.clientY - cabPress.y) >= 8) {
        const spawnedId = this.spawnDevice(cabPress.kind, { clientX: e.clientX, clientY: e.clientY })
        this.cabinetPress = null
        if (spawnedId) {
          this.aim(e)
          const pose = this.hw.getDevicePose(spawnedId)
          const hit = this.raycaster.ray.intersectPlane(this.floorPlane, this.v)
          this.devicePress = {
            dev: spawnedId,
            kind: cabPress.kind,
            x: e.clientX,
            y: e.clientY,
            time: performance.now(),
            pointerId: e.pointerId,
            dragging: true,
            offsetX: hit ? pose.x - hit.x : 0,
            offsetZ: hit ? pose.z - hit.z : 0,
            stickyRackSlot: null,
          }
          this.renderer.domElement.style.cursor = 'grabbing'
        } else {
          this.controls.enabled = true
        }
      }
      return
    }
    const press = this.devicePress
    if (press) {
      if (e.pointerId !== press.pointerId) return
      if (useUi.getState().zoomedDevice !== null || useUi.getState().rackOpen) return
      if (!press.dragging && Math.hypot(e.clientX - press.x, e.clientY - press.y) >= 8) {
        press.dragging = true
        this.renderer.domElement.style.cursor = 'grabbing'
        if (!this.showedMoveTip) {
          this.showedMoveTip = true
          showToast('Moving device — press R to rotate')
        }
      }
      if (press.dragging) {
        this.aim(e)
        if (isRackMountable(press.kind)) {
          const hoverSlot = this.pickRackSlot(press.dev)
          if (hoverSlot !== null) {
            press.stickyRackSlot = hoverSlot
            this.setRackPreview(hoverSlot, press.kind, press.dev)
            this.invalidate()
            return
          }
          const hit = this.raycaster.ray.intersectPlane(this.floorPlane, this.v)
          const overDesk = hit !== null && Math.abs(hit.x) <= DESK_WIDTH / 2 && Math.abs(hit.z) <= DESK_DEPTH / 2
          const onRackFrame = this.pickRackFrame()
          const onCabinet = !overDesk && !onRackFrame && (this.pickCabinetBay() !== null || this.pickCabinetFrame())
          if (onRackFrame && press.stickyRackSlot === null) {
            press.stickyRackSlot = this.firstOpenRackSlot()
          }
          if (press.stickyRackSlot !== null && (!overDesk || onRackFrame) && !onCabinet) {
            this.setRackPreview(press.stickyRackSlot, press.kind, press.dev)
            this.invalidate()
            return
          }
          press.stickyRackSlot = null
          this.setRackPreview(null)
          if (hit) {
            const cur = this.hw.getDevicePose(press.dev)
            this.moveDevice(press.dev, hit.x + press.offsetX, hit.z + press.offsetZ, cur.rackSlot !== undefined ? 0 : cur.rotY)
          }
          return
        }
        const hit = this.raycaster.ray.intersectPlane(this.floorPlane, this.v)
        if (hit) this.moveDevice(press.dev, hit.x + press.offsetX, hit.z + press.offsetZ)
      }
      return
    }
    if (this.controls.moveDrag(e)) return
    if (e.pointerType === 'touch' || e.buttons || this.glide || useUi.getState().consoleOpen) return
    this.aim(e)
    const ui = useUi.getState()
    if (ui.placementKind) {
      this.updatePlacementGhost(ui.placementKind)
      return
    }
    if (ui.pduMode) {
      this.renderer.domElement.style.cursor = PDU_CURSOR
      return
    }
    const zoomed = ui.zoomedDevice
    const plug = this.pickPlug()
    const wire = plug ? null : this.pickWire()
    const hovered = plug || wire ? null : this.pickDevice()
    const cabBay = plug || wire || hovered ? null : this.pickCabinetBay()
    const onCabFrame = !cabBay && !plug && !wire && !hovered && this.pickCabinetFrame()
    const rackSlot = plug || wire || hovered || cabBay || onCabFrame ? null : this.pickRackSlot()
    const onRackFrame = rackSlot === null && !cabBay && !onCabFrame && !plug && !wire && !hovered && this.pickRackFrame()
    if (ui.hoveredCabinetKind !== cabBay) {
      this.cabinet.setHoverBay(cabBay)
      useUi.setState({ hoveredCabinetKind: cabBay })
      this.invalidate()
    }
    this.setRackPreview(ui.rackOpen ? rackSlot : null)
    if (ui.rackOpen) this.invalidate()
    this.renderer.domElement.style.cursor =
      plug || wire
        ? 'grab'
        : cabBay
          ? (ui.cabinetOpen ? 'pointer' : 'grab')
          : onCabFrame || (ui.rackOpen && rackSlot !== null) || onRackFrame
            ? 'pointer'
            : !hovered
              ? 'default'
              : zoomed || ui.rackOpen
                ? (hovered.id === zoomed ? 'default' : 'pointer')
                : 'grab'
  }

  private onUp = (e: PointerEvent) => {
    if (e.pointerType === 'touch') {
      if (this.longPress?.pointerId === e.pointerId) this.clearLongPress()
      this.touches.delete(e.pointerId)
      if (this.twoFingerTouch) {
        if (this.touches.size < 2) this.twoFingerTouch = null
        return
      }
      if (this.touchEmptyPress && e.pointerId === this.touchEmptyPress.pointerId) {
        const tp = this.touchEmptyPress
        this.touchEmptyPress = null
        const now = performance.now()
        if (e.type === 'pointerup' && Math.hypot(e.clientX - tp.x, e.clientY - tp.y) < 12 && now - tp.time < 320) {
          const prev = this.lastEmptyTouchTap
          if (prev && now - prev.time < 340 && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 40) {
            this.lastEmptyTouchTap = null
            this.aim(e)
            const hit = this.raycaster.ray.intersectPlane(this.floorPlane, this.v)
            if (hit && Math.abs(hit.x) <= DESK_WIDTH / 2 + 2 && Math.abs(hit.z) <= DESK_DEPTH / 2 + 2) {
              this.controls.panTo(hit.x)
            }
          } else {
            this.lastEmptyTouchTap = { x: e.clientX, y: e.clientY, time: now }
          }
        }
      }
    }
    this.controls.endDrag(e)
    const d = this.drag
    if (d) {
      if (e.pointerId !== d.pointerId) return
      if (d.kind === 'plug' && d.hover && !d.hover.occupied && e.type === 'pointerup') {
        d.cable.body.dragEnd = -1
        this.seat(d.cable, d.end, d.hover)
        if (d.hover.type === 'usb-console') playUsbPlug()
        else playCablePlug()
      }
      this.cancelDrag()
      if (d.kind === 'plug') this.linksChanged()
      return
    }
    const cabPress = this.cabinetPress
    if (cabPress && e.pointerId === cabPress.pointerId) {
      this.cabinetPress = null
      this.controls.enabled = true
      const dom = this.renderer.domElement
      dom.style.cursor = 'default'
      try { dom.releasePointerCapture(cabPress.pointerId) } catch { /* already released */ }
      if (e.type === 'pointerup' && Math.hypot(e.clientX - cabPress.x, e.clientY - cabPress.y) < 8 && performance.now() - cabPress.time < 380) {
        if (useUi.getState().cabinetOpen) {
          if (cabPress.kind) this.spawnDevice(cabPress.kind)
        } else {
          this.openCabinet()
        }
      }
      return
    }
    const rackPress = this.rackPress
    if (rackPress && e.pointerId === rackPress.pointerId) {
      this.rackPress = null
      if (e.type === 'pointerup' && Math.hypot(e.clientX - rackPress.x, e.clientY - rackPress.y) < 8 && performance.now() - rackPress.time < 380) {
        if (useUi.getState().rackOpen) {
          if (rackPress.slot !== null) this.selectRackSlot(rackPress.slot)
        } else {
          this.openRack()
        }
      }
      return
    }
    const press = this.devicePress
    if (!press || e.pointerId !== press.pointerId) {
      const bg = this.bgPress
      if (bg && e.pointerId === bg.pointerId) {
        this.bgPress = null
        const ui = useUi.getState()
        if (
          e.type === 'pointerup'
          && (ui.zoomedDevice || ui.cabinetOpen || ui.rackOpen)
          && Math.hypot(e.clientX - bg.x, e.clientY - bg.y) < 8
          && performance.now() - bg.time < 380
        ) {
          this.closeConsole()
        }
      }
      return
    }
    this.devicePress = null
    this.controls.enabled = true
    const dom = this.renderer.domElement
    dom.style.cursor = 'default'
    try {
      dom.releasePointerCapture(press.pointerId)
    } catch { /* already released */ }

    if (press.dragging) {
      this.aim(e)
      this.setRackPreview(null)
      const inst = this.session.lab.devices[press.dev]
      if (inst && (this.pickCabinetBay() || this.pickCabinetFrame())) {
        this.removeDevice(press.dev)
        return
      }
      if (inst && isRackMountable(inst.kind)) {
        const dropSlot = this.pickRackSlot(press.dev) ?? press.stickyRackSlot
        if (dropSlot !== null || this.pickRackFrame()) {
          this.mountInRack(press.dev, dropSlot)
          return
        }
      }
      this.syncRackDisplay()
      useUi.setState((s) => ({ devicesRev: s.devicesRev + 1 }))
      this.scheduleSave()
      return
    }
    if (e.type !== 'pointerup') return
    const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y)
    if (moved < 8 && performance.now() - press.time < 380) {
      this.focusDevice(press.dev)
    }
  }

  /** Lets go of whatever is held, without flinging it. */
  private cancelDrag() {
    const d = this.drag
    if (!d) return
    this.drag = null
    if (d.kind === 'wire') {
      d.cable.body.dragNode = -1
      d.cable.body.dampen(0.18)
      d.cable.body.stillNode(d.node)
      d.cable.body.wake()
      this.invalidate()
    } else if (!d.cable.ports[d.end]) {
      d.cable.body.dragEnd = -1
      d.cable.body.dampen(0.18)
      d.cable.body.stillEnd(d.end)
      d.cable.body.wake()
    }
    this.highlight(null)
    this.controls.enabled = true
    const dom = this.renderer.domElement
    dom.style.cursor = 'default'
    try {
      dom.releasePointerCapture(d.pointerId)
    } catch { /* already released */ }
  }

  /** Page position of a port, device center, cabinet/rack target, wire handle node, or cable end. For tests. */
  locate(
    what:
      | string
      | { cable: number; end: 0 | 1 }
      | { device: MovableDeviceId }
      | { cabinet: DeviceKind }
      | { cabinetFrame: true }
      | { rack: true }
      | { rackSlot: number }
      | { handle: number; node?: number },
  ) {
    let p: Vector3
    if (typeof what === 'string') {
      p = this.v.copy(this.port(what).worldPos)
    } else if ('cabinet' in what) {
      p = this.v.copy(this.cabinet.bays[what.cabinet].worldCenter)
    } else if ('cabinetFrame' in what) {
      p = this.v.copy(this.cabinet.frontView.target)
    } else if ('rack' in what) {
      p = this.v.copy(this.rack.frontView.target)
    } else if ('rackSlot' in what) {
      p = this.v.copy(this.rack.slots[what.rackSlot].worldCenter)
    } else if ('device' in what) {
      const pose = this.hw.getDevicePose(what.device)
      const kind = this.hw.getDeviceKind(what.device)
      const baseY = pose.y ?? 0
      if (kind === 'pc') {
        p = this.v.set(-1.25, 2.95, 0.08).applyAxisAngle(new Vector3(0, 1, 0), pose.rotY).add(new Vector3(pose.x, baseY, pose.z))
      } else {
        const y = baseY + (kind === 'laptop' ? 0.55 : kind === 'ap' ? 0.3 : 0.45)
        p = this.v.set(pose.x, y, pose.z)
      }
    } else if ('handle' in what) {
      const body = this.cables[what.handle].body
      p = this.v.fromArray(body.pos, (what.node ?? handleNode(body)) * 3)
    } else {
      p = this.v.set(0, 0, 0.14).applyQuaternion(this.cables[what.cable].plugs[what.end].quaternion).add(this.cables[what.cable].plugs[what.end].position)
    }
    p.project(this.camera)
    return { x: (p.x * 0.5 + 0.5) * this.width, y: (-p.y * 0.5 + 0.5) * this.height }
  }

  stats() {
    const { calls, triangles } = this.renderer.info.render
    return { frames: this.frames, calls, triangles, awake: this.world.awake, scale: this.scale, geometries: this.renderer.info.memory.geometries }
  }
}

/** Fits saved cable node positions to a cable's node count (older saves used a fixed 32). */
function resampleNodes(src: number[], nodes: number): Float64Array | null {
  const from = src.length / 3
  if (!Number.isInteger(from) || from < 2) return null
  const out = new Float64Array(nodes * 3)
  for (let i = 0; i < nodes; i++) {
    const f = (i / (nodes - 1)) * (from - 1)
    const a = Math.min(from - 2, Math.floor(f))
    const t = f - a
    for (let k = 0; k < 3; k++) out[i * 3 + k] = src[a * 3 + k] * (1 - t) + src[(a + 1) * 3 + k] * t
  }
  return out
}
