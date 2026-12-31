import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Sortie, boardPrompt, cruiseSpeed } from '../src/sortie.js'
import { larkReason } from '../src/defence/lark.js'
import { formation, inboundRaid } from '../src/defence/patrol.js'
import { eye } from '../src/defence/window.js'
import { flow } from '../src/passage/accounts.js'
import { chartEdge, sheet } from '../src/passage/airway.js'
import { breakCrate } from '../src/passage/breakage.js'
import { fieldWork } from '../src/passage/drop/crane.js'
import { fuseDelay } from '../src/passage/gyropilot.js'
import { angle, bearing, deg, observerAt, tick } from '../src/passage/route.js'
import { recover } from '../src/passage/settlement.js'
import { cannotSave } from '../src/passage/snapshot.js'
import { advance, nav, plan } from './dispatch-fixture.mjs'
import { atField, record, restore } from './drop-fixture.mjs'
import { depart, fittedLark, patrolFlight } from './lark-fixture.mjs'

// Use the same paid account, real cargo, crosswind and alarm as the player.
const outbound = patrolFlight()
assert.equal(larkReason(outbound), '')
const beforeAlarm = record(outbound)
advance(outbound, (outbound.pirateDue - outbound.clock.utcMs) / 1000 / outbound.rate + 0.05)
assert.ok(inboundRaid(outbound))
const alarm = record(outbound)
const patrol = formation(outbound)
assert.equal(patrol.count, 1)
const empty = { ...nav, scout: { ...nav.scout, fitted: false } }
assert.ok(!boardPrompt({ nav: empty, x: nav.scout.station, y: 0, pitch: 0 }))
assert.ok(!new Sortie(empty).launch())

function attack(setup = patrol) {
  const run = restore(alarm)
  run.beginRaid(nav, setup)
  return run
}
function scramble(run) {
  const pilot = new Sortie(nav)
  assert.equal(larkReason(run), '')
  assert.ok(run.launchLark(pilot))
  assert.equal(run.helm, false)
  assert.equal(run.sortie, pilot)
  assert.equal(pilot.campaign, run)
  assert.equal(pilot.raid, run.raid)
  assert.equal(run.rate, 1)
  if (run.raid) assert.equal(run.raid.rifle, false)
  assert.equal(run.launchLark(new Sortie(nav)), false)
  return pilot
}
function aboard(run, seconds = 100) {
  const { sortie: pilot, raid } = run
  const limit = run.realSeconds + seconds
  pilot.command('return')
  let brake = false
  let wentAround = false
  while (!run.paused && !run.sortieOutcome && run.realSeconds < limit) {
    wentAround ||= pilot.guide === 'out' && pilot.notice.includes('Missed hook')
    if (pilot.linedUp && pilot.astern < 70) brake = true
    advance(run, tick, { lark: { brake } })
  }
  assert.equal(run.sortieOutcome, 'aboard', pilot.notice)
  assert.equal(pilot.phase, 'parked')
  assert.equal(pilot.open, 0)
  assert.equal(run.rate, 1)
  run.clearLark()
  assert.ok(!pilot.campaign && !pilot.raid && !run.sortie)
  assert.equal(run.raid, raid)
  if (raid) assert.ok(raid.rifle)
  assert.equal(run.rate, run.effectiveRate())
  return wentAround
}
function rifle(raid) {
  const p = raid.planes[0]
  const side = Math.sign(p.position.z)
  const origin = eye(nav, side)
  return raid.shoot(side, origin, p.position.clone().sub(origin).normalize())
}

for (const change of [
  (r) => delete r.upgrades.lark,
  (r) => (r.ship.order = 0),
  (r) => (r.ship.airspeed = 0),
  (r) => (r.ship.gyro = false),
  (r) => (r.gyropilot.action = { key: 'restore' }),
  (r) => (r.airCrane = {}),
  (r) => (r.freight[0].location = 'hook'),
  (r) => (r.freight[0].location = 'falling'),
  (r) => (r.breakage = { stage: 'tools', id: r.freight[0].id }),
  (r) => (r.warning = { seconds: 5 }),
  (r) => (r.phase = 'casting'),
  (r) => (r.ship.altitude -= r.heightAGL - 60),
  (r) => (r.raid.state = 'won'),
]) {
  const run = attack()
  change(run)
  assert.ok(larkReason(run))
  assert.equal(run.launchLark(new Sortie(nav)), false)
  assert.ok(run.raid.rifle && !run.sortie)
  if (run.raid.state === 'attack') {
    run.endRaid()
    assert.ok(larkReason(run))
    assert.equal(run.launchLark(new Sortie(nav)), false)
  }
}

// Keep the signed account and the actual weather/event seed. Returned
// consignments advance the order number without changing the books.
function scheduled(serial) {
  const run = fittedLark()
  while (run.serial < serial - 1) {
    assert.equal(run.book('machinery', plan), '')
    assert.ok(recover(run))
  }
  return depart(run)
}

function checkObserver(pilot) {
  const { ship } = pilot.campaign
  const { s, t, altitude } = pilot.carrier.observer
  const delta = pilot.position.clone().applyQuaternion(pilot.carrier.toChart)
  assert.ok(Math.abs(ship.s - s - delta.x) < 1e-8)
  assert.ok(Math.abs(ship.t - t - delta.z) < 1e-8)
  assert.ok(Math.abs(altitude - pilot.altitudeMSL) < 1e-8)
}

// Take off five voyage seconds before each naturally scheduled incident.
// Reload between the last hoist tick and the next bridge tick. The original
// appointment must survive the save and fire only after we are aboard.
for (const [event, run] of [
  ['pirates', restore(beforeAlarm)],
  ['crate', scheduled(20)],
  ['fuse', scheduled(31)],
]) {
  const delay = fuseDelay(run.scenario, run.skySeed, run.serial)
  const due = run.pirateDue ?? run.breakage?.due ?? run.job.departed + delay * 1000
  advance(run, (due - run.clock.utcMs - 5000) / 1000 / run.rate)
  assert.ok(run.clock.utcMs < due && run.rate === 20)
  const { ship, fuel } = run
  const start = run.clock.utcMs
  const pilot = scramble(run)
  checkObserver(pilot)
  run.setCompression(5)
  assert.equal(run.rate, 1)
  assert.match(cannotSave(run), /Lark/)
  assert.throws(() => record(run), /Lark/)
  advance(run, 11, { lark: { fire: true, pursue: true }, throttle: -1 })
  assert.equal(run.clock.utcMs - start, 11000)
  assert.equal(pilot.phase, 'flying')
  assert.ok(!pilot.tracking && !pilot.raid && !pilot.course)
  assert.ok(run.clock.utcMs > due)
  assert.ok(!run.paused && ship.gyro && !run.raid)
  assert.ok(!inboundRaid(run) && !breakCrate(run))
  run.beginRaid(nav, patrol)
  assert.equal(run.raid, null)
  run.endRaid()
  assert.equal(run.sortie, pilot)
  checkObserver(pilot)
  aboard(run)
  assert.equal(run.rate, 5)
  assert.ok(ship.gyro && !run.raid && !run.paused)
  const kg = (flow(ship.rpm, run.trim.payload) * (run.clock.utcMs - start)) / 3600000
  assert.ok(Math.abs(fuel - run.fuel - kg) < 0.0001)
  const restored = restore(record(run))
  assert.ok(!restored.sortie && restored.ship.gyro && restored.rate === 5)
  if (event === 'pirates') {
    assert.equal(restored.pirateDue, due)
    assert.ok(inboundRaid(restored))
  } else if (event === 'crate') {
    assert.deepEqual(restored.breakage, { stage: 'armed', due })
    advance(restored, tick)
    assert.ok(restored.paused && restored.breakage.stage === 'alert')
  } else {
    advance(restored, tick)
    assert.equal(restored.gyropilot.state, 'blown')
  }
}

// Wound one attacker, leave the rifle, launch and come back while the
// same attacker is still firing. Finish with the rifle on a later pass.
{
  const run = attack()
  const { raid } = run
  const enemy = raid.planes[0]
  const start = run.clock.utcMs
  run.pause(true)
  assert.equal(larkReason(run), '')
  assert.equal(run.launchLark(new Sortie(nav)), false)
  run.pause(false)
  advance(run, 14.4)
  assert.ok(rifle(raid))
  const pilot = scramble(run)
  run.beginRaid(nav, { ...patrol, count: 2 })
  assert.equal(run.raid, raid)
  advance(run, 9.5, { lark: { fire: true } })
  assert.equal(raid.round, 1, 'guns locked during launch')
  advance(run, 1.5)
  assert.equal(pilot.phase, 'flying')
  pilot.command('course')
  assert.equal(pilot.course, null)
  assert.equal(rifle(raid), false)
  const damage = raid.hits
  assert.ok(damage > 0)
  aboard(run)
  assert.equal(raid.planes[0], enemy)
  assert.equal(raid.state, 'attack')
  assert.ok(raid.hits > damage)
  assert.equal(enemy.hp, enemy.maxHp - 1)
  assert.ok(Math.abs(run.clock.utcMs - start - raid.elapsed * 1000) < 2)
  while (!run.paused && raid.state === 'attack' && raid.elapsed < 100) {
    rifle(raid)
    advance(run, tick)
  }
  assert.equal(raid.state, 'won')
  assert.equal(run.launchLark(pilot), false)
}

// The normal 60 Hz passage loop owns both vehicles. A held key in the
// cockpit can't steer Aurelia, even without either gyropilot hold.
function timedFlight(fps) {
  const run = attack()
  const { ship, raid } = run
  ship.holdAltitude = ship.holdHeading = false
  ship.airspeed = ship.order = 19
  const start = run.clock.utcMs
  const pilot = scramble(run)
  const controls = { steer: -1, throttle: -1, lift: -1, lark: { turn: 0.6, boost: true } }
  for (let i = 0; i <= 11 * fps; i++) run.update((i * 1000) / fps, controls)
  assert.equal(run.clock.utcMs - start, 11000)
  assert.ok(Math.abs(raid.elapsed - 11) < 1e-8 && Math.abs(pilot.elapsed - 11) < 1e-8)
  assert.ok(pilot.bank > 0.5 && pilot.speed > cruiseSpeed)
  assert.equal(ship.order, 19)
  assert.ok(Math.abs(ship.turn) < 0.01 && Math.abs(ship.climb) < 0.01)
  assert.ok(!ship.holdAltitude && !ship.holdHeading)
  run.pause(true)
  run.update(12000, controls)
  assert.equal(run.clock.utcMs - start, 11000)
  assert.ok(Math.abs(raid.elapsed - pilot.elapsed) < 1e-8)
  return [ship, pilot.position, pilot.track, raid.planes[0].position]
}
assert.deepEqual(timedFlight(24), timedFlight(144))

for (const [count, speed, delay] of [
  [1, 30, 32],
  [1, 30, 1.2],
  [2, 19, 26],
  [2, 34, 20],
  [1, 8, 17],
]) {
  const run = attack({ ...patrol, count, side: count === 2 ? 1 : -1 })
  const { raid, ship, balance, fuel, distance } = run
  ship.airspeed = ship.order = speed
  if (speed === 8) ship.setAltitude += 1000
  if (speed === 19) ship.holdHeading = ship.holdAltitude = false
  if (speed === 34) ship.setHeading = 240
  const orders = () => [
    ship.order,
    ship.holdHeading,
    ship.holdAltitude,
    ship.setHeading,
    ship.setAltitude,
  ]
  const initial = orders()
  advance(run, delay)
  const pilot = scramble(run)
  const damage = raid.hits
  while (!run.paused && raid.state === 'attack' && !run.sortieOutcome && raid.elapsed < 100) {
    const fire = !!raid.sight(pilot).target
    advance(run, tick, { lark: { pursue: true, fire } })
  }
  assert.equal(raid.state, 'won')
  assert.equal(raid.remaining, 0)
  assert.ok(raid.hits >= damage && raid.health > 0)
  assert.equal(raid.events.filter((e) => e.type === 'kill').length, count)
  assert.equal(raid.events.filter((e) => e.type === 'gun').length, raid.round)
  const { health, round } = raid
  advance(run, 5, { lark: { fire: true } })
  assert.equal(run.sortieOutcome, null)
  assert.equal(pilot.phase, 'flying')
  assert.equal(raid.health, health)
  assert.equal(raid.round, round)
  assert.ok(raid.ending > 4)
  assert.ok(cannotSave(run))
  if (speed === 30) {
    // Cruise away from the hook after the all-clear. Keep paying for
    // ordinary airship power, never extra fuel for a second clock.
    advance(run, 60, { lark: { boost: true } })
    assert.ok(pilot.distance > 1500)
    assert.equal(run.rate, 1)
  }
  aboard(run, speed === 30 ? 550 : 100)
  run.endRaid()
  assert.deepEqual(orders(), initial)
  assert.equal(run.rate, run.compression)
  assert.equal(run.balance, balance)
  assert.ok(run.fuel < fuel && run.distance > distance + 200)
  if (speed === 30) {
    const kg = (flow(ship.rpm, run.trim.payload) * raid.elapsed) / 3600
    assert.ok(Math.abs(fuel - run.fuel - kg) < 1e-6)
    const resumed = restore(record(run))
    assert.deepEqual(resumed.upgrades.lark, outbound.upgrades.lark)
    assert.equal(resumed.pirateDue, null)
    assert.equal(resumed.sortie, null)
  }
}

// Field weather changes with position. Cross the Adlergrat gust field
// without releasing cargo, taking the helm or moving the delivery clock twice.
{
  const run = atField({
    carrier: fittedLark(),
    key: 'ridge',
    scenario: 'crosswind',
    ds: -1180,
    velocity: 20,
  })
  const start = run.delivery.localTicks
  const steps = run.steps
  const pilot = scramble(run)
  advance(run, 13)
  assert.ok(run.delivery.localTicks > start)
  assert.ok(run.station.range < 950 && !fieldWork(run))
  assert.notDeepEqual(
    run.wind,
    run.windAt({ s: run.ship.s - 15000, t: 0 }, run.delivery.localTicks),
  )
  assert.ok(Math.abs(pilot.closure - (pilot.speed - run.ship.airspeed)) < 0.1)
  aboard(run)
  assert.ok(run.freight.every((item) => item.location === 'secured'))
  assert.ok(run.delivery.localTicks - start <= run.steps - steps)
  assert.ok(fieldWork(run))
}

// Hold a true course in free flight while the carrier banks and climbs.
// The shared wind acts once in the chart frame, never as extra closure.
{
  const run = attack()
  const { ship } = run
  const pilot = scramble(run)
  advance(run, 11)
  assert.ok(Math.abs(pilot.closure - (pilot.speed - ship.airspeed)) < 0.01)
  const heading = ship.heading
  const height = pilot.altitudeMSL
  ship.setHeading += 45
  ship.setAltitude += 100
  advance(run, 3)
  checkObserver(pilot)
  assert.ok(ship.heading > heading + 8)
  assert.ok(Math.abs(angle(ship.heading + pilot.yaw / deg - heading)) < 0.2)
  assert.ok(Math.abs(pilot.altitudeMSL - height) < 3)
  assert.ok(pilot.position.y < pilot.home.y - 14)
  run.endRaid()
  assert.ok(!pilot.active && !pilot.raid && !pilot.campaign)
  assert.ok(pilot.launch(), 'the same Lark is available again in Sandbox')
  pilot.update(12)
  assert.equal(pilot.speed, cruiseSpeed)
}

// A Help raid can be requested while a long 20× forecast sees a ridge.
// The paused alarm and the next tick must both use the shorter 1× watch.
{
  const run = restore(beforeAlarm)
  Object.assign(run.ship, {
    s: 170000,
    t: 39000,
    altitude: 2500,
    setAltitude: 2500,
    heading: 90,
    setHeading: 90,
  })
  run.setCrash(true)
  advance(run, 0.05)
  assert.ok(run.warning && run.rate === 20)
  run.beginRaid(nav, patrol)
  assert.equal(larkReason(run), '')
  advance(run, 0.4)
  assert.equal(run.warning, null)
  const pilot = scramble(run)
  run.ship.setHeading += 125
  run.ship.setAltitude += 200
  advance(run, 20)
  // The deck pitches up faster than the Lark. A deck-relative dial would
  // show a dive even though the aircraft is climbing on the chart.
  const path = pilot.track.clone().applyQuaternion(pilot.carrier.toChart)
  const { pitch, bank, heading } = pilot.indicators
  assert.ok(pitch > 0 && pilot.pitch < 0 && Math.abs(bank) < 0.01)
  assert.ok(Math.abs(pitch - Math.asin(path.y)) < 0.002)
  assert.ok(Math.abs(angle(heading - bearing(-path.x, -path.z))) < 0.2)
}

// Two oblique firing passes once flipped the avoidance side in mid-turn.
// Track without firing long enough to make each full crossing.
for (const [speed, delay] of [
  [19, 7.75],
  [20, 7.5],
]) {
  const run = attack()
  run.ship.airspeed = run.ship.order = speed
  advance(run, delay)
  const pilot = scramble(run)
  advance(run, 52, { lark: { pursue: true } })
  assert.ok(pilot.tracking && !run.sortieOutcome && run.raid.round === 0)
}

// Approaching from behind this ridge used to put the return path through
// rock. Follow the moving carrier in two winds and check the sky observer.
for (const job of ['optics', 'machinery']) {
  const run = job === 'optics' ? depart(fittedLark(), job) : restore(beforeAlarm)
  if (job === 'optics') advance(run, 55)
  const pilot = scramble(run)
  advance(run, 11)
  const atRelease = pilot.carrier.skyClock(run.clock)
  const angle = -2.84
  pilot.position.set(Math.cos(angle) * 26000, 0, Math.sin(angle) * 26000)
  pilot.position.y = Math.max(-500, 300 - pilot.clearance)
  pilot.yaw = angle + 0.48
  pilot.track.set(-Math.cos(pilot.yaw), 0, -Math.sin(pilot.yaw))
  checkObserver(pilot)
  const sky = pilot.carrier.skyClock(run.clock)
  assert.deepEqual(sky.observer, observerAt({ ...run.ship, ...pilot.carrier.observer }))
  assert.notDeepEqual(sky.observer, run.clock.observer)
  assert.notDeepEqual(sky.observer, atRelease.observer)
  assert.equal(sky, pilot.carrier.skyClock(run.clock))
  pilot.command('return')
  assert.equal(pilot.guide, 'home')
  for (let i = 0; i < 1500 && pilot.guide === 'home' && !run.sortieOutcome; i++)
    advance(run, 0.5, { lark: { boost: true } })
  assert.equal(run.sortieOutcome, null)
  assert.notEqual(pilot.guide, 'home')
  // Take manual control, then ask for the final approach to the hook.
  advance(run, tick, { lark: { rudder: 0.1 } })
  assert.equal(pilot.guide, '')
  aboard(run, 160)
}

// Returning parallel to a chart edge requires the inward turn. On the
// mountain pass a starboard circuit would hit a ridge. One low approach
// needs another circuit when reserve lift pitches the hook out of reach.
for (const [t, altitude, seconds] of [
  [-sheet.north + 100, 3650, 11],
  [-sheet.south - 100, 3650, 45],
  [2400, 2400, 45],
  [2550, 2500, 11],
]) {
  const run = depart(fittedLark(), 'optics')
  advance(run, 55)
  Object.assign(run.ship, {
    s: 161000,
    t,
    altitude,
    setAltitude: altitude,
    heading: 90,
    setHeading: 90,
    airspeed: 30,
    order: 30,
    roll: 0,
    pitch: 0,
    climb: 0,
    turn: 0,
  })
  const pilot = scramble(run)
  advance(run, seconds, { lark: { boost: seconds > 11 } })
  const wentAround = aboard(run, 155)
  assert.equal(wentAround, t === 2550)
}

function airborne(speed = 30, run = attack()) {
  run.ship.airspeed = run.ship.order = speed
  scramble(run)
  advance(run, 12)
  return run
}

function checkLoss(run, attachedSpeed) {
  const { sortie: pilot, impact, balance, fuel } = run
  assert.equal(run.sortieOutcome, 'crash')
  assert.ok(run.paused && run.phase === 'wreck')
  assert.ok(impact.kind === 'lark' && impact.done)
  assert.equal(impact.hit.part, pilot.notice)
  assert.ok(Math.abs(impact.hit.altitude - pilot.altitudeMSL) < 1e-8)
  const wind = run.windAt(pilot.carrier.observer)
  const air = pilot.track.clone().multiplyScalar(pilot.speed).applyQuaternion(pilot.carrier.toChart)
  const speed = attachedSpeed ?? Math.hypot(wind.s - air.x, wind.t - air.z)
  assert.ok(Math.abs(impact.ground.speed - speed) < 0.001)
  pilot.command('retry')
  assert.equal(pilot.phase, 'crash', 'campaign cannot warp straight back to the hook')
  const ship = { ...run.ship }
  const time = run.clock.utcMs
  run.clearLark()
  if (run.raid) run.endRaid()
  assert.ok(cannotSave(run))
  advance(run, 120)
  run.step(tick, tick, {})
  assert.equal(run.clock.utcMs, time)
  assert.deepEqual(run.ship, ship)
  assert.equal(run.fuel, fuel)
  assert.ok(recover(run))
  const berth = restore(record(run, 'port'))
  assert.equal(berth.balance, balance)
  assert.ok(!berth.job && !berth.impact && !berth.raid && !berth.sortie)
  assert.deepEqual(berth.upgrades.lark, outbound.upgrades.lark)
}

// Same gun, tracer clipping and friendly fire as in the sandbox.
{
  const run = airborne()
  const { raid, sortie: pilot } = run
  pilot.position.set(0, 0, 80)
  pilot.yaw = Math.PI / 2
  const hp = raid.planes[0].hp
  assert.ok(raid.gunSight(pilot).hull)
  advance(run, tick, { lark: { fire: true } })
  assert.equal(raid.health, 99.15)
  assert.equal(raid.friendlyHits, 1)
  assert.equal(raid.planes[0].hp, hp)
  assert.ok(raid.events.some((e) => e.type === 'friendly'))
  assert.ok(raid.tracers.some((t) => t.friendly && t.hull))
}

// The same 126 km/h would ram a slow ship. A slip across the centreline
// is also unsafe even if the fore/aft component is in the catch window.
for (const [speed, lateral, safe] of [
  [30, 0, true],
  [16, 0, false],
  [30, 18, false],
]) {
  const run = airborne(speed)
  const pilot = run.sortie
  pilot.position.copy(pilot.home).add(new Vector3(0.01, 0, 0))
  pilot.track.set(-35, 0, lateral)
  pilot.speed = pilot.track.length()
  pilot.track.normalize()
  assert.equal(pilot.matched, safe)
  advance(run, tick, { lark: { brake: true } })
  if (safe) assert.equal(pilot.phase, 'recover')
  else {
    assert.match(pilot.notice, /Trapeze/)
    checkLoss(run)
  }
}

// A near miss clears the bar. Keep flying and make a real second approach.
{
  const run = airborne()
  const pilot = run.sortie
  pilot.position.copy(pilot.home).add(new Vector3(1, -8, 6))
  pilot.speed = pilot.brakeSpeed
  advance(run, 0.4, { lark: { brake: true } })
  assert.match(pilot.caption, /Missed hook/)
  assert.equal(pilot.phase, 'flying')
  aboard(run)
}

// Keep Freight's ordinary chart exit and swept carrier collision, even
// if the last raider fell while the Lark was away from the hook.
for (const edge of [true, false]) {
  const run = attack()
  const altitude = edge ? 3550 : 1480
  // The actual ridge east of this valley rises 840 m within a kilometre.
  Object.assign(run.ship, {
    s: edge ? sheet.east - 80 : 174000,
    t: edge ? 0 : 39000,
    heading: 90,
    setHeading: 90,
    altitude,
    setAltitude: altitude,
  })
  run.setCrash(true)
  if (edge) {
    assert.match(larkReason(run), /chart edge/)
    run.ship.s = sheet.east - 750
  }
  scramble(run)
  advance(run, 30, { lark: { pursue: true, fire: true } })
  assert.equal(run.sortieOutcome, 'interrupted')
  assert.equal(run.phase, edge ? 'outside' : 'impact')
  assert.equal(run.exitedBy, null)
  assert.equal(run.impact?.kind, edge ? undefined : 'ridge')
  run.endRaid()
  assert.ok(!run.sortie && !run.raid)
  if (!edge) advance(run, run.impact.duration)
  assert.ok(run.paused)
}

// At minimum speed the ship would still have 10 m in hand at the end of
// the launch but the Lark would be off the chart before we had the stick.
{
  const run = restore(beforeAlarm)
  Object.assign(run.ship, {
    s: sheet.east - 90,
    t: 0,
    heading: 90,
    setHeading: 90,
    altitude: 3550,
    setAltitude: 3550,
    airspeed: 8,
    order: 8,
  })
  assert.match(larkReason(run), /chart edge/)
  assert.equal(run.launchLark(new Sortie(nav)), false)
  // A turn ordered towards the edge can cross it even if the ship is
  // currently flying parallel to it.
  Object.assign(run.ship, { s: sheet.east - 80, heading: 0, airspeed: 30, order: 30 })
  assert.match(larkReason(run), /chart edge/)
  run.ship.heading = run.ship.setHeading = 270
  assert.equal(larkReason(run), '')
}

// The scout can reach a chart boundary ahead of the ship. Crossing it
// ends either flight immediately, even while the ship is still in bounds.
for (const run of [attack(), restore(beforeAlarm)]) {
  Object.assign(run.ship, {
    s: sheet.east - 750,
    t: 0,
    heading: 90,
    setHeading: 90,
    altitude: 3550,
    setAltitude: 3550,
  })
  const pilot = scramble(run)
  advance(run, 30, { lark: { boost: true } })
  assert.equal(run.sortieOutcome, 'interrupted')
  assert.ok(run.paused && !run.impact && run.phase === 'outside')
  assert.equal(run.exitedBy, 'lark')
  assert.ok(chartEdge(pilot.carrier.observer) <= 0 && chartEdge(run.ship) > 0)
  const time = run.clock.utcMs
  advance(run, 120)
  assert.equal(run.clock.utcMs, time)
  assert.ok(cannotSave(run) && recover(run))
  assert.equal(run.exitedBy, null)
  assert.ok(!run.sortie && !pilot.active && !pilot.campaign && !run.raid)
  assert.ok(!cannotSave(run))
}

for (const run of [airborne(), airborne(30, restore(beforeAlarm))]) {
  const pilot = run.sortie
  assert.ok(!run.crash, 'terrain assistance remains a carrier setting')
  pilot.position.set(-600, -100, 240)
  pilot.position.y -= pilot.clearance - 1
  assert.ok(pilot.altitudeMSL > 300)
  assert.match(pilot.caption, /Low altitude/)
  advance(run, 2)
  assert.match(pilot.notice, /Ground/)
  checkLoss(run)
}
// Over the level apron the extended trapeze hangs lower than any part
// of the carrier. Its ground speed follows the hook before release.
{
  const run = restore(beforeAlarm)
  Object.assign(run.ship, { s: 0, t: 0, heading: 90, setHeading: 90 })
  run.setCrash(true)
  const pilot = scramble(run)
  advance(run, 7)
  assert.equal(pilot.speed, 0)
  run.ship.altitude -= pilot.clearance - 1
  run.ship.setAltitude = run.ship.altitude
  assert.ok(run.clearance > 9)
  advance(run, tick)
  assert.match(pilot.notice, /Ground/)
  checkLoss(run, 30)
}
for (const run of [airborne(), airborne(30, restore(beforeAlarm))]) {
  run.fuel = 0.00001
  advance(run, tick)
  assert.equal(run.sortieOutcome, 'interrupted')
  assert.equal(run.phase, 'stranded')
  assert.ok(run.paused)
}
{
  const run = airborne()
  advance(run, 135)
  assert.equal(run.sortieOutcome, 'carrier')
  assert.equal(run.impact.kind, 'pirates')
  assert.equal(run.raid.health, 0)
  run.clearLark()
  const time = run.clock.utcMs
  advance(run, 6)
  assert.equal(run.phase, 'wreck')
  assert.equal(run.clock.utcMs, time)
}
console.log('Verified free and armed Lark flights, deferred incidents, recovery and voyage losses.')
