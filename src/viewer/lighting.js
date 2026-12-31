import * as T from 'three'
import { inspectCabin } from '../airframe-view.js'
import { skyAt } from '../astronomy.js'
import { origin, departure } from '../voyage-clock.js'
import { naturalLight } from '../natural-light.js'
import { daylightRig } from '../daylight.js'
import { runningLights } from '../position-lights.js'

const midnight = departure - 12 * 3600000
const observer = { ...origin, heading: 273 }

// The visitor is looking at one day over Lake Constance. Scrubbing only
// resamples the sky. No passage clock, rate, saved location or time zone.
export function previewSky(scene, renderer, sky, ship, aircraft) {
  const lighting = daylightRig(scene)
  const signals = runningLights(ship)
  scene.add(sky.backdrop)
  const target = new T.WebGLCubeRenderTarget(64)
  const probe = new T.CubeCamera(0.1, 1500, target)
  // Very small WebGL 2 devices can lack float render targets for PMREM.
  const reflections = renderer.extensions.has('EXT_color_buffer_float')
  if (reflections) scene.environment = target.texture
  let sample,
    light,
    refresh = 0

  function setTime(minutes) {
    sample = skyAt({ utcMs: midnight + minutes * 60000, observer })
    light = naturalLight(sample)
    lighting.set(sample, light)
    renderer.toneMappingExposure = 2 ** (0.3 * (1 - light.diffuse) - 0.08 * light.diffuse)
    // Keep an interactive slider. Refresh the small environment cube once
    // the visitor rests on an instant, never at the rate of touch events.
    refresh = refresh === 0 ? 1 : performance.now() + 140
  }
  let density
  function update(camera, now) {
    if (refresh !== Infinity || renderer.getPixelRatio() !== density) {
      density = renderer.getPixelRatio()
      sky.update(sample, light, density)
      if (now >= refresh) {
        if (reflections) {
          aircraft.visible = false
          probe.position.copy(sky.backdrop.position)
          probe.update(renderer, scene)
          aircraft.visible = true
        }
        refresh = Infinity
      }
    }
    sky.backdrop.position.copy(camera.position)
    if (!ship.userData.cutaway) inspectCabin(camera, ship.userData.glass)
    for (const pane of ship.userData.glass) {
      pane.emissiveIntensity = (1 - light.diffuse) * (ship.userData.cutaway ? 0.025 : 0.68)
    }
    signals(camera, 'exterior', sample.sun.geometric)
  }
  return { setTime, update }
}
