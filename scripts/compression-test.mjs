import assert from 'node:assert/strict'
import { advance, prepared, elevation } from './dispatch-fixture.mjs'
import { route, tick, observerAt, voyageRates } from '../src/passage/route.js'
import { Crossing } from '../src/passage/crossing.js'
import { equip, hold } from '../src/passage/airship.js'
import { masts, voyageRate } from '../src/passage/mooring.js'
import { circuitRate } from '../src/passage/circuit.js'
import { flow } from '../src/passage/accounts.js'
import { arrivalEstimate, chartWatch } from '../src/passage/pilotage.js'
import { duration } from '../src/passage/readings.js'
import { recover } from '../src/passage/settlement.js'

function flight(scenario = 'quiet', s = 90000) {
  const r = prepared({ scenario })
  r.transition('cruise')
  const a = equip(Object.assign(r.ship, { s, altitude: 2050, heading: route.course }))
  hold(a, 'heading', true)
  hold(a, 'altitude', true)
  r.clock.setObserver(observerAt(a))
  r.setCompression(20)
  return r
}
function change(r, limit, expected) {
  r.pause(true)
  const { rate, compression, ...state } = structuredClone(r)
  r.setCompression(limit)
  advance(r, 60, { steer: -1, lift: 1 })
  assert.deepEqual(structuredClone(r), { ...state, rate: expected, compression: limit })
  r.pause(false)
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`)
const r = flight()
assert.deepEqual(voyageRates, [1, 5, 10, 20])
assert.equal(r.compression, 20)
for (const invalid of [-1, 0, '10', NaN, 50, null])
  assert.throws(() => r.setCompression(invalid), RangeError)
assert.equal(duration(route.length / route.cruise), '2h 46m 40s')
for (const rate of [20, 10, 5, 1, 5, 10, 20, 1]) {
  const t = rate * 60
  change(r, rate, rate)
  const {
    elapsed,
    fuel,
    steps,
    clock: { utcMs },
    ship: { s },
  } = r
  near(arrivalEstimate(r, r.fix), (r.fix.range - 35000) / 30 / r.rate)
  assert.match(chartWatch(r, r.fix)[0], /Approach bell/)
  advance(r, 60)
  assert.equal(r.steps - steps, 3600)
  assert.equal(r.clock.utcMs - utcMs, t * 1000)
  near(r.elapsed - elapsed, t)
  near(r.ship.s - s, t * 30)
  near(fuel - r.fuel, (flow(r.ship.rpm, r.job.mass) * t) / 3600)
  near(r.clock.observer.latitude, observerAt(r.ship).latitude)
}
assert.ok(recover(r))
assert.equal(r.compression, 1)
change(r, 10, 1)
for (const s of [575, 2120, 4800, 6000]) {
  const r = flight('wind', s)
  for (const limit of voyageRates) change(r, limit, Math.min(limit, voyageRate(r.ship)))
}
for (const limit of voyageRates) {
  const p = new Crossing({ compression: limit, weather: 'crosswind' }, elevation)
  advance(p, 60)
  near(p.ship.t, 60 * limit * 2.4)
  change(p, 20, 20)
  const fuse = flight('fuse')
  fuse.job.departed -= 3599 * 1000
  fuse.setCompression(limit)
  advance(fuse, 1 / fuse.rate - tick)
  assert.equal(fuse.gyropilot.state, 'healthy')
  advance(fuse, tick)
  assert.equal(fuse.gyropilot.state, 'blown')
}
const wave = flight('quiet', masts.valdora.s - 4750)
assert.equal(wave.order('wave'), '')
change(wave, 1, 1)
let checked = false
for (let i = 0; wave.phase === 'circuit'; i++) {
  assert.ok(i < 2000)
  assert.equal(wave.rate, 1)
  advance(wave, 1)
  if (!checked && wave.loop && circuitRate(wave.ship, wave.loop) > 1.1) {
    for (const limit of voyageRates)
      change(wave, limit, Math.min(limit, circuitRate(wave.ship, wave.loop)))
    change(wave, 1, 1)
    checked = true
  }
}
assert.ok(checked)
assert.equal(wave.phase, 'cruise')
assert.equal(wave.rate, 1)
console.log(
  'Verified 1.8 / 9 / 18 / 36 km per minute, UTC, fuel, drift, fuse, ETA, mast and go-around rates.',
)
