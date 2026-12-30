import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Vector3 } from 'three'
import { canStand } from '../src/walk.js'
import { pirateHealth } from '../src/raid.js'
import { plotPoint } from '../src/defence/plot.js'
import { BridgeRaid, cycle } from '../src/defence/raid.js'
import { aperture, atWindow, eye, stance, station } from '../src/defence/window.js'
import { inboundRaid, formation, pirateReason, pirateWatch, risk } from '../src/defence/patrol.js'
import { tick } from '../src/passage/route.js'
import { raidSheet } from '../src/passage/alerts.js'
import { offers, missionWinds } from '../src/passage/logistics.js'
import { cannotSave } from '../src/passage/snapshot.js'
import { breakReason, breakCrate } from '../src/passage/breakage.js'
import { recover, settle } from '../src/passage/settlement.js'
import { advance, nav } from './dispatch-fixture.mjs'
import { outbound } from './breakage-fixture.mjs'
import { record, restore, tamper } from './drop-fixture.mjs'
import { arrive } from './regional-fixture.mjs'

const file = readFileSync('public/rifle.glb')
const model = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)))
const parts = new Map(model.nodes.map((n) => [n.name, n]))
for (const part of ['Stock', 'Action', 'Support', 'Operating', 'Gauntlet', 'Bolt', 'Spent'])
  assert.ok(parts.has(part), part)
const leather = model.meshes[parts.get('Gauntlet').mesh]
assert.deepEqual(leather.extras.targetNames, ['Reach', 'Thumb'])
assert.equal(leather.primitives.length, 1)
assert.ok(Number.isInteger(leather.primitives[0].attributes.COLOR_0))
assert.ok(parts.get('Operating').children.includes(model.nodes.indexOf(parts.get('Gauntlet'))))
for (const shape of leather.primitives[0].targets) {
  const displacement = model.accessors[shape.POSITION]
  assert.ok(displacement.max.some((x) => x > 0.01))
  assert.ok(displacement.min.some((x) => x < -0.001))
}
assert.equal(
  model.images.every((image) => image.bufferView != null),
  true,
)
assert.ok(parts.get('Bolt').translation[1] > 0)
assert.ok(parts.get('Operating').translation[0] > 0.06)
assert.equal(pirateHealth, 19)

// Only usable defenses go on the alert. Equipment for dropping cargo
// and aircraft available exclusively in Sandbox do not belong there.
const alert = raidSheet({ raid: { rifle: true, remaining: 2 }, upgrades: { sight: {}, trim: {} } })
assert.match(alert, /Two pirate planes/)
assert.match(alert, /<dt>Rifle<\/dt>/)
assert.doesNotMatch(alert, /Lark|S04|Trim assist/)
assert.doesNotMatch(raidSheet({ raid: { rifle: false, remaining: 1 } }), /Rifle|<dl/)

// The seed belongs to this voyage. Reopening the freight office or
// changing the weather cannot reroll the ambush on a given contract.
assert.deepEqual(Object.keys(risk).sort(), Object.keys(offers).sort())
assert.ok(risk.ridge > 5 * risk.valley && risk.machinery > 5 * risk.optics)
for (const key of Object.keys(offers)) {
  const job = { key, departed: 200000, site: offers[key].site }
  let pairs = 0,
    port = 0,
    total = 0
  for (let skySeed = 0; skySeed < 10000; skySeed++) {
    const run = { skySeed, job, serial: 1, scenario: missionWinds[key] }
    const due = pirateWatch(run)
    assert.equal(due, pirateWatch({ ...run, scenario: 'calm' }))
    assert.equal(pirateWatch({ ...run, scenario: 'quiet' }), null)
    if (!due) continue
    const minutes = (due - job.departed) / 60000
    assert.ok(job.site ? minutes >= 9 && minutes <= 21 : minutes >= 22 && minutes <= 61)
    const { count, side } = formation(run)
    assert.ok([1, 2].includes(count) && Math.abs(side) === 1)
    pairs += count === 2
    port += side === 1
    total++
  }
  assert.ok(Math.abs(total / 10000 - risk[key]) < 0.016, key)
  assert.ok(Math.abs(pairs / total - (risk[key] > 0.5 ? 0.52 : 0.18)) < 0.055, key)
  assert.ok(Math.abs(port / total - 0.5) < 0.055, key)
}

const setup = (count, seed = 189, side = 1) => ({ count, seed, side })
const aim = (p, side) => p.position.clone().sub(eye(nav, side)).normalize()
const ray = (x, y, z) => new Vector3(x, y, z).normalize()
const walk = { active: true, onBridge: true, x: station, y: -stance }
for (const side of [-1, 1]) {
  const y = -side * stance
  assert.ok(canStand(nav, station, y, true))
  assert.equal(atWindow({ ...walk, y }), side)
  const origin = eye(nav, side)
  assert.ok(side * origin.z > 1.86 && side * origin.z - stance > 0.9)
  const inside = origin.clone().setZ(side * stance)
  for (const x of [-3, -1.5, 1.5, 3]) {
    const r = ray(x, 0.038, side)
    assert.ok(!aperture(side, inside, r), 'blocked by the jamb from the old standing position')
    assert.ok(aperture(side, origin, r), 'both ends of the broadside are open at full lean')
  }
  assert.ok(aperture(side, origin, ray(0, 0.075, side)))
  assert.ok(aperture(side, origin, ray(0, -0.45, side)), 'both lower panes are open')
  assert.ok(new BridgeRaid(nav, setup(1), 30).shoot(side, origin, ray(0, -0.45, side)))
  for (const vector of [
    ray(-1, 0, 0),
    ray(0, 0, -side),
    ray(0, -3.2, side),
    ray(0, 0.76, side),
    ray(3.07, -4.98, side),
    ray(3.3, 0.02, side),
  ]) {
    assert.equal(aperture(side, origin, vector), 0)
    const raid = new BridgeRaid(nav, setup(1, 1, side), 30)
    assert.equal(raid.shoot(side, origin, vector), false)
    assert.equal(raid.shoot(side, origin, vector, true), false)
    assert.equal(raid.round, 0)
  }
  assert.equal(aperture(-side, origin, ray(0, 0, -side)), 0)
}
for (const bad of [
  { active: false },
  { onBridge: false },
  { level: 'gallery' },
  { climb: {} },
  { air: {} },
  { y: 0.34 },
  { x: 39.5 },
  { x: 47.5 },
])
  assert.equal(atWindow({ ...walk, ...bad }), 0)
assert.throws(() => new BridgeRaid(nav, setup(3), 30))
for (let i = -9; i <= 9; i++) assert.ok(canStand(nav, station, i / 10, true))

// From the same window and along the same ray, only a braced shot
// reaches a distant plane. Neither mode changes damage or reload speed.
for (const side of [-1, 1]) {
  const origin = eye(nav, side)
  const direction = ray(0, 0, side)
  for (const aimed of [false, true]) {
    const limit = aimed ? 150 : 105
    for (const distance of [85, 105, 105.01, 142, 150, 150.01, 250]) {
      const raid = new BridgeRaid(nav, setup(1, 189, side), 30)
      const plane = raid.planes[0]
      plane.position.copy(origin).addScaledVector(direction, distance)
      const hit = distance <= limit
      assert.equal(!!raid.sight(side, origin, direction, aimed).target, hit)
      assert.ok(raid.shoot(side, origin, direction, aimed))
      assert.equal(plane.hp, plane.maxHp - Number(hit))
      assert.ok(Math.abs(raid.tracers[0].to.distanceTo(origin) - Math.min(distance, limit)) < 1e-6)
      assert.equal(raid.next, cycle)
      assert.equal(raid.shoot(side, origin, direction, !aimed), false)
    }
  }
}

// Time the whole opening, with no tracking through the frame. Count
// distinct shots from the real cooldown, including the first opportunity.
function opportunities(count, seed, aimed = false) {
  const raid = new BridgeRaid(nav, setup(count, seed), 30)
  const result = []
  let current
  const abeam = []
  const previous = raid.planes.map((p) => p.position.clone())
  const nose = raid.planes.map((p) => p.heading.clone())
  while (result.length < 2 && raid.elapsed < 38 && raid.state === 'attack') {
    raid.step(30)
    for (const p of raid.planes) {
      assert.ok(p.position.distanceTo(previous[p.id]) < 2)
      assert.ok(p.heading.angleTo(nose[p.id]) < 0.06, 'continuous turn')
      const hull = nav.hull[Math.round(p.position.x) + 125] || 0
      assert.ok(Math.hypot(p.position.y, p.position.z) > hull + 6)
      previous[p.id].copy(p.position)
      nose[p.id].copy(p.heading)
    }
    assert.ok(!raid.events.some((e) => e.type === 'lookout'))
    raid.events.length = 0
    const open = raid.planes.find((p) => {
      const side = Math.sign(p.position.z)
      const point = plotPoint(p.position.x, p.position.z)
      assert.ok(Math.hypot(point.x, point.y) < 94)
      assert.equal(Math.sign(point.x), -side)
      return raid.sight(side, eye(nav, side), aim(p, side), aimed)?.target
    })
    if (open && !current) {
      current = { start: raid.elapsed, side: Math.sign(open.position.z) }
    }
    if (open && Math.abs(open.position.x - raid.centre) < 0.1) abeam.push(open.position.y)
    if (!open && current) {
      const elapsed = raid.elapsed - current.start
      result.push({
        side: current.side,
        start: +current.start.toFixed(2),
        seconds: +elapsed.toFixed(2),
        shots: Math.ceil(elapsed / (Math.ceil(cycle / tick) * tick)),
      })
      current = null
    }
  }
  if (count === 1) assert.ok(abeam[1] < abeam[0] - 13, 'the return pass uses the lower opening')
  assert.deepEqual(
    result.map((r) => r.side),
    [1, -1],
  )
  if (!aimed) {
    assert.ok(result[0].start > 13)
    assert.ok(result.every((r) => r.shots >= 5 && r.seconds >= 4.65 && r.seconds < 5.6))
  }
  return result
}
for (const count of [1, 2])
  for (const seed of [0, 1, 6, 189, 451, 87593749]) {
    const passes = opportunities(count, seed)
    const braced = opportunities(count, seed, true)
    for (const [i, pass] of passes.entries()) {
      assert.ok(braced[i].start < pass.start - 1)
      assert.ok(braced[i].start + braced[i].seconds > pass.start + pass.seconds + 1)
    }
    if (seed === 189) console.log(count, 'aircraft, firing windows', { passes, braced })
  }

// A pilot can now be followed from the aft quarter all the way forward.
// The first and fourth shots are both beyond the old window limits.
for (const side of [-1, 1]) {
  const raid = new BridgeRaid(nav, setup(1, 189, side), 30)
  const origin = eye(nav, side)
  for (const time of [14.2, 15.4, 16.6, 17.8]) {
    while (raid.elapsed < time - tick / 2) raid.step(30)
    const direction = aim(raid.planes[0], side)
    if (Math.abs(time - 16) > 1)
      assert.equal(aperture(side, origin.clone().setZ(stance * side), direction), 0)
    assert.ok(raid.shoot(side, origin, direction))
  }
  assert.equal(raid.state, 'won')
  assert.equal(raid.round, 4)
}

// Real loaded flight, actual commands. Reacquire after a complete miss,
// take two aimed shots per pass and walk across during the gap.
function fight(r, patrol, missFirst) {
  const { order, setHeading, holdHeading, setAltitude, holdAltitude } = r.ship
  const started = r.clock.utcMs
  const distance = r.distance
  r.beginRaid(nav, patrol)
  const raid = r.raid
  assert.equal(r.rate, 1)
  assert.match(cannotSave(r), /all-clear/)
  assert.match(breakReason(r), /Raid/)
  assert.equal(breakCrate(r), false)
  assert.match(r.order('line'), /pirates/)
  assert.match(r.order('wave'), /pirates/)
  r.helm = false
  r.pause(true)
  advance(r, 100)
  assert.equal(raid.elapsed, 0)
  r.pause(false)
  const shots = [],
    hits = raid.planes.map(() => 0)
  for (let pass = 0; pass < 8 && raid.state === 'attack'; pass++) {
    const plane = raid.planes[pass % patrol.count]
    const lap = Math.floor(pass / patrol.count)
    const at = plane.delay + lap * plane.period
    const side = plane.crossover && lap % 2 ? -plane.side : plane.side
    if (!pass && missFirst) {
      advance(r, at + 3)
      assert.equal(raid.health, 82.5)
      assert.equal(raid.round, 0)
      continue
    }
    for (const offset of [-0.9, 0.55]) {
      advance(r, at + offset - raid.elapsed)
      assert.equal(raid.state, 'attack')
      const origin = eye(nav, side)
      const direction = aim(plane, side)
      const hp = plane.hp
      assert.equal(raid.shoot(-side, origin, direction), false)
      assert.equal(raid.shoot(side, origin, direction), true)
      assert.equal(raid.shoot(side, origin, direction), false)
      assert.equal(plane.hp, hp - 1)
      hits[plane.id]++
      shots.push(raid.elapsed)
      if (!plane.hp) break
    }
    advance(r, Math.max(0, at + 3 - raid.elapsed))
  }
  assert.equal(raid.state, 'won')
  assert.equal(raid.remaining, 0)
  assert.equal(raid.shoot(1, eye(nav, 1), ray(0, 0, 1)), false)
  assert.deepEqual(
    hits,
    raid.planes.map((p) => p.maxHp),
  )
  assert.ok(hits.every((x) => x >= 4 && x <= 5))
  assert.ok(raid.health > 0 && raid.health < 100)
  advance(r, 4)
  assert.equal(
    raid.events.some((e) => e.type === 'lookout'),
    false,
  )
  for (const type of ['rifle', 'unlock', 'close'])
    assert.equal(raid.events.filter((e) => e.type === type).length, shots.length)
  assert.ok(Math.abs(r.clock.utcMs - started - raid.elapsed * 1000) < 2)
  assert.ok(r.distance > distance + 1000)
  assert.deepEqual(
    [r.ship.order, r.ship.setHeading, r.ship.holdHeading, r.ship.setAltitude, r.ship.holdAltitude],
    [order, setHeading, holdHeading, setAltitude, holdAltitude],
  )
  console.log('Rifle victory', {
    hits,
    first: +shots[0].toFixed(2),
    last: +shots.at(-1).toFixed(2),
    damage: 100 - raid.health,
  })
  r.endRaid()
  r.helm = true
  assert.equal(r.rate, 20)
  assert.equal(r.pirateDue, null)
  return restore(record(r))
}
const quiet = outbound({ skySeed: 7, key: 'optics' })
const example = restore(readFileSync('docs/raid/starboard.json', 'utf8'))
assert.equal(example.rate, 20)
assert.equal(formation(example).count, 2)
assert.equal(formation(example).side, -1)
advance(example, 4.9)
assert.ok(!inboundRaid(example))
advance(example, 0.2)
assert.ok(inboundRaid(example))
assert.equal(quiet.pirateDue, null)
assert.equal(pirateReason(quiet), '')
fight(restore(record(quiet)), setup(1), true)
fight(restore(record(quiet)), setup(1, 6, -1), true)
fight(restore(record(quiet)), setup(2), false)
const selected = outbound({ skySeed: 1, key: 'optics' })
const loaded = restore(record(selected))
assert.equal(loaded.pirateDue, selected.pirateDue)
assert.deepEqual(formation(loaded), formation(selected))
assert.equal(inboundRaid(loaded), false)
tamper(selected, (s) => s.pirateDue++)
advance(loaded, (loaded.pirateDue - loaded.clock.utcMs) / 1000 / loaded.rate + 0.15)
assert.ok(inboundRaid(loaded))
for (const bad of [
  { paused: true },
  { warning: true },
  { assisting: true },
  { airCrane: {} },
  { phase: 'circuit' },
  { heightAGL: 65 },
  { breakage: { id: 'b', stage: 'tools' } },
  { ship: { ...loaded.ship, gyro: false } },
])
  assert.equal(inboundRaid({ ...loaded, heightAGL: loaded.heightAGL, fix: loaded.fix, ...bad }), false)
const survivor = fight(loaded, formation(loaded), false)
assert.equal(inboundRaid(survivor), false)
const id = survivor.job.id
arrive(survivor)
const { receipt } = settle(survivor, id)
assert.ok(receipt && receipt.balance > 0)
assert.equal(settle(survivor, id).receipt, receipt)
assert.equal(restore(record(survivor, 'port')).balance, receipt.balance)

for (const count of [1, 2]) {
  const r = restore(record(quiet))
  r.beginRaid(nav, setup(count))
  advance(r, 135)
  assert.equal(r.raid.health, 0)
  assert.equal(r.impact.kind, 'pirates')
  assert.equal(r.phase, 'impact')
  const utc = r.clock.utcMs
  r.pause(true)
  advance(r, 12)
  assert.equal(r.impact.time, 0)
  r.pause(false)
  advance(r, 6)
  assert.equal(r.phase, 'wreck')
  assert.equal(r.clock.utcMs, utc)
  console.log(count, 'attacker(s) ignored, fire at', r.raid.elapsed - 6)
  assert.ok(recover(r))
  assert.equal(r.raid, null)
  assert.equal(r.receipts.length, 0)
  assert.equal(restore(record(r, 'port')).port, 'seeburg')
}
