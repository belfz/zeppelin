import assert from 'node:assert/strict'
import { nav, plan, terrain, advance, checks, unloadDue } from './dispatch-fixture.mjs'
import { consignment, record, restore, tamper } from './drop-fixture.mjs'
import { inbound, release, rigCrane, returnFlight } from './field-pilot.mjs'
import { rack, atCase, atFace, ahead, outbound, repair, spill, pair } from './breakage-fixture.mjs'
import { booked, arrive } from './regional-fixture.mjs'
import { flyDeparture } from './departure-fixture.mjs'
import { flyToMast } from './tally-fixture.mjs'
import {
  acknowledgeCrash,
  appointment,
  breakCrate,
  brokenCase,
  checkLoad,
  crateFace,
  reachable,
  wooden,
  useCase,
  workTicks,
} from '../src/passage/breakage.js'
import { FreightRun } from '../src/passage/freight.js'
import { settle, recover, surrender } from '../src/passage/settlement.js'
import { earned, suspend } from '../src/passage/drop/release.js'
import { payDrops } from '../src/passage/drop/tally.js'
import { tick } from '../src/passage/route.js'
import { canStand, locationName } from '../src/walk.js'

const reload = (r) => restore(record(r))
const walk = atFace(rack)
const sweep = Array.from({ length: 500 }, (_, skySeed) =>
  appointment({ skySeed, scenario: 'calm', serial: 1, job: { departed: 0 } }),
).filter(Boolean)
assert.ok(sweep.length > 65 && sweep.length < 135)
assert.equal(outbound({ skySeed: 1 }).breakage, null)
assert.equal(outbound({ skySeed: 40078 }).breakage, null)

// Help pauses the ship. The button works with or without a scheduled break.
assert.equal(breakCrate(consignment({ docked: true })), false)
assert.equal(breakCrate({ kind: 'practice' }), false)
for (const skySeed of [1, 23]) {
  const run = outbound({ skySeed })
  assert.equal(!!run.breakage, skySeed === 23)
  run.pause(true)
  const t = run.clock.utcMs
  assert.ok(breakCrate(run))
  const id = brokenCase(run).id
  advance(run, 10)
  assert.equal(run.clock.utcMs, t)
  assert.equal(breakCrate(run), false)
  assert.ok(acknowledgeCrash(run))
  const saved = reload(run)
  assert.equal(brokenCase(saved).id, id)
  assert.equal(saved.breakage.stage, 'spilled')
  assert.equal(breakCrate(saved), false)
  tamper(saved, (s) => (s.breakage.stage = 'armed'))
  tamper(saved, (s) => (s.breakage.due = t))
  tamper(saved, (s) => (s.breakage.id = 'missing'))
  repair(saved)
  assert.equal(breakCrate(reload(saved)), false)
}
for (const spot of Object.values(plan.stations)) {
  for (const source of Object.values(plan.sources).filter(wooden)) {
    const turn = spot.width < spot.depth ? 1 : 0
    for (const rotation of [turn, turn + 2]) {
      const face = crateFace({ ...spot, ...source, rotation })
      const pose = atFace(face)
      assert.ok(canStand(nav, pose.x, pose.y), spot.id)
      assert.ok(reachable(pose, face))
      assert.equal(locationName(pose.x, pose.y), 'Cargo hold')
    }
  }
}
assert.ok(canStand(nav, walk.x, walk.y) && reachable(walk, rack))
assert.equal(locationName(walk.x, walk.y), 'Aft gallery')

// Run through a real departure and overrun the instant of impact by an
// entire animation frame. A pause must even stop catch-up substeps.
const base = ahead(outbound())
const raw = record(base)
const old = JSON.parse(raw)
delete old.state.breakage
const historic = restore(JSON.stringify(old))
advance(historic, 35)
assert.ok(!historic.paused && !historic.breakage)
const invoice = structuredClone(base.job)
const cases = structuredClone(base.freight)
const before = restore(raw)
for (const r of [base, before]) {
  advance(r, 11)
  assert.ok(r.paused && r.helm)
  assert.equal(r.breakage.stage, 'alert')
  assert.equal(r.breakage.id, r.job.manifest[1])
  assert.equal(r.remainder, 0)
  const frozen = [r.steps, r.clock.utcMs, r.fuel, r.ship.s, r.elapsed]
  advance(r, 123, { lift: 1 })
  assert.deepEqual([r.steps, r.clock.utcMs, r.fuel, r.ship.s, r.elapsed], frozen)
  assert.throws(() => record(r), /Acknowledge/)
  assert.ok(acknowledgeCrash(r))
  assert.ok(!acknowledgeCrash(r))
  assert.ok(!r.paused && r.helm)
  assert.deepEqual(r.freight, cases)
}
assert.equal(record(base), record(before))
let r = reload(base)
assert.equal(r.breakage.stage, 'spilled')
const target = atCase(r)
assert.equal(useCase(r, target, rack), undefined)
r.helm = false
assert.equal(useCase(r, walk, rack), undefined)
assert.equal(useCase(r, target, rack), 'inspect')
assert.equal(useCase(r, target, rack), 'missing')
advance(r, 0.5, { repair: target })
assert.equal(r.breakage.work, 0)
r = reload(r)
assert.equal(useCase(r, walk, rack), 'tools')
assert.equal(useCase(r, walk, rack), undefined)
assert.equal(useCase(r, target, rack), 'repair')
const start = r.ship.s
advance(r, 1.3, { repair: target })
assert.equal(r.breakage.work, 78)
for (const repair of [
  null,
  walk,
  { ...target, yaw: target.yaw + Math.PI },
  { ...target, active: false },
  { ...target, level: 'apron' },
  { ...target, onBridge: true },
]) {
  advance(r, 0.2, { repair })
  assert.equal(r.breakage.work, 78)
}
r.pause(true)
advance(r, 1, { repair: target })
assert.equal(r.breakage.work, 78)
r.pause(false)
assert.ok(r.ship.s > start + 1000)
assert.deepEqual(r.job.manifest, invoice.manifest)
assert.deepEqual(r.freight, cases)
for (const edit of [
  (b) => (b.id = invoice.manifest[0]),
  (b) => (b.at = 1e8),
  (b) => b.due++,
  (b) => (b.stage = 'patched'),
  (b) => (b.stage = 'spilled'),
  (b) => (b.work = -1),
  (b) => (b.work = workTicks),
  (b) => (b.work = 0.1),
  (b) => (b.other = true),
])
  tamper(r, (s) => edit(s.breakage))
r = reload(r)
assert.deepEqual(r.breakage.work, 78)
advance(r, (workTicks - 79) * tick, { repair: target })
assert.equal(r.breakage.stage, 'tools')
advance(r, tick, { repair: target })
assert.equal(r.breakage.stage, 'patched')
r = reload(r)
assert.equal(r.breakage.stage, 'patched')
tamper(r, (s) => (s.breakage.face = (s.breakage.face + 1) % 4))
assert.deepEqual(r.freight, cases)
assert.deepEqual(r.trim, restore(record(r)).trim)
assert.ok(recover(r))
assert.equal(r.breakage, null)
assert.equal(r.receipts.length, 0)

// This order comes due a fraction of a second before the plotted turn at
// Rosenfeld. Finish the turn, leave the bridge and take a full walk before
// patching. The loaded ship can still clear the saddle on its first pass.
const north = booked('seeburg', 'falkenau', { skySeed: 23 })
assert.equal(north.leave(checks), '')
flyDeparture(north)
ahead(north)
advance(north, 4.1)
assert.ok(north.clock.utcMs >= north.breakage.due && !north.paused)
assert.equal(north.fix.target.name, 'Rosenfeld')
for (let i = 0; i < 60 && north.fix.target.name === 'Rosenfeld'; i++) advance(north, 0.1)
assert.equal(north.fix.target.name, 'Birchau')
assert.equal(north.order('plot'), '')
advance(north, 25)
assert.ok(north.paused && Math.abs(north.fix.turn) < 5)
assert.equal(acknowledgeCrash(north), true)
north.helm = false
advance(north, 38)
repair(north)
north.helm = true
const city = arrive(reload(north), { reload: true })
assert.equal(city.port, 'falkenau')
assert.equal(city.receipts[0].fee, 740)
assert.equal(city.passes, 0)

// Ignore the first call long enough for an independent fuse to blow.
// Bringing back the freight does not restore either flight hold.
const both = reload(pair())
const failed = structuredClone(both.gyropilot)
repair(both)
assert.deepEqual(reload(both).gyropilot, failed)
assert.ok(!both.ship.gyro && !both.ship.holdHeading && !both.ship.holdAltitude)

// The safety gate is a stop on unloading and payment, not a closed
// gangway. Reload alongside and finish on foot without flying a loop.
for (const underway of [true, false]) {
  r = spill(outbound({ key: 'optics', skySeed: 99, pads: ['P02'], crash: false }))
  assert.equal(brokenCase(r).rotation, 1)
  if (underway) repair(r)
  flyToMast(r)
  const id = r.job.id
  if (!underway) {
    assert.match(settle(r, id).error, /P02/)
    assert.equal(r.balance, 0)
    assert.equal(surrender(r), false)
    assert.equal(r.receipts.length, 0)
    r = reload(r)
    tamper(r, (s) => (s.ship.s -= 1000))
    r.helm = false
    const station = atCase(r)
    assert.equal(useCase(r, station, rack), 'inspect')
    assert.equal(useCase(r, walk, rack), 'tools')
    advance(r, 2, { repair: station })
    r = reload(r)
    advance(r, 3.2, { repair: station })
    assert.equal(r.breakage.stage, 'patched')
  }
  unloadDue(r)
  const { receipt } = settle(r, id)
  assert.equal(receipt.fee, 480)
  assert.equal(settle(r, id).receipt, receipt)
  assert.equal(r.receipts.length, 1)
  assert.equal(r.breakage, null)
  assert.equal(reload(r).balance, receipt.balance)
}

// At a field, stop the affected skid before it ever leaves its bed.
// Both good cases stay usable and keep their individually earned fees.
let field = inbound({
  carrier: new FreightRun({ skySeed: 40 }, terrain),
  scenario: 'calm',
  onCruise: spill,
})
assert.equal(brokenCase(field).id, field.job.manifest[2])
field.helm = false
const crane = rigCrane(field)
const broken = brokenCase(field)
Object.assign(crane.pose, { x: broken.x, y: broken.y })
assert.equal(crane.pickup, broken)
assert.match(crane.goal.error, /P06/)
assert.match(crane.operate(), /P06/)
assert.equal(suspend(field, broken, crane.pose), false)
assert.equal(broken.location, 'secured')
assert.ok(crane.detach())
release(field, 0)
release(field, 1)
assert.ok(earned(field) > 0)
const fees = earned(field)
assert.equal(field.balance, 0)
assert.ok(!payDrops(field))
field = reload(field)
assert.equal(earned(field), fees)
assert.equal(brokenCase(field).id, broken.id)
const returned = reload(field)
returnFlight(returned)
assert.match(settle(returned, returned.job.id).error, /P06/)
const atMast = reload(returned)
repair(atMast)
assert.equal(settle(atMast, atMast.job.id).receipt.fee, fees)
repair(field)
field = reload(field)
release(field, 2)
assert.ok(field.delivery.paidAt)
assert.equal(field.balance, earned(field))
assert.ok(field.balance > fees)
field = reload(field)
assert.equal(field.breakage.stage, 'patched')
assert.ok(!payDrops(field))
returnFlight(field)
const receipt = settle(field, field.job.id).receipt
assert.equal(receipt.fee, fees + 260)
assert.equal(reload(field).receipts.length, 1)

// On a partial delivery the only eligible case is the one still aboard.
const partial = inbound()
release(partial, 0)
release(partial, 1)
const prior = earned(partial)
assert.ok(breakCrate(partial))
assert.ok(acknowledgeCrash(partial))
const resumed = reload(partial)
assert.equal(brokenCase(resumed).id, partial.job.manifest[2])
assert.equal(earned(resumed), prior)

// No event can select a removed, lifting, or non-wooden consignment.
for (const location of ['hook', 'delivered', 'lost', 'missing', 'steel']) {
  const run = restore(raw)
  run.breakage.due = run.clock.utcMs
  if (location === 'missing') run.freight = []
  else
    for (const f of run.freight) {
      if (location === 'steel') f.kind = 'drum'
      else f.location = location
    }
  assert.equal(breakCrate(run), false)
  checkLoad(run)
  assert.equal(run.paused, false)
  assert.equal(run.breakage, null)
}
console.log(
  'Verified seeded crate incidents, active flight, interrupted hand repairs, docked holds, partial airdrops, reloads and single settlement.',
)
