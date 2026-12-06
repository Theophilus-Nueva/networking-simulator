import { MathUtils, type PerspectiveCamera, Vector3 } from 'three'
import { DESK_DEPTH, DESK_WIDTH } from '../physics/constants'

const WALK_SPEED = 14.5
const SPRINT_MULT = 1.8
const VERTICAL_SPEED = 9.5
const DAMPING = 12
const LOOK_SENS = 0.0032
const WHEEL_LOOK_SENS = 0.0022
export const TOUCH_LOOK_SENS = 0.0028
const WHEEL_STEP = 0.018
const MIN_PITCH = -1.32
const MAX_PITCH = 1.2
const LOOK_AHEAD = 12

// Workshop room interior bounds (aligned with workshop.ts: X [-36, 44], Z [-20, 44], Y [-7.8, 24])
const MIN_X = -33.6
const MAX_X = 41.6
const MIN_Z = -17.6
const MAX_Z = 41.6
const MIN_Y_BENCH = 1.8
const MIN_Y_FLOOR = -1.2
const MAX_Y = 19.2

const MOVE_KEYS = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyQ',
  'KeyE',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
])

function isEditableElement(el: Element | null): boolean {
  if (!el) return false
  const tag = el.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  return (el as HTMLElement).isContentEditable === true
}

export interface FirstPersonOptions {
  domElement: HTMLElement
  onChange: () => void
  isBlocked: () => boolean
  isWalkBlocked?: () => boolean
  onWalkStart?: () => void
}

interface LookDrag {
  pointerId: number
  startX: number
  startY: number
  lastX: number
  lastY: number
  deadzone: number
  active: boolean
}

export class FirstPersonCamera {
  enabled = true
  /** Synthetic look-ahead target maintained for glides and home restore. */
  readonly target = new Vector3()

  private yaw = 0
  private pitch = 0
  private targetYaw = 0
  private targetPitch = 0
  private readonly keys = new Set<string>()
  private readonly vel = new Vector3()
  private wheelVel = 0
  private lastWheelAt = 0
  private lastWheelMag = 0
  private lastWheelDirX = 0
  private lastWheelDirY = 0
  private wheelDecayCount = 0
  private wheelMomentum = 1
  private look: LookDrag | null = null
  private readonly fwd = new Vector3()
  private readonly right = new Vector3()
  private readonly wish = new Vector3()

  constructor(
    private readonly camera: PerspectiveCamera,
    private readonly opts: FirstPersonOptions,
  ) {
    this.camera.rotation.order = 'YXZ'
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('blur', this.clearKeys)
    document.addEventListener('visibilitychange', this.onVisibility)
    opts.domElement.addEventListener('wheel', this.onWheel, { passive: false })
  }

  /** Aligns yaw/pitch/target to match a lookAt target (e.g., after a camera glide). */
  syncFromLookAt(lookTarget: Vector3) {
    const dx = lookTarget.x - this.camera.position.x
    const dy = lookTarget.y - this.camera.position.y
    const dz = lookTarget.z - this.camera.position.z
    const len = Math.hypot(dx, dy, dz)
    if (len > 1e-5) {
      this.pitch = MathUtils.clamp(Math.asin(MathUtils.clamp(dy / len, -1, 1)), MIN_PITCH, MAX_PITCH)
      this.yaw = Math.atan2(-dx / len, -dz / len)
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
    }
    this.targetYaw = this.yaw
    this.targetPitch = this.pitch
    this.target.copy(lookTarget)
    this.vel.set(0, 0, 0)
    this.wheelVel = 0
    this.wheelDecayCount = 0
    this.wheelMomentum = 1
    this.lastWheelMag = 0
  }

  isLooking(): boolean {
    return this.look !== null && this.look.active
  }

  beginLook(e: PointerEvent, deadzone = 0) {
    if (!this.enabled || this.opts.isBlocked()) return
    this.look = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      deadzone,
      active: deadzone === 0,
    }
  }

  moveLook(e: PointerEvent): boolean {
    const l = this.look
    if (!l || e.pointerId !== l.pointerId) return false
    if (!this.enabled || this.opts.isBlocked()) {
      this.look = null
      return false
    }
    if (!l.active) {
      if (Math.hypot(e.clientX - l.startX, e.clientY - l.startY) < l.deadzone) return false
      l.active = true
      l.lastX = e.clientX
      l.lastY = e.clientY
      this.opts.domElement.style.cursor = 'grabbing'
      return true
    }
    const dx = e.clientX - l.lastX
    const dy = e.clientY - l.lastY
    l.lastX = e.clientX
    l.lastY = e.clientY
    this.lookBy(dx, dy)
    return true
  }

  /** Rotates yaw/pitch by pixel deltas (used by mouse drag and two-finger touch). */
  lookBy(dx: number, dy: number, sens = LOOK_SENS) {
    if (!this.enabled || this.opts.isBlocked()) return
    this.yaw -= dx * sens
    this.pitch = MathUtils.clamp(this.pitch - dy * sens, MIN_PITCH, MAX_PITCH)
    this.targetYaw = this.yaw
    this.targetPitch = this.pitch
    this.applyRotation()
    this.opts.onChange()
  }

  cancelLook() {
    if (!this.look) return
    const wasActive = this.look.active
    this.look = null
    if (wasActive) this.opts.domElement.style.cursor = 'default'
  }

  endLook(e: PointerEvent) {
    if (!this.look || e.pointerId !== this.look.pointerId) return
    const wasActive = this.look.active
    this.look = null
    if (wasActive) this.opts.domElement.style.cursor = 'default'
  }

  /** Steps first-person WASD and damped momentum; returns false once fully at rest. */
  update(dt: number): boolean {
    if (!this.enabled || this.opts.isBlocked()) {
      this.vel.set(0, 0, 0)
      this.wheelVel = 0
      this.targetYaw = this.yaw
      this.targetPitch = this.pitch
      return false
    }

    const walkBlocked = this.opts.isWalkBlocked?.() ?? false
    if (walkBlocked) {
      this.keys.clear()
      this.vel.set(0, 0, 0)
    } else {
      const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')
      const speed = WALK_SPEED * (sprint ? SPRINT_MULT : 1)

      const fIn = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0)
        - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0)
      const rIn = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0)
        - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0)
      const uIn = (this.keys.has('KeyE') ? 1 : 0) - (this.keys.has('KeyQ') ? 1 : 0)

      this.wish.set(0, 0, 0)
      if (fIn || rIn) {
        const sin = Math.sin(this.yaw)
        const cos = Math.cos(this.yaw)
        this.fwd.set(-sin, 0, -cos)
        this.right.set(cos, 0, -sin)
        this.wish.addScaledVector(this.fwd, fIn).addScaledVector(this.right, rIn)
        if (this.wish.lengthSq() > 1e-6) this.wish.normalize().multiplyScalar(speed)
      }
      this.wish.y = uIn * VERTICAL_SPEED

      const blend = 1 - Math.exp(-DAMPING * dt)
      this.vel.lerp(this.wish, blend)
      if (this.wish.lengthSq() === 0 && this.vel.lengthSq() < 1e-4) this.vel.set(0, 0, 0)
    }

    let moved = false
    if (!walkBlocked && this.vel.lengthSq() > 0) {
      this.camera.position.addScaledVector(this.vel, dt)
      moved = true
    }

    if (Math.abs(this.wheelVel) > 1e-3) {
      const step = this.wheelVel * dt
      this.camera.getWorldDirection(this.fwd)
      this.camera.position.addScaledVector(this.fwd, step)
      this.wheelVel *= Math.exp(-14 * dt)
      if (Math.abs(this.wheelVel) < 0.05) this.wheelVel = 0
      moved = true
    }

    let rotated = false
    const dYaw = this.targetYaw - this.yaw
    const dPitch = this.targetPitch - this.pitch
    if (Math.abs(dYaw) > 1e-4 || Math.abs(dPitch) > 1e-4) {
      const a = 1 - Math.exp(-26 * dt)
      this.yaw += dYaw * a
      this.pitch = MathUtils.clamp(this.pitch + dPitch * a, MIN_PITCH, MAX_PITCH)
      if (Math.abs(this.targetYaw - this.yaw) < 1e-4) this.yaw = this.targetYaw
      if (Math.abs(this.targetPitch - this.pitch) < 1e-4) this.pitch = this.targetPitch
      this.applyRotation()
      rotated = true
    }

    if (moved) {
      this.clampPosition()
      this.updateTarget()
      return true
    }
    return rotated
  }

  private applyRotation() {
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
    this.updateTarget()
  }

  private updateTarget() {
    this.camera.getWorldDirection(this.fwd)
    this.target.copy(this.camera.position).addScaledVector(this.fwd, LOOK_AHEAD)
  }

  private clampPosition() {
    const p = this.camera.position
    p.x = MathUtils.clamp(p.x, MIN_X, MAX_X)
    p.z = MathUtils.clamp(p.z, MIN_Z, MAX_Z)

    const overBench = Math.abs(p.x) < DESK_WIDTH / 2 + 1.0 && Math.abs(p.z) < DESK_DEPTH / 2 + 1.0
    p.y = MathUtils.clamp(p.y, overBench ? MIN_Y_BENCH : MIN_Y_FLOOR, MAX_Y)

    // Keep outside the solid 19" Server Rack beside the left workbench edge
    if (p.x > -26.8 && p.x < -19.0 && p.z > -5.8 && p.z < 1.8 && p.y < 8.6) {
      const distRight = -19.0 - p.x
      const distLeft = p.x - -26.8
      const distFront = 1.8 - p.z
      const distBack = p.z - -5.8
      const m = Math.min(distRight, distLeft, distFront, distBack)
      if (m === distFront) p.z = 1.8
      else if (m === distRight) p.x = -19.0
      else if (m === distLeft) p.x = -26.8
      else p.z = -5.8
    }

    // Keep outside the solid Equipment Cabinet flush against the right wall (x = 41.2, z = 0)
    if (p.x > 37.4 && p.z > -10.3 && p.z < 10.3 && p.y < 12.8) {
      const distFront = p.x - 37.4
      const distLeft = p.z - -10.3
      const distRight = 10.3 - p.z
      if (distFront <= distLeft && distFront <= distRight) p.x = 37.4
      else if (distLeft <= distRight) p.z = -10.3
      else p.z = 10.3
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (!MOVE_KEYS.has(e.code) && e.code !== 'ShiftLeft' && e.code !== 'ShiftRight') return
    if (!this.enabled || this.opts.isBlocked() || this.opts.isWalkBlocked?.() || isEditableElement(document.activeElement)) return
    if (MOVE_KEYS.has(e.code)) {
      this.opts.onWalkStart?.()
      e.preventDefault()
    }
    this.keys.add(e.code)
    this.opts.onChange()
  }

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code)
  }

  private onWheel = (e: WheelEvent) => {
    if (!this.enabled || this.opts.isBlocked()) return
    e.preventDefault()
    if (e.ctrlKey) {
      // Trackpad pinch-to-zoom still dollies forward/backward along the look vector.
      this.wheelVel = MathUtils.clamp(this.wheelVel - e.deltaY * WHEEL_STEP * 2, -42, 42)
      this.opts.onChange()
      return
    }
    const scale = e.deltaMode === 1 ? 16 : 1
    const dx = -e.deltaX * scale
    const dy = -e.deltaY * scale
    const mag = Math.hypot(dx, dy)
    if (mag < 1e-4) return

    const now = performance.now()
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
      this.targetYaw -= dx * this.wheelMomentum * WHEEL_LOOK_SENS
      this.targetPitch = MathUtils.clamp(this.targetPitch - dy * this.wheelMomentum * WHEEL_LOOK_SENS, MIN_PITCH, MAX_PITCH)
      this.opts.onChange()
    }
  }

  private onVisibility = () => {
    if (document.hidden) this.clearKeys()
  }

  private clearKeys = () => {
    this.keys.clear()
  }
}
