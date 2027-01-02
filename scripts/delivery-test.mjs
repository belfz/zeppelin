import { legacyBooking, unloadDue } from './dispatch-fixture.mjs'
import { flyDeparture } from './departure-fixture.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { readRelief } from '../src/passage/relief.js'
import { FreightRun, castTime } from '../src/passage/freight.js'
import { masts, bow, fromYard, yardPosition } from '../src/passage/mooring.js'
import { angle } from '../src/passage/route.js'
const nav = JSON.parse(readFileSync('public/deck.json'))
const { elevation } = readRelief(gunzipSync(readFileSync('public/relief.bin')))
import { holdPlan, commitPlacement } from '../src/passage/stowage.js'
const plan = holdPlan(nav)
function preload(r) {
  const err = legacyBooking(r, 'optics')
  if (err) return err
  return commitPlacement(plan, r, r.job.manifest[0], 'P03', 0)
}
const checks = { aboard: true, lashings: true, hatch: true }
const advance = (r, s, keys = {}) => r.advance(s, (dt, v) => r.step(dt, v, keys))
for (const from of Object.keys(masts)) {
  const r = new FreightRun({ from, weather: 'crosswind' }, elevation)
  assert.equal(r.port, from)
  assert.equal(r.order('cruise'), 'Undock first.')
  assert.ok(r.leave(checks))
  assert.equal(preload(r), '')
  assert.ok(preload(r))
  assert.equal(r.freight.length, 1)
  assert.notEqual(r.freight[0].bay, nav.access.bay)
  assert.equal(r.leave(checks), 'Take the helm before undocking.')
  r.helm = true
  assert.equal(r.leave({ ...checks, aboard: false }), 'Return aboard before undocking.')
  for (const [key, label] of [
    ['lashings', 'hook'],
    ['hatch', 'hatch'],
  ])
    assert.match(r.leave({ ...checks, [key]: false }), new RegExp(label))
  r.sealed = true
  assert.equal(r.leave(checks), '')
  assert.ok(r.leave(checks))
  const start = r.clock.utcMs
  for (let i = 0; i < castTime * 60; i++) {
    const heading = r.ship.heading,
      s = r.ship.s
    advance(r, 1 / 60, { steer: 1 })
    assert.ok(Math.abs(angle(r.ship.heading - heading)) < 0.2)
    assert.ok(Math.abs(r.ship.s - s) < 0.4)
    assert.ok(-yardPosition(masts[from], bow(r.ship)).x >= -1e-5)
    assert.equal(r.rate, 1)
  }
  advance(r, 0.02)
  assert.equal(r.phase, 'cruise')
  assert.ok(Math.abs(angle(r.ship.heading - masts[from].heading)) < 0.01)
  assert.ok(!r.ship.holdHeading && !r.ship.holdAltitude)
  assert.ok(Math.abs(r.ship.airspeed) < 0.1)
  assert.ok(r.clock.utcMs - start < castTime * 1000 + 25)
  assert.ok(!r.port)
  assert.equal(r.balance, 0)
}
console.log('Verified unique freight IDs, undocking interlocks and departure geometry from every mast.')

for (const from of Object.keys(masts))
  for (const fps of [20, 60, 144]) {
    const r = new FreightRun({ from, weather: 'crosswind' }, elevation)
    preload(r)
    r.helm = r.sealed = true
    r.leave(checks)
    advance(r, castTime)
    const m = masts[r.to],
      a = r.ship
    const to = (s, speed = 5) =>
      Object.assign(a, {
        heading: m.heading,
        ...fromYard(m, -(125 + s)),
        holdAltitude: false,
        holdHeading: false,
        climb: 0,
        pitchRate: 0,
        pitch: 0,
        turn: 0,
        altitude: m.altitude + 2,
        airspeed: speed,
        order: speed,
      })
    to(32, 27)
    assert.ok(r.order('line'))
    advance(r, 2)
    assert.ok(r.miss)
    assert.ok(r.order('line'))
    assert.equal(r.port, null)
    assert.ok(r.job && r.freight.length === 1 && !r.balance)
    if (fps === 60) {
      assert.equal(r.order('wave'), '')
      for (let i = 0; i < 60 * 220 && r.phase === 'circuit'; i++) {
        const before = { ...a }
        advance(r, 1 / fps)
        assert.ok(Math.hypot(a.s - before.s, a.t - before.t) < 10)
        assert.ok(Math.abs(angle(a.heading - before.heading)) < 0.2)
      }
      assert.equal(r.phase, 'cruise')
      assert.ok(r.approach.along > 900 && r.approach.along < 1450)
      assert.ok(r.freight.length && !r.balance)
    }
    to(39)
    r.rate = 1
    assert.equal(r.order('line'), '')
    assert.ok(r.order('line'))
    for (let i = 0; i < fps * 17; i++) advance(r, 1 / fps)
    assert.equal(r.phase, 'secured')
    assert.equal(r.port, m.id)
    assert.equal(r.balance, 0)
    assert.ok(r.job.captured)
    assert.ok(r.approach.range < 0.00001)
    assert.ok(r.order('line'))
    assert.equal(r.ship.airspeed, 0)
  }
console.log(
  'Verified overshoot, an assisted second circuit, winching and unique capture at 20, 60 and 144 fps.',
)

import { settle, surrender } from '../src/passage/settlement.js'
import { Passage } from '../src/passage/route.js'
const copy = (r) =>
  Object.assign(new FreightRun({}, elevation), Passage.restore(JSON.parse(JSON.stringify(r))))
for (const weather of ['calm', 'crosswind']) {
  const r = new FreightRun({ weather }, elevation)
  for (let leg = 0; leg < 2; leg++) {
    if (!leg) assert.equal(preload(r), '')
    else {
      assert.equal(legacyBooking(r, 'machinery'), '')
      assert.equal(r.job.mass, 2600)
      assert.ok(r.book('optics', plan))
      const [a, b] = r.job.manifest
      const stow = (id, bay, rotation = 0) => commitPlacement(plan, r, id, bay, rotation)
      assert.equal(stow(a, 'P03'), '')
      const blocked = (message) => {
        r.helm = r.sealed = true
        assert.match(r.leave(checks), message)
        r.sealed = false
      }
      blocked(/manifest/)
      assert.equal(stow(b, 'P05', 1), '')
      blocked(/Port heavy/)
      assert.equal(stow(b, 'S02', 0), '')
      blocked(/Bow heavy/)
      assert.equal(stow(b, 'S05'), '')
      assert.ok(r.trim.safe)
      assert.equal(r.trim.margin, 400)
    }
    const id = r.job.id
    assert.equal(id, 'AL-000' + (leg + 1))
    assert.ok(settle(r, id).error)
    r.helm = r.sealed = true
    assert.equal(r.leave(checks), '')
    flyDeparture(r)
    let cleared = false,
      lowered = false
    // Follow the instruments. No direct writes to position or velocity.
    for (let i = 0; i < 1800 && r.phase !== 'secured'; i++) {
      const fix = r.approach,
        keys = {}
      if (r.phase === 'cruise') {
        if (!cleared && r.rate === 20) {
          r.order('plot')
          cleared = true
        }
        if (!lowered && r.fix.range < 27000) {
          assert.equal(r.order('pattern'), '')
          lowered = true
        }
        if (
          fix.along < 1800 &&
          fix.along > 160 &&
          Math.abs(r.fix.turn) > 0.4 &&
          Math.abs(r.ship.turn) < 0.2
        )
          r.order('plot')
        if (fix.along < 365 && r.ship.order > 6) r.order('slow')
        if (fix.along < 300 && fix.vertical > 2) keys.lift = -1
        if (fix.along < 60 && fix.along > 0) r.order('line')
      }
      advance(r, 0.5, keys)
    }
    assert.equal(r.phase, 'secured')
    assert.ok(settle(r, id).error)
    assert.equal(surrender(r), false)
    for (const alter of [
      (q) => (q.port = q.from),
      (q) => (q.job.captured = null),
      (q) => (q.freight = []),
      (q) => (q.freight[0].asset = 'S04'),
      (q) => (q.freight[0].id = 'other'),
      (q) => (q.freight[0].destination = q.from),
      (q) => q.freight.push({ ...q.freight[0] }),
    ]) {
      const q = copy(r)
      alter(q)
      assert.ok(settle(q, id).error)
      assert.equal(q.balance, r.balance)
      assert.equal(surrender(q), true)
      assert.equal(q.phase, 'berth')
    }
    const spare = copy(r)
    spare.freight.push({ id: 'ship-stores' })
    unloadDue(spare)
    assert.ok(settle(spare, id).receipt)
    assert.deepEqual(spare.freight, [{ id: 'ship-stores' }])
    const manifest = r.job.manifest
    unloadDue(r)
    assert.ok(settle(r, 'wrong').error)
    const { receipt } = settle(r, id)
    assert.deepEqual(receipt.manifest, manifest)
    assert.equal(receipt.mass, leg ? 2600 : 420)
    assert.equal(r.trim.payload, 0)
    assert.ok(r.trim.safe)
    assert.equal(r.job, null)
    assert.equal(r.freight.length, 0)
    assert.equal(r.phase, 'berth')
    assert.equal(r.from, r.port)
    assert.notEqual(r.to, r.port)
    for (const q of [r, copy(r)]) {
      assert.deepEqual(settle(q, id).receipt, receipt)
      assert.ok(settle(q, 'AL-0001').receipt)
      assert.equal(receipt.fee, leg ? 840 : 480)
      assert.equal(receipt.bonus, leg ? 60 : 0)
      assert.ok(receipt.bunker > 0)
      assert.equal(
        q.balance,
        q.receipts.reduce((sum, r) => sum + r.fee + r.bonus - r.bunker, 0),
      )
    }
    console.log(
      weather,
      receipt.origin,
      'to',
      receipt.destination,
      receipt.id,
      Math.round(receipt.seconds) + 's',
      receipt.balance + ' ℳ',
    )
  }
}

// A player following the two printed correction cues should be able
// to take the line without constantly tapping the course button. Vary
// reaction times and use the actual crosswind decay on both headings.
// The original non-stop leg has no intermediate wheel orders.
for (const from of ['seeburg', 'valdora']) {
  for (const delay of [0, 0.8, 2.4]) {
    const r = new FreightRun({ from, scenario: 'wind' }, elevation)
    const home = from === 'seeburg'
    assert.equal(legacyBooking(r, home ? 'optics' : 'machinery'), '')
    r.job.manifest.forEach((id, i) => {
      assert.equal(commitPlacement(plan, r, id, i ? 'S05' : 'P03', 0), '')
    })
    r.helm = r.sealed = true
    assert.equal(r.leave(checks), '')
    flyDeparture(r)
    function order(at, action) {
      for (let i = 0; i < 8000 && r.approach.along > at; i++) advance(r, 0.1)
      assert.ok(r.approach.along <= at)
      advance(r, delay)
      assert.equal(r.order(action), '')
    }
    order(290000, 'plot')
    order(32000, 'pattern')
    order(2000, 'plot')
    order(1200, 'plot')
    for (let i = 0; i < 500 && r.approach.along > 920; i++) advance(r, 0.1)
    for (let i = 0; i < 160 && r.approach.vertical > 3; i++) advance(r, 0.1, { lift: -1 })
    order(400, 'slow')
    order(52, 'line')
    assert.ok(Math.abs(r.approach.offset) < 6)
    advance(r, 18)
    assert.equal(r.phase, 'secured')
    assert.equal(r.passes, 0)
  }
}
console.log('Replayed both final approach cues with 0–2.4 s reaction times and either load.')
