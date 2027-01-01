import { missionTime } from '../voyage-clock.js'
import { brokenCase, needsRepair, split } from './breakage.js'
import { invoice } from './accounts.js'
import { specification } from './fitting.js'
import { equip } from './airship.js'
import { dockService } from './gyropilot.js'
import { observerAt, otherPort, ports, tick } from './route.js'
import { matches, matchesLot } from './logistics.js'
import { statement, validAirbill } from './drop/tally.js'
import { earned } from './drop/release.js'
import { alongside } from './mooring.js'

// The signed order is separate from the movable inventory. An arrival
// signal alone, or a box bearing a different order number, is never money.
export function delivered(run, job) {
  return job.manifest.filter((id, i) => {
    const candidates = run.freight.filter((item) => item.id === id)
    if (candidates.length !== 1) return false
    const [item] = candidates
    return job.site ? item.location === 'delivered' && matchesLot(job, item, i) : matches(job, item, i)
  })
}

function validate(run, id) {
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
      paid === run.freight.every((f) => f.drop?.end != null) &&
      run.balance === j.terms.opening + (paid ? earned(run) : 0)
    return valid ? '' : 'The parachute record does not match the order.'
  }
  const count = delivered(run, j).length
  // A genuinely missing case can earn a partial fee. A conflicting
  // destination, duplicate lot, broken seal or incorrect ID needs review.
  const cargo = run.freight.filter(
    (item) => j.manifest.includes(item.id) || j.lots.some((l) => l.asset === item.asset),
  )
  if (
    !count ||
    count !== cargo.length ||
    j.manifest.length !== j.lots.length ||
    new Set(j.manifest).size !== j.manifest.length
  )
    return 'Freight refused. The sealed case does not match the order.'
  return ''
}

function unload(run, job) {
  run.clearLark()
  run.freight = run.freight.filter((item) => !job.manifest.includes(item.id))
  run.job = null
  run.breakage = null
  run.pirateDue = run.raid = null
  run.delivery = null
  delete run.ship.slip
  delete run.airCrane
  dockService(run)
  run.fuel = specification(run.upgrades).capacity
  run.from = run.port
  run.to = otherPort(run.from)
  run.miss = ''
  run.sealed = false
  run.transition('berth')
}

export function settle(run, id) {
  const previous = run.receipts.find((receipt) => receipt.id === id)
  if (previous) return { receipt: previous }
  const error = validate(run, id)
  if (error) return { error }
  const receipt = closeAccount(run)
  unload(run, run.job)
  return { receipt }
}

// Reconcile against the original opening balance. For a paid field job
// the only new deductions are operating expenses, never a second fee.
function closeAccount(run, recovered = false) {
  const job = run.job
  const id = job.id
  const accepted = delivered(run, job)
  const receipt = {
    id,
    origin: job.origin,
    destination: run.port,
    ...(run.delivery?.paidAt != null ? { paidAt: run.delivery.paidAt } : {}),
    title: job.title,
    manifest: accepted,
    ...(job.site ? { cases: statement(run) } : {}),
    mass: job.lots.reduce(
      (sum, item, i) => sum + (accepted.includes(job.manifest[i]) ? item.mass : 0),
      0,
    ),
    key: job.key,
    booked: job.booked,
    departed: job.departed,
    captured: recovered ? null : job.captured,
    utc: missionTime(run.clock),
    ...(job.timings ? { timings: { ...job.timings } } : {}),
    seconds: (run.steps - job.step) * tick,
    away: run.openDeckSeconds - job.away,
    metres: run.distance,
    passes: run.passes,
    ...invoice(run, accepted),
    scenario: run.scenario,
    fuse: run.gyropilot.state,
    sparesUsed: run.gyropilot.used,
  }
  // No UI event owns the transaction. A snapshot can only see the entire
  // result or the still-secured consignment waiting to be processed.
  run.receipts.push(receipt)
  run.balance = receipt.balance
  return receipt
}

// A rejected case can be returned to the warehouse without payment.
export function surrender(run) {
  if (split(run) || !run.port || run.phase !== 'secured' || !run.job || !validate(run, run.job.id))
    return false
  unload(run, run.job)
  return true
}

// An unfinished order can be abandoned. A completed field job has
// already paid, so close its running expenses even on recovery.
export function recover(run) {
  const j = run.job
  if (!j || run.receipts.some((r) => r.id === j.id) || ['secured', 'hauling'].includes(run.phase))
    return false
  run.port = j.origin
  if (run.delivery?.paidAt != null) closeAccount(run, true)
  unload(run, j)
  run.ship = equip(alongside(run.from), 0)
  run.resetContact()
  run.clock.setObserver(observerAt(run.ship))
  run.helm = run.assisting = false
  run.line = run.loop = null
  run.rate = 1
  run.passes = run.distance = 0
  run.remainder = 0
  run.pause(false)
  return true
}
