import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { atField, staged } from './drop-fixture.mjs'
import { equipped } from './boreas-fixture.mjs'
import { advance } from './dispatch-fixture.mjs'
import { tick } from '../src/passage/route.js'
import { requestRelease, riskTicks } from '../src/passage/drop/release.js'
import { fillAt } from '../src/passage/drop/descent.js'

// Sensitivity, separate from the mast-to-mast success rates. Hold the
// exact trajectory constant and ask when the first boundary crossing
// occurred, even if the contract had already paid by then. Never change
// the game's score or animation to run these comparisons.
const data = []
for (const ds of [0, -7, -13, -18, -22, -25, -28, -30, -32, -33]) {
  for (let quarter = 112; quarter <= 132; quarter++) {
    const r = atField({ carrier: equipped(0), key: 'ridge', phase: quarter / 4 - 4, ds })
    advance(r, 4)
    const { range } = r.station
    const c = staged(r)
    const row = {
      ds,
      tick: r.delivery.localTicks,
      range: range.toFixed(2),
      first: '',
      verdict: 'blocked',
    }
    data.push(row)
    if (requestRelease(r)) continue
    advance(r, tick)
    if (!c.drop) continue
    let first = null
    for (let i = 1; i <= 480; i++) {
      advance(r, tick)
      if (r.station.error && first === null) first = i
    }
    if (first !== null) row.first = first
    row.verdict = c.location
    assert.equal(c.location, (first ?? Infinity) <= riskTicks ? 'lost' : 'delivered')
    if (c.drop.failure) assert.equal(c.drop.failure.step - c.drop.start, first)
  }
}
const open = data.filter((r) => r.verdict !== 'blocked')
console.log('Approaches', data.length, 'released', open.length)
const counts = [180, riskTicks, 480].map((end) => {
  const missed = open.filter((r) => r.first !== '' && r.first <= end).length
  console.log(
    (end * tick).toFixed(1) + ' s',
    Math.round(fillAt(end * tick) * 100) + '% fill',
    missed,
    'crossings',
  )
  return missed
})
assert.ok(counts[0] < counts[1] && counts[1] < counts[2])
const dir = 'artifacts/lounge/parachute/trials'
mkdirSync(dir, { recursive: true })
const rows = ['ds,tick,range,first,verdict', ...data.map((row) => Object.values(row).join(','))]
writeFileSync(dir + '/exposure.csv', rows.join('\n') + '\n')
