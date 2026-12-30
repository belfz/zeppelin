import { PerspectiveCamera, Vector3 } from 'three'
import { clamp, deg, mix, ramp, vector } from './route.js'

// Select the side of the action once. Prefer a view of the struck car
// and a clear sightline along the hillside over a view through the ridge.
export function impactCamera(film) {
  const { hit, start, watch, kind, arm } = film
  const camera = new PerspectiveCamera(40, 1, 0.28, 75000)
  if (kind === 'pirates') {
    // The fire runs forward from frame 167. Follow it along the hull.
    return {
      camera,
      update() {
        const u = ramp(0, film.duration, film.time)
        camera.aspect = innerWidth / innerHeight
        camera.position.set(123 - 92 * u, 22 + 48 * u, Math.max(221, 280 / camera.aspect))
        camera.lookAt(12 - 12 * u, 14 * u, 0)
        camera.updateProjectionMatrix()
      },
    }
  }
  const surface = watch.surface
  const f = vector(start.heading),
    side = { s: -f.t, t: f.s }
  const steep = kind === 'ridge'
  const broadside = Math.abs(film.side) > 12 && Math.abs(arm) < 75
  const forward = (steep && !broadside ? -1 : 1) * Math.sign(arm || 1)
  function direction(sign, angle) {
    const x = Math.sin(angle * deg) * forward
    const z = Math.cos(angle * deg) * sign
    return { s: f.s * x + side.s * z, t: f.t * x + side.t * z }
  }
  function score(sign) {
    let value = sign * film.side
    for (const angle of [12, 32]) {
      const ray = direction(sign, angle)
      for (let d = 20; d <= 280; d += 20) {
        const y = surface.height(hit.s + ray.s * d, hit.t + ray.t * d)
        value -= (clamp(y - hit.altitude, -4, 150) / d) * 12
      }
    }
    return value
  }
  const sign = broadside ? Math.sign(film.side) : score(-1) > score(1) ? -1 : 1
  const target = new Vector3()
  function update(ship, attitude) {
    const aspect = innerWidth / innerHeight
    const time = film.time
    const wide = ramp(0.1, film.duration * 0.9, time)
    const water = kind === 'water'
    const follow = vector(ship.heading)
    const lead = arm * (broadside ? 0.98 : 0.83) * (1 - wide)
    const cross = film.side * (1 - wide) * (broadside ? 1 : 0.53)
    const s = ship.s + follow.s * lead - follow.t * cross
    const t = ship.t + follow.t * lead + follow.s * cross
    const y = mix(hit.altitude + (broadside ? 3 : steep ? 2.5 : 10), ship.altitude + 1, wide)
    const portrait = clamp((1.6 - aspect) / 1.15, 0, 1)
    // On a phone draw back along the length of the ship. Use the
    // horizontal field of view to keep both ends in the closing shot.
    const angle = mix(broadside ? 32 : steep ? 12 : 8, 59, portrait ** 2)
    const ray = direction(sign, mix(broadside ? 61 : steep ? 8 : water ? 35 : 25, angle, wide))
    const fov = 40 + portrait * 14
    const width = Math.tan(fov * 0.5 * deg) * aspect
    const fit = (126 * Math.cos(angle * deg) + 20) / width + 125 * Math.sin(angle * deg)
    const range = mix(
      (broadside ? 69 : steep ? 113 : 95) * (1 + 0.53 * portrait),
      Math.max(steep ? 278 : 249, fit),
      wide,
    )
    const eyeS = s + ray.s * range,
      eyeT = t + ray.t * range
    // Keep both the lens and its path to the focal point above the
    // actual triangles. Re-evaluating the same film time is idempotent.
    let rise = mix(broadside ? 34 : steep ? 24 : water ? 9 : 10, steep ? 68 : water ? 43 : 53, wide)
    for (let d = 12; d < range; d += 6) {
      const cover = surface.height(s + ray.s * d, t + ray.t * d)
      rise = Math.max(rise, ((cover + 1 - y) * range) / d + wide * range * 0.15)
    }
    const shudder = film.force * Math.exp(-3.2 * time) * Math.sin(24 * time)
    const eyeY = Math.max(y + rise, surface.height(eyeS, eyeT) + 6) + shudder * 0.48
    camera.position.set(ship.s - eyeS, eyeY - ship.altitude, ship.t - eyeT).applyQuaternion(attitude)
    target.set(ship.s - s, y - ship.altitude - shudder * 0.73, ship.t - t).applyQuaternion(attitude)
    camera.up.set(0, 1, 0).applyQuaternion(attitude)
    camera.lookAt(target)
    camera.aspect = aspect
    camera.fov = fov
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  return { camera, update }
}
