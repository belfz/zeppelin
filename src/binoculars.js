import { MathUtils, Vector3 } from 'three'
import { attitude } from './ship-shadows.js'
import plate from './binoculars.html?raw'
import './binoculars.css'

const power = 7
const ray = new Vector3()

// Undo the ship's bank and pitch before reading the bearing. North is
// expressed in the same local frame as the Sun and the Alpine chart.
export function bearing(camera, sky) {
  camera.getWorldDirection(ray).applyQuaternion(attitude(sky).invert())
  return MathUtils.euclideanModulo(
    Math.round(sky.heading + MathUtils.radToDeg(Math.atan2(-ray.z, -ray.x))),
    360,
  )
}

export function binoculars(camera, walk, touch) {
  const mask = document.createElement('div')
  mask.id = 'binoculars'
  mask.setAttribute('aria-hidden', 'true')
  mask.innerHTML = plate
  mask.hidden = true
  document.querySelector('#shade').after(mask)
  const heading = mask.querySelector('b')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let raised = false,
    progress = 0,
    tookMouse = false

  function project(t) {
    // Change the optical projection only. The ray origin, near clip,
    // atmospheric depth and every real obstruction stay in place.
    camera.zoom = power ** t
    walk.lookScale = 1 / camera.zoom
    camera.updateProjectionMatrix()
    mask.hidden = !t
    mask.style.opacity = Math.min(1, t * 1.35)
    mask.style.transform = 'scale(' + (1 + 0.12 * (1 - t)) + ')'
  }

  function lower() {
    raised = false
    if (tookMouse && walk.looking) walk.releaseMouse()
    tookMouse = false
  }

  function clear() {
    lower()
    if (progress) {
      progress = 0
      project(0)
    }
  }

  function toggle() {
    if (raised) lower()
    else {
      raised = true
      tookMouse = !touch && !walk.looking
      if (tookMouse) walk.lookAround()
    }
    return raised
  }

  function update(dt, sky) {
    if (!raised && !progress) return
    const next = raised ? 1 : 0
    if (progress !== next) {
      progress = reduced.matches
        ? next
        : MathUtils.clamp(progress + (raised ? dt / 0.28 : -dt / 0.23), 0, 1)
      project(MathUtils.smoothstep(progress, 0, 1))
    }
    const label = String(bearing(camera, sky)).padStart(3, '0') + '°'
    if (heading.textContent !== label) heading.textContent = label
  }

  window.addEventListener('blur', clear)
  document.addEventListener('visibilitychange', clear)
  walk.onRelocate = clear
  return {
    get active() {
      return !mask.hidden
    },
    toggle,
    clear,
    update,
    releaseCursor() {
      tookMouse = false
    },
  }
}
