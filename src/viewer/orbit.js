import * as T from 'three'
import { shipOrbit, horizontalShift } from '../airframe-view.js'

const { clamp, radToDeg, smoothstep } = T.MathUtils
const center = new T.Vector3()
const home = 232

// Keep the scale of the ship when the screen rotates. The controls dolly
// a virtual eye. At close range use the lens to finish zooming so an orbit
// across a wing or past the bow never puts the real camera inside the ship.
export function orbit(canvas) {
  const camera = new T.PerspectiveCamera(42, 1, 0.12, 1650)
  const eye = camera.clone()
  const controls = shipOrbit(eye, canvas)
  controls.zoomToCursor = false
  controls.minDistance = 11
  controls.maxDistance = 450
  controls.dampingFactor = 0.15
  controls.panSpeed = 0.92
  controls.zoomSpeed = 1
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const applyMotion = () => (controls.enableDamping = !motion.matches)
  motion.addEventListener('change', applyMotion)
  const target = controls.target
  const ray = new T.Vector3()
  let width, height

  function resize(w, h) {
    width = w
    height = h
    camera.aspect = eye.aspect = w / h
    eye.fov = 2 * radToDeg(Math.atan(0.6 / camera.aspect))
    eye.updateProjectionMatrix()
    controls.rotateSpeed = clamp(0.65 / camera.aspect, 0.24, 2.1)
  }

  let transition
  const stop = () => {
    transition = null
  }
  controls.addEventListener('start', stop)
  function pose() {
    const { radius, phi, theta } = new T.Spherical().setFromVector3(ray.subVectors(eye.position, target))
    return { point: target.clone(), radius, phi, theta }
  }

  function place({ point, radius, phi, theta }) {
    target.copy(point)
    eye.position.setFromSphericalCoords(radius, phi, theta).add(target)
    controls.update()
  }

  function glide(to, duration = 1.15) {
    const from = pose()
    // Drain any residual inertia without moving the starting camera.
    controls.enableDamping = false
    controls.update()
    applyMotion()
    place(from)
    const delta = to.theta - from.theta
    const turn = Math.atan2(Math.sin(delta), Math.cos(delta))
    // Pull back a little during long passages from one room to another.
    const lift = 0.36 * from.point.distanceTo(to.point)
    let phase = 0
    transition = (dt) => {
      phase += dt / duration
      if (motion.matches || phase >= 1) {
        place(to)
        stop()
        return
      }
      const t = T.MathUtils.smootherstep(phase, 0, 1)
      place({
        point: target.lerpVectors(from.point, to.point, t),
        radius:
          Math.exp(T.MathUtils.lerp(Math.log(from.radius), Math.log(to.radius), t)) +
          lift * 4 * t * (1 - t),
        theta: from.theta + turn * t,
        phi: T.MathUtils.lerp(from.phi, to.phi, t),
      })
    }
    transition(0)
  }

  function reset() {
    stop()
    controls.enableDamping = false
    controls.update()
    applyMotion()
    target.copy(center)
    eye.position.setFromSphericalCoords(home, Math.PI / 2 + 0.18, -0.72)
    controls.update()
  }

  function key(event) {
    const step = 0.13
    switch (event.key) {
      case 'ArrowLeft':
        controls.rotateLeft(step)
        break
      case 'ArrowRight':
        controls.rotateLeft(-step)
        break
      case 'ArrowUp':
        controls.rotateUp(step)
        break
      case 'ArrowDown':
        controls.rotateUp(-step)
        break
      case '+':
      case '=':
        controls.dollyIn(0.84)
        break
      case '-':
      case '_':
        controls.dollyOut(0.84)
        break
      default:
        return false
    }
    stop()
    return true
  }

  function update(dt) {
    if (transition) transition(dt)
    else controls.update()
    ray.subVectors(eye.position, target)
    const distance = ray.length()
    const pan = 1 - smoothstep(distance, 60, home)
    target.clampScalar(-120 * pan, 120 * pan)
    target.y = clamp(target.y, -21 * pan, 21 * pan)
    target.z = clamp(target.z, -12 * pan, 12 * pan)
    eye.position.addVectors(target, ray)
    ray.normalize()
    // Ray exit from bounds including fins, even when looking end-on.
    let safe = Infinity
    for (const axis of ['x', 'y', 'z']) {
      if (!ray[axis]) continue
      const extent = axis === 'x' ? 131 : 38
      safe = Math.min(safe, (Math.sign(ray[axis]) * extent - target[axis]) / ray[axis])
    }
    const tangent = Math.min(1, 0.6 / camera.aspect)
    const radius = Math.max(safe, (distance * 0.6) / (tangent * camera.aspect))
    camera.position.copy(target).addScaledVector(ray, radius)
    camera.lookAt(target)
    const overview = smoothstep(distance, 70, 165)
    // Keep the landing wheel clear of the controls on wide phones.
    const extraRoom = T.MathUtils.lerp(Math.max(1, camera.aspect / 2.04), 1, overview)
    camera.zoom = (radius * tangent * camera.aspect) / (distance * 0.6 * extraRoom)
    camera.fov = 2 * radToDeg(Math.atan(tangent))
    const shift = horizontalShift(camera, controls) * smoothstep(distance, 120, 200)
    camera.setViewOffset(width, height, -shift * width, -height * 0.024 * overview, width, height)
  }
  reset()
  return { camera, controls, resize, update, key, reset, pose, glide }
}
