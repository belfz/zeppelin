import { otherPort } from './route.js'
import { alongside } from './mooring.js'

// The signed order is separate from the movable inventory. An arrival
// signal alone, or a box bearing a different order number, is never money.
export function delivered(run, job) {
  return job.manifest.filter((id) => {
    const candidates = run.freight.filter((item) => item.id === id)
    const item = candidates[0]
    return (
      candidates.length === 1 &&
      item.bay &&
      item.location === 'secured' &&
      item.asset === job.asset &&
      item.destination === job.destination
    )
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
  const count = delivered(run, j).length
  if (!count || count !== j.manifest.length || new Set(j.manifest).size !== count)
    return 'Freight refused. The sealed case does not match the order.'
  return ''
}

function unload(run, job) {
  run.freight = run.freight.filter((item) => !job.manifest.includes(item.id))
  run.job = null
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
  const receipt = {
    id,
    origin: job.origin,
    destination: job.destination,
    title: job.title,
    manifest: [...job.manifest],
    booked: job.booked,
    departed: job.departed,
    captured: job.captured,
    utc: run.clock.utcMs,
    seconds: (run.steps - job.step) / 60,
    away: run.openDeckSeconds - job.away,
    metres: run.distance,
    passes: run.passes,
    fee: job.fee,
    opening: run.balance,
    balance: run.balance + job.fee,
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
