import assert from 'node:assert/strict'
import { Crossing } from '../src/passage/crossing.js'
import { FreightRun } from '../src/passage/freight.js'
import { approach } from '../src/passage/mooring.js'
import { aglReading, altitudeASL } from '../src/passage/readings.js'
import { advance, terrain } from './dispatch-fixture.mjs'
import { hazard, hazards } from './incident-fixture.mjs'

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} vs ${b}`)

// The concrete is 0.2275 m above the local terrain. The wheel, centre
// and bow coupling all have different references at the very same pose.
for (const [from, altitude] of [
  ['seeburg', 440.78],
  ['valdora', 856.78],
]) {
  const r = new FreightRun({ from }, terrain)
  const high = () => approach(r.ship, from, r.wind).vertical
  near(r.ship.altitude, altitude)
  near(r.heightAGL, 24.5525)
  assert.equal(aglReading(r.heightAGL), '24.6')
  near(r.clearance, 0.9425)
  near(high(), 0)
  for (const sign of [-1, 1]) {
    r.ship.pitch = sign * 2
    r.ship.roll = sign * 3
    near(r.heightAGL, 24.5525)
    assert.equal(Math.sign(high()), sign)
  }
  r.ship.t = 58 // just beyond the apron
  near(r.heightAGL, 24.78)
}

// Sample inside a sloping 3 m triangle. The raw chart, rounded position
// and rounding the two elevations separately all give different readings.
const slope = new Crossing({}, terrain)
Object.assign(slope.ship, { s: 127616.375, t: 1251.68, altitude: 1527.57 })
near(slope.heightAGL, 1527.57 - 1454.307056070964)
assert.equal(aglReading(slope.heightAGL), '73.3')
assert.deepEqual([99.94, 99.96, 100, 1532.7].map(aglReading), ['99.9', '100', '100', '1533'])

// Fly from the reservoir into rising terrain with J engaged and released.
for (const held of [true, false]) {
  const r = new Crossing({}, terrain)
  r.helm = true
  const a = r.ship
  Object.assign(a, { s: 57000, t: -1800 })
  if (!held) assert.equal(r.order('altitude'), '')
  assert.ok(terrain.waterline(a.s, a.t) < 0)
  near(r.heightAGL, 1354)
  advance(r, 6)
  assert.ok(terrain.waterline(a.s, a.t) > 0)
  near(r.heightAGL, 1225.5)
  assert.equal(a.holdAltitude, held)
  assert.equal(a.altitude, 2050)
  assert.equal(a.climb, 0)
  assert.equal(altitudeASL(a.setAltitude), '2050 m ASL')
}

// A manual descent over flat land releases the hold. The next J captures
// the unrounded ASL position even while the ship is still sinking.
const flat = new Crossing({ compression: 1 }, terrain)
flat.ship.s = 500
flat.helm = true
const start = flat.heightAGL
advance(flat, 3, { lift: -1 })
const target = flat.ship.altitude
assert.ok(flat.ship.climb < -4 && !flat.ship.holdAltitude)
near(start - flat.heightAGL, 2050 - target)
assert.equal(flat.order('altitude'), '')
assert.equal(flat.ship.setAltitude, target)
advance(flat, 24)
near(flat.ship.altitude, target)
near(flat.ship.climb, 0)
near(flat.heightAGL, target - 416)

// A rising ridge threatens the bow while the centre is still high.
const ridge = new Crossing({ crash: true }, terrain)
hazard({ r: ridge, h: hazards.ridge })
advance(ridge, 787 / 60)
assert.ok(ridge.heightAGL > 100 && ridge.clearance > 0 && ridge.clearance < 1)
assert.ok(ridge.warning.seconds < 1 && !ridge.warning.wet)
console.log('Verified centre AGL, ASL hold and climb, both aprons, bow offset and ridge warning.')
