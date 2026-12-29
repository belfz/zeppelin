import assert from 'node:assert/strict'
import { advance, prepared, elevation } from './dispatch-fixture.mjs'
import { route, tick, observerAt } from '../src/passage/route.js'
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
  r.setCompression(true)
  return r
}
function change(r, enabled, expected) {
  r.pause(true)
  const { rate, compression, ...state } = structuredClone(r)
  r.setCompression(enabled)
  advance(r, 60, { steer: -1, lift: 1 })
  assert.deepEqual(structuredClone(r), { ...state, rate: expected, compression: enabled })
  r.pause(false)
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`)
const r = flight()
assert.equal(r.compression, true)
assert.equal(duration(route.length / route.cruise), '2h 46m 40s')
for (const automatic of [true, false, true, false]) {
  const t = automatic ? 1200 : 60
  change(r, automatic, t / 60)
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
assert.equal(r.compression, false)
change(r, true, 1)
for (const s of [575, 2120, 4800, 6000]) {
  const r = flight('wind', s)
  change(r, false, 1)
  change(r, true, voyageRate(r.ship))
}
for (const on of [true, false]) {
  const p = new Crossing({ compression: on, weather: 'crosswind' }, elevation)
  advance(p, 60)
  near(p.ship.t, (on ? 1200 : 60) * 2.4)
  change(p, !on, on ? 1 : 20)
  const fuse = flight('fuse')
  fuse.job.departed -= 3599 * 1000
  fuse.setCompression(on)
  advance(fuse, 1 / fuse.rate - tick)
  assert.equal(fuse.gyropilot.state, 'healthy')
  advance(fuse, tick)
  assert.equal(fuse.gyropilot.state, 'blown')
}
const wave = flight('quiet', masts.valdora.s - 4750)
assert.equal(wave.order('wave'), '')
change(wave, false, 1)
let checked = false
for (let i = 0; wave.phase === 'circuit'; i++) {
  assert.ok(i < 2000)
  assert.equal(wave.rate, 1)
  advance(wave, 1)
  if (!checked && wave.loop && circuitRate(wave.ship, wave.loop) > 1.1) {
    change(wave, true, circuitRate(wave.ship, wave.loop))
    change(wave, false, 1)
    checked = true
  }
}
assert.ok(checked)
assert.equal(wave.phase, 'cruise')
assert.equal(wave.rate, 1)
console.log(
  'Verified 36 km / 20 UTC minutes vs 1.8 km / 1 UTC minute, fuel, drift, fuse, ETA, mast and go-around rates.',
)
