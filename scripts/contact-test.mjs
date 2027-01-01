import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Quaternion, Vector3 } from 'three'
import { attitude } from '../src/ship-shadows.js'
import { deg, route } from '../src/passage/route.js'
import { equip } from '../src/passage/airship.js'
import { Crossing } from '../src/passage/crossing.js'
import { groundStep } from '../src/passage/relief.js'
import { groundSurface } from '../src/passage/surface.js'
import { contactWatch, atContact } from '../src/passage/contact.js'
import { envelope, radius } from '../src/passage/envelope.js'
import { masts, fromYard } from '../src/passage/mooring.js'
import { decode, encode } from '../src/passage/snapshot.js'
import { recover, settle } from '../src/passage/settlement.js'
import { advance, elevation, nav, plan, prepared, terrain } from './dispatch-fixture.mjs'
import { hazards, hazard } from './incident-fixture.mjs'

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, a + ' vs ' + b)
const shape = envelope(),
  points = shape.create()
for (let i = 1; i <= 250; i++) near(radius(i), nav.hull[i], 0.000051)
const level = equip({ s: 0, t: 0, altitude: 26, heading: route.course, roll: 0, pitch: 0 })
const flat = contactWatch({ elevation: () => 0 })
near(flat.clearance(level), 2.39)
const down = (a, b) => ({ ...a, altitude: b })
let hit = flat.sweep(level, down(level, 22))
near(hit.fraction, 2.39 / 4)
assert.equal(hit.part, 'Aft wheel')
assert.equal(flat.sweep(level, down(level, 23.611)), null)
assert.equal(
  flat.sweep({ ...level, altitude: 40, pitch: -4.2 }, { ...level, altitude: 23, pitch: -4.2 }).part,
  'Forward wheel',
)
const lower = { ...level, altitude: 35, pitch: 4.25, climb: 5 }
assert.equal(flat.sweep(lower, down(lower, 22)).part, 'Lower fin')
assert.equal(atContact({ ...level, heading: 359 }, { ...level, heading: 1 }, 0.5).heading, 0)

// The projection of every rigid sample round trips through the actual
// renderer attitude, even in a simultaneous climbing and banking turn.
const pose = { ...level, heading: 19.2, pitch: 4.7, roll: -5.2, s: -1453, t: 15, altitude: 1197 }
const placed = shape.place(pose, points),
  base = shape.place(level, shape.create())
const q = attitude(pose).multiply(
  new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (pose.heading - route.course) * deg),
)
for (let i = 0; i < points.length; i += 3) {
  const v = new Vector3(
    pose.s - placed[i],
    placed[i + 2] - pose.altitude,
    pose.t - placed[i + 1],
  ).applyQuaternion(q)
  near(v.x, -base[i])
  near(v.z, -base[i + 1])
  near(v.y, base[i + 2] - level.altitude)
}

// A narrow crest between two clear endpoints, and an isolated triangle
// diagonal crest (the bilinear post interpolation would miss both).
const ridge = groundSurface({ elevation: (s) => (s === 0 ? 10 : 0) })
const d = groundStep
assert.equal(d, 3)
near(ridge.sweep(-5, 0, 9, 10, 0, 0), (5 - d * 0.1) / 10)
near(ridge.sweep(5, 0, 9, -10, 0, 0), (5 - d * 0.1) / 10)
near(ridge.sweep(-d, -d, 9, 2 * d, 2 * d, 0), 0.45)
near(ridge.sweep(-d, 0, 10, 2 * d, 0, 0), 0.5)
assert.equal(ridge.sweep(-5, 0, 10.01, 10, 0, 0), Infinity)
const diagonal = groundSurface({ elevation: (s, t) => (s + t === -d ? 10 : 0) })
near(diagonal.height(-d / 2, -d / 2), 10)
near(diagonal.sweep(-d, -d, 9, d, d, 0), 0.45)
near(diagonal.sweep(0, 0, 10, -d, -d, 0), 0.5)
assert.equal(diagonal.sweep(0, 0, 10.001, -d, -d, 0), Infinity)
const spike = contactWatch({ elevation: (s, t) => (!s && !t ? 10 : 0) })
const before = { ...level, s: 87, t: -0.21, altitude: 32.61 },
  after = { ...before, s: 97 }
assert.ok(spike.clearance(before) > 0 && spike.clearance(after) > 0)
// The forward shoulder of the tyre touches uphill before the bottom.
const tyre = spike.sweep(before, after)
assert.equal(tyre.part, 'Aft wheel')
near(tyre.fraction, 0.4247572642655081)
near(spike.clearance(atContact(before, after, tyre.fraction)), 0)
const field = groundSurface(terrain)
for (const m of Object.values(masts)) {
  const { s, t } = fromYard(m, -122)
  near(field.height(s, t), m.ground - 0.2725)
  const side = fromYard(m, -122, 60)
  near(field.sweep(side.s, side.t, m.ground - 0.35, 12 * m.axis.t, -12 * m.axis.s, 0), 0.25)
}

// Compare the cached sweep against a separate, deliberately slow oracle.
// Split the line at every possible change of plane, even the diagonals.
// Reuse cache slots, reverse direction, and start directly on edges.
const hills = groundSurface({
  elevation: (s, t) => 470 + 55 * Math.sin(s * 0.0813) * Math.cos(t * 0.0297),
})
function reference(s, t, y, ds, dt, dy) {
  const splits = [0, 1]
  for (const [a, d] of [
    [s, ds],
    [t, dt],
    [s + t, ds + dt],
  ]) {
    for (
      let k = groundStep * Math.ceil(Math.min(a, a + d) / groundStep);
      k < Math.max(a, a + d);
      k += groundStep
    )
      splits.push((k - a) / d)
  }
  splits.sort((a, b) => a - b)
  let a = 0,
    gap
  for (const b of splits) {
    const end = y + dy * b - hills.height(s + ds * b, t + dt * b)
    if (end <= 0) return !b ? 0 : a + ((b - a) * gap) / (gap - end)
    gap = end
    a = b
  }
  return Infinity
}
for (let n = 1; n < 4500; n++) {
  const step = n % 9 === 0 ? 91 : 24
  const line = [
    n % 4 ? ((n * 17.32) % 7000) - 3500 : groundStep * (n - 2200),
    ((n * 8.15) % 3200) - 1600,
    480 + Math.sin(n * 2.7) * 53,
    n % 16 ? step * Math.cos(n * 1.4) : 0,
    n % 13 ? step * Math.sin(n * 0.74) : 0,
    40 * Math.sin(n * 0.011),
  ]
  const u = reference(...line)
  const answer = hills.sweep(...line)
  if (u === Infinity) assert.equal(answer, Infinity)
  else near(u, answer)
}

// A single long frame at 20× must stop at the very same bow strike as
// the slowest run. Do not spend the unused ticks on the exterior film.
let bow
for (const [rate, step] of [
  [1, 1 / 144],
  [20, 0.061],
  [20, 24],
]) {
  const r = new Crossing({ crash: true }, terrain)
  hazard({ r, h: hazards.ridge, rate })
  while (!r.impact && r.realSeconds < 20) advance(r, step)
  assert.equal(r.impact.hit.part, 'Bow')
  assert.equal(r.impact.time, 0)
  assert.equal(r.remainder, 0)
  assert.equal(r.rate, 1)
  if (!bow) bow = r.impact.hit
  for (const key of ['s', 't', 'altitude']) near(r.impact.hit[key], bow[key])
}

// Same real features, no impact above them with assisted lift on.
// An impact freezes the voyage exactly once regardless of RAF cadence.
for (const [name, h] of Object.entries(hazards)) {
  const rate = name === 'drift' ? 20 : 1
  const inputs = h.descend ? { lift: -1 } : {}
  const safe = new Crossing({}, terrain)
  hazard({ r: safe, h, rate })
  advance(safe, 17, inputs)
  assert.equal(safe.phase, 'practice')
  assert.ok(!safe.impact && !safe.warning)
  let result
  for (const fps of [20, 30, 60, 144]) {
    const r = new Crossing({ crash: true }, terrain)
    hazard({ r, h, rate })
    let warned, predicted
    for (let i = 0; i < 17 * fps && !r.impact; i++) {
      advance(r, 1 / fps, inputs)
      if (r.warning) {
        warned ??= r.realSeconds
        predicted ??= warned + r.warning.seconds
      }
    }
    assert.ok(r.impact && !r.assisting, name)
    assert.ok(r.realSeconds - warned > 5, name + ' warning')
    near(r.realSeconds, predicted, 0.6)
    const film = r.impact,
      sample = [r.steps, film.hit, r.ship]
    if (!result) result = structuredClone(sample)
    else assert.deepEqual(sample, result)
    assert.equal(film.kind, name === 'drift' ? 'ridge' : name)
    assert.equal(film.time, 0)
    assert.equal(r.phase, 'impact')
    if (name === 'ridge') assert.equal(film.hit.part, 'Bow')
    if (name === 'drift') assert.equal(film.hit.part, 'Starboard engine')
    if (name === 'water') assert.equal(film.hit.altitude, 392)
    const utc = r.clock.utcMs
    advance(r, 0.42)
    near(film.time, 0.42)
    r.pause(true)
    const frozen = { ...r.ship }
    advance(r, 4)
    assert.deepEqual(r.ship, frozen)
    near(film.time, 0.42)
    r.pause(false)
    const step = fps === 60 ? 0.075 : 1.6
    for (let i = 0; i < 120 && !film.done; i++) {
      advance(r, step)
      assert.ok(film.watch.clearance(r.ship) > -0.00001)
    }
    assert.ok(film.done && r.paused && r.phase === 'wreck')
    assert.equal(r.impact, film)
    assert.equal(r.ship.rpm, 0)
    assert.equal(r.clock.utcMs, utc)
    assert.equal(r.steps, result[0])
  }
  console.log(name, result[1].part, 'at', result[1].altitude.toFixed(2), 'm, tick', result[0])
}

// Compressed cruise gives human reaction time. Turning back or halting
// the descent clears the alarm. This near miss gets no reserve lift.
const slope = { elevation: (s) => Math.max(0, Math.min(300, (s - 7200) * 0.5)) }
const early = new Crossing({ crash: true }, slope)
Object.assign(early.ship, { altitude: 150, setAltitude: 150 })
advance(early, 0.2)
assert.ok(early.warning.seconds > 10)
early.helm = true
advance(early, 6, { lift: 1 })
assert.equal(early.warning, null)
advance(early, 8)
assert.ok(!early.assisting && !early.impact)
const low = new Crossing({ crash: true }, terrain)
hazard({ r: low, h: hazards.water })
advance(low, 6, { lift: -1 })
assert.ok(low.warning)
advance(low, 4)
assert.ok(!low.warning && !low.impact)
const altitude = low.ship.altitude
low.pause(true)
low.setCrash(false)
advance(low, 1)
near(low.ship.altitude, altitude)
low.pause(false)
advance(low, 0.1)
assert.ok(low.assisting && low.ship.altitude > altitude)

// Radio capture, assisted go-arounds and departures are independent of
// the switch. Diving after the 10 s handover is the captain's risk.
for (const from of Object.keys(masts))
  for (const rate of [1, 5, 10, 20]) {
    const r = prepared({ from, scenario: 'wind' })
    r.setCrash(true)
    r.setCompression(rate)
    advance(r, 10)
    assert.equal(r.phase, 'cruise')
    assert.ok(!r.impact && !r.warning)
    advance(r, 8, { lift: -1 })
    assert.equal(r.phase, 'impact')
    assert.equal(r.impact.kind, 'ground')
    assert.throws(() => encode(r, {}))
    assert.ok(settle(r, r.job.id).error)
    assert.ok(recover(r))
    assert.ok(!r.impact && !r.warning && r.crash && !r.paused)
    assert.equal(r.port, from)
    assert.equal(r.balance, 0)
    assert.equal(r.job, null)
    assert.equal(r.receipts.length, 0)
    assert.equal(r.compression, rate)
  }

function open(bookmark) {
  const file = readFileSync('docs/passage/bookmarks/' + bookmark + '.json', 'utf8')
  const data = decode(file, { plan, nav, terrain })
  assert.equal(data.trip.crash, false)
  data.trip.setCrash(true)
  return data
}
const { trip: port, cabin } = open('04-valdora')
const saved = encode(port, cabin, 'port', 551)
const restored = decode(saved, { plan, nav, elevation })
assert.equal(restored.trip.crash, true)
assert.throws(
  () => decode(saved.replace('"crash":true', '"crash":4'), { plan, nav, elevation }),
  /collision mode/,
)
const { trip: off } = open('05-lounge')
const cash = off.balance,
  trim = off.upgrades.trim,
  bills = off.receipts.length,
  original = off.from
hazard({ r: off, h: hazards.drift, rate: 20 })
advance(off, 20)
assert.ok(off.impact)
assert.ok(recover(off))
assert.equal(off.port, original)
assert.equal(off.receipts.length, bills)
assert.deepEqual(off.upgrades.trim, trim)
assert.equal(off.balance, cash)
assert.equal(off.book('optics', plan), '')

const { trip: go } = open('07-missed')
assert.equal(go.order('wave'), '')
for (let i = 0; i < 500 && go.phase === 'circuit'; i++) advance(go, 1)
assert.equal(go.phase, 'cruise')
assert.equal(go.impact, null)
console.log(
  'Verified swept contact, near misses, warning lead, 1×/20×, mast handover, pilot recovery and v1 migration.',
)
