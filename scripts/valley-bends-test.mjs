import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  airway,
  currentLeg,
  originalAirway,
  pointAlong,
  turnEstimate,
} from '../src/passage/airway.js'
import { outposts } from '../src/passage/drop/outposts.js'
import { chartWatch } from '../src/passage/pilotage.js'
import { chainage } from '../src/passage/profile.js'
import { mix, observerAt, ports } from '../src/passage/route.js'
import { advance, terrain } from './dispatch-fixture.mjs'
import { atField, record, restore, tamper } from './drop-fixture.mjs'

const { falkenau, valdora, seeburg } = ports
const { site } = outposts.alpine
function summit(path) {
  let high = 0
  for (let at = 0; at < path.length; at += 64) {
    const { s, t } = pointAlong(path, at)
    high = Math.max(high, terrain.elevation(s, t))
  }
  return high
}

// The captain can cut across one spur or the entire range. Sample the
// chart at altitude in both directions. No turn may move back astern.
function shortcut(path, from, to, rate) {
  let last = 0
  for (let i = 0; i < 1200; i++) {
    const s = mix(from.s, to.s, i / 1200),
      t = mix(from.t, to.t, i / 1200)
    const { at, end } = currentLeg(path, { s, t, airspeed: 30 }, rate)
    assert.ok(at >= last)
    assert.ok((end.s - s) * (to.s - from.s) + (end.t - t) * (to.t - from.t) >= 0)
    last = at
  }
}

for (const dest of [seeburg, valdora, site]) {
  const path = airway(falkenau, dest),
    original = originalAirway(falkenau, dest)
  assert.equal(path.legs.length, original.legs.length + 2)
  assert.ok(path.length > original.length && path.length < original.length * 1.02)
  assert.equal(path.legs[0].course, original.legs[0].course)
  assert.ok(Math.abs(path.legs.at(-1).course - original.legs.at(-1).course) < 0.001)
  assert.ok(summit(path) < 1800 && summit(original) > 2100)
  for (const [from, to] of [
    [falkenau, dest],
    [dest, falkenau],
  ]) {
    const plan = airway(from, to)
    const branch = original.legs[1]
    for (const rate of [1, 20]) {
      shortcut(plan, from, to, rate)
      if (from === falkenau) shortcut(plan, branch.start, branch.end, rate)
      else shortcut(plan, branch.end, branch.start, rate)
      for (const leg of plan.legs) {
        const at = leg.at + leg.distance * 0.5
        const point = pointAlong(plan, at)
        assert.equal(currentLeg(plan, { ...point, airspeed: 30 }, rate), leg)
        assert.ok(Math.abs(chainage(plan, point) - at) < 1e-6)
      }
    }
  }
}

// A short run through the first Lindenpass bend. Compare the watch with
// the actual turn, then save and reload while the helm is still turning.
for (const compression of [1, 20]) {
  const path = airway(falkenau, site)
  const leg = path.legs[1]
  const p = pointAlong(path, leg.at + leg.distance - 245 * compression)
  const r = atField({
    key: 'alpine',
    from: 'falkenau',
    scenario: 'crosswind',
    compression,
    crash: true,
    ds: p.s - site.s,
    dt: p.t - site.t,
    velocity: 24,
    level: 2050,
    heading: leg.course,
  })
  r.ship.heading = r.ship.setHeading = r.fix.steer
  advance(r, 1 / 60)
  const eta = turnEstimate(r, r.fix)
  assert.ok(eta > 4 && eta < 5)
  assert.match(chartWatch(r, r.fix)[0], /Felsbogen · ~0m 04s/)
  if (compression > 1)
    assert.equal(turnEstimate({ ship: r.ship, rate: 1, compression }, r.fix), null)
  advance(r, eta - 0.1)
  assert.equal(r.fix.target.name, 'Felsbogen')
  advance(r, 0.2)
  assert.equal(r.fix.target.name, 'Ried')
  assert.equal(r.order('plot'), '')
  advance(r, 2.4)
  assert.ok(r.ship.turn > 3)
  const resumed = restore(record(r))
  assert.equal(resumed.fix.steer, r.fix.steer)
  assert.equal(resumed.fix.remaining, r.fix.remaining)
  assert.ok(
    Math.abs(resumed.fix.remaining - resumed.fix.legRange - path.legs.at(-1).distance) < 1e-6,
  )
  advance(resumed, 9)
  assert.ok(resumed.heightAGL > 300 && Math.abs(resumed.fix.turn) < 2)
}

// Before the survey, a shorter distance was printed on signed contracts.
// Keep those terms, but use the current route and unchanged field wind.
const saved = readFileSync('docs/passage/bends/drop.json', 'utf8')
const approach = restore(record(restore(saved)))
assert.deepEqual(approach.job.terms, JSON.parse(saved).state.job.terms)
assert.equal(approach.job.site.from, 190)
assert.equal(approach.fix.target.name, 'Lindenpass')
assert.ok(approach.fix.range < 8200)
tamper(approach, (state) => state.job.terms.expected.kg++)
tamper(approach, (state) => state.job.site.distance++)
const office = restore(readFileSync('docs/passage/falkenau/office.json', 'utf8'))
assert.equal(restore(record(office, 'port')).balance, office.balance)
tamper(office, (state) => state.receipts[0].expected.kg++)

// The Bellacosta spur now reaches above the 2,050 m order. Keep a safe
// ship from the previous survey out of the rock. New saves at the same
// impossible altitude and positions below the old ground still fail.
const low = JSON.parse(readFileSync('docs/passage/bends/pilot.json', 'utf8'))
const { ship, clock } = low.state
Object.assign(ship, { s: 235904, t: -26752, altitude: 2050, setAltitude: 2050, holdAltitude: true })
clock.observer = observerAt(ship)
assert.equal(terrain.previousElevation(ship.s, ship.t), 1392)
assert.equal(terrain.survey.elevation(ship.s, ship.t), 2976)
const lifted = restore(JSON.stringify(low))
assert.equal(lifted.ship.s, ship.s)
assert.equal(lifted.ship.t, ship.t)
assert.equal(lifted.balance, low.state.balance)
assert.equal(lifted.ship.setAltitude, lifted.ship.altitude)
assert.ok(lifted.heightAGL > 120)
assert.deepEqual(restore(record(lifted)).ship, lifted.ship)
assert.throws(() => restore(JSON.stringify({ ...low, survey: 'bergtor' })), /altitude/)
ship.altitude = 1200
clock.observer = observerAt(ship)
assert.throws(() => restore(JSON.stringify(low)), /altitude/)
advance(lifted, 4)
assert.equal(lifted.phase, 'cruise')
assert.ok(lifted.heightAGL > 100)
console.log('Verified three curved branches, shortcuts, turn timing, signed distances and a raised spur.')
