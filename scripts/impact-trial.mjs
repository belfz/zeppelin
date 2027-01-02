// Longer acceptance flights, separate from the fast deterministic suite.
import assert from 'node:assert/strict'
import { advance, prepared, terrain, unloadDue } from './dispatch-fixture.mjs'
import { flyDeparture } from './departure-fixture.mjs'
import { contactWatch } from '../src/passage/contact.js'
import { Crossing } from '../src/passage/crossing.js'
import { settle } from '../src/passage/settlement.js'

const watch = contactWatch(terrain)
const rate = process.argv.includes('--real-time')
  ? 1
  : Number(process.argv.find((arg) => arg.startsWith('--rate='))?.split('=')[1] ?? 20)
const wave = process.argv.includes('--wave')
for (const from of ['seeburg', 'valdora'])
  for (const scenario of ['quiet', 'wind'])
    for (const job of ['optics', 'machinery']) {
      const run = prepared({ from, scenario, job })
      run.setCrash(true)
      run.setCompression(rate)
      flyDeparture(run)
      const levels = [33000, 14500, 1510],
        course = [32000, 2000, 1200]
      let warning = 0,
        low = Infinity,
        level = false
      for (let n = 0; n < 15000 + 110000 / rate && run.phase === 'cruise'; n++) {
        const f = run.approach
        assert.ok(run.rate >= 1 && run.rate <= rate)
        if (f.range < levels[0]) {
          assert.equal(run.order('pattern'), '')
          levels.shift()
        }
        if (f.along < course[0]) {
          assert.equal(run.order('plot'), '')
          course.shift()
        }
        if (wave && !run.passes) {
          if (f.along > 0) advance(run, 0.1)
          else {
            assert.ok(run.miss)
            assert.equal(run.order('wave'), '')
            for (let count = 0; count < 3200 && run.phase === 'circuit'; count++) {
              assert.ok(run.rate >= 1 && run.rate <= rate)
              advance(run, 0.2)
              if (count % 3 === 0) assert.ok(watch.clearance(run.ship) > 0)
            }
            assert.equal(run.phase, 'cruise')
            assert.equal(run.order('pattern'), '')
            assert.equal(run.order('plot'), '')
          }
          continue
        }
        if (f.along < 400 && run.ship.order > 6) run.order('slow')
        if (f.along < 60 && f.along > 0 && !run.order('line')) break
        if (f.range < 550 && f.vertical < 0.5) level = true
        advance(run, 0.1, f.range < 550 && !level ? { lift: -1 } : {})
        if (run.warning) warning += 0.1
        if (n % 5 === 0 && run.approach.along < 1800) low = Math.min(low, watch.clearance(run.ship))
      }
      assert.equal(run.passes, Number(wave))
      assert.equal(warning, 0, from + ' ' + scenario + ' ' + job)
      if (rate === 1) assert.ok(Math.abs(run.realSeconds - run.elapsed) < 0.0001 && run.elapsed >= 10000)
      assert.ok(low > 0 && !run.impact && run.phase === 'hauling' && !run.assisting)
      advance(run, 18)
      assert.equal(run.phase, 'secured')
      unloadDue(run)
      assert.ok(settle(run, run.job.id).receipt.complete)
      assert.ok(run.crash && run.receipts.length === 1 && run.to === from)
      console.log(
        from,
        scenario,
        job,
        run.realSeconds.toFixed(1) + ' s',
        low.toFixed(2) + ' m minimum on final',
        warning.toFixed(1) + ' s of caution',
      )
    }

// Interleave protected and unprotected, warming both first. No drawing or
// clock sampling. Pay the full cost of warnings and all 60 ticks per second.
function sample(crash) {
  const run = new Crossing({ crash }, terrain)
  const start = performance.now()
  advance(run, 450)
  assert.equal(run.phase, 'practice')
  assert.equal(run.ship.s, 270000)
  return ((performance.now() - start) * 1000) / run.steps
}
const costs = [[], []]
for (let i = 0; i < 8; i++) {
  for (const mode of [i % 2, 1 - (i % 2)]) {
    const us = sample(!!mode)
    if (i > 0) costs[mode].push(us)
  }
}
for (const [i, times] of costs.entries()) {
  times.sort((a, b) => a - b)
  console.log(
    i ? 'Crash' : 'No crash',
    times[3].toFixed(2),
    'µs per tick (median of seven 270 km runs)',
    times.map((t) => t.toFixed(2)),
  )
}
