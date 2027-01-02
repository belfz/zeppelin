import {
  Body,
  Equator,
  Horizon,
  Illumination,
  MakeTime,
  MoonPhase,
  Observer,
  Refraction,
  Rotation_EQJ_HOR,
  RotationAxis,
  KM_PER_AU,
} from 'astronomy-engine'
import { shipDirection } from './voyage-clock.js'
import { lunarShadow, moonKm, obscuration, sunKm } from './eclipse.js'

const rad = Math.PI / 180

// Observer-relative apparent positions, independent of camera or flight attitude.
export function skyAt({
  utcMs,
  observer: { latitude, longitude, altitude, heading, pitch = 0, roll = 0 },
}) {
  const time = MakeTime(new Date(utcMs))
  const observer = new Observer(latitude, longitude, altitude)
  function position(body, radiusKm) {
    // Equatorial coordinates of date including parallax, light time and aberration.
    const eq = Equator(body, time, observer, true, true)
    const { altitude: geometric, azimuth } = Horizon(time, observer, eq.ra, eq.dec)
    const elevation = geometric + Refraction('normal', geometric)
    return {
      azimuth,
      geometric,
      elevation,
      angularRadius: Math.asin(radiusKm / (eq.dist * KM_PER_AU)) / rad,
      direction: shipDirection(azimuth, elevation, heading),
    }
  }
  const sun = position(Body.Sun, sunKm)
  const moon = position(Body.Moon, moonKm)
  const phase = MoonPhase(time)
  const light = Illumination(Body.Moon, time)

  // Project the Sun into the tangent plane of the Moon. Measure clockwise
  // from local up toward increasing azimuth as viewed from the ship.
  const delta = (sun.azimuth - moon.azimuth) * rad
  const s = sun.geometric * rad
  const m = moon.geometric * rad
  const right = Math.cos(s) * Math.sin(delta)
  const up = Math.sin(s) * Math.cos(m) - Math.cos(s) * Math.sin(m) * Math.cos(delta)
  moon.limb = Math.atan2(right, up) / rad
  moon.fraction = light.phase_fraction
  moon.phaseAngle = light.phase_angle
  moon.phase = phase
  moon.waxing = phase < 180
  // Measure contact before refraction. At the horizon the two discs
  // are refracted together, including the shape of the intervening gap.
  const horizon = Rotation_EQJ_HOR(time, observer).rot
  if (light.phase_angle > 175) {
    const separation = Math.asin(Math.hypot(right, up)) / rad
    const reach = sun.angularRadius + moon.angularRadius
    // Start subsecond sampling just before first contact.
    if (separation < 1.02 * reach) {
      sun.eclipse = {
        separation,
        obscuration: obscuration(sun.angularRadius, moon.angularRadius, separation),
      }
    }
  }
  if (light.phase_angle < 2) moon.shadow = lunarShadow(time, horizon, moon)
  // Columns of the J2000 → ship rotation. HOR axes are north, west, up.
  const c = Math.cos(heading * rad)
  const h = Math.sin(heading * rad)
  const stars = horizon.flatMap(([north, west, up]) => [-c * north + h * west, up, h * north + c * west])
  function poleInShip(body) {
    const pole = RotationAxis(body, time).north
    return [0, 1, 2].map((i) => stars[i] * pole.x + stars[i + 3] * pole.y + stars[i + 6] * pole.z)
  }
  moon.north = poleInShip(Body.Moon)
  if (sun.eclipse) sun.north = poleInShip(Body.Sun)
  return { sun, moon, stars, heading, pitch, roll }
}

// Share one solution between the instruments and the sky. A position edit
// must also invalidate the sample while the clock is paused.
export function skySampler() {
  let timestamp, observer, sample
  return (clock) => {
    // Resolve the last sliver of sunlight smoothly even with a stationary
    // observer. Paused views and ordinary skies keep their usual cache.
    const newSecond = Math.floor(clock.utcMs / 1000) !== Math.floor(timestamp / 1000)
    const movingLimb = timestamp !== clock.utcMs && (sample?.sun.eclipse || sample?.moon.shadow)
    if (observer !== clock.observer || newSecond || movingLimb) {
      sample = skyAt(clock)
      timestamp = clock.utcMs
      observer = clock.observer
    }
    return sample
  }
}
