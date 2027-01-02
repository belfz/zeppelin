import { damaged, needsRepair } from '../breakage.js'
import { matchesLot } from '../logistics.js'
import { project } from './station.js'
import { tick } from '../route.js'
import { weigh } from '../trim.js'
import { loadChanged, trimOutput } from './automatic-trim.js'

// Separation is t=0. Scoring includes the final tick of inflation. Both
// the photo camera and the instruments read this clock, never advance it.
export const riskTicks = 312
export const riskSeconds = riskTicks * tick
export const dropFloor = -26.4
// The signed lot determines what can leave at this stop. A through load
// stays on its bed and still contributes to the projected trim.
export function fieldLot(job, index) {
  const lot = job.lots[index]
  return (!!lot?.rig || lot?.form === 'bathyscaphe') && (!job.route || lot.to === job.at + 1)
}
export const underway = (r) => r.freight.find((item) => item.location === 'falling')
export const remaining = (r) =>
  r.freight.filter(
    (item, i) =>
      fieldLot(r.job, i) && (item.location === 'secured' || item.location === 'hook'),
  )
export const latestDrop = (r) =>
  r.freight.reduce((last, f) => (f.drop && (!last || f.drop.start > last.drop.start) ? f : last), null)
export const age = (r, item) => (r.steps - item.drop.start) * tick
export function feeFor(job, id) {
  const i = job.manifest.indexOf(id)
  return fieldLot(job, i) ? job.lots[i].fee : 0
}
export const earned = (r) =>
  r.freight.reduce((n, f) => n + (f.location === 'delivered' ? feeFor(r.job, f.id) : 0), 0)

// Keep the original bed reserved for a cancelled traverse. Only the single
// suspension point moves in the mass model, independent of the art's sway.
export function suspend(r, item, pose) {
  if (
    !r.delivery ||
    r.phase !== 'cruise' ||
    !item?.rig ||
    damaged(r, item) ||
    !fieldLot(r.job, r.freight.indexOf(item)) ||
    !['secured', 'hook'].includes(item.location) ||
    r.freight.some((f) => f !== item && f.location === 'hook')
  )
    return false
  item.location = 'hook'
  item.suspension = { x: pose.x, y: pose.y }
  return true
}
export function secure(item) {
  if (item?.location !== 'hook') return false
  item.location = 'secured'
  delete item.suspension
  return true
}
export function without(r, item) {
  return weigh(
    r.freight.filter((f) => f !== item),
    r.fuel,
    r.ballast,
  )
}
export function interlock(r) {
  const h = r.airCrane
  if (!r.delivery || r.phase !== 'cruise' || r.helm || r.port || !r.sealed || r.rate !== 1 || r.impact)
    return 'Visit S04 at the field.'
  if (underway(r)) return 'Wait for full inflation.'
  if (!h || h.stage !== 'staged' || h.door !== 1) return 'Open the doors and lower through S04.'
  const { item, pose: p } = h
  if (damaged(r, item)) return needsRepair(item)
  const i = r.freight.indexOf(item)
  if (
    !fieldLot(r.job, i) ||
    item.location !== 'hook' ||
    !matchesLot(r.job, item, i) ||
    item.drop
  )
    return 'Attach a rigged case from this order.'
  const [x, y] = r.delivery.hatch
  if (
    p.turn !== 0 ||
    p.sling !== 1 ||
    Math.hypot(p.x - x, p.y - y, p.z - dropFloor) > 0.002 ||
    Math.hypot(item.suspension.x - x, item.suspension.y - y) > 0.002
  )
    return 'Align the load below the hull.'
  const obs = r.station
  return obs.parked ? '' : obs.status
}
export function requestRelease(r) {
  if (r.paused || r.airCrane?.pending) return 'Wait for the catch.'
  const reason = interlock(r)
  if (reason) return reason
  r.airCrane.pending = true
  return ''
}

export const releaseLift = (item) => item.mass * 0.0046
export const settleLift = (heave, seconds) => (heave < 1e-5 ? 0 : heave * Math.exp(-seconds / 7.6))

function separate(r, h) {
  const { item, pose: p } = h
  const { ship: a, station: obs } = r
  item.drop = {
    start: r.steps,
    separatedAt: r.elapsed,
    weatherTick: r.delivery.localTicks,
    origin: project(a, [p.x, p.y, p.z]),
    heading: a.heading,
    pitch: a.pitch,
    roll: a.roll,
    velocity: { s: obs.ground.s, t: obs.ground.t, up: a.climb },
    failure: null,
  }
  item.location = 'falling'
  item.bay = null
  item.x = item.y = item.z = null
  item.rotation = 0
  delete item.suspension
  // Releasing load increases excess lift until the crew re-trims. This is
  // a transient climb demand, not an instantaneous altitude adjustment.
  r.delivery.heave += releaseLift(item)
  h.separated?.(item)
}

export function advanceRelease(r) {
  const h = r.airCrane
  if (h?.pending) {
    // Consume this edge even on refusal. A later lull never trips a
    // catch armed by a previous key press or interrupted operation.
    h.pending = false
    h.reason = interlock(r)
    if (!h.reason) separate(r, h)
  }
  const item = underway(r)
  if (!item) return
  const { drop } = item
  const fault = r.station.error
  if (!drop.failure && fault) drop.failure = { ...fault, step: r.steps }
  if (r.steps - drop.start >= riskTicks) {
    item.location = drop.failure ? 'lost' : 'delivered'
    drop.end = r.steps
    return !remaining(r).length
  }
}

// A large asymmetry induces a small sideways slip. The bounded lift
// correction bleeds away over several seconds, even if the captain walks.
export function unloadResponse(r, load, seconds) {
  const d = r.delivery
  if (!d) return load
  // The departure trim is compensated at the mast. Only a new load
  // distribution needs to be balanced while making little headway.
  const changed = loadChanged(r)
  const correction = r.upgrades?.['auto-trim'] && trimOutput(r, load.list, changed)
  const list = load.list + (correction?.roll ?? 0)
  const heave = d.heave - (correction?.lift ?? 0)
  // Keep the uncorrected pulse on the ship. Damping an already reduced
  // value here would compound the correction and hide it on power loss.
  d.heave = settleLift(d.heave, seconds)
  const leeway = changed ? list * 0.16 * Math.max(0, 1 - Math.abs(r.ship.airspeed) / 24) : 0
  return { ...load, list, heave, leeway }
}
