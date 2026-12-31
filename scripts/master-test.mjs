import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { plan, terrain, nav } from './dispatch-fixture.mjs'
import { skyAt } from '../src/astronomy.js'
import { Circuits } from '../src/circuits.js'
import { risk, spotted, pirateWatch, inboundRaid, resolveRaid } from '../src/defence/patrol.js'
import { encode, decode } from '../src/passage/snapshot.js'

const open = (file = 'scout/freight/03-patrol') =>
  decode(readFileSync('docs/' + file + '.json', 'utf8'), { plan, terrain, nav })
const reload = (r, cabin) => decode(encode(r, cabin), { plan, terrain, nav })
const noon = Date.UTC(1936, 5, 2, 12)
const night = Date.UTC(1936, 5, 2, 23)
const { trip: sample } = open()
sample.clock.setTime(noon)
const high = skyAt(sample.clock).sun.geometric
sample.clock.setTime(night)
const low = skyAt(sample.clock).sun.geometric
assert.ok(high > 0 && low < -6)

// Count the same contracts under all four conditions, isolating the
// detection decision from how long each trip spends in open air.
const counts = {}
for (const key of Object.keys(risk)) {
  let lit = 0,
    dark = 0
  for (let skySeed = 1; skySeed <= 10000; skySeed++) {
    const run = { skySeed, serial: 1, job: { key, departed: noon }, scenario: 'calm' }
    const due = pirateWatch(run) !== null
    assert.equal(spotted(run, true, high), due)
    assert.equal(spotted(run, false, high), due)
    assert.equal(spotted(run, false, -6), due)
    assert.equal(spotted(run, true, low), due)
    if (due) lit++
    if (spotted(run, false, low)) {
      assert.ok(due)
      dark++
    }
  }
  assert.ok(dark > 0.25 * lit && dark < 0.4 * lit)
  counts[key] = { lit, dark }
}
assert.ok(
  counts.ridge.dark > counts.machinery.dark &&
    counts.machinery.dark > counts.alpine.dark &&
    counts.alpine.dark > counts.optics.dark,
)

// A mid-cruise throw cannot alter the existing appointment. Round-trip a
// mixed set of switches while the hold relays are partway through a run.
const { trip, cabin } = open()
const c = new Circuits(nav.electrical)
c.restore(cabin.lights)
assert.equal(c.master, true)
assert.ok(!inboundRaid(trip))
c.toggle('instruments')
c.toggle('dining')
c.toggle('cargo')
c.advance(0.35)
assert.ok(c.litRows > 0 && c.litRows < c.cargoRows.length)
const before = [...c.fixtures.keys()].map((id) => c.power(id))
const pending = trip.pirateDue
c.toggle('master')
c.blackout(true)
c.advance(100)
c.blackout(false)
c.advance(100)
assert.equal(c.setting('instruments'), 0.24)
assert.equal(c.setting('dining'), 0)
for (const id of c.fixtures.keys()) assert.equal(c.power(id), 0)
const state = reload(trip, { ...cabin, lights: c.toJSON(), rows: c.litRows, delay: c.rowDelay })
assert.equal(state.trip.pirateDue, pending)
assert.equal(state.cabin.lights.master, false)
const restored = new Circuits(nav.electrical)
restored.restore(state.cabin.lights)
restored.litRows = state.cabin.rows
restored.rowDelay = state.cabin.delay
restored.toggle('master')
assert.deepEqual(
  [...restored.fixtures.keys()].map((id) => restored.power(id)),
  before,
)
restored.advance(100)
assert.equal(restored.litRows, 0)
const legacy = c.toJSON()
delete legacy.master
restored.restore(legacy)
assert.ok(restored.master)
assert.equal(restored.level('instruments'), 0.24)
assert.equal(restored.level('dining'), 0)
assert.throws(() => restored.restore({ ...legacy, master: 'false' }))
assert.ok(restored.master)

// Step straight to the due instant at the saved position. A warning
// defers the decision. Darkness consumes it even on a miss.
for (const [time, master, expected] of [
  [noon, false, true],
  [night, true, true],
  [night, false, false],
]) {
  const r = reload(state.trip, state.cabin).trip
  r.clock.setTime(time)
  r.assisting = true
  assert.ok(!resolveRaid(r, master))
  assert.equal(r.pirateDue, pending)
  r.assisting = false
  assert.ok(inboundRaid(r))
  assert.equal(resolveRaid(r, master), expected)
  assert.equal(r.pirateDue, null)
  assert.ok(!resolveRaid(r, true))
  if (!expected) {
    const after = reload(r, state.cabin).trip
    assert.equal(after.pirateDue, null)
    assert.ok(!resolveRaid(after, true))
  }
}
const persistent = open('raid/starboard').trip
persistent.clock.setTime(night)
assert.ok(resolveRaid(persistent, false))
console.log('Master breaker, relays, save compatibility and 10,000 matched draws per cargo', counts)
