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

const rad = Math.PI / 180

// Observer-relative apparent positions, independent of camera or flight attitude.
export function skyAt({ utcMs, observer: { latitude, longitude, altitude, heading, pitch = 0, roll = 0 } }) {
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
  const sun = position(Body.Sun, 695700)
  const moon = position(Body.Moon, 1737.4)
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
  // Columns of the J2000 → ship rotation. HOR axes are north, west, up.
  const c = Math.cos(heading * rad)
  const h = Math.sin(heading * rad)
  const stars = Rotation_EQJ_HOR(time, observer).rot.flatMap(([north, west, up]) => [
    -c * north + h * west,
    up,
    h * north + c * west,
  ])
  const pole = RotationAxis(Body.Moon, time).north
  moon.north = [0, 1, 2].map((i) => stars[i] * pole.x + stars[i + 3] * pole.y + stars[i + 6] * pole.z)
  return { sun, moon, stars, heading, pitch, roll }
}

// Share one solution between the instruments and the sky. A position edit
// must also invalidate the sample while the clock is paused.
export function skySampler() {
  let second, observer, sample
  return (clock) => {
    const next = Math.floor(clock.utcMs / 1000)
    if (next !== second || observer !== clock.observer) {
      sample = skyAt(clock)
      second = next
      observer = clock.observer
    }
    return sample
  }
}
