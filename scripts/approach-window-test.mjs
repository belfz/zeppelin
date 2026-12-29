import { flyDeparture } from './departure-fixture.mjs'
import assert from 'node:assert/strict'
import { advance, elevation, prepared } from './dispatch-fixture.mjs'
import { FreightRun } from '../src/passage/freight.js'
import { Passage } from '../src/passage/route.js'
import { refusal } from '../src/passage/approach.js'

// Use the orders in the captain's guide at 10 Hz. Let the ship fly past
// without taking the line to measure the continuous window for a tap.
function pass(start, corrections, delay) {
  const run = Object.assign(new FreightRun({}, elevation), Passage.restore(JSON.parse(start)))
  let brake,
    offset,
    held = 0,
    longest = 0
  for (let i = 0; i < 1800; i++) {
    const fix = run.approach
    if (fix.along < 0) break
    if (fix.along <= corrections[0]) {
      assert.equal(run.order('plot'), '')
      corrections.shift()
    }
    if (fix.along <= 400) brake ??= i + 10 * delay
    if (i === brake) assert.equal(run.order('slow'), '')
    if (fix.along < 60) offset ??= Math.abs(fix.offset)
    held = refusal(fix) ? 0 : held + 1
    longest = Math.max(longest, held)
    advance(run, 0.1, fix.along < 860 && fix.vertical > 4 ? { lift: -1 } : {})
  }
  assert.ok(run.miss)
  assert.equal(run.port, null)
  assert.equal(run.receipts.length, 0)
  return { seconds: longest / 10, offset }
}

for (const from of ['seeburg', 'valdora']) {
  for (const job of ['optics', 'machinery']) {
    for (const scenario of ['quiet', 'wind']) {
      const run = prepared({ from, job, scenario })
      flyDeparture(run)
      assert.equal(run.order('plot'), '')
      for (let i = 0; i < 1200 && run.fix.range > 31000; i++) advance(run, 0.5)
      assert.equal(run.order('plot'), '')
      assert.equal(run.order('pattern'), '')
      for (let i = 0; i < 900 && run.approach.along > 2650; i++) advance(run, 0.1)
      const start = JSON.stringify(run)
      const actions = scenario === 'wind' ? [2000, 1200] : []
      const normal = pass(start, [...actions], 0)
      const late = pass(start, [...actions], 4)
      const rushed = pass(start, [...actions], 7)
      const missed = pass(start, [...actions], 10)
      assert.ok(normal.seconds >= 11 && normal.offset < 10)
      assert.ok(late.seconds >= 10)
      assert.ok(rushed.seconds < late.seconds)
      assert.equal(missed.seconds, 0)
      const uncorrected = scenario === 'wind' && pass(start, [2000], 0)
      if (uncorrected) {
        assert.ok(uncorrected.offset > 17)
        assert.equal(uncorrected.seconds, 0)
      }
      console.log(
        from,
        job,
        scenario,
        'capture window with 0/4/7/10 s delay',
        [normal, late, rushed, missed].map((x) => x.seconds).join('/'),
        's',
        'offset at 60 m',
        normal.offset.toFixed(1),
        'm',
        uncorrected ? 'vs ' + uncorrected.offset.toFixed(1) + ' m without second correction' : '',
      )
    }
  }
}
