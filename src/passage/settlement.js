import { ticketsAtMast, ticketTotal } from './passengers.js'
import { missionTime } from '../voyage-clock.js'
import { brokenCase, needsRepair, split } from './breakage.js'
import { agreement, invoice } from './accounts.js'
import { specification } from './fitting.js'
import { equip } from './airship.js'
import { dockService } from './gyropilot.js'
import { observerAt, otherPort, ports, tick } from './route.js'
import { legInventory, matches, matchesLot } from './logistics.js'
import { legOrder } from './itinerary.js'
import { portCall, serviceReceipt } from './service-account.js'
import { station } from './drop/station.js'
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
    return job.lots[i].rig ? item.location === 'delivered' && matchesLot(job, item, i) : matches(job, item, i)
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
      (!j.route || (paid && run.port === j.destination)) &&
      paid === run.freight.every((f) => !f.rig || f.drop?.end != null) &&
      run.balance === j.terms.opening + (paid ? earned(run) : 0) + ticketTotal(ticketsAtMast(j))
    return valid ? '' : 'The parachute record does not match the order.'
  }
  const count = delivered(run, j).length
  if (j.route && count !== j.lots.length) return 'Missing through cargo or delivery.'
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
  if (run.job.route) return settleService(run)
  const receipt = closeAccount(run)
  unload(run, run.job)
  return { receipt }
}

// A port call is atomic. Only the due lots leave, then the new waybill,
// tank fill, hoist queue, target and balance all change together.
function settleService(run, recovery = false) {
  const j = run.job
  const { id, route, booked, timings, step, away } = j
  const utc = missionTime(run.clock)
  const calls = [...j.calls]
  if (j.departed != null) {
    calls.push(portCall(j, {
      departed: j.departed,
      captured: recovery ? null : j.captured,
      utc,
      kg: Math.round(j.terms.fuel - run.fuel),
      fuse: run.gyropilot.state,
      ...(run.delivery?.paidAt == null ? {} : { field: { paidAt: run.delivery.paidAt, cases: statement(run) } }),
    }))
  }
  const call = calls.at(-1)
  if (recovery || j.end === route.stops.length - 1) {
    const receipt = serviceReceipt(route, calls, {
      id, booked, utc, timings, seconds: (run.steps - step) * tick, away: run.openDeckSeconds - away,
      metres: run.distance, passes: run.passes, scenario: run.scenario,
    }, j.departed == null ? run.balance : call.balance)
    run.receipts.push(receipt)
    run.balance = receipt.balance
    unload(run, j)
    return { receipt }
  }
  const order = legOrder(route, j.end)
  const freight = legInventory(run.cargoPlan, id, order, run.freight)
  const terms = agreement(order, { balance: call.balance, scenario: run.scenario, upgrades: run.upgrades })
  const repair = run.breakage
  unload(run, j)
  run.job = {
    ...order, id, terms, calls, booked, timings, step, away, manifest: freight.map((item) => item.id),
  }
  run.balance = call.balance
  run.freight = freight
  run.to = order.destination
  run.fuel = terms.fuel
  if (repair?.stage === 'patched' && freight.some((item) => item.id === repair.id))
    run.breakage = repair
  run.delivery = order.site ? station(run.cargoPlan) : null
  return { exchange: call }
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
  if (run.job.route) return returnToOrigin(run)
  unload(run, run.job)
  return true
}

// An unfinished order can be abandoned. A completed field job has
// already paid, so close its running expenses even on recovery.
export function recover(run) {
  const j = run.job
  if (!j || run.receipts.some((r) => r.id === j.id) || ['secured', 'hauling'].includes(run.phase))
    return false
  return returnToOrigin(run)
}

function returnToOrigin(run) {
  const j = run.job
  run.port = j.origin
  if (j.route && (j.calls.length || run.delivery?.paidAt != null)) settleService(run, true)
  else {
    if (run.delivery?.paidAt != null) closeAccount(run, true)
    unload(run, j)
  }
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
