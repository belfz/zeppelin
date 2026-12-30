import { angle, clamp, deg, route } from '../route.js'
import { breach, rangeTo, infringement, stationLimits } from './station.js'
import { riskSeconds, latestDrop, feeFor, age } from './release.js'

// Same course-up paper and north as the bridge table, zoomed around
// the actual field. Only S04 and the pencil marks are to scale.
export const centre = 96,
  radius = 65,
  edge = 86
export function pin(point, site) {
  const k = radius / site.radius
  const dx = (point.s - site.s) * k,
    dy = (point.t - site.t) * k
  const fit = Math.max(Math.abs(dx), Math.abs(dy)) / edge
  return {
    x: centre + dx / Math.max(1, fit),
    y: centre + dy / Math.max(1, fit),
    off: fit > 1,
    direction: Math.atan2(dy, dx),
  }
}
export const rotation = (heading) => angle(heading - route.course) * deg
export const tape = (site, h) =>
  centre + clamp(((site.high + site.low - 2 * h) / (site.high - site.low)) * 54, -82, 82)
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
  const caution = breach(site, distance, estimate.altitude)
  return { fix, last, opening, seconds, estimate, distance, caution }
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
  if (last && age(r, last) - riskSeconds <= 4) {
    if (failure) return ['lost', '×', what + ' lost', infringement(failure) + ' · 0 ℳ']
    return ['won', '✓', what + ' delivered', 'Canopy clear · +' + feeFor(r.job, last.id) + ' ℳ']
  }
  if (fix.error) return ['outside', '×', fix.status, 'Return inside both limits']
  const slow = 'Stay below ' + stationLimits.speed + ' m/s for ' + stationLimits.seconds + ' s'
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
