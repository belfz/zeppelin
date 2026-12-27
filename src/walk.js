import * as THREE from 'three'

// Local deck coordinates match Blender's station and transverse axes.
export const stops = {
  Promenade: [67, -10.13, 1.65, -0.08],
  Lounge: [90.9, -6.8, -1.02, -0.09],
  'Dining room': [66.8, 7.3, 1.93, -0.08],
  Cabins: [67, 0, 1.56, -0.06],
  'Forward service': [49.3, 0, 1.58, 0.08],
  'Cargo hold': [110, -6.8, 1.96, 0.08],
  'Aft gallery': [171, 0, -1.56, 0.15],
}
export function locationName(x, y) {
  if (x < 64) return 'Forward service'
  if (x >= 148) return 'Aft gallery'
  if (x >= 108) return 'Cargo hold'
  if (x >= 94) return 'Service walkway'
  if (Math.abs(y) < 5.76) return 'Cabins'
  if (Math.abs(y) > 9.65) return 'Promenade'
  return y < 0 ? 'Lounge' : 'Dining room'
}
export function canStand(nav, x, y) {
  const r = 0.28
  const zone = nav.zones.find(([a, b]) => x >= a && x < b)
  if (!zone) return false
  let width = zone[2]
  if (width === null) {
    const i = Math.floor(x) - 64
    width = THREE.MathUtils.lerp(nav.widths[i][1], nav.widths[i + 1][1], x % 1)
  }
  if (Math.abs(y) > width - r) return false
  return !nav.walls.some(([a, b, c, d]) => x > a - r && x < b + r && y > c - r && y < d + r)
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
      if (document.pointerLockElement === canvas && !this.active) this.releaseMouse()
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
    ;[this.x, this.y, this.yaw, this.pitch] = stops[stop]
    this.bob = 0
  }
  turn(dx, dy) {
    this.yaw += dx
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy, -1.49, 1.49)
  }
  update(camera, dt) {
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
      .multiplyScalar(dt * (key('ShiftLeft') || key('ShiftRight') ? 5 : 2.4))
    const dx = Math.cos(this.yaw) * v.x + Math.sin(this.yaw) * v.y
    const dy = -Math.sin(this.yaw) * v.x + Math.cos(this.yaw) * v.y
    const oldX = this.x,
      oldY = this.y
    if (canStand(this.nav, this.x + dx, this.y)) this.x += dx
    if (canStand(this.nav, this.x, this.y + dy)) this.y += dy
    const step = Math.hypot(this.x - oldX, this.y - oldY)
    this.phase += step * 4.4
    this.bob = THREE.MathUtils.damp(this.bob, step ? 0.024 : 0, 12, dt)
    camera.position.set(this.x - 125, this.nav.floor + 1.66 + this.bob * Math.sin(this.phase), -this.y)
    camera.rotation.set(this.pitch, -this.yaw, 0, 'YXZ')
    return locationName(this.x, this.y)
  }
}
