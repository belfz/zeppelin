import { motion } from './airship.js'
import {
  angle,
  bearing,
  deg,
  mix,
  observerAt,
  ports,
  ramp,
  rangeToPort,
  route,
  vector,
} from './route.js'

// Station zero is the end of the nose fitting in airship.py. The mooring
// apron is half a metre above the relief, flush with the two boarding stages.
export const pin = 125
export const berthHeight = 24.28
export const zone = Object.freeze({ local: 740, cruise: 5200, lee: 1500, exposed: 4200 })

export function mast(id) {
  const { s, t, axis, elevation } = ports[id]
  const ground = elevation + 0.5
  const altitude = ground + berthHeight
  const heading = bearing(axis.s, axis.t)
  const observer = observerAt({ s, t, heading, altitude, pitch: 0, roll: 0 })
  return {
    id,
    s,
    t,
    axis,
    heading,
    altitude,
    ground,
    latitude: observer.latitude,
    longitude: observer.longitude,
  }
}

export const masts = Object.fromEntries(Object.keys(ports).map((id) => [id, mast(id)]))
// Yard metres. x increases toward the pin, z to the captain's right.
export function yardPosition(m, p) {
  const s = p.s - m.s,
    t = p.t - m.t
  return { x: s * m.axis.s + t * m.axis.t, z: t * m.axis.s - s * m.axis.t }
}
export function fromYard(m, x, z = 0) {
  return { s: m.s + m.axis.s * x - m.axis.t * z, t: m.t + m.axis.t * x + m.axis.s * z }
}

export function alongside(id) {
  const m = masts[id]
  return { ...fromYard(m, -pin), altitude: m.altitude, heading: m.heading, pitch: 0, roll: 0 }
}

export function nearestMast(a) {
  let nearest,
    best = Infinity
  for (const id in masts) {
    const m = masts[id]
    const d = (m.s - a.s) ** 2 + (m.t - a.t) ** 2
    if (d < best) {
      nearest = m
      best = d
    }
  }
  return nearest
}

export function portRange(a) {
  return rangeToPort(a, nearestMast(a))
}

// A stateless blend in geographic space has exactly one value at each
// position in either direction. A go-around retraces the same rate curve.
export function voyageRate(ship, tuning = zone) {
  return mix(1, route.compression, ramp(tuning.local, tuning.cruise, portRange(ship)))
}

export function localWind(ship, wind, tuning = zone) {
  const factor = ramp(tuning.lee, tuning.exposed, portRange(ship))
  return { s: wind.s * factor, t: wind.t * factor }
}

export function bow(ship) {
  const axis = vector(ship.heading, pin * Math.cos(ship.pitch * deg))
  return {
    s: ship.s + axis.s,
    t: ship.t + axis.t,
    altitude: ship.altitude + pin * Math.sin(ship.pitch * deg),
  }
}

// Resolve the velocity of the coupling, including the arc swept by the
// bow during a turn. A level stopped ship cannot drift into a valid catch.
export function approach(a, id, wind, rate = 1) {
  const m = masts[id],
    nose = bow(a)
  const v = motion(a, wind)
  const dx = nose.s - a.s,
    dz = nose.t - a.t
  const yaw = (a.turn * deg) / rate
  const tilt = ((a.pitchRate || 0) * deg) / rate
  const shortening = tilt * Math.tan(a.pitch * deg)
  const { x, z: offset } = yardPosition(m, nose)
  const along = -x
  const vertical = nose.altitude - m.altitude
  const vs = v.s - dz * yaw - dx * shortening
  const vt = v.t + dx * yaw - dz * shortening
  const closing = vs * m.axis.s + vt * m.axis.t
  const lateral = vt * m.axis.s - vs * m.axis.t
  const climb = a.climb + pin * Math.cos(a.pitch * deg) * tilt
  return {
    along,
    offset,
    vertical,
    closing,
    lateral,
    climb,
    heading: angle(a.heading - m.heading),
    range: Math.hypot(along, offset, vertical),
    rate,
  }
}
