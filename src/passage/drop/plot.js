import { damp, limits, verticalSpeed } from '../airship.js'
import { response } from '../trim.js'
import { fitted, liftDemand, lockOf } from './boreas.js'
import { liftCorrection, trimPowered } from './automatic-trim.js'
import { clamp, geographic, tick } from '../route.js'
export { rotation } from '../chart.js'
import { breach, rangeTo, infringement, stationLimits } from './station.js'
import { riskSeconds, latestDrop, feeFor, age, releaseLift, settleLift, without } from './release.js'

// Same north-up paper and north as the bridge table, zoomed around
// the actual field. Only S04 and the pencil marks are to scale.
export const centre = 96,
  radius = 65,
  edge = 86
export function offset(point, site) {
  const d = geographic({ s: point.s - site.s, t: point.t - site.t })
  const k = radius / site.radius
  return { dx: d.east * k, dy: -d.north * k }
}
export function pin(point, site) {
  const { dx, dy } = offset(point, site)
  const fit = Math.max(Math.abs(dx), Math.abs(dy)) / edge
  return {
    x: centre + dx / Math.max(1, fit),
    y: centre + dy / Math.max(1, fit),
    off: fit > 1,
    direction: Math.atan2(dy, dx),
  }
}
export const tape = (site, h) =>
  centre + clamp(((site.high + site.low - 2 * h) / (site.high - site.low)) * 54, -82, 82)
// The last point alone can miss an excursion followed by a recovery.
// Estimate both extremes through inflation using just the current load
// and vertical controls. A gust or loss of the lock may change the result.
export function liftEstimate(r, item, seconds, after = item ? without(r, item) : r.trim) {
  const { altitude, climb, holdAltitude, setAltitude, gyro } = r.ship
  const a = { altitude, climb, holdAltitude: gyro && holdAltitude, setAltitude }
  const lock = gyro && lockOf(r),
    grade = fitted(r)
  const auto = trimPowered(r)
  let heave = r.delivery.heave
  const load = response(item ? r.trim : after)
  load.liftBias = lock ? lock.lift : 0
  function step() {
    load.heave = auto ? heave - liftCorrection(heave) : heave
    if (lock) {
      const command = liftDemand(lock.altitude, a, load.heave)
      load.liftBias = damp(load.liftBias, clamp(command, -grade.lift, grade.lift), grade.servo, tick)
    }
    a.climb = verticalSpeed(a, 0, tick, tick, limits, load)
    a.altitude += a.climb * tick
    heave = settleLift(heave, tick)
  }
  if (item) {
    // The catch trips after the next motion tick, still carrying the
    // whole load. Include that tick of residual lift and servo travel.
    step()
    heave += releaseLift(item)
    load.lift = response(after).lift
  }
  const start = a.altitude
  let peak = start,
    low = start
  const frames = Math.round(seconds / tick)
  for (let i = 0; i < frames; i++) {
    step()
    peak = Math.max(peak, a.altitude)
    low = Math.min(low, a.altitude)
  }
  return { peak, low, rise: peak - start }
}
export function forecast(r) {
  const fix = r.station
  const { hatch, ground, altitude, climb, site } = fix
  const last = latestDrop(r)
  const opening = last?.location === 'falling'
  const seconds = opening ? riskSeconds - age(r, last) : riskSeconds
  const estimate = {
    s: hatch.s + seconds * ground.s,
    t: hatch.t + seconds * ground.t,
    altitude: altitude + seconds * climb,
  }
  const distance = rangeTo(estimate, site)
  const staged = !opening && r.airCrane?.stage === 'staged' ? r.airCrane.item : null
  const lift = opening || staged ? liftEstimate(r, staged, seconds) : null
  if (lift) {
    const sinking = lift.low < site.low || (lift.peak <= site.high && altitude - lift.low > lift.rise)
    estimate.altitude = sinking ? lift.low : lift.peak
  }
  const caution = breach(site, distance, estimate.altitude)
  return { fix, last, opening, seconds, estimate, distance, caution, lift }
}

export const timeLeft = (seconds) => (Math.ceil(seconds * 10 - 1e-7) / 10).toFixed(1)
export function bulletin(r, { fix, last, opening, seconds, caution }) {
  const failure = last?.drop.failure
  const what = last && 'Case ' + (r.job.manifest.indexOf(last.id) + 1)
  const warning =
    caution &&
    { radius: 'Drifting out', high: 'Rising above band', low: 'Sinking below band' }[caution.limit]
  if (opening) {
    const time = timeLeft(seconds) + ' s to clear'
    if (failure) return ['lost', '×', what + ' lost', infringement(failure) + ' · ' + time]
    return [
      warning ? 'caution' : 'active',
      '◴',
      what + ' · ' + time,
      warning || 'Opening canopy · Hold both limits',
    ]
  }
  if (last && (r.delivery.paidAt != null || age(r, last) - riskSeconds <= 4)) {
    if (failure) return ['lost', '×', what + ' lost', infringement(failure) + ' · 0 ℳ']
    return ['won', '✓', what + ' delivered', 'Canopy clear · +' + feeFor(r.job, last.id) + ' ℳ']
  }
  if (fix.error) return ['outside', '×', fix.status, 'Return inside both limits']
  const slow = 'Stay below ' + stationLimits.speed + ' m/s for ' + stationLimits.seconds + ' s'
  if (caution?.limit === 'high' && r.airCrane?.stage === 'staged' && fix.parked)
    return ['caution', '!', 'Lift may exceed ceiling', 'H to stow · Descend before release']
  if (warning)
    return [
      'caution',
      '!',
      warning,
      fix.parked ? 'Ready · Wait for a better margin' : fix.slow ? fix.status : slow,
    ]
  if (fix.parked)
    return ['ready', '✓', 'On station', 'Ready · Hold both limits for ' + riskSeconds + ' s']
  if (!fix.slow) return ['fast', '→', 'Drifting too fast', slow]
  return ['settling', '…', fix.status, 'Keep ground speed low']
}
