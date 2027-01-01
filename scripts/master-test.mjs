import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { plan, terrain, nav } from './dispatch-fixture.mjs'
import { skyAt } from '../src/astronomy.js'
import { Circuits } from '../src/circuits.js'
import { fixtureLight } from '../src/fixture-light.js'
import { risk, spotted, pirateWatch, inboundRaid, resolveRaid } from '../src/defence/patrol.js'
import { encode, decode } from '../src/passage/snapshot.js'

const open = (file = 'scout/freight/03-patrol') =>
  decode(readFileSync('docs/' + file + '.json', 'utf8'), { plan, terrain, nav })
const reload = (r, cabin) => decode(encode(r, cabin), { plan, terrain, nav })
function loadPanel({ lights, rows, delay }) {
  const panel = new Circuits(nav.electrical)
  panel.restore(lights)
  panel.litRows = rows
  panel.rowDelay = delay
  return panel
}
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
const savePanel = (panel) =>
  reload(trip, { ...cabin, lights: panel.toJSON(), rows: panel.litRows, delay: panel.rowDelay })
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
assert.equal(c.level('instruments'), 0.24)
c.blackout(true)
for (const id of c.fixtures.keys()) assert.equal(c.power(id), 0, id)
const tripped = c.toJSON()
for (const id of ['master', ...c.groups.keys()]) c.toggle(id)
assert.deepEqual(c.toJSON(), tripped)
c.advance(100, assert.fail)
c.blackout(false)
c.advance(100, assert.fail)
assert.equal(c.setting('instruments'), 0.24)
assert.equal(c.setting('dining'), 0)
for (const { id, circuit } of c.fixtures.values())
  assert.equal(c.power(id), circuit === 'instruments' ? 0.24 : 0, id)
const state = savePanel(c)
assert.equal(state.trip.pirateDue, pending)
assert.equal(state.cabin.lights.master, false)
assert.equal(state.cabin.lights.cargoAtCut, undefined)
const restored = loadPanel(state.cabin)
assert.equal(restored.level('instruments'), 0.24)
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
assert.throws(() => restored.restore({ ...legacy, master: false, cargoAtCut: 'on' }))
assert.ok(restored.master)

// All local switches still move with the captain's switch open. Keep the
// dimmer detent and the last brightness of an ordinary switch across a save.
const panel = new Circuits(nav.electrical, () => lights.refresh(null))
const lights = fixtureLight(nav.electrical, panel)
const table = lights.uniforms.lampTable.value.image.data
panel.setLevel('lounge', 0.4)
panel.toggle('dining')
panel.toggle('master')
for (const id of panel.groups.keys()) {
  if (id === 'cargo' || id === 'instruments') continue
  panel.toggle(id)
  assert.equal(panel.setting(id), id === 'dining' ? 1 : 0, id)
  assert.equal(panel.level(id), 0, id)
}
for (const detent of [0.24, 0, 1, 0.24]) {
  panel.toggle('instruments')
  assert.equal(panel.setting('instruments'), detent)
  assert.equal(panel.level('instruments'), detent)
  // The actual shader data must follow each detent without a master cycle.
  for (const [index, { id, circuit }] of nav.electrical.fixtures.entries()) {
    const power = circuit === 'instruments' ? detent : 0
    assert.equal(panel.power(id), power, id)
    assert.equal(table[16 * (index + 1) + 11], Math.fround(0.75 * power), id)
  }
}
const updated = loadPanel(savePanel(panel).cabin)
assert.deepEqual(updated.toJSON(), panel.toJSON())
updated.toggle('lounge')
assert.equal(updated.setting('lounge'), 0.4)
assert.equal(updated.power('sconce-aft'), 0)
updated.toggle('master')
const expectedLevels = { lounge: 0.4, dining: 1, instruments: 0.24, cargo: 1 }
for (const { id, circuit } of updated.fixtures.values())
  assert.equal(updated.power(id), expectedLevels[circuit] ?? 0, id)

// Changing the hold command while the supply is cut must never flash the
// old lights or replay the clicks. Reversing back resumes the exact pause.
for (const start of [0, 1]) {
  const hold = new Circuits(nav.electrical)
  hold.setLevel('cargo', start)
  hold.toggle('cargo')
  hold.advance(0.35)
  hold.toggle('master')
  const { litRows, rowDelay } = hold
  hold.toggle('cargo')
  hold.advance(100, assert.fail)
  assert.equal(hold.setting('cargo'), start)
  assert.equal(hold.litRows, litRows)
  assert.equal(hold.rowDelay, rowDelay)
  const saved = savePanel(hold).cabin
  const changed = loadPanel(saved)
  changed.toggle('master')
  for (const { id, circuit } of changed.fixtures.values())
    if (circuit === 'cargo') assert.equal(changed.power(id), start, id)
  changed.advance(100, assert.fail)

  const resumed = loadPanel(saved)
  resumed.toggle('cargo')
  resumed.toggle('master')
  assert.equal(resumed.litRows, litRows)
  assert.equal(resumed.rowDelay, rowDelay)
  const heard = []
  resumed.advance(rowDelay / 2, assert.fail)
  resumed.advance(rowDelay / 2, (station, on) => heard.push([station, on]))
  const row = start ? litRows - 1 : litRows
  assert.deepEqual(heard, [[resumed.cargoRows[row] + 125, !start]])
}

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
