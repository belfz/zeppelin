import { angle, bearing, clamp, deg, mix, ramp, route, vector, wrap } from './route.js'
import { fullAhead } from '../airframe-rig.js'
export { hingeLimits } from '../airframe-rig.js'

// Speeds in m/s, bearings in degrees clockwise from chart north. The order
// telegraph selects airspeed, never groundspeed. Astern is for the last few
// metres at the mast. These are the stock limits before engine fitting.
export const limits = Object.freeze({
  astern: -4,
  ahead: fullAhead,
  climb: 5,
  ceiling: 3900,
  rudder: 4.6,
  orderRate: 7,
  acceleration: 1.8,
  braking: 2.8,
})
export const winds = {
  calm: { s: 0, t: 0 },
  crosswind: { s: 0, t: 2.4 },
  foehn: { s: 1.92, t: 1.44 },
}

export function equip(ship, speed = route.cruise, tuning = limits) {
  Object.assign(ship, {
    airspeed: speed,
    order: speed,
    rpm: Math.abs(speed) / tuning.ahead,
    turn: 0,
    climb: 0,
    holdHeading: false,
    holdAltitude: false,
    setHeading: ship.heading,
    setAltitude: ship.altitude,
    gyro: true,
  })
  return ship
}

export function hold(ship, axis, on, target) {
  if (on && !ship.gyro) return false
  if (axis === 'heading') {
    ship.setHeading = wrap(target ?? ship.heading)
    ship.holdHeading = on
  } else if (axis === 'altitude') {
    ship.setAltitude = clamp(target ?? ship.altitude, 0, limits.ceiling)
    ship.holdAltitude = on
  } else throw Error('Unknown gyropilot axis')
  return true
}

export function motion(ship, wind) {
  const air = vector(ship.heading, ship.airspeed)
  if (ship.slip) {
    const lateral = vector(ship.heading + 90, ship.slip)
    air.s += lateral.s
    air.t += lateral.t
  }
  const s = ship.tow?.s ?? air.s + wind.s,
    t = ship.tow?.t ?? air.t + wind.t
  const speed = Math.hypot(s, t)
  return { s, t, speed, track: speed < 0.05 ? null : bearing(s, t) }
}

// A fixed course to steer. Once set, no GPS-like tracking takes place.
// At insufficient airspeed the captain cannot cancel the wind.
export function steering(course, airspeed, wind) {
  const unit = vector(course)
  const cross = unit.s * wind.t - unit.t * wind.s
  if (airspeed < 0.1 || Math.abs(cross) >= airspeed) return null
  const closing = Math.sqrt(airspeed ** 2 - cross ** 2) + unit.s * wind.s + unit.t * wind.t
  if (closing <= 0) return null
  return wrap(course - Math.asin(cross / airspeed) / deg)
}

export function damp(value, target, response, seconds) {
  return value + (target - value) * -Math.expm1(-response * seconds)
}

// The S04 plot can run this one axis ahead on a copy of the controls.
export function verticalSpeed(ship, lift, dt, voyage, tuning, load) {
  const rate = voyage / dt
  const climbLimit = tuning.climb * (load?.lift ?? 1)
  const vertical = ship.holdAltitude
    ? clamp(((ship.setAltitude - ship.altitude) * 0.65) / rate, -climbLimit, climbLimit)
    : lift * climbLimit
  const buoyancy = load?.heave ?? 0
  const demand = load?.liftBias ? clamp(vertical + load.liftBias, -climbLimit, climbLimit) : vertical
  return damp(ship.climb, demand + buoyancy, 1.45, dt)
}

// Orders and surfaces respond in real seconds so a key tap means the same
// thing at the mast and in cruise. Only the resulting velocity advances the
// chart in voyage seconds. The wind never enters the heading controller.
export function fly(ship, input, wind, dt, voyage, tuning = limits, load, floor = tuning.floor ?? 0) {
  const { throttle = 0, steer = 0, lift = 0 } = input
  if (steer || !ship.gyro) ship.holdHeading = false
  if (lift || !ship.gyro) ship.holdAltitude = false
  ship.order = clamp(ship.order + throttle * tuning.orderRate * dt, tuning.astern, tuning.ahead)
  const error = ship.order - ship.airspeed
  // The clutch shortens both the initial pull and the final easing into
  // an order. Leave braking, astern and close work at the mast alone.
  const pull =
    error > 0 && tuning.accelerationTime < 1
      ? dt / mix(1, tuning.accelerationTime, ramp(10, 20, ship.airspeed))
      : dt
  const change = error * -Math.expm1(-0.49 * pull)
  const drive = pull * (load?.drive ?? 1)
  ship.airspeed += clamp(change, -tuning.braking * drive, tuning.acceleration * drive)
  ship.rpm = damp(ship.rpm, Math.abs(ship.order) / tuning.ahead, 1.8, dt)

  const steeringRate =
    tuning.rudder *
    (load?.rudder ?? 1) *
    (0.44 + 0.56 * Math.min(1, Math.abs(ship.airspeed) / route.cruise))
  const turn = ship.holdHeading
    ? clamp(angle(ship.setHeading - ship.heading) * 0.75, -steeringRate, steeringRate)
    : steer * steeringRate +
      (!ship.gyro && !steer && load ? (load.list * 0.047 * Math.max(0, ship.airspeed - 10)) / 20 : 0)
  ship.turn = damp(ship.turn, turn, 1.75, dt)
  ship.heading = wrap(ship.heading + ship.turn * dt)

  ship.climb = verticalSpeed(ship, lift, dt, voyage, tuning, load)
  if (load?.leeway != null) ship.slip = damp(ship.slip ?? 0, load.leeway, 0.7, dt)
  ship.altitude = clamp(ship.altitude + ship.climb * voyage, floor, tuning.ceiling)
  if (ship.altitude === floor || ship.altitude === tuning.ceiling) ship.climb = 0
  ship.pitch = damp(ship.pitch, ship.climb * 0.85 + (load?.pitch ?? 0), 1.35, dt)
  ship.roll = damp(ship.roll, ship.turn * 0.86 + (load?.list ?? 0), 1.12, dt)
  const ground = motion(ship, wind)
  ship.s += ground.s * voyage
  ship.t += ground.t * voyage
}
