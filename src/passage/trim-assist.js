import { marks, preview } from './stowage.js'
import { imbalance, weigh } from './trim.js'
import { fitEquipment, quote } from './fitting.js'
export { equipment } from './catalogue.js'

export const canFit = (run) => quote(run, 'trim').error
export const fit = (run) => fitEquipment(run, 'trim')

// Enumerate only the eight measured skids. Each candidate goes through
// the same projection as a real placement, with no writes to the hoist.
// A single bearing can exceed a limit. In that case the *completed* pair
// must pass, leaving quantities and both placements to the player.
function options(plan, freight, id, player) {
  const available = []
  for (const bay of marks) {
    for (const rotation of [0, 1]) {
      const { error, projected } = preview(plan, freight, id, bay, rotation, player)
      if (!error) available.push({ bay, rotation, projected })
    }
  }
  return available
}

function score(trim) {
  // Minimize the larger deflection first, then the combined movement.
  return (
    Math.max(Math.abs(trim.fore), Math.abs(trim.side)) * 3 + Math.abs(trim.fore) + Math.abs(trim.side)
  )
}
export function advice(plan, run, id, rotation, player) {
  if (!run.upgrades?.trim) return null
  const { freight, ballast, fuel } = run
  const weighLoad = (items) => weigh(items, fuel, ballast)
  const pending = freight.filter((i) => i.id !== id && !i.bay)
  function* completions(move, index = 0, pair = null) {
    if (index === pending.length) {
      yield { final: weighLoad(move.projected), pair }
      return
    }
    for (const next of options(plan, move.projected, pending[index].id, player)) {
      yield* completions(next, index + 1, pair || { bay: next.bay, rotation: next.rotation })
    }
  }
  const valid = {}
  const item = freight.find((i) => i.id === id)
  let best,
    warning = ''
  for (const move of options(plan, freight, id, player)) {
    const after = weighLoad(move.projected)
    for (const { final, pair } of completions(move)) {
      if (!final.safe) {
        warning ||= final.margin < 0 ? imbalance(final) : 'No safe balance. Restow the other case first.'
        continue
      }
      const option = {
        bay: move.bay,
        rotation: move.rotation,
        after,
        final,
        pair,
        rank: score(final),
      }
      // In a tie, prefer a secured case in place, then the requested
      // orientation, and finally the stable bow-to-stern mark order.
      if (item.bay === move.bay && item.rotation === move.rotation) option.rank -= 0.00002
      if (move.rotation === rotation) option.rank -= 0.00001
      if (!best || option.rank < best.rank) best = option
      if (!valid[move.bay] || option.rank < valid[move.bay].rank) valid[move.bay] = option
    }
  }
  return {
    valid,
    best,
    reason: best ? '' : warning || 'No clear bed. Check the aisle and restow the other case.',
  }
}
