import { missionTime } from '../../voyage-clock.js'
import { split } from '../breakage.js'
import { tick } from '../route.js'
import { matches, matchesLot, quotation } from '../logistics.js'
import { earned, latestDrop, riskSeconds, riskTicks } from './release.js'

// The original cargo destination stays on each seal, even if the captain
// chooses a different airport. Check the same manifest in flight and in port.
export function validAirbill(run) {
  const j = run.job
  const offer = quotation(j.key, j.origin)
  return (
    run.delivery &&
    j.destination === offer.destination &&
    j.bonus === offer.bonus &&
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
  )
}

// The account changes on the last tick of the last canopy, including a
// final loss. Fuel and repairs are metered separately until we reach port.
// Reconstruct this instant for a save from before in-flight payment.
export function paymentTime(run) {
  const last = latestDrop(run)
  const since = run.elapsed - last.drop.separatedAt - riskSeconds
  return Math.round(missionTime(run.clock) + run.fractionMs - since * 1000)
}
export function payDrops(run, paidAt = missionTime(run.clock)) {
  if (
    !run.delivery ||
    split(run) ||
    run.delivery.paidAt != null ||
    run.balance !== run.job.terms.opening ||
    !run.freight.every((f) => f.drop?.end != null) ||
    !validAirbill(run)
  )
    return false
  run.delivery.paidAt = paidAt
  run.balance += earned(run)
  run.delivery.direct = true
  return true
}

// Freeze the individual lines when the yard takes the skids back.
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
