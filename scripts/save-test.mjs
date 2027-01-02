import { flyDeparture } from './departure-fixture.mjs'
import assert from 'node:assert/strict'
import {
  advance,
  prepared,
  plan,
  nav,
  elevation,
  manualApproach,
  checks,
  unloadDue,
} from './dispatch-fixture.mjs'
import { Passage } from '../src/passage/route.js'
import { FreightRun } from '../src/passage/freight.js'
import { commitPlacement } from '../src/passage/stowage.js'
import { fit } from '../src/passage/trim-assist.js'
import { service } from '../src/passage/gyropilot.js'
import { settle } from '../src/passage/settlement.js'
import { encode, decode, cannotSave } from '../src/passage/snapshot.js'
import { archive, storageKey } from '../src/passage/storage.js'
import { Circuits } from '../src/circuits.js'
const config = { plan, elevation, nav }
const lights = new Circuits(nav.electrical)
lights.toggle('cargo')
lights.advance(0.32)
lights.toggle('instruments')
function cabin(mode = 'helm') {
  return {
    mode,
    walk:
      mode === 'interior' ? { x: 56, y: 0.6, yaw: 0, pitch: -0.12, level: null, onBridge: false } : null,
    doors: nav.doors.map((d) => ({ number: d.number, goal: 1, phase: 1 })),
    lights: lights.toJSON(),
    rows: lights.litRows,
    delay: lights.rowDelay,
  }
}
const interior = cabin('interior'),
  atPort = cabin('office')
const load = (raw) => decode(raw, config).trip
const save = (r) => encode(r, r.helm ? cabin() : interior)
// Ground coordinates can cross the envelope of the ship, but only
// at an open berth and away from the working equipment.
for (const from of ['seeburg', 'valdora']) {
  const berthed = new FreightRun({ from }, elevation)
  const ashore = cabin('interior')
  const ground = (x, y) => {
    Object.assign(ashore.walk, { level: 'apron', x, y })
    return encode(berthed, ashore)
  }
  for (const x of [-23, 268]) {
    for (const camera of [undefined, 'exterior', 'cutaway']) {
      ashore.camera = camera
      const saved = decode(ground(x, 41), config)
      assert.equal(saved.trip.port, from)
      assert.equal(saved.cabin.camera, camera)
      assert.deepEqual(saved.cabin.walk, ashore.walk)
    }
  }
  ashore.camera = 'helm'
  assert.throws(() => load(ground(-23, 41)), /camera/)
  delete ashore.camera
  for (const xy of [
    [126, 4.55],
    [93, -11],
    [217, 0],
    [-123, 44],
    [100, 145],
    [8, '2'],
  ])
    assert.throws(() => load(ground(...xy)), /player position/)
}
const trips = prepared({ skySeed: 1 })
assert.match(cannotSave(trips), /departure lines/)
assert.match(cannotSave(trips, true), /lift/)
assert.throws(() => save(trips))
advance(trips, 10)
const handedOver = load(save(trips))
assert.equal(handedOver.rate, 1)
assert.ok(!handedOver.ship.holdHeading && !handedOver.ship.holdAltitude)
flyDeparture(handedOver)
flyDeparture(trips)
assert.equal(save(handedOver), save(trips))
advance(trips, 201.053 - trips.realSeconds)
const source = save(trips)
const legacyPace = JSON.parse(source)
delete legacyPace.state.compression
assert.equal(load(JSON.stringify(legacyPace)).compression, 20)
legacyPace.state.compression = true
assert.equal(load(JSON.stringify(legacyPace)).compression, 20)
for (const invalid of [0, -1, 4, 9.9, 21, null, '10', {}, []]) {
  const bad = JSON.parse(source)
  bad.state.compression = invalid
  assert.throws(() => load(JSON.stringify(bad)), /chart scale/)
}
for (const rate of [1, 5, 10, 20]) {
  const airborne = load(source)
  airborne.setCompression(rate)
  const port = new FreightRun({ compression: rate }, elevation)
  const checkpoint = load(encode(port, atPort, 'port'))
  assert.equal(checkpoint.compression, rate)
  assert.equal(checkpoint.rate, 1)
  const resumed = load(save(airborne))
  assert.equal(resumed.compression, rate)
  assert.equal(resumed.rate, rate)
  advance(airborne, 9.731)
  advance(resumed, 9.731)
  assert.equal(save(airborne), save(resumed))
}
legacyPace.state.compression = 1
assert.throws(() => load(JSON.stringify(legacyPace)), /chart scale/)
const realTime = load(source)
realTime.setCompression(1)
const resumed = load(save(realTime))
assert.equal(resumed.compression, 1)
legacyPace.state.compression = false
legacyPace.state.rate = 1
assert.equal(load(JSON.stringify(legacyPace)).compression, 1)
assert.equal(resumed.rate, 1)
assert.deepEqual(resumed.ship, trips.ship)
resumed.setCompression(20)
assert.equal(resumed.rate, trips.rate)
const airborne = JSON.parse(source)
airborne.state.helm = false
Object.assign(airborne.cabin, cabin('interior'))
Object.assign(airborne.cabin.walk, { level: 'apron', x: 95, y: -43 })
assert.throws(() => load(JSON.stringify(airborne)), /deck access/)
let r = load(source)
assert.ok(r instanceof FreightRun && r instanceof Passage)
assert.equal(source, save(r))
assert.deepEqual(decode(source, config).cabin, cabin())
r.frame(86666486, () => assert.fail('offline catch-up'))
assert.equal(save(r), source)
function compare(seconds, keys = {}) {
  advance(r, seconds, keys)
  advance(trips, seconds, keys)
  assert.equal(save(r), save(trips))
  const raw = save(r)
  r = load(raw)
  assert.equal(save(r), raw)
}
compare(60.05)
compare(5.15)
assert.equal(r.gyropilot.state, 'blown')
for (const item of [r, trips]) item.helm = false
for (const key of ['isolate', 'replace', 'restore']) {
  for (const item of [r, trips]) assert.equal(service(item, key), '')
  compare(0.37, { onDeck: true })
  assert.equal(r.gyropilot.action.key, key)
  compare(2.3)
}
assert.equal(r.gyropilot.used, 1)
assert.ok(r.ship.gyro && !r.ship.holdHeading && !r.ship.holdAltitude)
for (const item of [r, trips]) item.helm = true
function to(distance) {
  for (let i = 0; i < 10000 && r.phase === 'cruise' && r.approach.along > distance; i++) {
    const keys = manualApproach(r)
    const keys2 = manualApproach(trips)
    advance(r, 0.1, keys)
    advance(trips, 0.1, keys2)
  }
  assert.ok(r.approach.along <= distance)
}
to(2280)
assert.ok(r.rate > 1 && r.rate < 20)
compare(0.017)
to(90)
for (const item of [r, trips]) item.setCompression(10)
assert.equal(r.rate, 1)
compare(0.031)
to(60.5)
for (const item of [r, trips]) {
  assert.equal(item.order('line'), '')
  assert.match(cannotSave(item), /mast winch/)
  assert.throws(() => save(item))
  advance(item, 20)
  assert.equal(item.phase, 'secured')
  assert.match(cannotSave(item, true), /lift/)
  assert.throws(() => encode(item, atPort, 'port'), /berth/)
}
r = load(save(r))
assert.equal(save(r), save(trips))
for (const item of [r, trips]) {
  unloadDue(item)
  settle(item, item.job.id)
  item.helm = false
}
assert.equal(save(r), save(trips))
const yard = encode(r, atPort, 'port')
r = load(yard)
assert.equal(r.compression, 10)
assert.equal(r.rate, 1)
assert.equal(r.receipts.length, 1)
assert.equal(r.receipts[0].sparesUsed, 1)
const { timings } = r.receipts[0]
assert.ok(Math.abs(timings.casting - 10 * 60) <= 1)
assert.ok(timings.cruise > 420 * 60)
assert.ok(timings.approach > 75 * 60)
assert.ok(timings.onDeck > 60 && timings.offHelm > timings.onDeck)
assert.ok(timings.outage > timings.onDeck && timings.hauling > 0)
assert.equal(timings.circuit, 0)
assert.equal(r.receipts[0].labour, 0)
assert.equal(r.receipts[0].parts, 18)
assert.equal(fit(r), '')
const purchased = encode(r, atPort, 'port')
const oldFunds = r.balance
for (let n = 0; n < 2; n++) {
  r = load(purchased)
  assert.ok(settle(r, r.receipts[0].id).receipt)
  assert.match(fit(r), /already/)
  assert.equal(r.balance, oldFunds)
  assert.equal(r.receipts.length, 1)
  assert.ok(!r.freight.length && !r.job && r.port === 'valdora')
}
assert.equal(r.book('machinery', plan), '')
assert.equal(commitPlacement(plan, r, r.freight[0].id, 'P03', 0), '')
r = load(save(r))
assert.equal(r.freight[1].location, 'warehouse')
assert.equal(commitPlacement(plan, r, r.freight[1].id, 'S05', 0), '')
r.helm = r.sealed = true
r = load(save(r))
assert.ok(r.trim.safe)
assert.equal(r.leave(checks), '')
flyDeparture(r)
advance(r, 60)
assert.equal(r.compression, 10)
assert.equal(r.rate, 10)
assert.equal(save(load(save(r))), save(r))

// A load never trusts object keys, user-facing labels, signed amounts,
// case sizes, a false spare or a forged upgrade from a receipt replay.
function bad(change, original = source) {
  const data = JSON.parse(original)
  change(data.state, data)
  assert.throws(() => load(JSON.stringify(data)))
}
for (const alter of [
  (a) => (a.ship.t = 400000),
  (a) => (a.ship.foo = 0),
  (a) => (a.clock.utcMs = 1e30),
  (a) => (a.rate = 90),
  (a) => (a.ship.order = null),
  (a) => (a.ship.heading = -35),
  (a) => (a.ship.rpm = 2),
  (a) => (a.kind = 'practice'),
  (a) => (a.weather = 'calm'),
  (a) => (a.job.key = 'constructor'),
  (a) => (a.job.fee = 99999),
  (a) => (a.job.title = '<img onerror=alert()>'),
  (a) => (a.job.terms.opening = 5),
  (a) => (a.job.id = 'AL-0002'),
  (a) => (a.job.manifest = []),
  (a) => a.job.timings.cruise++,
  (a) => (a.job.timings.onDeck = -1),
  (a) => (a.freight[0].width = 0),
  (a) => (a.freight[0].bay = 'S04'),
  (a) => (a.freight[0].location = 'warehouse'),
  (a) => a.gyropilot.used++,
  (a) => (a.balance = 100000),
  (a) => (a.gyropilot.spares = 15),
  (a) => (a.helm = false),
  (a, p) => p.cabin.lights.off.push('unknown'),
  (a, p) => (p.cabin.doors[0].phase = 2),
  (a, p) => (p.cabin.camera = 'office'),
  (a, p) => (p.version = 777),
  (a, p) => (p.savedAt = 'invalid'),
  (a, p) => (p.savedAt = 1e17),
  (a, p) => (p.slot = 'port'),
  (a) => (a.updates = 3),
  (a) => (a.fuel = -1),
])
  bad(alter)
for (const alter of [
  (a) => (a.balance += 5),
  (a) => a.receipts.push(a.receipts[0]),
  (a) => (a.receipts[0].kg += 60),
  (a) => (a.receipts[0].net = 1000),
  (a) => (a.receipts[0].timings.outage = 'invalid'),
  (a) => (a.upgrades.trim.price = 0),
  (a) => (a.port = 'seeburg'),
])
  bad(alter, purchased)
assert.throws(() => load('{'))
assert.throws(() => load('{"__proto__":{}}'))
const store = new Map()
const fake = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
const saved = Date.UTC(2026, 11, 29, 22, 59, 43)
let now = saved
const vault = archive(
  config,
  () => fake,
  () => now,
)
assert.equal(vault.open(yard).savedAt, undefined)
assert.equal(vault.keep(load(yard), atPort, 'port'), 'local')
now += 37000
assert.equal(vault.keep(trips, interior), 'local')
now += 86400000
assert.deepEqual(
  vault.entries().choices.map((e) => e.savedAt),
  [saved + 37000, saved],
)
assert.equal(vault.open(store.get(storageKey('voyage'))).trip.clock.utcMs, trips.clock.utcMs)
const original = store.get(storageKey('port'))
const invalid = load(yard)
invalid.balance = 777
assert.throws(() => vault.keep(invalid, atPort, 'port'))
assert.equal(store.get(storageKey('port')), original)
fake.setItem = () => {
  throw Error('quota')
}
assert.equal(vault.keep(load(purchased), atPort, 'port'), 'session')
const { choices } = vault.entries()
assert.equal(choices.length, 3)
assert.equal(choices[1].savedAt, now)
assert.equal(choices[2].savedAt, saved)
assert.equal(choices[1].trip.balance, oldFunds)
assert.equal(choices[2].raw, original)
assert.equal(store.get(storageKey('port')), original)
const lost = archive(config, () => {
  throw Error('denied')
})
assert.equal(lost.keep(r, cabin()), 'session')
assert.equal(lost.entries().denied, true)
assert.equal(save(lost.open(lost.entries().choices[0].raw).trip), save(r))
console.log(
  'Checked identical continuous and resumed travel through cruise, repair, final, yard, equipment and return. Rejected invalid saves, preserved port on quota failure and recovered from denied storage.',
)
