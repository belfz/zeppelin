import assert from 'node:assert/strict'
import { Passage, angle, bearing, observerAt, ports, relativeToShip, route, vector } from '../src/passage/route.js'

const near = (a, b, tolerance = 1e-6) => assert.ok(Math.abs(a - b) < tolerance, a + ' expected ' + b)

for (const from of Object.keys(ports)) {
  for (const fps of [20, 60, 144]) {
    const p = new Passage({ from })
    const v = vector(p.ship.heading, route.cruise)
    const start = p.clock.utcMs
    let walking = 0, metered = 0
    const step = (dt, voyage) => {
      walking += dt
      metered += voyage
      p.ship.s += voyage * v.s
    }
    for (let i = 0; i <= 60 * fps; i++) p.frame(i * 1000 / fps, step)
    near(Math.abs(p.ship.s - ports[from].s), 36000)
    assert.equal(p.clock.utcMs - start, 1200000)
    near(metered, 1200)
    near(walking, 60)
    near(p.realSeconds, 60)
    near(relativeToShip(p.ship, ports[p.to].s, 0).x, -264000)
    assert.deepEqual(p.clock.observer, observerAt(p.ship))
    p.pause(true)
    p.frame(61000, step)
    p.pause(false)
    p.frame(62000, step)
    p.frame(65000, step)
    near(walking, 60)
    p.rate = 1
    p.frame(66000, step)
    near(walking, 61)
    near(metered, 1201)
  }
}
const blend = new Passage()
const start = blend.clock.utcMs
blend.advance(1, () => { blend.rate -= 19 / 60 })
near(blend.elapsed, 10.5 + 19 / 120)
near(blend.rate, 1)
near(blend.clock.utcMs - start, blend.elapsed * 1000, 0.501)
const restored = Passage.restore(JSON.parse(JSON.stringify(blend)))
for (const p of [blend, restored]) p.advance(1.235, () => {})
assert.deepEqual(restored, blend)
near(angle(1 - 359), 2)
for (const heading of [0, 12, 88, 122, 200, 302, 359]) {
  const { s, t } = vector(heading, 123)
  near(angle(bearing(s, t) - heading), 0)
  const ship = { s: 0, t: 0, heading }
  near(relativeToShip(ship, s, t).x, -123)
  near(relativeToShip(ship, -t, s).z, -123)
}
console.log('Verified two-way passage, geographic position, real vs voyage time, rate blend, pause and restore.')
