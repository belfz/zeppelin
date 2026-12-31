import assert from 'node:assert/strict'
import {
  Passage,
  angle,
  bearing,
  observerAt,
  ports,
  relativeToShip,
  route,
  vector,
} from '../src/passage/route.js'
import { equip, fly, hold, motion, steering, winds } from '../src/passage/airship.js'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { DataUtils } from 'three'
import { grid, readRelief, railway, towpath } from '../src/passage/relief.js'
import { chartEdge, clearance, fix } from '../src/passage/navigation.js'
import { Crossing } from '../src/passage/crossing.js'

const near = (a, b, tolerance = 1e-6) => assert.ok(Math.abs(a - b) < tolerance, a + ' expected ' + b)

const direct = ['seeburg', 'valdora']
for (const from of direct) {
  for (const fps of [20, 60, 144]) {
    const p = new Passage({ from })
    const v = vector(p.ship.heading, route.cruise)
    const start = p.clock.utcMs
    let walking = 0,
      metered = 0
    const step = (dt, voyage) => {
      walking += dt
      metered += voyage
      p.ship.s += voyage * v.s
    }
    for (let i = 0; i <= 60 * fps; i++) p.frame((i * 1000) / fps, step)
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
blend.advance(1, () => {
  blend.rate -= 19 / 60
})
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
console.log(
  'Verified two-way passage, geographic position, real vs voyage time, rate blend, pause and restore.',
)

function replay(fps, rate, heading, wind) {
  const p = new Passage()
  const a = equip(p.ship)
  a.heading = heading
  p.rate = rate
  hold(a, 'heading', true)
  hold(a, 'altitude', true, 2110)
  for (let frame = 0; frame < 60 * fps; frame++)
    p.advance(1 / fps, (dt, voyage) => fly(a, {}, wind, dt, voyage))
  return a
}

const drift = replay(30, 20, route.course, winds.crosswind)
near(drift.s, 36000)
near(drift.t, 2880)
near(drift.heading, route.course)
near(drift.altitude, 2110)
assert.ok(motion(drift, winds.crosswind).track > drift.heading)
for (const fps of [24, 60, 120]) {
  const a = replay(fps, 20, route.course, winds.crosswind)
  assert.deepEqual(a, drift)
  const correction = steering(a.heading, a.airspeed, winds.crosswind)
  assert.ok(correction < a.heading)
  const corrected = replay(fps, 20, correction, winds.crosswind)
  near(corrected.t, 0)
  const atMast = replay(fps, 1, correction, winds.crosswind)
  near(atMast.s * 20, corrected.s)
  near(atMast.altitude, corrected.altitude)
}
assert.equal(steering(route.course, 1, winds.crosswind), null)
assert.equal(steering(route.course, 20, { s: -24, t: 0 }), null)

const ship = equip(new Passage().ship)
ship.heading = 359
hold(ship, 'heading', true, 2)
hold(ship, 'altitude', true)
const run = (input) => fly(ship, input, winds.calm, 1 / 60, 1 / 60)
run({ throttle: -1 })
assert.ok(ship.turn > 0 && ship.turn < 1)
assert.ok(ship.airspeed < 30 && ship.airspeed > ship.order)
for (let i = 0; i < 900; i++) run({})
near(ship.heading, 2, 0.001)
run({ steer: -1 })
assert.ok(!ship.holdHeading && ship.holdAltitude && ship.turn < 0)
const yaw = ship.heading
run({ lift: 1 })
assert.ok(!ship.holdAltitude && ship.climb > 0 && ship.heading < yaw)
ship.gyro = false
assert.equal(hold(ship, 'heading', true), false)
assert.equal(hold(ship, 'altitude', true), false)
ship.airspeed = 0
assert.equal(motion(ship, winds.calm).track, null)
console.log(
  'Verified wind triangle, inertia, hold takeover, north crossing and response at both scales.',
)

const terrain = readRelief(gunzipSync(readFileSync('public/relief.bin')))
assert.throws(() => readRelief(new Uint8Array(10)))
// Hit every possible source code, including 256 m boundaries and negative
// depths. The GPU gets metres, so interpolation crosses those boundaries.
{
  const packed = new Uint8Array(grid.width * grid.height * 2)
  for (let i = 0; i < 256; i++) packed[i * 2] = packed[i * 2 + 1] = i
  const chart = readRelief(packed)
  const map = chart.textureData(DataUtils.toHalfFloat)
  assert.equal(map.byteLength, grid.width * grid.height * 4)
  for (let i = 0; i < 256; i++) {
    const s = grid.s + i * grid.step
    near(DataUtils.fromHalfFloat(map[2 * i]), chart.elevation(s, grid.t))
    near(DataUtils.fromHalfFloat(map[2 * i + 1]), chart.waterline(s, grid.t))
  }
}
near(terrain.elevation(0, 0), 416)
near(terrain.elevation(300000, 0), 832)
assert.ok(terrain.waterline(73000, -1200) < 0)
for (const from of direct) {
  const p = new Passage({ from })
  const a = equip(p.ship)
  const initial = fix(p, winds.calm)
  near(initial.turn, 0)
  near(initial.range, route.length)
  near(initial.closing, 30)
  const ground = initial.ground
  for (let i = 0; i < 10000; i++) {
    a.s += ground.s
    assert.ok(!clearance(a, ground, terrain.elevation, 1))
    assert.ok(chartEdge(a) > 20000)
  }
  assert.equal(fix(p, winds.calm).course, null)
  a.s += ground.s
  assert.ok(fix(p, winds.calm).past)
  assert.ok(fix(p, winds.calm).closing < 0)
  a.t = -139000
  a.altitude = 300
  assert.ok(clearance(a, ground, terrain.elevation, 0.1))
  assert.ok(a.altitude > terrain.elevation(a.s, a.t))
  near(chartEdge(a), 1000)
}
console.log(
  'Verified both chart margins, destination fixes, port heights and the full two-way terrain envelope.',
)

for (const from of direct) {
  const p = new Crossing({ from, weather: 'crosswind' }, terrain.elevation)
  assert.ok(p.order('heading'))
  p.helm = true
  const run = (seconds, input = {}) => p.advance(seconds, (dt, v) => p.step(dt, v, input))
  run(22)
  assert.ok(Math.abs(p.fix.cross) > 1000)
  assert.equal(p.order('plot'), '')
  run(20)
  p.helm = false
  const { setHeading, setAltitude } = p.ship
  const before = p.fix
  run(80, { steer: 1, throttle: -1, lift: 1 })
  assert.equal(p.ship.setAltitude, setAltitude)
  assert.equal(p.ship.setHeading, setHeading)
  assert.ok(before.range - p.fix.range > 47000)
  near(p.openDeckSeconds, 80)
  near(p.ship.airspeed, 30)
  run(410)
  assert.equal(p.phase, 'arrived')
  assert.ok(p.paused)
  near(p.realSeconds, 500, 3)
  assert.ok(Math.abs(p.ship.t) < 275)
}
console.log('Verified a two-way corrected crossing with both holds and an off-helm interval.')

import { crossings, sailings, wakePlan } from '../src/passage/wayside.js'
for (const [s, t, k, h, left, right] of crossings) {
  const floor = (v) => terrain.elevation(s + k * v, t + v)
  // Tunnel portals conceal the full height of a coach before it recycles.
  assert.ok(floor(left - 60) > h + 7 && floor(right + 60) > h + 7)
  for (const v of [left, right]) assert.ok(terrain.waterline(s + k * v, t + v) > 0)
  assert.ok(terrain.waterline(s, t) < 0)
  for (let v = left; v <= right; v += 5) {
    assert.ok(h - floor(v) < 52)
    if (terrain.waterline(s + k * v, t + v) < 0) assert.ok(h > floor(v))
  }
}
// Enclose hull and wake at any heading, plus half an angular step of
// travel on the major axis. All four posts under each touched cell must
// be wet and level, so the interpolated surface is safe between samples.
const reach = Math.hypot(wakePlan.astern + wakePlan.length / 2, wakePlan.width / 2)
const samples = 720
for (const [s, t, x, z, h] of sailings) {
  const pad = reach + (Math.PI * Math.max(x, z)) / samples
  const { step } = grid
  for (let i = 0; i < samples; i++) {
    const a = (i * Math.PI * 2) / samples
    const u = s + x * Math.cos(a),
      v = t + z * Math.sin(a)
    near(terrain.elevation(u, v), h)
    assert.ok(terrain.waterline(u, v) < -240)
    const left = grid.s + Math.floor((u - pad - grid.s) / step) * step
    const top = grid.t + Math.floor((v - pad - grid.t) / step) * step
    for (let c = left; c < u + pad + step; c += step)
      for (let r = top; r < v + pad + step; r += step) {
        assert.ok(terrain.waterline(c, r) < 0)
        near(terrain.elevation(c, r), h)
      }
  }
}
console.log('Verified railway abutments and clearance, lake steamer routes and wake margins.')

// Scan overlapping sectors around the ports, drop targets and every
// crossing. Check a conservative 9 m square around each low clump.
import { bankSites } from '../src/passage/margins.js'
import { outposts } from '../src/passage/drop/outposts.js'

const positions = new Map()
const clearings = Object.values(outposts).map(({ site }) => site)
let repeat = 0
for (const { s: x, t: z } of [
  ...Object.values(ports),
  ...clearings,
  ...crossings.map(([s, t]) => ({ s, t })),
]) {
  const centre = (n) => Math.round(n / 256) * 8
  for (const shift of [0, 8]) {
    bankSites(terrain, centre(x) + shift, centre(z), (s, y, t, seed) => {
      const key = s + ',' + t
      if (positions.has(key)) {
        assert.equal(positions.get(key), seed)
        repeat++
      }
      positions.set(key, seed)
      assert.equal(y, terrain.elevation(s, t))
      for (const field of clearings)
        assert.ok(Math.hypot(s - field.s, t - field.t) > field.radius + 5)
      for (const port of Object.values(ports)) assert.ok(Math.hypot(s - port.s, t - port.t) > 650)
      for (const [a, b, k, , left, right] of crossings) {
        const dz = t - b
        if (dz >= left && dz <= right) assert.ok(Math.abs(s - a - k * dz) > 35)
      }
      for (const u of [-4.5, 0, 4.5])
        for (const v of [-4.5, 0, 4.5]) {
          const bank = terrain.waterline(s + u, t + v)
          assert.ok(bank > 0 && Math.abs(railway - bank) > 5 && Math.abs(towpath - bank) > 14)
        }
    })
  }
}
assert.ok(positions.size > 50 && repeat > 50)
console.log('Verified', positions.size, 'field margins and', repeat, 'repeat placements.')
