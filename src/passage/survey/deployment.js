import { tick, ramp } from '../route.js'
import { castOff, surveying } from './contract.js'
import { releaseLift } from '../drop/release.js'
import {
  releaseProblem,
  separationTime,
  splash,
  surveyHatch,
  surveyTravel,
  waterContact,
} from './physics.js'

const downTicks = Math.round(separationTime / tick)
const doors = 1.5

export function launchProblem(r) {
  if (!surveying(r) || r.freight[0]?.location !== 'secured' || r.delivery.paidAt != null)
    return 'No bathyscaphe aboard.'
  if (r.phase !== 'cruise' || !r.sealed || r.port || r.impact) return 'Undock and fly to the lake first.'
  if (r.raid || r.sortie) return 'Wait for the all-clear.'
  if (!r.dropTarget) return 'Select the lake on the chart first.'
  return releaseProblem(r)
}

// Opening the hatch is reversible. Only the catch at the bottom of the
// stroke can change the manifest. No animation event or timer owns it.
export function beginDeployment(r) {
  if (r.paused || r.deployment) return 'Wait for the winch.'
  const error = launchProblem(r)
  if (error) return error
  r.deployment = { start: r.steps, reversal: null, reason: '' }
  return ''
}

export function recall(r, reason = 'Lift cancelled. The bathyscaphe is back aboard.') {
  const d = r.deployment
  if (!d || d.reversal != null || r.freight[0].drop) return false
  d.reversal = r.steps
  d.reason = reason
  return true
}

export function hoistPose(r) {
  const d = r.deployment
  if (!d) return { open: 0, lift: 0 }
  const reverse = d.reversal ?? d.start + downTicks
  const time = (reverse - d.start - Math.abs(r.steps - reverse)) * tick
  return { open: ramp(0, doors, time), lift: ramp(doors, separationTime, time) }
}

export const contactAge = (r, drop) => (r.steps - drop.start) * tick - drop.seconds
export const fallTicks = (drop) => Math.ceil(drop.seconds / tick)

// Recompute the splash for the ledger, independently of the rendered
// position and of any success flags stored by an imported save.
export function validSplash(site, d) {
  const { origin, velocity } = d
  const lift = surveyTravel - surveyHatch[2]
  if (
    !origin ||
    !velocity ||
    ![origin.s, origin.t, origin.altitude, velocity.s, velocity.t, velocity.up, d.heading].every(
      Number.isFinite,
    )
  )
    return false
  if (
    d.heading < 0 ||
    d.heading > 360 ||
    Math.hypot(origin.s - site.s, origin.t - site.t) > site.radius + 3 ||
    origin.altitude < site.low - lift - 2 ||
    origin.altitude > site.high - lift + 2 ||
    Math.abs(velocity.up) > 1 ||
    Math.hypot(velocity.s, velocity.t) > 3
  )
    return false
  const contact = waterContact(site, origin, velocity)
  return (
    d.hit === contact.hit &&
    d.altitude === contact.altitude &&
    ['s', 't', 'seconds', 'range'].every(
      (k) => Number.isFinite(d[k]) && Math.abs(d[k] - contact[k]) < 1e-7,
    ) &&
    (d.hit
      ? d.failure === null
      : d.failure?.limit === 'radius' &&
        d.failure.margin === d.range - site.radius &&
        d.failure.step === d.end)
  )
}

export function advanceDeployment(r) {
  const d = r.deployment
  if (!d) return false
  const item = r.freight[0]
  if (d.reversal != null) {
    if (r.steps - d.reversal >= d.reversal - d.start) r.deployment = null
    return false
  }
  const time = r.steps - d.start
  if (time >= downTicks * 2) r.deployment = null
  if (time === downTicks) {
    // A gust can invalidate a previously safe station. Never arm a later
    // release automatically if the captain or the interlock recalled it.
    const error = launchProblem(r)
    if (error) {
      recall(r, error)
      return false
    }
    const drop = {
      ...splash(r),
      start: r.steps,
      separatedAt: r.elapsed,
      weatherTick: r.delivery.localTicks,
      failure: null,
    }
    Object.assign(item, castOff(item), { drop })
    r.delivery.heave += releaseLift(item)
  }
  const { drop } = item
  if (!drop || drop.end != null || r.steps - drop.start < fallTicks(drop)) return false
  drop.end = r.steps
  if (!drop.hit)
    drop.failure = { limit: 'radius', margin: drop.range - r.job.site.radius, step: r.steps }
  item.location = drop.hit ? 'delivered' : 'lost'
  return true
}
