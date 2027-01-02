import { outposts } from './outposts.js'
import { motion, hold, limits } from '../airship.js'
import { groundStep } from '../relief.js'
import { response } from '../trim.js'
import { deg, mix, ramp, route, tick, vector, bearing } from '../route.js'

// All times here use the 60 Hz simulation. The angular attitude convention
// is the inverse of the scene's world-to-ship transform (terrain.js).
export const stationLimits = Object.freeze({
  speed: 1.35,
  seconds: 3,
  local: 970,
  fullWind: 4400,
  approach: 8200,
})
export const settlingTicks = Math.round(stationLimits.seconds / tick)
export const waterLimits = Object.freeze({ reserve: 36, minimum: 39, climb: 0.35, turn: 0.8 })
export function station(plan) {
  return { direct: false, hatch: [...plan.loading], localTicks: 0, settled: 0, heave: 0 }
}

// Include both tips at any heading, the hatch offset and one full terrain
// cell. A maximum over the sampled posts bounds both rendered triangles.
export function safeSite(site, terrain) {
  const b = site.radius + 150
  const { s, t, low, high } = site
  if (!(
    low < high &&
    high <= limits.ceiling &&
    site.wind > 0 &&
    site.gust >= site.wind &&
    site.gust < limits.ahead
  ))
    return false
  const lake = site.water != null
  if (lake) {
    // At this height the land field's 120 m buffer would exclude every
    // lake. Instead require level, open water under the entire manoeuvre,
    // including the outermost contact triangles and the lowered load.
    if (!terrain.waterline || low - site.water < waterLimits.minimum) return false
  } else {
    if (terrain.waterline && !(terrain.waterline(s, t) > 80)) return false
    if (terrain.ceiling) return terrain.ceiling(s - b, t - b, s + b, t + b) + 120 < low
  }
  for (let i = Math.floor((s - b) / groundStep); i <= Math.ceil((s + b) / groundStep); i++)
    for (let j = Math.floor((t - b) / groundStep); j <= Math.ceil((t + b) / groundStep); j++) {
      const x = i * groundStep,
        y = j * groundStep
      const height = terrain.elevation(x, y)
      const clear = lake ? terrain.waterline(x, y) < 0 && height === site.water : height + 120 < low
      if (!clear) return false
    }
  return true
}

export function project(ship, [x, y, z]) {
  const pitch = ship.pitch * deg,
    roll = ship.roll * deg
  const forward = vector(ship.heading)
  const vertical = z * Math.cos(roll) - y * Math.sin(roll)
  const right = y * Math.cos(roll) + z * Math.sin(roll)
  const aft = (x - 125) * Math.cos(pitch) + vertical * Math.sin(pitch)
  return {
    s: ship.s - aft * forward.s - right * forward.t,
    t: ship.t - aft * forward.t + right * forward.s,
    altitude: ship.altitude + vertical * Math.cos(pitch) - (x - 125) * Math.sin(pitch),
  }
}

export const rangeTo = (a, b) => Math.hypot(a.s - b.s, a.t - b.t)
export const siteRate = (ship, site) =>
  site
    ? mix(1, route.compression, ramp(stationLimits.local, stationLimits.fullWind, rangeTo(ship, site)))
    : route.compression

// A mountain breeze opposes the inbound course on either leg. A gust
// builds over several seconds, veers across the ship and then subsides.
// Use a smooth deterministic pulse train so waiting and retrying is viable.
// The radius, altitude, camera, equipment and frame rate play no role.
export function gust(site, ticks) {
  const t = ticks * tick
  const period = 31 + (site.seed % 6)
  const u = t + (site.seed % 5)
  const index = Math.floor(u / period)
  const phase = u - index * period
  const a = 1.73 * index + site.seed
  const onset = 5 + Math.sin(a) * 2.5
  // The exposed ridge gets longer, sustained gusts. Tie the profile
  // to the published weather seed, including on the return leg.
  const exposed = site.seed === outposts.ridge.site.seed
  const end = onset + (exposed ? 14.5 : 13) + Math.cos(a * 2.13) * 2.7
  const curve = ramp(onset, onset + 4.3, phase) * (1 - ramp(end - 4.6, end, phase))
  const strength = (0.87 + 0.13 * Math.cos(a * 0.55)) * curve
  const shear = Math.sin(index * 2.06 + site.seed) * 0.75
  // Deflect the additional wind, leaving some gusts predominantly axial.
  const shift = (site.gust - site.wind) * strength
  const cross = shear * shift
  // Valley walls shelter the lee side. At the ridge a veering gust
  // keeps its full speed. Its vector still cannot exceed the forecast.
  const along = exposed
    ? Math.sqrt((site.wind + shift) ** 2 - cross ** 2)
    : site.wind + shift * Math.sqrt(1 - shear * shear)
  const dir = vector(site.from)
  return {
    s: -along * dir.s - cross * dir.t,
    t: -along * dir.t + cross * dir.s,
    trend:
      phase < onset || phase >= end
        ? 'Lull'
        : phase < onset + 4.3
          ? 'Building'
          : phase > end - 4.6
            ? 'Easing'
            : 'Gust',
  }
}

export function breeze(ship, site, ticks, ambient) {
  const distance = rangeTo(ship, site)
  if (distance >= stationLimits.approach) return ambient
  const wind = gust(site, ticks)
  const factor = ramp(stationLimits.local - 180, stationLimits.local, distance)
  const dir = vector(site.from, -site.wind)
  const outside = ramp(stationLimits.fullWind, stationLimits.approach, distance)
  return {
    s: mix(mix(wind.s, dir.s, factor), ambient.s, outside),
    t: mix(mix(wind.t, dir.t, factor), ambient.t, outside),
    trend: factor < 1 ? wind.trend : outside ? 'Shifting' : 'Steady',
  }
}

// Include the surveyed edge. Only discard sub-micrometre noise from
// rotating a point relative to a chart origin hundreds of kilometres away.
export function breach(site, range, altitude) {
  if (range - site.radius > 1e-7) return { limit: 'radius', margin: range - site.radius }
  if (site.low - altitude > 1e-7) return { limit: 'low', margin: site.low - altitude }
  if (altitude - site.high > 1e-7) return { limit: 'high', margin: altitude - site.high }
  return null
}
export function infringement({ limit, margin }) {
  const reason = { radius: 'Outside circle', low: 'Too low', high: 'Too high' }[limit]
  // At 60 Hz the first boundary crossing is often only centimetres.
  const extent =
    margin < 0.001
      ? '<1 mm'
      : margin < 0.1
        ? (100 * margin).toFixed(1) + ' cm'
        : margin.toFixed(1) + ' m'
  return reason + ' by ' + extent
}

// A low-slung bathyscaphe needs a steady winch platform as well as a
// low ground speed. Do not count a dive through the release band.
function motionProblem(site, ship, ground) {
  if (!(ground.speed <= stationLimits.speed)) return 'Passing through'
  if (site.water != null) {
    if (Math.abs(ship.climb) > waterLimits.climb)
      return 'Level off · Keep climb or descent below ' + waterLimits.climb + ' m/s'
    if (Math.abs(ship.turn) > waterLimits.turn) return 'Steady the heading'
  }
  return ''
}

export function observe(r) {
  const {
    ship,
    wind,
    delivery,
    job: { site },
  } = r
  const hatch = project(ship, delivery.hatch)
  const range = rangeTo(hatch, site)
  const ground = motion(ship, wind)
  const error = breach(site, range, ship.altitude)
  const reason = motionProblem(site, ship, ground)
  const slow = !reason
  const parked = !error && slow && delivery.settled >= settlingTicks
  const status =
    (error && infringement(error)) ||
    reason ||
    (parked ? 'Parked' : 'Settling · ' + ((settlingTicks - delivery.settled) * tick).toFixed(1) + ' s')
  return {
    hatch,
    range,
    site,
    ground,
    altitude: ship.altitude,
    climb: ship.climb,
    wind,
    direction: bearing(-wind.s, -wind.t),
    error,
    slow,
    parked,
    status,
  }
}

// Keep only the last 24 seconds of fixes. A new chart or a restored
// session starts a clean pencil trace without changing the saved flight.
const traces = new WeakMap()
export const traceOf = (r) => traces.get(r.delivery) || []
export function advanceStation(r) {
  const d = r.delivery
  if (rangeTo(r.ship, r.job.site) > stationLimits.local) {
    d.settled = 0
    traces.delete(d)
    return
  }
  d.localTicks++
  const obs = observe(r)
  if (d.localTicks % 15 === 0) {
    const trace = traceOf(r)
    if (!trace.length) traces.set(d, trace)
    trace.push(obs.hatch)
    if (trace.length > 96) trace.shift()
  }
  d.settled = !obs.error && obs.slow ? Math.min(d.settled + 1, settlingTicks) : 0
}

// At low forward speed the descent may finish above the foothills,
// well short of the lake. Check the planned inbound line at
// the current closing speed less the forecast wind, with room for the bow.
function clearsBank(r, site, level) {
  const { ship, terrain } = r
  const distance = rangeTo(ship, site)
  const speed = Math.max(1, r.fix.closing - site.gust)
  for (let d = 0; d < distance; d += 100) {
    const height = Math.max(level, ship.altitude - limits.climb * (d + 125) / speed)
    const s = mix(ship.s, site.s, d / distance)
    const t = mix(ship.t, site.t, d / distance)
    if (terrain.elevation(s, t) + waterLimits.reserve > height) return false
  }
  return true
}

// Existing bridge detents have local meanings when navigating to a field.
// These are one-time orders. There is no position feedback or gust tracking.
export function stationOrder(r, action) {
  const { dropTarget: site, ship } = r
  if (rangeTo(ship, site) > stationLimits.approach)
    return site.water != null ? 'Wait for the lake signal at 8.2 km.' : 'Wait for the field signal at 8.2 km.'
  if (action === 'pattern') {
    const level = (site.low + site.high) * 0.5
    if (site.water != null && r.crash && !clearsBank(r, site, level))
      return 'Cross the shore before descending to the buoys.'
    if (!hold(ship, 'altitude', true, level)) return 'Gyropilot offline. Descend by hand.'
  } else {
    ship.order = site.wind
    if (ship.gyro) hold(ship, 'heading', true, site.from)
  }
  return ''
}

export function brakingRange(r, obs) {
  // Tail of the standard first-order braking response after the long
  // constant-deceleration stroke. The gust estimate is intentionally local.
  const initial = Math.max(0, r.ship.airspeed - obs.site.wind)
  const brake = limits.braking * response(r.trim).drive
  const tail = Math.min(initial, brake / 0.49)
  return (initial ** 2 - tail ** 2) / (2 * brake) + tail / 0.49
}
