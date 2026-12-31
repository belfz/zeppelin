import { LinearToneMapping, MathUtils, Vector3, WebGLRenderer } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

export function makeRenderer(canvas, options) {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    ...options,
  })
  renderer.toneMapping = LinearToneMapping
  return renderer
}

// Blend toward the reflective distant windows by apparent range. Measuring
// from the ship origin would lose the instruments even at arm's length
// from the control car, especially on the apron through field glasses.
const wheelhouse = new Vector3(-81, -19.18, 0)
export function inspectCabin(camera, glazing) {
  const range = camera.position.distanceTo(wheelhouse) / camera.zoom
  const opacity = MathUtils.lerp(0.28, 0.89, MathUtils.smoothstep(range, 34, 65))
  for (const pane of glazing) {
    if (pane.name === 'Bridge glass') pane.opacity = opacity
  }
  return range < 65
}

export const orbitSpeed = { rotate: 0.64, zoom: 1.2 }

export function shipOrbit(camera, canvas) {
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.dampingFactor = 0.1
  controls.minDistance = 28
  controls.maxDistance = 650
  controls.zoomToCursor = true
  controls.zoomSpeed = orbitSpeed.zoom
  controls.rotateSpeed = orbitSpeed.rotate
  return controls
}

// The vessel runs from x = -125 m to +125 m. Compensate for perspective
// foreshortening without disturbing the pan target or the orbit axis.
export function horizontalShift(camera, controls) {
  const d = camera.position.distanceTo(controls.target)
  const dir = camera.position.clone().sub(controls.target).normalize()
  const offset =
    (-dir.x * 125 ** 2 * Math.cos(controls.getAzimuthalAngle())) /
    (Math.max(d * d - 125 ** 2 * dir.x ** 2, 1) *
      2 *
      Math.tan(MathUtils.degToRad(camera.fov * 0.5)) *
      camera.aspect)
  const weight = MathUtils.smoothstep(d, 132, 215)
  return MathUtils.clamp(offset * weight * 0.894, -0.235, 0.235)
}
