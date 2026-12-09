import {
  Group, MathUtils, Mesh, MeshBasicMaterial, type PerspectiveCamera, RingGeometry, type Scene, SphereGeometry,
  Vector3,
} from 'three'
import { DESK_DEPTH, DESK_WIDTH } from '../physics/constants'

const DAMPING = 14
const ORBIT_SENS = 0.0052
const WHEEL_ORBIT_SENS = 0.0034
const PAN_FACTOR = 0.00145
const ZOOM_SPEED = 0.0016

interface SafariGestureEvent extends UIEvent {
  scale: number
}

const MIN_POLAR = 0.18
const MAX_POLAR = Math.PI * 0.495
export const MIN_RADIUS = 2.4
export const MAX_RADIUS = 38.0

// Workbench pivot footprint bounds and camera room bounds (X [-40, 40], Z [-32, 32], Y [-7.8, 24])
const MAX_PIVOT_X = DESK_WIDTH / 2
const MIN_PIVOT_X = -MAX_PIVOT_X
const MAX_PIVOT_Z = DESK_DEPTH / 2
const MIN_PIVOT_Z = -MAX_PIVOT_Z

const MIN_CAM_X = -37.6
const MAX_CAM_X = 37.6
const MIN_CAM_Z = -29.6
const MAX_CAM_Z = 29.6
const MIN_CAM_Y_BENCH = 0.95
const MIN_CAM_Y_FLOOR = -1.2
const MAX_CAM_Y = 19.2

const PIVOT_IDLE_SEC = 0.35
const PIVOT_MAX_OPACITY = 0.55

export interface OrbitCameraOptions {
  domElement: HTMLElement
  scene?: Scene
  onChange: () => void
  isBlocked: () => boolean
  onInteraction?: () => void
}

type DragMode = 'orbit' | 'pan'

interface DragState {
  mode: DragMode
  pointerId: number
  startX: number
  startY: number
  lastX: number
  lastY: number
  deadzone: number
  active: boolean
}

export class OrbitCamera {
  enabled = true
  /** Current damped world pivot point that the camera orbits around and zooms toward. */
  readonly target = new Vector3()

  private readonly desiredTarget = new Vector3()
  private azimuth = 0
  private polar = Math.PI * 0.35
  private radius = 24
  private targetAzimuth = 0
  private targetPolar = Math.PI * 0.35
  private targetRadius = 24

  private drag: DragState | null = null
  private pivotFadeTimer = 0
  private pivotOpacity = 0
  private pivotGroup: Group | null = null
  private pivotRingMat: MeshBasicMaterial | null = null
  private pivotDotMat: MeshBasicMaterial | null = null
  private lastWheelAt = 0
  private lastWheelMag = 0
  private lastWheelDirX = 0
  private lastWheelDirY = 0
  private wheelDecayCount = 0
  private wheelMomentum = 1
  private mouseWheelUntil = 0
  private trackpadUntil = 0
  private gestureActive = false
  private lastGestureScale = 1

  private readonly offset = new Vector3()
  private readonly right = new Vector3()
  private readonly camUp = new Vector3()

  constructor(
    private readonly camera: PerspectiveCamera,
    private readonly opts: OrbitCameraOptions,
  ) {
    this.camera.rotation.order = 'YXZ'
    if (opts.scene) this.createPivotIndicator(opts.scene)
    opts.domElement.addEventListener('wheel', this.onWheel, { passive: false })
    opts.domElement.addEventListener('gesturestart', this.onGestureStart as EventListener, { passive: false })
    opts.domElement.addEventListener('gesturechange', this.onGestureChange as EventListener, { passive: false })
    opts.domElement.addEventListener('gestureend', this.onGestureEnd as EventListener, { passive: false })
  }

  private createPivotIndicator(scene: Scene) {
    const g = new Group()
    g.visible = false
    g.renderOrder = 20

    const ringGeo = new RingGeometry(0.16, 0.22, 32)
    ringGeo.rotateX(-Math.PI / 2)
    const ringMat = new MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
    })
    const ring = new Mesh(ringGeo, ringMat)

    const dotGeo = new SphereGeometry(0.055, 12, 10)
    const dotMat = new MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
    })
    const dot = new Mesh(dotGeo, dotMat)

    g.add(ring, dot)
    scene.add(g)
    this.pivotGroup = g
    this.pivotRingMat = ringMat
    this.pivotDotMat = dotMat
  }

  private touchPivotIndicator() {
    this.pivotFadeTimer = PIVOT_IDLE_SEC
  }

  /** Aligns pivot and spherical coordinates to match a camera lookAt target (after glides or init). */
  syncFromLookAt(lookTarget: Vector3) {
    this.target.copy(lookTarget)
    this.desiredTarget.copy(lookTarget)
    this.offset.subVectors(this.camera.position, lookTarget)
    const dist = Math.max(0.001, this.offset.length())
    const sinPhi = MathUtils.clamp(this.offset.y / dist, -1, 1)
    this.polar = MathUtils.clamp(Math.acos(sinPhi), MIN_POLAR, MAX_POLAR)
    this.azimuth = Math.atan2(this.offset.x, this.offset.z)
    this.radius = MathUtils.clamp(dist, MIN_RADIUS, MAX_RADIUS)

    this.targetPolar = this.polar
    this.targetAzimuth = this.azimuth
    this.targetRadius = this.radius
    this.wheelDecayCount = 0
    this.wheelMomentum = 1
    this.lastWheelMag = 0
    this.camera.lookAt(this.target)
  }

  isDragging(): boolean {
    return this.drag !== null && this.drag.active
  }

  beginOrbit(e: PointerEvent, deadzone = 0) {
    this.beginDrag('orbit', e, deadzone)
  }

  beginPan(e: PointerEvent, deadzone = 0) {
    this.beginDrag('pan', e, deadzone)
  }

  private beginDrag(mode: DragMode, e: PointerEvent, deadzone: number) {
    if (!this.enabled || this.opts.isBlocked()) return
    this.drag = {
      mode,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      deadzone,
      active: deadzone === 0,
    }
    if (this.drag.active) {
      this.opts.domElement.style.cursor = mode === 'pan' ? 'move' : 'grabbing'
      this.touchPivotIndicator()
    }
  }

  moveDrag(e: PointerEvent): boolean {
    const d = this.drag
    if (!d || e.pointerId !== d.pointerId) return false
    if (!this.enabled || this.opts.isBlocked()) {
      this.drag = null
      return false
    }
    if (!d.active) {
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < d.deadzone) return false
      d.active = true
      d.lastX = e.clientX
      d.lastY = e.clientY
      this.opts.domElement.style.cursor = d.mode === 'pan' ? 'move' : 'grabbing'
      this.opts.onInteraction?.()
      this.touchPivotIndicator()
      this.opts.onChange()
      return true
    }
    const dx = e.clientX - d.lastX
    const dy = e.clientY - d.lastY
    d.lastX = e.clientX
    d.lastY = e.clientY
    if (d.mode === 'orbit') this.orbitBy(dx, dy)
    else this.panBy(dx, dy)
    return true
  }

  /** Orbits around the pivot point by pixel deltas (mouse drag or two-finger touch). */
  orbitBy(dx: number, dy: number, sens = ORBIT_SENS) {
    if (!this.enabled || this.opts.isBlocked()) return
    this.targetAzimuth -= dx * sens
    this.targetPolar = MathUtils.clamp(this.targetPolar - dy * sens, MIN_POLAR, MAX_POLAR)
    this.opts.onInteraction?.()
    this.touchPivotIndicator()
    this.opts.onChange()
  }

  /** Pans the pivot point along the horizontal X/Z axes by pixel deltas (leaving Y unchanged). */
  panBy(dx: number, dy: number) {
    if (!this.enabled || this.opts.isBlocked()) return
    const scale = this.targetRadius * PAN_FACTOR
    const sin = Math.sin(this.azimuth)
    const cos = Math.cos(this.azimuth)
    this.right.set(cos, 0, -sin)
    this.camUp.set(-sin, 0, -cos)
    this.desiredTarget.addScaledVector(this.right, -dx * scale)
    this.desiredTarget.addScaledVector(this.camUp, dy * scale)
    this.clampPivot(this.desiredTarget)
    this.opts.onInteraction?.()
    this.touchPivotIndicator()
    this.opts.onChange()
  }

  /** Moves the pivot smoothly to a specific X/Z position clamped to the workbench footprint. */
  panTo(x: number, z: number) {
    if (!this.enabled || this.opts.isBlocked()) return
    this.desiredTarget.x = x
    this.desiredTarget.z = z
    this.clampPivot(this.desiredTarget)
    this.opts.onInteraction?.()
    this.touchPivotIndicator()
    this.opts.onChange()
  }

  /** Zooms radially in or out relative to the pivot point. */
  zoomBy(deltaY: number) {
    if (!this.enabled || this.opts.isBlocked()) return
    this.targetRadius = MathUtils.clamp(this.targetRadius * Math.exp(deltaY * ZOOM_SPEED), MIN_RADIUS, MAX_RADIUS)
    this.opts.onInteraction?.()
    this.touchPivotIndicator()
    this.opts.onChange()
  }

  cancelDrag() {
    if (!this.drag) return
    const wasActive = this.drag.active
    this.drag = null
    if (wasActive) this.opts.domElement.style.cursor = 'default'
  }

  endDrag(e: PointerEvent) {
    if (!this.drag || e.pointerId !== this.drag.pointerId) return
    const wasActive = this.drag.active
    this.drag = null
    if (wasActive) this.opts.domElement.style.cursor = 'default'
  }

  /** Steps damped orbit, pan, zoom, and pivot reticle; returns false once completely at rest. */
  update(dt: number): boolean {
    if (!this.enabled || this.opts.isBlocked()) {
      this.desiredTarget.copy(this.target)
      this.targetAzimuth = this.azimuth
      this.targetPolar = this.polar
      this.targetRadius = this.radius
      this.pivotFadeTimer = 0
      this.pivotOpacity = 0
      if (this.pivotGroup) this.pivotGroup.visible = false
      return false
    }

    const blend = 1 - Math.exp(-DAMPING * dt)
    let active = false

    const dAz = this.targetAzimuth - this.azimuth
    const dPol = this.targetPolar - this.polar
    const dRad = this.targetRadius - this.radius
    const targetDistSq = this.desiredTarget.distanceToSquared(this.target)

    if (
      Math.abs(dAz) > 1e-4
      || Math.abs(dPol) > 1e-4
      || Math.abs(dRad) > 1e-3
      || targetDistSq > 1e-6
    ) {
      this.azimuth += dAz * blend
      this.polar += dPol * blend
      this.radius += dRad * blend
      this.target.lerp(this.desiredTarget, blend)

      if (Math.abs(this.targetAzimuth - this.azimuth) <= 1e-4) this.azimuth = this.targetAzimuth
      if (Math.abs(this.targetPolar - this.polar) <= 1e-4) this.polar = this.targetPolar
      if (Math.abs(this.targetRadius - this.radius) <= 1e-3) this.radius = this.targetRadius
      if (this.desiredTarget.distanceToSquared(this.target) <= 1e-6) this.target.copy(this.desiredTarget)

      const sinPhi = Math.sin(this.polar)
      this.offset.set(
        this.radius * sinPhi * Math.sin(this.azimuth),
        this.radius * Math.cos(this.polar),
        this.radius * sinPhi * Math.cos(this.azimuth),
      )
      this.camera.position.copy(this.target).add(this.offset)
      this.clampCameraPosition()
      this.camera.lookAt(this.target)
      active = true
    }

    if (this.drag?.active) this.pivotFadeTimer = PIVOT_IDLE_SEC
    else if (this.pivotFadeTimer > 0) this.pivotFadeTimer = Math.max(0, this.pivotFadeTimer - dt)

    const wantOpacity = this.pivotFadeTimer > 0 ? PIVOT_MAX_OPACITY : 0
    if (Math.abs(wantOpacity - this.pivotOpacity) > 0.01) {
      this.pivotOpacity += (wantOpacity - this.pivotOpacity) * blend
      if (Math.abs(wantOpacity - this.pivotOpacity) <= 0.01) this.pivotOpacity = wantOpacity
      active = true
    }

    if (this.pivotGroup && this.pivotRingMat && this.pivotDotMat) {
      this.pivotGroup.position.copy(this.target)
      const scale = Math.max(0.45, this.radius * 0.045)
      this.pivotGroup.scale.setScalar(scale)
      const show = this.pivotOpacity > 0.01
      this.pivotGroup.visible = show
      if (show) {
        this.pivotRingMat.opacity = this.pivotOpacity
        this.pivotDotMat.opacity = Math.min(1, this.pivotOpacity * 1.45)
      }
    }

    return active
  }

  private clampPivot(p: Vector3) {
    p.x = MathUtils.clamp(p.x, MIN_PIVOT_X, MAX_PIVOT_X)
    p.z = MathUtils.clamp(p.z, MIN_PIVOT_Z, MAX_PIVOT_Z)
  }

  private clampCameraPosition() {
    const p = this.camera.position
    p.x = MathUtils.clamp(p.x, MIN_CAM_X, MAX_CAM_X)
    p.z = MathUtils.clamp(p.z, MIN_CAM_Z, MAX_CAM_Z)
    const overBench = Math.abs(p.x) < DESK_WIDTH / 2 + 1.0 && Math.abs(p.z) < DESK_DEPTH / 2 + 1.0
    p.y = MathUtils.clamp(p.y, overBench ? MIN_CAM_Y_BENCH : MIN_CAM_Y_FLOOR, MAX_CAM_Y)
  }

  private onWheel = (e: WheelEvent) => {
    if (!this.enabled || this.opts.isBlocked()) return
    e.preventDefault()
    const scale = e.deltaMode === 1 ? 24 : 1

    // Pinch-to-zoom (Ctrl + wheel in Chromium/Firefox/Edge; native gesture* handles Safari separately)
    if (e.ctrlKey) {
      if (!this.gestureActive) {
        const dy = e.deltaY * scale * 2.8
        if (Math.abs(dy) >= 1e-4) this.zoomBy(dy)
      }
      return
    }

    const now = performance.now()
    const hasHoriz = Math.abs(e.deltaX) > 0
    const wdy = (e as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY
    const discreteNotch =
      e.deltaMode !== 0
      || (typeof wdy === 'number' && wdy !== 0 && Math.abs(wdy) % 120 === 0)
      || Math.abs(e.deltaY) >= 48

    // Physical mouse scroll wheel -> zoom toward/away from pivot
    if (!hasHoriz && (discreteNotch || (now < this.mouseWheelUntil && now >= this.trackpadUntil))) {
      this.mouseWheelUntil = now + 280
      const dy = e.deltaY * scale
      if (Math.abs(dy) >= 1e-4) this.zoomBy(dy)
      return
    }

    // Trackpad two-finger swipe -> orbit around pivot with inertial decay braking
    this.trackpadUntil = now + 400
    const dx = -e.deltaX * scale
    const dy = -e.deltaY * scale
    const mag = Math.hypot(dx, dy)
    if (mag < 1e-4) return

    const dt = now - this.lastWheelAt
    const nx = dx / mag
    const ny = dy / mag
    const dot = nx * this.lastWheelDirX + ny * this.lastWheelDirY

    if (dt > 100 || dot < 0.9 || mag > this.lastWheelMag + 2) {
      this.wheelDecayCount = 0
      this.wheelMomentum = 1
    } else if (dt < 60 && dot > 0.98 && (mag < this.lastWheelMag || (this.wheelDecayCount > 0 && mag <= this.lastWheelMag))) {
      this.wheelDecayCount++
      if (this.wheelDecayCount >= 6) {
        this.wheelMomentum *= 0.72
        if (this.wheelMomentum < 0.04 || mag <= 1.5) this.wheelMomentum = 0
      }
    }

    this.lastWheelAt = now
    this.lastWheelMag = mag
    this.lastWheelDirX = nx
    this.lastWheelDirY = ny

    if (this.wheelMomentum > 0) {
      this.orbitBy(dx * this.wheelMomentum, dy * this.wheelMomentum, WHEEL_ORBIT_SENS)
    }
  }

  private onGestureStart = (e: SafariGestureEvent) => {
    if (!this.enabled || this.opts.isBlocked()) return
    e.preventDefault()
    this.gestureActive = true
    this.lastGestureScale = e.scale || 1
  }

  private onGestureChange = (e: SafariGestureEvent) => {
    if (!this.enabled || this.opts.isBlocked()) return
    e.preventDefault()
    const nextScale = Math.max(0.01, e.scale || 1)
    const ratio = nextScale / Math.max(0.01, this.lastGestureScale)
    this.lastGestureScale = nextScale
    this.targetRadius = MathUtils.clamp(this.targetRadius / Math.pow(ratio, 1.35), MIN_RADIUS, MAX_RADIUS)
    this.opts.onInteraction?.()
    this.touchPivotIndicator()
    this.opts.onChange()
  }

  private onGestureEnd = (e: SafariGestureEvent) => {
    e.preventDefault()
    this.gestureActive = false
  }
}
