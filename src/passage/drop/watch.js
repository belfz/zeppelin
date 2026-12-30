import * as T from 'three'
import { print } from '../readings.js'

// An optional exterior view for following earlier deliveries. Keep
// OrbitControls untouched so the first drag immediately resumes the orbit.
export function watchLoads(dock, controls) {
  const button = document.createElement('button')
  button.id = 'watch-loads'
  button.hidden = true
  button.innerHTML = '<span></span><kbd>4</kbd>'
  button.setAttribute('aria-pressed', 'false')
  dock.append(button)
  const camera = new T.PerspectiveCamera(51, 1, 0.1, 9000)
  const first = new T.Vector3(),
    last = new T.Vector3(),
    axis = new T.Vector3(),
    side = new T.Vector3()
  const eye = new T.Vector3(),
    aim = new T.Vector3(),
    near = new T.Vector3(),
    far = new T.Vector3()
  let on = false
  function select(enabled) {
    on = enabled && !button.hidden
    button.setAttribute('aria-pressed', String(on))
    print(button.firstElementChild, on ? 'Return to ship' : 'Follow cases')
  }
  function toggle() {
    select(!on)
  }
  function cancel() {
    if (on) select(false)
  }
  select(false)
  controls.addEventListener('start', cancel)
  button.onclick = toggle
  function frame(r, terrain, loads, exterior) {
    const show = loads.size > 0 && exterior && !r.helm && !r.impact && r.phase === 'cruise'
    if (button.hidden === show) button.hidden = !show
    if (!show) return cancel()
    if (!on) return
    let low = Infinity,
      high = -Infinity
    for (const { root } of loads.values()) {
      const p = root.position
      if (p.y < low) {
        low = p.y
        first.copy(p)
      }
      if (p.y > high) {
        high = p.y
        last.copy(p)
      }
    }
    first.y += 11
    last.y += 11
    const span = first.distanceTo(last)
    if (span < 12) eye.copy(last).add(side.set(16, 16, -24))
    else {
      axis.subVectors(last, first).normalize()
      side.set(-axis.z, 0, axis.x)
      if (side.lengthSq() < 0.001) side.set(0, 0, 1)
      side.normalize()
      eye
        .copy(last)
        .addScaledVector(axis, 48)
        .addScaledVector(side, Math.min(190, span * 0.37 + 36))
    }
    // Keep out of the airship, and above steep terrain on the lower run.
    if (Math.abs(eye.x) < 152 && Math.abs(eye.z) < 152 && Math.abs(eye.y) < 37) eye.y = -37
    eye.y = Math.max(eye.y, r.heightAt(r.ship.s - eye.x, r.ship.t - eye.z) + 14 - r.ship.altitude)
    near.subVectors(last, eye).normalize()
    far.subVectors(first, eye).normalize()
    aim.copy(eye).add(near).add(far)
    camera.position.copy(eye).applyQuaternion(terrain.quaternion)
    camera.lookAt(aim.applyQuaternion(terrain.quaternion))
    const aspect = innerWidth / innerHeight
    // Fit the near canopy's crown too. The top and bottom of the
    // image are reserved for the game controls.
    const extra = Math.asin(Math.min(0.64, 15 / eye.distanceTo(last)))
    const half = near.angleTo(far) * 0.5 + extra
    const fov = T.MathUtils.radToDeg(2 * Math.atan(Math.tan(half) / 0.72))
    const angle = Math.max(51, Math.min(96, fov))
    if (camera.aspect !== aspect || angle !== camera.fov) {
      camera.fov = angle
      camera.aspect = aspect
      camera.updateProjectionMatrix()
    }
  }
  return {
    cancel,
    frame,
    get target() {
      return on ? camera : null
    },
    keydown(e) {
      if (button.hidden || e.code !== 'Digit4') return false
      if (!e.repeat) toggle()
      return true
    },
  }
}
