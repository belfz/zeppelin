import { inventory, itemById, setReceipt, specification, unavailable } from './catalogue.js'
import { bookedAirway, estimate, fuelPlan } from './accounts.js'
import { recordTrade, refundFor } from './equipment-ledger.js'
export { inventory, specification } from './catalogue.js'

export const atMarket = (run) => run?.kind === 'freight' && !!run.port && run.phase === 'berth'

function reason(run, state, selling) {
  const { item, installed, missing, blockedBy, stocked, dependants } = state
  if (item.standard) return { error: 'Standard equipment stays aboard.' }
  if (selling) {
    if (!installed) return { error: 'This fitting is not aboard.' }
    if (run.job) return { error: 'Sell equipment between orders.' }
    if (dependants.length)
      return { error: 'Sell ' + dependants.map((d) => d.name).join(' and ') + ' first.' }
    return {}
  }
  if (installed) return { error: item.grade ? 'Already fitted.' : item.name + ' already fitted.' }
  if (missing.length) {
    const needs = missing.map((id) => {
      const part = itemById(id)
      return part.model || part.name
    }).join(' and ')
    return { requires: needs, error: 'Fit ' + needs + ' first.' }
  }
  if (blockedBy) return { error: 'Sell ' + blockedBy.name + ' to reopen this choice.' }
  if (!stocked) return { error: unavailable[item.release] || 'Out of stock.' }
  const short = item.price - run.balance
  if (short > 0) return { short, error: `Earn another ${short} ℳ.` }
  return {}
}

export function quotation(run, state, action) {
  const { item, paid } = state
  const selling = action === 'sell'
  const price = selling && paid ? paid.price : item.price
  const refund = selling && paid ? refundFor(price) : 0
  const problem = reason(run, state, selling)
  const offer = {
    ...state, id: item.id, action, price, refund, loss: selling ? price - refund : 0,
    after: run.balance + (selling ? refund : -price),
    revision: run.trades.length, port: paid?.port,
    upgradedFrom: itemById(item.replaces)?.model,
    error: '', ...problem,
  }
  if (state.revealed && !item.standard && !state.blockedBy && (selling ? paid && !state.dependants.length : !state.installed)) {
    const next = { ...run.upgrades }
    if (next.boreas) next.boreas = next.boreas.slice()
    setReceipt(next, item.id, selling ? null : { price })
    offer.beforeStats = specification(run.upgrades)
    offer.afterStats = specification(next)
  }
  return offer
}

export function quote(run, id, action = 'buy') {
  if (!atMarket(run)) return { error: 'Fit equipment at a mast.' }
  if (!itemById(id) || !['buy', 'sell'].includes(action)) return { error: 'Unknown fitting.' }
  return quotation(run, inventory(run.upgrades).get(id), action)
}

// A stale press cannot trade even after a sale and repurchase at the same
// tick. Never accept a price, refund or permission from an HTML control.
export function commitTrade(run, shown) {
  if (shown?.error) return { error: shown.error }
  const { id, action, revision } = shown ?? {}
  const offer = quote(run, id, action)
  if (offer.error) return { error: offer.error }
  if (revision !== offer.revision || shown.after !== offer.after || shown.action !== offer.action ||
      shown.price !== offer.price || shown.refund !== offer.refund)
    return { error: 'The account changed. Inspect the fitting again.' }
  const job = run.job
  const reprice = job && offer.beforeStats.cruiseBurn !== offer.afterStats.cruiseBurn
  const plot = reprice && bookedAirway(job, run.upgrades)
  const trade = recordTrade(run, id, action, offer.price, offer.refund)
  // Only the upcoming leg is provisioned. Leave signed freight, passenger
  // times and completed calls intact. Reserve lift even for loads still ashore.
  if (job) {
    job.terms.opening = run.balance
    job.terms.fuel = fuelPlan(job, run.upgrades).fuel
    run.fuel = job.terms.fuel
    if (reprice) job.terms.expected = estimate(job, job.terms.scenario, job.terms.rates, plot, run.upgrades)
  } else if (offer.item.family === 'tank') run.fuel = offer.afterStats.capacity
  return { error: '', trade }
}

export const fitEquipment = (run, id) => commitTrade(run, quote(run, id)).error
export const sellEquipment = (run, id) => commitTrade(run, quote(run, id, 'sell')).error
