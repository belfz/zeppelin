import assert from 'node:assert/strict'
import * as T from 'three'
import { attitude } from '../src/ship-shadows.js'
import { deg, route, tick } from '../src/passage/route.js'
import { FreightRun } from '../src/passage/freight.js'
import {
  stationLimits,
  project,
  breach,
  safeSite,
  gust,
  brakingRange,
  siteRate,
  settlingTicks,
} from '../src/passage/drop/station.js'
import { advance, terrain, plan } from './dispatch-fixture.mjs'
import { flyDeparture } from './departure-fixture.mjs'
import { atField, consignment, record, restore, tamper } from './drop-fixture.mjs'

const field = atField()
const { site } = field.job
assert.equal(breach(site, site.radius, site.low), null)
assert.equal(breach(site, site.radius, site.high), null)
assert.equal(breach(site, site.radius - 0.001, site.low + 0.001), null)
assert.equal(breach(site, site.radius - 0.001, site.high - 0.001), null)
for (const [limit, range, altitude] of [
  ['low', 0, site.low - 0.001],
  ['high', 0, site.high + 0.001],
  ['radius', site.radius + 0.001, 1550],
]) {
  const fault = breach(site, range, altitude)
  assert.equal(fault.limit, limit)
  assert.ok(Math.abs(fault.margin - 0.001) < 1e-8)
}
const [x, y, z] = plan.loading
for (const heading of [0, 32, 122, 198, 257, 353]) {
  const a = { ...field.ship, heading, roll: 2.4, pitch: -3.1 }
  const pos = project(a, plan.loading)
  const frame = attitude(a).multiply(
    new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), (heading - route.course) * deg),
  )
  const p = new T.Vector3(a.s - pos.s, pos.altitude - a.altitude, a.t - pos.t).applyQuaternion(frame)
  assert.ok(p.distanceTo(new T.Vector3(x - 125, z, -y)) < 1e-8)
}
assert.ok(!safeSite({ ...site, low: 870 }, terrain))
assert.ok(!safeSite({ ...site, wind: 0 }, terrain))
const blocked = new FreightRun({}, () => 1490)
assert.match(blocked.book('valley', plan), /clearance/)
assert.equal(blocked.job, null)
assert.equal(blocked.serial, 0)

const rushed = atField({ velocity: 12 })
advance(rushed, 3.8)
assert.equal(rushed.station.status, 'Passing through')
assert.equal(rushed.delivery.settled, 0)
const idle = atField({ velocity: -site.wind })
advance(idle, stationLimits.seconds + 1)
assert.ok(idle.station.ground.speed >= site.wind)
assert.equal(idle.station.parked, false)

advance(field, (settlingTicks - 2) * tick)
assert.equal(field.station.parked, false)
field.pause(true)
const still = record(field)
advance(field, 63)
assert.equal(record(field), still)
field.pause(false)
advance(field, tick)
assert.equal(field.station.parked, true)
assert.ok(field.ship.airspeed > 0 && field.station.ground.speed < 0.001)
assert.ok(field.clearance > 100)
const back = restore(record(field))
assert.deepEqual(back.station, field.station)
for (const r of [field, back]) {
  r.helm = false
  advance(r, 11)
  assert.ok(r.openDeckSeconds > 10)
  assert.equal(r.station.parked, false)
  assert.ok(r.station.range > 8)
}
assert.deepEqual(back.station, field.station)
tamper(field, (s) => (s.delivery.localTicks = -1))
tamper(field, (s) => s.delivery.settled++)
tamper(field, (s) => (s.delivery.hatch[0] += 2))

for (const key of ['valley', 'alpine', 'ridge']) {
  let repeat
  for (const fps of [30, 60, 144])
    for (const compression of [1, 20]) {
      const r = atField({ key, compression, crash: fps === 144 })
      r.helm = false
      const history = []
      for (let i = 1; i <= fps * 53; i++) {
        advance(r, 1 / fps)
        if (i % fps === 0) {
          assert.equal(r.rate, 1)
          const obs = r.station
          history.push([r.steps, r.ship.s, r.ship.t, obs.parked, obs.status, r.wind.s, r.wind.t])
          assert.ok(Math.hypot(obs.wind.s, obs.wind.t) <= r.job.site.gust + 1e-9)
          assert.deepEqual(
            gust(r.job.site, r.delivery.localTicks),
            gust({ ...r.job.site, radius: 5 }, r.delivery.localTicks),
          )
        }
      }
      assert.equal(r.phase, 'cruise')
      if (repeat) assert.deepEqual(history, repeat)
      repeat = history
    }
  for (const from of ['seeburg', 'valdora']) {
    const r = consignment({ key, from, scenario: 'wind', crash: from === 'valdora' })
    flyDeparture(r)
    function reach(distance) {
      for (let i = 0; i < 10000 && r.station.range > distance; i++) advance(r, 0.1)
      assert.ok(r.station.range <= distance, key + ' ' + from)
    }
    reach(7800)
    assert.equal(r.order('pattern'), '')
    r.order('plot')
    reach(4200)
    r.order('plot')
    reach(1200)
    r.order('plot')
    reach(brakingRange(r, r.station) + 10)
    assert.equal(r.rate, 1)
    assert.equal(r.order('slow'), '')
    for (let i = 0; i < 240 && !r.station.parked; i++) advance(r, 0.1)
    assert.equal(r.phase, 'cruise')
    assert.ok(r.station.parked, key + ' ' + from + ' ' + r.station.status)
    assert.ok(r.clearance > 100)
    assert.equal(r.ship.order, r.job.site.wind)
    r.helm = false
    advance(r, 120)
    if (key === 'valley') assert.equal(r.station.error, null)
    if (key === 'ridge') assert.equal(r.station.error?.limit, 'radius')
    r.helm = true
    r.order('cruise')
    advance(r, 100)
    assert.ok(r.rate > 1)
    assert.equal(r.rate, siteRate(r.ship, r.job.site))
  }
}

const again = atField({ ds: -420 })
again.order('cruise')
advance(again, 12)
for (let i = 0; i < 300 && again.station.range > 155; i++) advance(again, 0.1)
again.order('slow')
advance(again, 16)
assert.equal(again.station.parked, true)
advance(again, 6)
assert.equal(again.station.parked, false)
advance(again, 12)
assert.equal(again.station.parked, true)
console.log(
  'Verified S04 projection, limits, 6 scripted approaches, 18 wind replays, pause and re-entry.',
)
