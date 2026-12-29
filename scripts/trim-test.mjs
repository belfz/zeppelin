import assert from 'node:assert/strict'
import { balance, weigh, imbalance, response } from '../src/passage/trim.js'
import { equip, fly, hold, winds } from '../src/passage/airship.js'
import { Passage } from '../src/passage/route.js'
const item = (mass, arm = 0, y = 0) => ({ mass, x: 125.5 + arm, y, location: 'secured' })
const empty = weigh([])
assert.deepEqual(empty, {
  mass: 189000,
  margin: 3000,
  longitudinal: 0,
  lateral: 0,
  fore: 0,
  side: 0,
  payload: 0,
  safe: true,
})
assert.deepEqual(weigh([{ location: 'warehouse', mass: 800 }]), empty)
const pair = [item(1300, -5, 3.46), item(1300, 5, -3.46)]
const even = weigh(pair)
assert.equal(even.margin, 400)
assert.equal(even.longitudinal, 0)
assert.equal(even.lateral, 0)
assert.equal(even.safe, true)
assert.equal(weigh(pair.slice(1)).longitudinal, 6500)
assert.equal(weigh(pair.slice(1)).lateral, -4498)
assert.equal(weigh(pair.slice(0, 1)).lateral, 4498)
assert.deepEqual(weigh(pair.slice(0, 0)), empty)
assert.match(imbalance(weigh([item(3001)])), /Overweight by 1 kg/)
assert.ok(weigh([item(3000)]).safe)
for (const sign of [-1, 1]) {
  const fore = weigh([item(1000, sign * 4.7)])
  const side = weigh([item(1000, 0, sign * 3.6)])
  assert.ok(Math.abs(fore.fore - sign) < 1e-12)
  assert.ok(side.safe && fore.safe)
  assert.match(imbalance(weigh([item(1001, sign * 4.7)])), sign > 0 ? /Stern/ : /Bow/)
  assert.match(imbalance(weigh([item(1001, 0, sign * 3.6)])), sign > 0 ? /Starboard/ : /Port/)
  assert.ok(Math.abs(response(side).list) <= 1.25)
}
assert.equal(weigh([item(100, 47)]).safe, true)
assert.equal(weigh([item(100, -47)]).safe, true)
const drained = weigh([], 3100)
assert.equal(drained.longitudinal, 500)
assert.equal(drained.lateral, -120)
assert.equal(drained.margin, 4000)
const tanks = weigh([], balance.fuel, [item(200, 2, -1)])
assert.equal(tanks.longitudinal, 400)
assert.equal(tanks.lateral, -200)
const heavy = weigh([item(1400, -5, 3.46), item(1200, 5, -3.46)])
assert.equal(heavy.safe, true)
function trial(trim, autopilot, fps) {
  const r = new Passage()
  const a = equip(r.ship, 0)
  a.order = 30
  if (autopilot) {
    hold(a, 'heading', true, 145)
    hold(a, 'altitude', true, 3500)
  }
  const keys = autopilot ? {} : { steer: 1, lift: 1 }
  for (let i = 0; i < fps * 3; i++)
    r.advance(1 / fps, (dt, v) => fly(a, keys, winds.calm, dt, v, undefined, response(trim)))
  return a
}
for (const auto of [true, false]) {
  const a = trial(empty, auto, 60)
  const b = trial(heavy, auto, 60)
  assert.ok(a.heading > b.heading && a.altitude > b.altitude && a.airspeed > b.airspeed)
  assert.equal(b.holdHeading, auto)
  for (const fps of [20, 30, 144]) assert.deepEqual(trial(heavy, auto, fps), b)
}
console.log(
  'Verified kg·m signs, limits, water, fuel, release, weight and bounded manual and powered response at 20–144 Hz.',
)
