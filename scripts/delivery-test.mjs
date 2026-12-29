import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { readRelief } from '../src/passage/relief.js'
import { FreightRun, castTime } from '../src/passage/freight.js'
import { masts, bow } from '../src/passage/mooring.js'
import { angle } from '../src/passage/route.js'
const nav = JSON.parse(readFileSync('public/deck.json'))
const { elevation } = readRelief(gunzipSync(readFileSync('public/relief.bin')))
const checks = { aboard: true, lashings: true, hatch: true }
const advance = (r, s, keys = {}) => r.advance(s, (dt, v) => r.step(dt, v, keys))
for (const from of Object.keys(masts)) {
  const r = new FreightRun({ from, weather: 'crosswind' }, elevation)
  assert.equal(r.port, from)
  assert.ok(r.leave(checks))
  assert.equal(r.book('optics', nav), '')
  assert.ok(r.book('optics', nav))
  assert.equal(r.freight.length, 1)
  assert.notEqual(r.freight[0].bay, nav.access.bay)
  assert.ok(r.leave(checks))
  r.helm = true
  for (const [key, label] of [
    ['aboard', 'aboard'],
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
    assert.ok((masts[from].s - bow(r.ship).s) * masts[from].dir >= -1e-5)
    assert.equal(r.rate, 1)
  }
  advance(r, 0.02)
  assert.equal(r.phase, 'cruise')
  assert.ok(Math.abs(angle(r.ship.heading - masts[r.to].heading)) < 0.01)
  assert.ok(r.ship.holdHeading && r.ship.holdAltitude)
  assert.ok(r.ship.airspeed > 12)
  assert.ok(r.clock.utcMs - start < castTime * 1000 + 25)
  assert.ok(!r.port)
  assert.equal(r.balance, 0)
}
console.log('Verified unique freight IDs, cast-off interlocks and departure geometry from both masts.')
