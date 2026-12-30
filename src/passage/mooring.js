import { motion } from './airship.js'
import { angle, deg, mix, observerAt, ports, ramp, rangeToPort, route, vector, wrap } from './route.js'

// Station zero is the end of the nose fitting in airship.py. The mooring
// apron is half a metre above the relief, flush with the two boarding stages.
export const pin = 125
export const berthHeight = 24.28
export const zone = Object.freeze({ local: 740, cruise: 5200, lee: 1500, exposed: 4200 })

export function mast(id) {
  const { s, t, dir, elevation } = ports[id]
  const ground = elevation + 0.5
  const altitude = ground + berthHeight
  const heading = wrap(route.course + (dir === 1 ? 0 : 180))
  const observer = observerAt({ s, t, heading, altitude, pitch: 0, roll: 0 })
  return {
    id,
    s,
    t,
    dir,
    heading,
    altitude,
    ground,
    latitude: observer.latitude,
    longitude: observer.longitude,
  }
}

export const masts = Object.fromEntries(Object.keys(ports).map((id) => [id, mast(id)]))
export function alongside(id) {
  const m = masts[id]
  return { s: m.s - pin * m.dir, t: m.t, altitude: m.altitude, heading: m.heading, pitch: 0, roll: 0 }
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
  const along = (m.s - nose.s) * m.dir
  const offset = (nose.t - m.t) * m.dir
  const vertical = nose.altitude - m.altitude
  const closing = (v.s - dz * yaw - dx * shortening) * m.dir
  const lateral = (v.t + dx * yaw - dz * shortening) * m.dir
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
