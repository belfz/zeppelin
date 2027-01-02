import { missionTime } from '../../voyage-clock.js'
import { split } from '../breakage.js'
import { tick } from '../route.js'
import { legOrder, services } from '../itinerary.js'
import { cargoIds, matchesLot, quotation, receivedAtMast } from '../logistics.js'
import { fallTicks, validSplash } from '../survey/deployment.js'
import { surveyLoad } from '../survey/contract.js'
import { earned, fieldLot, latestDrop, riskTicks } from './release.js'

// Check every seal, including the loads that stay aboard. A standalone
// order can divert, but a service has a fixed receiving mast for this leg.
export function validAirbill(run) {
  const j = run.job
  const service = services[j.key]
  if (service && !service.stops[j.at + 1]?.site) return false
  const offer = service ? legOrder(service, j.at) : quotation(j.key, j.origin)
  const signed = { ...offer, manifest: cargoIds(j.id, offer) }
  return (
    run.delivery &&
    !!j.route === !!service &&
    (!service || (j.origin === offer.origin && j.end === offer.end && run.to === offer.destination)) &&
    j.destination === offer.destination &&
    j.bonus === offer.bonus &&
    offer.site &&
    j.fee === offer.fee &&
    j.manifest.length === offer.lots.length &&
    j.lots.length === offer.lots.length &&
    run.freight.length === j.manifest.length &&
    j.manifest.every((_, i) => {
      const item = run.freight[i]
      if (
        !matchesLot(j, item, i) ||
        !matchesLot(signed, item, i) ||
        fieldLot(j, i) !== fieldLot(offer, i) ||
        j.lots[i].fee !== offer.lots[i].fee ||
        item.suspension
      )
        return false
      if (!item.drop)
        return (!!item.bay && item.location === 'secured') ||
          (run.phase === 'secured' && receivedAtMast(signed, item, i))
      return fieldLot(offer, i) && item.bay === null && ['delivered', 'lost'].includes(item.location)
    }) &&
    coherentDrops(run)
  )
}

// The account changes on the last tick of the last canopy, including a
// final loss. Fuel and repairs are metered separately until we reach port.
// Reconstruct this instant for a save from before in-flight payment.
export function paymentTime(run) {
  const last = latestDrop(run)
  const since = run.elapsed - last.drop.separatedAt - (last.drop.end - last.drop.start) * tick
  return Math.round(missionTime(run.clock) + run.fractionMs - since * 1000)
}
export function payDrops(run, paidAt = missionTime(run.clock)) {
  if (
    !run.delivery ||
    // An ordinary broken crate is repairable at the mast. It cannot
    // hold up the field's separate account once the last chute clears.
    (split(run) && !run.job.route) ||
    run.delivery.paidAt != null ||
    run.balance !== run.job.terms.opening ||
    run.freight.some((f, i) => fieldLot(run.job, i) && f.drop?.end == null) ||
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
  return run.freight.flatMap(({ location, drop }, i) => {
    if (!fieldLot(run.job, i)) return []
    const fault = drop?.failure
    const reason = fault
      ? {
          limit: fault.limit,
          margin: fault.margin,
          ticks: fault.step - drop.start,
        }
      : null
    return [line(run.job, i, location === 'secured' ? 'returned' : location, reason)]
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
    const duration = surveyLoad(item) ? fallTicks(d) : riskTicks
    if (
      (surveyLoad(item) ? !validSplash(run.job.site, d) : !item.rig) ||
      !fieldLot(run.job, run.freight.indexOf(item)) ||
      item.location !== (d.failure ? 'lost' : 'delivered') ||
      !(
        Number.isSafeInteger(d.start) &&
        d.start > end &&
        d.end === d.start + duration &&
        d.end <= run.steps
      ) ||
      !(d.separatedAt >= elapsed && d.separatedAt + duration * tick <= run.elapsed + 1e-5) ||
      !(d.weatherTick > gust && d.weatherTick + duration <= run.delivery.localTicks)
    )
      return false
    end = d.end
    elapsed = d.separatedAt + duration * tick
    gust = d.weatherTick + duration
  }
  return true
}
