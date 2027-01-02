import { pilots } from './inspection-points.js'
import { arrivals, boardingStep, floorHeight, passages } from './boarding.js'
import { fieldStops, outboard, rampName } from './passage/apron.js'
import * as THREE from 'three'
import { insideRoom, touchesDoor } from './room-doors.js'
import { findChair, seatFrame, sit } from './seating.js'
import { SpatialGrid } from './spatial-grid.js'

// Local deck coordinates match Blender's station and transverse axes.
export const WALK_SPEED = 2.4
export const helmPosition = { x: 41.37, y: 0.34 }
export { pilots }
export const stops = {
  Promenade: [67, -10.13, 1.65, -0.08],
  'Starboard window': [76.72, 11.93, 0.39, -0.07],
  Lounge: [90.42, -6.92, -1.17, -0.16],
  'Seating bay': [76, -9.14, 0, -0.30],
  'Dining room': [67.46, 6.93, 1.96, -0.16],
  Cabins: [67, 0, 1.56, -0.06],
  'Cabin 01': [69.833, -2.05, Math.PI, -0.14],
  Bathrooms: [77.05, -.15, Math.PI, -.12],
  'Forward service': [49.6, 0, -Math.PI / 2, -0.55],
  [pilots]: [44.2, 0, -Math.PI / 2, -0.14],
  'Scout bay': [137.28, -3.68, 0.966, 0.285],
  'Cargo hold': [104.48, -1.42, 1.77, 0.075],
  'Aft gallery': [171, 0, -1.56, 0.15],
}
export function locationName(x, y, onBridge = false) {
  if (onBridge) return pilots
  if (x < 64) return 'Forward service'
  if (x >= 148) return 'Aft gallery'
  // Include the entrance controls on the last bay of the service walkway.
  if (x >= 123 && x <= 128 && y > 2 && y < 8.6) return 'Freight hatch'
  if (x > 90.4 && x < 94 && y >= 2 && y < 5.57) return 'Serving pantry'
  if (x >= 90.45 && x <= 91.65 && y < -5.69 && y > -7.3) return 'Saloon stairs'
  if (x > 136 && x < 147.5 && Math.abs(y) < 5) return 'Scout bay'
  if (x >= 104) return 'Cargo hold'
  if (x >= 94) return 'Service walkway'
  if (x > 68 && x < 90 && Math.abs(y) > 1.4 && Math.abs(y) < 5.7) {
    const room = 2 * Math.floor((x - 68) * 6 / 22) + (y < 0 ? 1 : 2)
    return (room >= 5 && room <= 8 ? 'Bathroom ' : 'Cabin ') + String(room).padStart(2, '0')
  }
  if (x > 79 - 22 / 6 && x < 79 + 22 / 6) {
    if (Math.abs(y) <= 1.4 && Math.abs(x - 79) > 1.12 && Math.abs(x - 79) < 2.55) return 'Bathrooms'
  }
  if (Math.abs(y) < 5.76) return 'Cabins'
  if (y > 11.3 && x > 76 && x < 77.5) return 'Starboard window'
  if (Math.abs(y) > 9.65) return 'Promenade'
  if (y < 0 && x >= 73 && x <= 79) return 'Seating bay'
  return y < 0 ? 'Lounge' : 'Dining room'
}
function touchesFurniture(item, x, y, r) {
  const dx = x - item.x
  const dy = y - item.y
  if (item.radius !== undefined) return dx * dx + dy * dy < (item.radius + r) ** 2
  // Find the closest point on the chair in its own axes. The player can round the corners.
  const c = Math.cos(item.angle)
  const s = Math.sin(item.angle)
  const u = Math.max(0, Math.abs(dx * c + dy * s) - item.width / 2)
  const v = Math.max(0, Math.abs(dy * c - dx * s) - item.depth / 2)
  return u * u + v * v < r * r
}
const radius = 0.28
const origin = new THREE.Vector2()
// Clearance envelopes in metres, including a margin above the eyes. Keep
// the whole head clear of the lintels even when crossing a zone in midair.
const head = 1.86
const gravity = 9.81
const launchSpeed = gravity * 0.30

function jumpLimit(nav, onBridge, level, x, y) {
  if (onBridge) return 1.99 - head // 2.13 m roof with pendant lamps
  if (level === 'landing' || level === 'galley') return 2.13 - head
  const [a, b, c, d] = nav.scout.well
  if (x >= a - radius && x <= b + radius && y >= c - radius && y <= d + radius) {
    if (nav.scout.cradle) return 2.17 - head // BV-1 skids at 2.20 m
    if (nav.scout.fitted !== false) return 2.20 - head // Lark wheels at 2.212 m
  }
  if (x > 67.7 && x < 90.3 && Math.abs(y) > 1 && Math.abs(y) < 5.7)
    return 2.06 - head // cabin doors, luggage racks and shower heads
  if (Math.abs(x - 64) < 0.4 || Math.abs(x - 94) < 0.4) return 2.12 - head
  return Infinity
}

const partitions = new WeakMap()
const obstacles = new WeakMap()

function nearWalls(walls, x, y) {
  let index = partitions.get(walls)
  if (!index) {
    index = new SpatialGrid()
    for (const wall of walls) {
      const [a, b, c, d] = wall
      index.insert(wall, a - radius, b + radius, c - radius, d + radius)
    }
    partitions.set(walls, index)
  }
  return index.at(x, y)
}

function nearFurniture(items, x, y) {
  let index = obstacles.get(items)
  if (!index) {
    index = new SpatialGrid()
    for (const item of items) {
      // The enclosing circle covers every orientation. Narrow phase still
      // uses each measured rectangle, including its rotated corners.
      const d = radius + (item.radius ?? Math.hypot(item.width, item.depth) * 0.5)
      index.insert(item, item.x - d, item.x + d, item.y - d, item.y + d)
    }
    obstacles.set(items, index)
  }
  return index.at(x, y)
}

function touchesWall(walls, x, y, r) {
  return nearWalls(walls, x, y).some(([a, b, c, d]) => x > a - r && x < b + r && y > c - r && y < d + r)
}

const standUp = { label: 'Stand up', position: null }

function clearApproach({ nav, x, y }, target) {
  // The head passes over the selected chair, never through an intervening
  // chair, table or partition. The return trip follows this same segment.
  const steps = Math.ceil(Math.hypot(target.x - x, target.y - y) / 0.1)
  for (let i = 1; i < steps; i++) {
    const u = THREE.MathUtils.lerp(x, target.x, i / steps)
    const v = THREE.MathUtils.lerp(y, target.y, i / steps)
    if (touchesWall(nav.walls, u, v, 0.12)) return false
    for (const f of nearFurniture(nav.furniture, u, v))
      if (f !== target.chair && touchesFurniture(f, u, v, 0.12)) return false
  }
  return true
}

export function canStand(nav, x, y, onBridge = false) {
  const r = radius
  if (touchesWall(onBridge ? nav.bridge.walls : nav.walls, x, y, r)) return false
  if (onBridge) {
    const { center, lengthRadius, widthRadius } = nav.bridge
    return ((x - center) / (lengthRadius - r)) ** 2 + (y / (widthRadius - r)) ** 2 < 1
  }
  for (const door of nav.doors)
    if (touchesDoor(door, x, y, r) || (door.occupied && insideRoom(door, x, y))) return false
  if (nearFurniture(nav.furniture, x, y).some((item) => touchesFurniture(item, x, y, r))) return false
  const zone = nav.zones.find(([a, b]) => x >= a && x < b)
  if (!zone) return false
  let width = zone[2]
  if (width === null) {
    const i = Math.floor(x) - 64
    width = THREE.MathUtils.lerp(nav.widths[i][1], nav.widths[i + 1][1], x % 1)
  }
  return Math.abs(y) <= width - r
}
export class Walk {
  pendingLocks = 0
  keys = new Set()
  stick = new THREE.Vector2()
  phase = 0
  bob = 0
  constructor(nav, canvas, joystick, onLookChange) {
    this.nav = nav
    this.canvas = canvas
    this.onLookChange = onLookChange
    this.go('Scout bay')
    document.addEventListener('pointerlockchange', () => {
      // A delayed unlock from the previous view can arrive while a fresh
      // request is pending. Keep the new intent until that request settles.
      if (!document.pointerLockElement && (this.pendingLocks || this.lockOnEscapeUp)) return
      // Some browsers consume Escape themselves. A menu, a view change or
      // blur calls releaseMouse first and has already cleared this intent.
      if (!document.pointerLockElement && this.active && this.looking && document.hasFocus() && !document.hidden)
        this.onEscape?.()
      // A menu may have released mouse look while the lock request was in flight.
      if (document.pointerLockElement === canvas && (!this.active || !this.looking)) this.releaseMouse()
      else this.setLooking(document.pointerLockElement === canvas)
    })
    canvas.addEventListener('mousemove', (e) => {
      if (!this.active || !this.looking) return
      if (this.lockOnEscapeUp || (this.pendingLocks && document.pointerLockElement !== canvas)) return
      const { movementX: dx, movementY: dy } = e
      if (!dx && !dy) return
      // Some browsers include the cursor warp from the menu to the centre
      // in the first relative event. Keep small first movements responsive
      // and leave subsequent fast turns at the normal sensitivity.
      if (this.firstMotion) {
        this.firstMotion = false
        if (Math.hypot(dx, dy) > 64) return
      }
      this.turn(dx * 0.003, dy * 0.003)
    })
    canvas.addEventListener('click', (e) => {
      if (this.active && e.pointerType === 'mouse' && !this.looking) this.lookAround()
    })
    // Touch and pen still use direct manipulation, independent of mouse capture.
    let pointer
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.active || e.pointerType === 'mouse') return
      pointer = e.pointerId
      canvas.setPointerCapture(pointer)
    })
    canvas.addEventListener('pointermove', (e) => {
      if (this.active && pointer === e.pointerId) this.turn(e.movementX * 0.004, e.movementY * 0.004)
    })
    canvas.addEventListener('lostpointercapture', () => (pointer = null))
    let thumb
    const updateStick = (e) => {
      if (!joystick.hasPointerCapture(e.pointerId)) return
      const { x, y, width } = joystick.getBoundingClientRect()
      this.stick
        .set(e.clientX - x - width / 2, e.clientY - y - width / 2)
        .divideScalar(36)
        .clampLength(0, 1)
      joystick.firstChild.style.transform =
        'translate(' + this.stick.x * 33 + 'px,' + this.stick.y * 33 + 'px)'
    }
    joystick.onpointerdown = (e) => {
      thumb = e.pointerId
      joystick.setPointerCapture(e.pointerId)
      updateStick(e)
    }
    joystick.onpointermove = updateStick
    joystick.onlostpointercapture = () => {
      thumb = undefined
      this.stick.set(0, 0)
      joystick.firstChild.style.transform = ''
    }
    this.clearInput = () => {
      this.keys.clear()
      this.stick.set(0, 0)
      if (thumb != null && joystick.hasPointerCapture(thumb)) joystick.releasePointerCapture(thumb)
      if (pointer != null && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer)
      pointer = undefined
    }
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code)
      if (e.code === 'Escape' && this.lockOnEscapeUp) this.lookAround()
    })
    window.addEventListener('blur', () => {
      this.clearInput()
      this.releaseMouse()
    })
  }
  setLooking(enabled) {
    if (this.looking === enabled) return
    this.looking = enabled
    this.firstMotion = enabled
    this.onLookChange()
  }
  async lookAround({ afterEscape = false } = {}) {
    this.setLooking(true)
    // An Escape still held after Resume can immediately unlock the mouse.
    // The browser would report that unlock as a fresh request to pause.
    this.lockOnEscapeUp = afterEscape
    if (afterEscape) return
    this.pendingLocks++
    try {
      await this.canvas.requestPointerLock?.()
    } catch {
      // Keep ordinary mouse movement enabled until Escape.
    } finally {
      this.pendingLocks--
    }
  }
  releaseMouse() {
    this.lockOnEscapeUp = false
    this.setLooking(false)
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
  }
  // Keep the single cabin shortcut useful as berths fill from the bow.
  get vacantCabin() {
    const door = this.nav.doors.find((d, i) => this.nav.passengerRooms[i].assignable && !d.occupied)
    if (!door) return
    return {
      name: 'Cabin ' + String(door.number).padStart(2, '0'),
      point: [door.station, Math.sign(door.y) * 2.05, door.y < 0 ? Math.PI : 0, -0.14],
    }
  }
  stopPoint(stop) {
    if (stop.startsWith('Cabin ')) {
      const cabin = this.vacantCabin
      return stop === cabin?.name ? cabin.point : null
    }
    if (fieldStops[stop] && !this.nav.access.field) return
    return stops[stop] || arrivals[stop] || fieldStops[stop]
  }
  go(stop) {
    const exit = stop === passages.boarding
    const point = this.stopPoint(stop)
    if (exit ? !this.nav.access.field : !point) return
    this.onRelocate?.()
    this.land()
    this.climb = null
    this.onBridge = stop === pilots
    if (exit) {
      // Start partway down the deployed flight with the eye clear of the sill.
      // Both masts use this ship-local frame, even though their bearings differ.
      const { threshold, foot } = this.nav.access
      this.x = threshold[0]
      this.y = (threshold[1] + foot) / 2
      this.yaw = Math.PI
      this.pitch = -0.62
      this.level = 'boarding'
      return
    }
    ;[this.x, this.y, this.yaw, this.pitch, this.level] = point
  }
  chairFocus(camera) {
    if (!this.active || this.onBridge || this.level || this.air || this.climb) return null
    if (this.seat) return this.seat.t === 1 && !this.seat.rising ? standUp : null
    const target = findChair(this, camera)
    return target && clearApproach(this, target) ? target : null
  }
  useChair(target) {
    if (!target || !this.active || this.onBridge || this.level || this.air || this.climb) return false
    if (this.seat) {
      if (target !== standUp || this.seat.t < 1 || this.seat.rising) return false
      this.seat.rising = true
    } else {
      // Keep the walker's actual coordinates at the clear return spot so
      // a save or an interrupted sit never puts them inside the furniture.
      if (!target.chair || !canStand(this.nav, this.x, this.y)) return false
      this.seat = sit(this, target)
    }
    this.clearInput?.()
    return true
  }
  get ladderAction() {
    if (!this.active || this.level || this.climb || this.air || Math.abs(this.y) > 1.2) return null
    const dx = this.x - this.nav.bridge.ladder
    if (this.onBridge) return dx >= -2 ? 'Climb to forward service' : null
    return dx <= 3 ? 'Descend to pilots’ cabin' : null
  }
  useLadder() {
    if (!this.ladderAction) return
    this.climb = { time: 0, rung: 0, x: this.x, y: this.y, yaw: this.yaw, pitch: this.pitch }
    this.bob = 0
  }
  climbFrame(camera, dt) {
    const start = this.climb
    const { ladder, floor } = this.nav.bridge
    const up = this.onBridge
    const t = (start.time += dt)
    const { smoothstep, lerp } = THREE.MathUtils
    // Centre in the aperture before moving vertically, then step clear of the sill.
    const enter = smoothstep(t, 0, 0.68)
    const vertical = smoothstep(t, 0.68, 2.85)
    const exit = smoothstep(t, 2.85, 3.48)
    // Follow the eased climb, including pauses, with five audible boot contacts.
    const rung = Math.round(vertical * 5)
    if (rung !== start.rung) {
      start.rung = rung
      this.onFootfall?.(0, 'rung')
    }
    this.x = lerp(start.x, ladder - 0.08, enter) + exit * (up ? 1.7 : -1.35)
    this.y = start.y * (1 - enter)
    const height = lerp(up ? floor : this.nav.floor, up ? this.nav.floor : floor, vertical)
    const turn = ((up ? 1 : -1) * Math.PI) / 2 - start.yaw
    this.yaw = start.yaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * enter
    this.pitch = lerp(lerp(start.pitch, up ? 1.07 : -1.45, enter), -0.13, smoothstep(t, 2.15, 3.48))
    camera.position.set(this.x - 125, height + 1.66, -this.y)
    camera.rotation.set(this.pitch, -this.yaw, 0, 'YXZ')
    if (exit < 1) return 'Control car ladder'
    this.climb = null
    this.onBridge = !up
    this.phase = -Math.PI / 2
    this.onFootfall?.(1.7)
    return locationName(this.x, this.y, this.onBridge)
  }
  turn(dx, dy) {
    if (this.climb || (this.seat && (this.seat.t < 1 || this.seat.rising))) return
    const scale = this.lookScale ?? 1
    this.yaw += dx * scale
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * scale, this.seat?.minPitch ?? -1.49, 1.49)
  }
  velocity() {
    const key = (name) => Number(this.keys.has(name))
    return new THREE.Vector2(
      key('KeyD') - key('KeyA') + this.stick.x,
      key('KeyW') - key('KeyS') - this.stick.y,
    )
      .clampLength(0, 1)
      .multiplyScalar(key('ShiftLeft') || key('ShiftRight') ? 5 : WALK_SPEED)
      .rotateAround(origin, -this.yaw)
  }
  get canJump() {
    return this.active && !this.seat && !this.climb && !this.air && !outboard(this.level)
  }
  jump() {
    if (!this.canJump) return
    const limit = jumpLimit(this.nav, this.onBridge, this.level, this.x, this.y)
    this.air = {
      velocity: this.velocity(),
      up: Math.min(launchSpeed, Math.sqrt(2 * gravity * limit)),
      height: 0,
    }
  }
  land() {
    if (this.seat) this.clearInput?.()
    this.seat = null
    this.air = null
    this.bob = 0
    this.phase = Math.PI
  }
  move(x, y) {
    const level = this.onBridge
      ? (canStand(this.nav, x, y, true) ? null : false)
      : boardingStep(this.nav, this.level, x, y, canStand)
    if (level === false) return false
    if (this.air && (level === 'boarding' ||
        this.air.height > jumpLimit(this.nav, this.onBridge, level, x, y))) return false
    this.level = level
    this.x = x
    this.y = y
    return true
  }
  step(dt, input) {
    const air = this.air
    const v = air ? air.velocity : input
    if (air && input.lengthSq()) {
      // Retain takeoff velocity on release. Limit corrections to 3 m/s²,
      // so turning the camera cannot instantly reverse a running jump.
      const dx = input.x - v.x, dy = input.y - v.y
      const amount = Math.min(1, (3 * dt) / (Math.hypot(dx, dy) || 1))
      v.x += amount * dx
      v.y += amount * dy
    }
    const oldX = this.x, oldY = this.y
    if (v.x && !this.move(this.x + v.x * dt, this.y) && air) v.x = 0
    if (v.y && !this.move(this.x, this.y + v.y * dt) && air) v.y = 0
    if (!air) {
      const step = Math.hypot(this.x - oldX, this.y - oldY)
      this.phase += step * 4.4
      this.bob = THREE.MathUtils.damp(this.bob, step ? 0.024 : 0, 12, dt)
      // Strike at the bottom of the head bob. Only distance cleared after
      // collisions advances the gait. Start a quarter cycle away at rest.
      if (!step && this.bob < 0.0005 && dt) this.phase = Math.PI
      if (step && this.phase >= 1.5 * Math.PI) {
        this.phase -= 2 * Math.PI
        this.onFootfall?.(step / dt)
      }
      return
    }
    // Height is relative to the walkable surface, including the continuous
    // ramp beneath the stair treads. Only boardingStep can change decks.
    this.bob = THREE.MathUtils.damp(this.bob, 0, 15, dt)
    air.height += (air.up - gravity * dt / 2) * dt
    air.up -= gravity * dt
    const limit = jumpLimit(this.nav, this.onBridge, this.level, this.x, this.y)
    if (air.height > limit) {
      air.height = limit
      air.up = 0
    }
    if (air.up < 0 && air.height <= 1e-8) {
      this.land()
      this.phase = -Math.PI / 2
      this.onFootfall?.(-air.up, 'touchdown')
    }
  }
  update(camera, dt) {
    if (this.climb) return this.climbFrame(camera, dt)
    const key = (name) => Number(this.keys.has(name))
    this.turn(
      (key('ArrowRight') - key('ArrowLeft')) * dt * 1.6,
      (key('ArrowDown') - key('ArrowUp')) * dt * 1.6,
    )
    if (this.seat) {
      seatFrame(this, camera, dt)
      const { x, y } = this.seat || this
      return locationName(x, y)
    }
    const v = this.velocity()
    // Bound airborne collision steps to 4.2 cm even on slow displays.
    const steps = this.air ? Math.ceil(dt * 120) : 1
    for (let i = 0; i < steps; i++) this.step(dt / steps, v)
    const floor = this.onBridge ? this.nav.bridge.floor : this.level ? floorHeight(this.nav, this.level, this.y) : this.nav.floor
    camera.position.set(this.x - 125, floor + 1.66 + (this.air?.height ?? 0) + this.bob * Math.sin(this.phase), -this.y)
    camera.rotation.set(this.pitch, -this.yaw, 0, 'YXZ')
    if (this.level === 'stage' && this.y < this.nav.access.stage[2]) return rampName
    return passages[this.level] || locationName(this.x, this.y, this.onBridge)
  }
}
