import { invoice } from './accounts.js'
import { balance } from './trim.js'
import { equip } from './airship.js'
import { dockService } from './gyropilot.js'
import { observerAt, otherPort, tick } from './route.js'
import { matches, matchesLot, quotation } from './logistics.js'
import { coherentDrops, statement } from './drop/tally.js'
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
  if (run.phase !== 'secured' || !j.captured) return 'Catch the line before claiming the order.'
  if (run.port !== j.destination || run.port === j.origin) return 'This is not the receiving mast.'
  const berth = alongside(run.port)
  if (Math.hypot(run.ship.s - berth.s, run.ship.t, run.ship.altitude - berth.altitude) > 0.01)
    return 'Wait for the nose to meet the mast.'
  if (j.site) {
    const offer = quotation(j.key, j.origin)
    const valid =
      run.delivery &&
      !run.airCrane &&
      offer.site &&
      j.fee === offer.fee &&
      j.manifest.length === offer.lots.length &&
      j.lots.length === offer.lots.length &&
      run.freight.length === j.manifest.length &&
      j.manifest.every((code, i) => {
        const item = run.freight[i],
          lot = offer.lots[i]
        if (
          code !== j.id + '-' + (i + 1) ||
          !matchesLot(j, item, i) ||
          j.lots[i].fee !== lot.fee ||
          item.mass !== lot.mass ||
          item.asset !== lot.asset
        )
          return false
        if (!item.drop) return matches(j, item, i)
        return item.bay === null && !item.suspension && ['delivered', 'lost'].includes(item.location)
      }) &&
      coherentDrops(run)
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
  run.freight = run.freight.filter((item) => !job.manifest.includes(item.id))
  run.job = null
  run.delivery = null
  delete run.ship.slip
  delete run.airCrane
  dockService(run)
  run.fuel = balance.fuel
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
  const job = run.job
  const accepted = delivered(run, job)
  const receipt = {
    id,
    origin: job.origin,
    destination: job.destination,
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
    captured: job.captured,
    utc: run.clock.utcMs,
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
  unload(run, job)
  return { receipt }
}

// A rejected case can be returned to the warehouse without payment.
export function surrender(run) {
  if (!run.port || run.phase !== 'secured' || !run.job || !validate(run, run.job.id)) return false
  unload(run, run.job)
  return true
}

// Return the entire consignment to its original yard. Keep the account,
// upgrades and spent job number. There is no capture, receipt or credit.
export function recover(run) {
  const j = run.job
  if (!j || run.receipts.some((r) => r.id === j.id) || ['secured', 'hauling'].includes(run.phase))
    return false
  run.port = j.origin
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
