import { catalogue, itemById, receipt, releases, setReceipt, unavailable } from './catalogue.js'
import { recordTrade, refundFor } from './equipment-ledger.js'

export const atMarket = (run) => run?.kind === 'freight' && !!run.port && run.phase === 'berth'

// Installation, eligibility and supply answer three different questions.
// A superseded fitting is still owned and still satisfies prerequisites.
export function inventory(upgrades, items = catalogue, flags = releases) {
  const owned = new Set()
  const replaced = new Map(), chosen = new Map(), children = new Map()
  for (const item of items) {
    if (!item.standard && !receipt(upgrades, item.id)) continue
    owned.add(item.id)
    if (item.replaces) replaced.set(item.replaces, item)
    if (item.exclusive) chosen.set(item.exclusive, item)
    for (const id of item.requires) {
      if (!children.has(id)) children.set(id, [])
      children.get(id).push(item)
    }
  }
  const states = new Map()
  for (const item of items) {
    const installed = owned.has(item.id)
    const missing = item.requires.filter((id) => !owned.has(id))
    const blockedBy = !installed && chosen.get(item.exclusive)
    states.set(item.id, {
      item, installed, active: installed && !replaced.has(item.id),
      paid: receipt(upgrades, item.id),
      replacedBy: replaced.get(item.id),
      dependants: children.get(item.id) ?? [],
      revealed: installed || !missing.length,
      missing, blockedBy,
      stocked: !item.release || !!flags[item.release],
    })
  }
  return states
}

// Parents contribute first. A tune can override a drive's speed independently
// of where the two entries happen to appear in the printed catalogue.
export function specification(upgrades, items = catalogue) {
  const stats = {
    speed: 122.4, fullBurn: 1, cruiseBurn: 1, accelerationTime: 1, capacity: 4100,
    turnRadius: 1, scoutDamage: 1, bridgeDamage: 1,
  }
  const states = inventory(upgrades, items)
  const applied = new Set()
  function apply(state) {
    if (!state?.installed || applied.has(state)) return
    applied.add(state)
    for (const id of state.item.requires) apply(states.get(id))
    if (state.active) Object.assign(stats, state.item.effect)
  }
  for (const state of states.values()) apply(state)
  return stats
}

function reason(run, state, selling) {
  const { item, installed, missing, blockedBy, stocked, dependants } = state
  if (item.standard) return { error: 'Standard equipment stays aboard.' }
  if (run.job) return { busy: true, error: 'Finish the active order first.' }
  if (selling) {
    if (!installed) return { error: 'This fitting is not aboard.' }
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
  const trade = recordTrade(run, id, action, offer.price, offer.refund)
  return { error: '', trade }
}

export const fitEquipment = (run, id) => commitTrade(run, quote(run, id)).error
export const sellEquipment = (run, id) => commitTrade(run, quote(run, id, 'sell')).error

// Keep the familiar shelves while the tree view is being fitted.
export function marketStock(run) {
  const market = [], equipped = []
  for (const id of ['trim', 'boreas-1', 'boreas-2', 'sight', 'lark']) {
    const item = itemById(id)
    const offer = quote(run, id)
    const entry = { item, offer, figure: market.length + equipped.length + 1 }
    if (!offer.installed) market.push(entry)
    else if (offer.active) equipped.push(entry)
  }
  return { market, equipped }
}
