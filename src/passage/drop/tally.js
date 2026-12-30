import { tick } from '../route.js'
import { riskTicks } from './release.js'

// The signed offer and each case are the only live ledger. Freeze three
// lines when the yard closes the order, before it takes the skids back.
export function line(job, index, state, failure = null) {
  const quoted = job.lots[index].fee
  return {
    id: job.manifest[index],
    quoted,
    state,
    earned: state === 'delivered' ? quoted : 0,
    failure,
  }
}
export function statement(run) {
  return run.freight.map(({ location, drop }, i) => {
    const fault = drop?.failure
    const reason = fault
      ? {
          limit: fault.limit,
          margin: fault.margin,
          ticks: fault.step - drop.start,
        }
      : null
    return line(run.job, i, location === 'secured' ? 'returned' : location, reason)
  })
}

// S04 has a single catch. No two cases can have been released in the
// same exposure, even if they were not taken in manifest order.
export function coherentDrops(run) {
  const history = run.freight.filter((item) => item.drop).sort((a, b) => a.drop.start - b.drop.start)
  let end = run.job.step,
    elapsed = 0,
    gust = 0
  for (const item of history) {
    const d = item.drop
    if (
      item.location !== (d.failure ? 'lost' : 'delivered') ||
      !(
        Number.isSafeInteger(d.start) &&
        d.start > end &&
        d.end === d.start + riskTicks &&
        d.end <= run.steps
      ) ||
      !(d.separatedAt >= elapsed && d.separatedAt + riskTicks * tick <= run.elapsed + 1e-5) ||
      !(d.weatherTick > gust && d.weatherTick + riskTicks <= run.delivery.localTicks)
    )
      return false
    end = d.end
    elapsed = d.separatedAt + riskTicks * tick
    gust = d.weatherTick + riskTicks
  }
  return true
}
