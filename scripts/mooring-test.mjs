import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { equip, fly, winds } from '../src/passage/airship.js'
import { Passage, relativeToShip, route } from '../src/passage/route.js'
import {
  masts,
  fromYard,
  yardPosition,
  alongside,
  approach,
  berthHeight,
  bow,
  localWind,
  pin,
  voyageRate,
  zone,
} from '../src/passage/mooring.js'
const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, a + ' expected ' + b)
const deck = JSON.parse(readFileSync('public/deck.json'))
near(berthHeight, -deck.access.ground)
for (const [id, m] of Object.entries(masts)) {
  const a = equip(alongside(id), 0)
  const nose = bow(a)
  near(nose.s, m.s)
  near(nose.t, m.t)
  near(nose.altitude, m.altitude)
  near(a.altitude + deck.access.ground, m.ground)
  near(relativeToShip(a, m.s, m.t).x, -pin)
  near(relativeToShip(a, m.s, m.t).z, 0)
  near(approach(a, id, winds.calm).range, 0)
  near(voyageRate(a), 1)
  a.pitch = 3
  assert.ok(bow(a).altitude > m.altitude + 6)
  a.pitch = 0
  a.turn = 2
  near(approach(a, id, winds.calm).lateral, (pin * Math.PI) / 90)
  for (const s of [-3, 0, 3]) {
    const p = new Passage()
    Object.assign(p.ship, equip(alongside(id)))
    const b = p.ship
    Object.assign(b, fromYard(m, -6100))
    const along = () => yardPosition(m, b).x
    let previous = 20
    const changes = []
    p.advance(85, (dt, v) => {
      const wind = { s: s * m.axis.s, t: s * m.axis.t }
      const speed = 30 + s
      const before = along()
      fly(b, {}, wind, dt, v)
      near(along() - before, speed * v)
      const now = voyageRate(b)
      assert.ok(Math.abs(now - previous) < 0.09)
      if (Math.floor(previous) !== Math.floor(now)) changes.push(Math.floor(now))
      previous = p.rate = now
      const fix = approach(b, id, wind, now)
      near(fix.closing, speed)
      near(fix.along, -along() - pin)
      if (Math.abs(along()) <= zone.local) near(now, 1)
      if (Math.abs(along()) <= zone.lee) near(localWind(b, winds.crosswind).t, 0)
    })
    near(along(), -6100 + p.elapsed * (30 + s), 1e-4)
    assert.ok(changes.includes(1))
    assert.ok(approach(b, id, winds.calm).along < 0)
  }
  for (const end of [zone.cruise, zone.local]) {
    for (let i = 0; i < 60; i++) {
      Object.assign(a, fromYard(m, end + Math.sin(i) * 3))
      near(voyageRate(a), end === zone.local ? 1 : 20, 0.00004)
    }
  }
}
console.log(
  'Verified all bow sockets, access datum, approach blend, wind and reversal through both boundaries.',
)

import { refusal, catchLimits } from '../src/passage/approach.js'
const valid = {
  along: 31,
  offset: 0,
  vertical: 1,
  heading: 1,
  range: 31,
  closing: 5,
  rate: 1,
  lateral: 0.1,
  climb: -0.3,
}
assert.equal(refusal(valid), '')
for (const [field, bound, sign] of [
  ['range', 'reach'],
  ['vertical', 'height', true],
  ['offset', 'offset', true],
  ['heading', 'heading', true],
  ['closing', 'closing'],
  ['lateral', 'lateral', true],
  ['climb', 'vertical', true],
])
  for (const dir of sign ? [-1, 1] : [1]) {
    const max = catchLimits[bound]
    assert.equal(refusal({ ...valid, [field]: dir * (max - 0.001) }), '')
    assert.ok(refusal({ ...valid, [field]: dir * (max + 0.001) }))
  }
for (const bad of [{ closing: 0 }, { closing: -2 }, { rate: 1.01 }, { along: -0.01 }, { heading: 179 }])
  assert.ok(refusal({ ...valid, ...bad }))
console.log(
  'Verified the near and far sides of every capture limit, astern, stationary and opposite approach.',
)
