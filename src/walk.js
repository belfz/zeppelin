import { arrivals, boardingStep, floorHeight, passages } from './boarding.js'
import * as THREE from 'three'
import { touchesDoor } from './room-doors.js'
import { SpatialGrid } from './spatial-grid.js'

// Local deck coordinates match Blender's station and transverse axes.
export const WALK_SPEED = 2.4
export const pilots = 'Pilots’ cabin'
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

export function canStand(nav, x, y, onBridge = false) {
  const r = radius
  const walls = onBridge ? nav.bridge.walls : nav.walls
  if (nearWalls(walls, x, y).some(([a, b, c, d]) => x > a - r && x < b + r && y > c - r && y < d + r))
    return false
  if (onBridge) {
    const { center, lengthRadius, widthRadius } = nav.bridge
    return ((x - center) / (lengthRadius - r)) ** 2 + (y / (widthRadius - r)) ** 2 < 1
  }
  for (const door of nav.doors) if (touchesDoor(door, x, y, r)) return false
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
  keys = new Set()
  stick = new THREE.Vector2()
  phase = 0
  bob = 0
  constructor(nav, canvas, joystick, onLookChange) {
    this.nav = nav
    this.canvas = canvas
    this.onLookChange = onLookChange
    this.go('Promenade')
    document.addEventListener('pointerlockchange', () => {
      // A menu may have released mouse look while the lock request was in flight.
      if (document.pointerLockElement === canvas && (!this.active || !this.looking)) this.releaseMouse()
      else this.setLooking(document.pointerLockElement === canvas)
    })
    canvas.addEventListener('mousemove', (e) => {
      if (this.active && this.looking) this.turn(e.movementX * 0.003, e.movementY * 0.003)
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
      joystick.setPointerCapture(e.pointerId)
      updateStick(e)
    }
    joystick.onpointermove = updateStick
    joystick.onlostpointercapture = () => {
      this.stick.set(0, 0)
      joystick.firstChild.style.transform = ''
    }
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    window.addEventListener('blur', () => {
      this.keys.clear()
      this.releaseMouse()
    })
  }
  setLooking(enabled) {
    if (this.looking === enabled) return
    this.looking = enabled
    this.onLookChange()
  }
  async lookAround() {
    // Movement over the canvas still works if a browser disallows pointer lock.
    this.setLooking(true)
    try {
      await this.canvas.requestPointerLock?.()
    } catch {
      // Keep ordinary mouse movement enabled until Escape.
    }
  }
  releaseMouse() {
    this.setLooking(false)
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
  }
  go(stop) {
    this.climb = null
    this.onBridge = stop === pilots
    ;[this.x, this.y, this.yaw, this.pitch, this.level] = stops[stop] || arrivals[stop]
    this.bob = 0
  }
  get ladderAction() {
    if (!this.active || this.climb || Math.abs(this.y) > 1.2) return null
    const dx = this.x - this.nav.bridge.ladder
    if (this.onBridge) return dx >= -2 ? 'Climb to forward service' : null
    return dx <= 3 ? 'Descend to pilots’ cabin' : null
  }
  useLadder() {
    if (!this.ladderAction) return
    this.climb = { time: 0, x: this.x, y: this.y, yaw: this.yaw, pitch: this.pitch }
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
    return locationName(this.x, this.y, this.onBridge)
  }
  turn(dx, dy) {
    if (this.climb) return
    this.yaw += dx
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy, -1.49, 1.49)
  }
  update(camera, dt) {
    if (this.climb) return this.climbFrame(camera, dt)
    const key = (name) => Number(this.keys.has(name))
    this.turn(
      (key('ArrowRight') - key('ArrowLeft')) * dt * 1.6,
      (key('ArrowDown') - key('ArrowUp')) * dt * 1.6,
    )
    const v = new THREE.Vector2(
      key('KeyD') - key('KeyA') + this.stick.x,
      key('KeyW') - key('KeyS') - this.stick.y,
    )
      .clampLength(0, 1)
      .multiplyScalar(dt * (key('ShiftLeft') || key('ShiftRight') ? 5 : WALK_SPEED))
    const dx = Math.cos(this.yaw) * v.x + Math.sin(this.yaw) * v.y
    const dy = -Math.sin(this.yaw) * v.x + Math.cos(this.yaw) * v.y
    const oldX = this.x,
      oldY = this.y
    const move = (x, y) => {
      const level = this.onBridge
        ? (canStand(this.nav, x, y, true) ? null : false)
        : boardingStep(this.nav, this.level, x, y, canStand)
      if (level === false) return
      this.level = level
      this.x = x
      this.y = y
    }
    if (dx) move(this.x + dx, this.y)
    if (dy) move(this.x, this.y + dy)
    const step = Math.hypot(this.x - oldX, this.y - oldY)
    this.phase += step * 4.4
    this.bob = THREE.MathUtils.damp(this.bob, step ? 0.024 : 0, 12, dt)
    const floor = this.onBridge ? this.nav.bridge.floor : this.level ? floorHeight(this.nav, this.level, this.y) : this.nav.floor
    camera.position.set(this.x - 125, floor + 1.66 + this.bob * Math.sin(this.phase), -this.y)
    camera.rotation.set(this.pitch, -this.yaw, 0, 'YXZ')
    return passages[this.level] || locationName(this.x, this.y, this.onBridge)
  }
}
