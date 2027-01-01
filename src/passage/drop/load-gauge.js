import { damaged } from '../breakage.js'
import { response } from '../trim.js'
import { trimOutput } from './automatic-trim.js'
import { liftEstimate } from './plot.js'
import { remaining, riskSeconds, underway, without } from './release.js'

// Compare the largest fraction of either rated moment. Only the operator
// can change the case on the hook, so once it takes the strain, compare
// that moving suspension with its own release. Never count its bed too.
export function loadGauge(r, outlook) {
  if (!r.upgrades?.gauge || !r.delivery || r.delivery.paidAt != null) return null
  const now = r.trim
  const auto = r.upgrades['auto-trim'] ? trimOutput(r, response(now).list) : null
  const opening = underway(r)
  const aboard = remaining(r)
  const hook = aboard.find((item) => item.location === 'hook')
  const cases = opening ? [] : hook ? [hook] : aboard
  let best
  const rows = cases.map((item) => {
    const number = r.job.manifest.indexOf(item.id) + 1
    const after = without(r, item)
    const rank = Math.max(Math.abs(after.fore), Math.abs(after.side))
    const row = { item, number, after, rank }
    if (damaged(r, item)) return row
    const staged = r.airCrane?.stage === 'staged' && r.airCrane.item === item
    row.lift = (staged && outlook?.lift) || liftEstimate(r, item, riskSeconds, after)
    if (!best || rank < best.rank) best = row
    return row
  })
  return { now, rows, best, hook, auto }
}
