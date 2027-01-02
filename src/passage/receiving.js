import { brokenCase, needsRepair, split } from './breakage.js'
import { dueAtMast, matches, receivedAtMast } from './logistics.js'
import { alongside } from './mooring.js'
import { ticketsAtMast, ticketTotal } from './passengers.js'
import { ports } from './route.js'
import { validAirbill } from './drop/tally.js'
import { earned, fieldLot } from './drop/release.js'

// Keep the signed manifest in order, even after the first handoff. The
// crane must only pick up a physical case still aboard at this visit.
export function dueCargo(run) {
  const { job } = run
  if (run.phase !== 'secured' || !job) return []
  return run.freight.filter((item) => {
    const i = job.manifest.indexOf(item.id)
    return dueAtMast(job, i) && matches(job, item, i)
  })
}

export function unloadPrompt(run) {
  const due = dueCargo(run)
  const unit = due.every((f) => f.form === 'cable') ? 'drum' : 'case'
  return 'Unload ' + due.length + ' ' + unit + (due.length === 1 ? '' : 's') + ' at the freight hatch'
}

// Check the order both before opening the yard and at the end of the
// stroke. Settlement also uses this check, including stops with no lifts.
export function arrivalProblem(run, id) {
  const j = run.job
  if (!j || id !== j.id) return 'No matching order.'
  if (split(run)) return needsRepair(brokenCase(run))
  if (run.phase !== 'secured' || !j.captured) return 'Catch the line before claiming the order.'
  if (
    !Object.hasOwn(ports, run.port) ||
    run.port !== run.to ||
    (!j.site && (run.port === j.origin || run.port !== j.destination))
  )
    return 'This is not the receiving mast.'
  const berth = alongside(run.port)
  if (Math.hypot(run.ship.s - berth.s, run.ship.t - berth.t, run.ship.altitude - berth.altitude) > 0.01)
    return 'Wait for the nose to meet the mast.'
  if (j.site) {
    const paid = run.delivery?.paidAt != null
    const valid =
      !run.airCrane &&
      validAirbill(run) &&
      (!j.route || (paid && run.port === j.destination)) &&
      paid === run.freight.every((f, i) => !fieldLot(j, i) || f.drop?.end != null) &&
      run.balance === j.terms.opening + (paid ? earned(run) : 0) + ticketTotal(ticketsAtMast(j))
    return valid ? '' : 'The delivery record does not match the order.'
  }
  const count = j.manifest.filter((id, i) => {
    const item = run.freight.find((f) => f.id === id)
    return item && (matches(j, item, i) || receivedAtMast(j, item, i))
  }).length
  if (j.route && count !== j.lots.length) return 'Missing through cargo or delivery.'
  // A genuinely missing case can earn a partial fee. A conflicting
  // destination, duplicate lot, broken seal or incorrect ID needs review.
  const cargo = run.freight.filter(
    (item) => j.manifest.includes(item.id) || j.lots.some((l) => l.asset === item.asset),
  )
  if (
    (!count && !j.route) ||
    count !== cargo.length ||
    j.manifest.length !== j.lots.length ||
    new Set(j.manifest).size !== j.manifest.length
  )
    return 'Freight refused. The sealed case does not match the order.'
  return ''
}

export function receiving(run) {
  return (
    run?.phase === 'secured' &&
    !run.sealed &&
    dueCargo(run).length > 0 &&
    !arrivalProblem(run, run.job.id)
  )
}

// Only the completed descent calls this. Keep a canonical entry for
// accounting and saves, releasing the pad, collision body and trim.
export function receiveCase(run, item) {
  if (!receiving(run) || !dueCargo(run).includes(item)) return false
  Object.assign(item, { location: 'delivered', bay: null, x: null, y: null, z: null, rotation: 0 })
  return true
}
