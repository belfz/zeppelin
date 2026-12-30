import { angle, bearing, clamp, deg, vector } from '../route.js'
import { damp, hold } from '../airship.js'
import { rangeTo } from './station.js'

// The two sets of stops on the differential are in m/s of telegraph
// order, degrees of heading demand and m/s of vertical command. Neither
// drive has a position, velocity, weather or scoring override.
export const instruments = [
  { name: 'Mk I', price: 300, motor: 1.55, helm: 8, lift: 0.82, servo: 0.66, feedback: 0.084 },
  { name: 'Mk II', price: 900, motor: 4.7, helm: 18, lift: 1.94, servo: 2.18, feedback: 0.16 },
]
export const fitted = (r) => instruments[(r?.upgrades?.boreas?.length || 0) - 1]
export function canFitBoreas(r, grade) {
  const next = (r.upgrades.boreas?.length || 0) + 1
  const part = instruments[grade - 1]
  if (!part || !Number.isInteger(grade)) return 'Unknown instrument.'
  if (grade < next) return 'Already fitted.'
  if (grade > next) return 'Fit Mk I first.'
  if (!r.port || r.phase !== 'berth') return 'Fit instruments at a mast.'
  if (r.job) return 'Finish the active order first.'
  if (r.balance < part.price) return 'Earn another ' + (part.price - r.balance) + ' ℳ.'
  return ''
}
export function fitBoreas(r, grade) {
  const error = canFitBoreas(r, grade)
  if (error) return error
  const price = instruments[grade - 1].price
  const opening = r.balance
  r.balance -= price
  r.upgrades.boreas ??= []
  r.upgrades.boreas.push({
    price,
    utc: r.clock.utcMs,
    port: r.port,
    after: r.receipts.at(-1)?.id ?? null,
    opening,
    balance: r.balance,
  })
  return ''
}
export const lockOf = (r) => r?.delivery?.lock
export function acquireProblem(r) {
  if (!fitted(r)) return 'Fit Boreas at the freight office.'
  if (!r.helm || r.phase !== 'cruise' || !r.dropTarget || r.rate !== 1)
    return 'Take the helm at the plotted field.'
  if (!r.ship.gyro) return 'Restore the gyropilot first.'
  const spot = r.station
  if (!spot.parked) return 'Park over the field first · ' + spot.status
  if (Math.abs(angle(r.ship.heading - spot.site.from)) > 25 || Math.abs(r.ship.turn) > 1)
    return 'Steady the bow into wind with Z.'
  return ''
}
export function disengage(r) {
  if (!lockOf(r)) return
  delete r.delivery.lock
  // Leave the ordinary holds and telegraph steady at the prevailing
  // wind. A temporary correction must never become a permanent order.
  if (r.phase === 'cruise' && !r.impact) {
    r.ship.order = r.job.site.wind
    if (r.ship.gyro) hold(r.ship, 'heading', true, r.job.site.from)
  }
}
export function switchBoreas(r) {
  if (lockOf(r)) {
    disengage(r)
    return ''
  }
  const problem = acquireProblem(r)
  if (problem) return problem
  // Record exactly where the captain chose to park the hatch. The
  // instrument does not quietly move a precarious lock to the centre.
  const { hatch, altitude, site } = r.station
  r.delivery.lock = { s: hatch.s, t: hatch.t, altitude, motor: 0, helm: 0, lift: 0, limited: false }
  r.ship.order = site.wind
  hold(r.ship, 'heading', true, site.from)
  hold(r.ship, 'altitude', true, altitude)
  return ''
}
export function checkLock(r) {
  if (!lockOf(r)) return
  if (!r.dropTarget || r.phase !== 'cruise' || !r.ship.gyro || r.station.error) disengage(r)
}
export const liftDemand = (target, ship, heave) =>
  (target - ship.altitude) * 0.27 - ship.climb * 0.67 - heave * 0.57

export function regulate(r, input, load, dt) {
  const p = lockOf(r)
  if (!p) return load
  if (!r.ship.gyro || !r.dropTarget || (r.helm && (input.steer || input.throttle || input.lift))) {
    disengage(r)
    return load
  }
  const g = fitted(r),
    a = r.ship
  const { wind, hatch, site, ground } = r.station
  // Resolve the measured wind, position error and residual drift into
  // a desired air velocity in chart space. The gyropilot steers towards
  // the requested heading while the engines spool up to the new order.
  const forward = vector(site.from)
  const ds = (p.s - hatch.s) * g.feedback - ground.s * 0.28 - wind.s
  const dtSide = (p.t - hatch.t) * g.feedback - ground.t * 0.28 - wind.t
  const along = ds * forward.s + dtSide * forward.t
  const across = dtSide * forward.s - ds * forward.t
  const motor = Math.hypot(Math.max(0.5, along), across) - site.wind
  const helm = Math.atan2(across, Math.max(0.5, along)) / deg
  const lift = liftDemand(p.altitude, a, load.heave || 0)
  p.limited = false
  function move(name, demand) {
    if (Math.abs(demand) > g[name]) p.limited = true
    return damp(p[name], clamp(demand, -g[name], g[name]), g.servo, dt)
  }
  p.motor = move('motor', motor)
  p.helm = move('helm', helm)
  p.lift = move('lift', lift)
  a.order = site.wind + p.motor
  hold(a, 'heading', true, site.from + p.helm)
  return { ...load, liftBias: p.lift }
}

// Use the same physical outputs on the binnacle, the helm strip and S04.
// Arrow = commanded air vector relative to the neutral headwind order.
export function indication(r) {
  const grade = fitted(r),
    p = lockOf(r)
  if (!p)
    return {
      grade,
      state: grade ? 'Standby' : 'Not fitted',
      effort: 0,
      direction: null,
      thrust: 0,
      helm: 0,
      lift: 0,
    }
  const { site } = r.job
  const commanded = vector(site.from + p.helm, site.wind + p.motor)
  const neutral = vector(site.from, site.wind)
  const ds = commanded.s - neutral.s,
    dt = commanded.t - neutral.t
  const thrust = p.motor / grade.motor,
    helm = p.helm / grade.helm,
    lift = p.lift / grade.lift
  const effort = Math.max(Math.abs(thrust), Math.abs(helm), Math.abs(lift))
  const state = p.limited ? 'At limit' : effort > 0.055 ? 'Correcting' : 'Holding'
  const direction = Math.hypot(ds, dt) > 0.085 ? bearing(ds, dt) : null
  return {
    grade,
    state,
    effort,
    direction,
    thrust,
    helm,
    lift,
    target: p,
    error: rangeTo(r.station.hatch, p),
  }
}
