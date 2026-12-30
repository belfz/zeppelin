import { flyDeparture } from './departure-fixture.mjs'
import assert from 'node:assert/strict'
import { prepared, advance } from './dispatch-fixture.mjs'
import { masts } from '../src/passage/mooring.js'
import { radioRange } from '../src/passage/approach.js'
import { arrivalEstimate, chartWatch, lookout } from '../src/passage/pilotage.js'

// Only the uninterrupted route has a single ETA from departure.
for (const from of ['seeburg', 'valdora']) {
  const reverse = from === 'valdora'
  for (const scenario of ['quiet', 'wind']) {
    const r = prepared({ from, scenario })
    flyDeparture(r)
    advance(r, 45)
    const estimate = arrivalEstimate(r, r.fix)
    assert.ok(estimate > 300 && estimate < 460)
    assert.match(chartWatch(r, r.fix)[0], /Approach bell/)
    advance(r, estimate)
    assert.ok(Math.abs(r.fix.range - radioRange) < 12)
    advance(r, 0.2)
    assert.equal(arrivalEstimate(r, r.fix), 0)
    assert.match(chartWatch(r, r.fix)[0], /beacon/)
  }
  const r = prepared({ from, scenario: 'quiet' })
  flyDeparture(r)
  advance(r, 55)
  const a = r.ship
  a.s = reverse ? 170000 : 131000
  const here = lookout(r, r.fix)
  assert.equal(here.name, 'Silver Pass')
  assert.equal(here.side, reverse ? 'to port' : 'to starboard')
  a.t = 6100
  assert.equal(lookout(r, r.fix).side, 'below')
  a.t = 0
  a.heading += 42
  assert.equal(arrivalEstimate(r, r.fix), null)
  assert.match(chartWatch(r, r.fix)[0], /course/)
  a.heading = masts[r.to].heading
  a.order = a.airspeed = 0
  assert.equal(arrivalEstimate(r, r.fix), null)
  assert.match(chartWatch(r, r.fix)[0], /stopped/)
}
console.log(
  'Verified the live chart countdown against both beacon crossings, drift, wrong courses and both window directions.',
)
