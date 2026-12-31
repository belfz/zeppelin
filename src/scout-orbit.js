import { MathUtils as M, Spherical } from 'three'
import { orbitSpeed } from './airframe-view.js'
import { wrap } from './sortie.js'

// Offsets in the roll-stabilised chase frame. The rig still owns the
// aircraft's motion, the approach framing and the hull/ground clearance.
export function scoutOrbit() {
  const view = new Spherical()
  const target = new Spherical()
  const start = new Spherical()
  let polar = Math.PI / 2
  let elapsed = 0,
    duration = 0

  function interrupt() {
    if (!duration) return
    // A fresh gesture picks up where the camera is right now.
    target.copy(view)
    duration = 0
  }
  function rotate(dx, dy, height) {
    if (!dx && !dy) return
    interrupt()
    const scale = (2 * Math.PI * orbitSpeed.rotate) / height
    // Keep azimuth continuous across the nose. Stop just shy of the poles
    // so lookAt always has a well-defined up direction.
    target.theta -= dx * scale
    target.phi = M.clamp(target.phi - dy * scale, 0.05 - polar, Math.PI - 0.05 - polar)
  }
  function zoom(pixels) {
    if (!pixels) return
    interrupt()
    // Match the dolly response of the ship's OrbitControls.
    const factor = Math.pow(0.95, -0.01 * orbitSpeed.zoom * pixels)
    target.radius = M.clamp(target.radius * factor, 0.72, 2.5)
  }
  function reset(immediate = false) {
    target.set(1, 0, 0)
    if (immediate) {
      view.copy(target)
      duration = 0
      return
    }
    // Take the shorter arc even after several turns. Ease in as well as
    // out so a head-on view doesn't whip round in the first few frames.
    start.copy(view)
    start.theta = wrap(start.theta)
    elapsed = 0
    duration = 0.32 + (0.34 * Math.hypot(start.theta, start.phi)) / Math.PI
  }
  function apply(offset, dt) {
    polar = Math.atan2(offset.x, offset.y)
    const from = duration ? start : view
    if (duration) elapsed += dt
    const mix = duration ? M.smoothstep(elapsed, 0, duration) : 1 - Math.exp(-19 * dt)
    view.theta = M.lerp(from.theta, target.theta, mix)
    view.phi = M.lerp(from.phi, target.phi, mix)
    view.radius = M.lerp(from.radius, target.radius, mix)
    if (elapsed >= duration) duration = 0
    if (view.theta === 0 && view.phi === 0 && view.radius === 1) return 1
    offset.setFromSphericalCoords(
      offset.length() * view.radius,
      M.clamp(polar + view.phi, 0.05, Math.PI - 0.05),
      Math.PI / 2 + view.theta,
    )
    return view.radius
  }
  return {
    apply,
    rotate,
    zoom,
    reset,
    get displaced() {
      return target.theta !== 0 || target.phi !== 0 || target.radius !== 1
    },
  }
}
