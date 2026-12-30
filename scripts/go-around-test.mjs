import assert from 'node:assert/strict'
import { prepared, elevation, advance, manualApproach } from './dispatch-fixture.mjs'
import { masts, voyageRate, fromYard } from '../src/passage/mooring.js'
import { angle, bearing, vector, wrap } from '../src/passage/route.js'
import { circuitPoint } from '../src/passage/circuit.js'

// Include a premature request, a crosswind pass, a stopped ship, astern,
// and a ship that sailed well beyond the mast while the captain was away.
// Metres and degrees below are in the local inbound frame on both legs.
const starts = [
  [-1750, 0, 0],
  [-2375, -1200, 0],
  [-122, 0, -90],
  [-118, 55, -86],
  [-7800, 0, -12],
  [-4750, 0, 0],
  [-1270, 0, 0],
  [-170, 0, 50],
  [-110, -5, 170, 0],
  [180, 0, 0, -4],
  [7500, 0, 0],
  [20500, 1780, 120],
  [0, -16000, -10],
  [0, 24600, 0],
  [260, 3500, 0, 34, 2050],
  [0, 20, 0, 32, 3900],
]
for (const to of Object.keys(masts))
  for (const [x, z, yaw, speed = 28, height = 0] of starts) {
    const from = to === 'seeburg' ? 'valdora' : 'seeburg'
    const r = prepared({ from, to, scenario: 'wind', job: from === 'seeburg' ? 'optics' : 'machinery' })
    advance(r, 10)
    const m = masts[r.to],
      a = r.ship
    const heading = wrap(m.heading + yaw)
    const ground = (d) => {
      const v = vector(heading, d)
      const q = fromYard(m, x, z)
      return elevation(q.s + v.s, q.t + v.t)
    }
    Object.assign(a, {
      heading,
      ...fromYard(m, x, z),
      pitch: 0,
      turn: 0,
      altitude: Math.max(
        height,
        m.altitude + 2,
        Math.max(ground(-125), ground(0), ground(125)) + (Math.hypot(x, z) > 1900 ? 100 : 25),
      ),
      airspeed: speed,
      order: speed,
    })
    r.rate = voyageRate(a)
    const context = [to, x, z, yaw, speed, a.altitude].join('/')
    const cargo = JSON.stringify(r.freight)
    const begin = r.steps
    assert.equal(r.order('wave'), '', context)
    assert.ok(r.order('line'))
    assert.ok(r.order('wave'))
    // Both position and tangent must agree across the joins. A jump here
    // used to give a momentary broadside view or a backwards handover.
    for (const join of [r.loop.lead, r.loop.straight, r.loop.inbound, r.loop.rollout]) {
      const b = circuitPoint(r.loop, join - 0.001),
        c = circuitPoint(r.loop, join + 0.001)
      assert.ok(Math.hypot(b.x - c.x, b.z - c.z) < 0.00201, context)
      assert.ok(Math.cos(b.yaw - c.yaw) > 0.99999999, context)
    }
    while (r.phase === 'circuit') {
      const { heading, altitude, s, t } = a,
        rate = r.rate
      advance(r, 1 / 60)
      assert.ok(r.steps - begin < 320 * 60, context)
      assert.ok(Math.abs(angle(heading - a.heading)) < 0.17, context)
      assert.ok(Math.abs(r.rate - rate) < 0.38, context)
      assert.ok(Math.hypot(a.s - s, a.t - t) < rate * 0.57, context)
      assert.ok(Math.abs(a.altitude - altitude) < rate * 0.27, context)
      if (a.airspeed > 1)
        assert.ok(Math.abs(angle(bearing(a.s - s, a.t - t) - a.heading)) < 1.6, context)
    }
    assert.equal(r.phase, 'cruise')
    assert.equal(r.rate, voyageRate(a))
    assert.equal(a.tow, undefined)
    assert.equal(r.passes, 1)
    assert.ok(Math.abs(r.approach.along - 1085) < 1 && Math.abs(r.approach.heading) < 0.05, context)
    assert.ok(Math.abs(r.approach.vertical - 64) < 1, context + ' ' + r.approach.vertical)
    assert.equal(JSON.stringify(r.freight), cargo)
    assert.equal(r.balance, 0)
    assert.equal(r.port, null)
    // The actual final is still flown by the player. Follow the gauges
    // and use the same hand controls as a gyropilot-out arrival.
    for (let i = 0; i < 2200 && r.phase === 'cruise' && !r.miss; i++) advance(r, 0.1, manualApproach(r))
    assert.equal(r.phase, 'hauling', context)
  }
console.log(
  'Verified',
  starts.length * Object.keys(masts).length,
  'circuit entries, tangent joins, stable handover, intact loads and manual second passes.',
)
