import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { Sortie, boardPrompt, carrierSpeed } from '../src/sortie.js'
import { Raid, clearRange, pirateHealth } from '../src/raid.js'
import { spatial } from '../src/raid-sound.js'
import { Circuits } from '../src/circuits.js'
import { canStand, stops, WALK_SPEED } from '../src/walk.js'

function verifyGunnery(nav) {
  const pilot = new Sortie(nav)
  pilot.launch()
  pilot.update(10)
  for (const side of [-1, 1]) {
    const raid = new Raid(nav, 1)
    pilot.position.set(0, 0, 80 * side)
    pilot.yaw = (side * Math.PI) / 2
    const pirate = raid.planes[0]
    pirate.position.set(0, 0, -80 * side)
    const hp = pirate.hp
    assert.ok(raid.sight(pilot).hull)
    raid.fire(pilot)
    assert.equal(pirate.hp, hp, 'Aurelia shields an attacker on the other side')
    assert.equal(raid.health, 99.15)
    assert.ok(raid.events.some((e) => e.type === 'friendly'))
    assert.ok(Math.abs(raid.tracers[0].to.z * side - nav.hull[125]) < 0.1)
    pilot.position.set(0, 0, 450 * side)
    pirate.position.set(0, 0, 42 * side)
    assert.equal(raid.sight(pilot).target, undefined, 'Distant raider is out of range')
    pilot.position.z = 342 * side
    pirate.position.x = 23
    assert.ok(raid.sight(pilot).hull, 'Wide shot at 300 m misses and continues into the hull')
    pirate.position.x = 0
    assert.equal(raid.sight(pilot).target, pirate, 'Aimed shot at 300 m connects')
    pilot.position.z = 80 * side
    assert.equal(raid.sight(pilot).target, pirate)
    for (let i = 1; i < pirateHealth; i++) raid.fire(pilot)
    assert.equal(pirate.hp, 1)
    assert.ok(pirateHealth >= 18)
    raid.fire(pilot)
    assert.equal(raid.remaining, 2)
    assert.equal(raid.health, 99.15, 'A hit in front of the envelope stops at the pirate')
    pilot.yaw = -pilot.yaw
    raid.fire(pilot)
    assert.equal(raid.health, 99.15, 'Clear shot away from the hull')
    pilot.yaw = -pilot.yaw
    for (let i = 0; i < 130 && raid.health; i++) raid.fire(pilot)
    assert.equal(raid.state, 'burning')
    assert.deepEqual(
      raid.events.filter((e) => ['warning', 'fire'].includes(e.type)).map((e) => e.type),
      ['warning', 'warning', 'fire'],
    )
  }
}

function verifyTurns(nav) {
  const f = new Sortie(nav)
  f.launch()
  f.update(10)
  for (const seed of [1, 555, 1234]) {
    const raid = new Raid(nav, seed)
    for (const p of raid.planes) assert.ok(p.speed >= 59 && p.speed < 63)
    const last = raid.planes.map((p) => ({
      position: p.position.clone(),
      heading: p.heading.clone(),
      bank: p.bank,
    }))
    const velocity = new Vector3()
    // Two full circuits including pursuit, reversal and the loop seam.
    for (let i = 0; i < 3600; i++) {
      f.position.set(145 * Math.cos(i * 0.002), -70, 205 * Math.sin(i * 0.0016))
      raid.update(1 / 60, f)
      for (const p of raid.planes) {
        const prev = last[p.id]
        velocity.subVectors(p.position, prev.position).multiplyScalar(60)
        velocity.x -= carrierSpeed
        assert.ok(velocity.length() > 35 && velocity.length() < 80, 'Continuous forward flight')
        assert.ok(velocity.angleTo(p.heading) < 0.012, 'Heading follows actual motion')
        assert.ok(prev.heading.angleTo(p.heading) < 0.019, 'Bounded turn rate')
        assert.ok(Math.abs(prev.bank - p.bank) < 0.03, 'Smooth bank')
        prev.position.copy(p.position)
        prev.heading.copy(p.heading)
        prev.bank = p.bank
      }
    }
  }
}

export function verifyRaids(nav) {
  verifyGunnery(nav)
  verifyTurns(nav)
  const circuits = new Circuits(nav.electrical)
  circuits.toggle('lounge')
  circuits.toggle('instruments')
  circuits.toggle('cargo')
  circuits.advance(0.35)
  const rows = circuits.litRows
  const saved = JSON.stringify(circuits)
  circuits.blackout(true)
  circuits.toggle('dining')
  circuits.advance(200)
  for (const light of circuits.fixtures.values()) assert.equal(circuits.power(light.id), 0)
  assert.equal(circuits.litRows, rows)
  circuits.blackout(false)
  assert.equal(JSON.stringify(circuits), saved)
  assert.equal(circuits.level('instruments'), 0.24)

  const camera = new PerspectiveCamera()
  const approaching = spatial(new Vector3(-42, 0, -12), camera, new Vector3(27, 0, 0))
  const leaving = spatial(new Vector3(42, 0, -12), camera, new Vector3(27, 0, 0))
  assert.ok(approaching.pan < -0.9 && approaching.doppler > 1 && leaving.pan > 0.9 && leaving.doppler < 1)
  assert.ok(clearRange(nav, new Vector3(0, 0, 52), new Vector3(0, 0, -1), 105) < 40)
  const f = new Sortie(nav)
  const idle = new Raid(nav, 1234)
  const times = []
  while (idle.health && idle.elapsed < 360) {
    idle.update(1 / 30, f, true)
    if (idle.events.some((e) => ['warning', 'fire'].includes(e.type))) times.push(idle.elapsed)
  }
  assert.equal(idle.state, 'burning')
  assert.equal(idle.round, 0)
  assert.ok(times.length === 3 && times[0] > 55 && times[1] > 130 && times[2] - times[1] > 30)
  console.log(
    'Unattended five-plane warning, critical, loss (s)',
    times.map((t) => t.toFixed(1)),
  )
  const partial = new Raid(nav, 1234)
  partial.planes[1].hp = 0
  partial.update(times[1], f)
  assert.ok(partial.health > 30)
  const crashed = new Raid(nav, 1)
  crashed.update(0.1, { phase: 'crash' })
  assert.equal(crashed.state, 'crash')

  function walkTime(start, turns) {
    let [x, y] = stops[start],
      distance = 0
    for (const [a, b] of turns) {
      const length = Math.hypot(a - x, b - y)
      const n = Math.ceil(length / 0.04)
      for (let j = 0; j <= n; j++)
        assert.ok(canStand(nav, x + ((a - x) * j) / n, y + ((b - y) * j) / n), start)
      distance += length
      x = a
      y = b
    }
    assert.equal(
      boardPrompt({ x, y, nav, yaw: (Math.sign(142 - x) * Math.PI) / 2, pitch: 0 }),
      'Fly the Lark',
    )
    return distance / WALK_SPEED
  }
  const gallery = walkTime('Aft gallery', [[145, 0]])
  const saloon = walkTime('Starboard window', [
    [91.8, 11.93],
    [91.8, 0],
    [137, 0],
  ])
  console.log('Walking seconds from gallery and promenade', gallery.toFixed(1), saloon.toFixed(1))
  for (const [seed, count] of [
    [1, 3],
    [555, 4],
    [1234, 5],
  ]) {
    const r = new Raid(nav, seed)
    assert.equal(r.remaining, count)
    r.update(10, f)
    const repeat = new Raid(nav, seed)
    for (let i = 0; i < 240; i++) repeat.update(1 / 24, f)
    assert.deepEqual(
      repeat.planes.map((p) => p.position),
      r.planes.map((p) => p.position),
    )
    assert.ok(r.planes[0].side !== r.planes[1].side)
    for (const delay of [14 + gallery, 14 + saloon + 8, 139.5]) {
      const plane = new Sortie(nav)
      const raid = (plane.raid = new Raid(nav, seed))
      raid.update(delay, plane)
      if (delay === 139.5 && count === 5) assert.equal(raid.warning, 2)
      plane.launch()
      raid.update(5, plane, true)
      plane.update(5)
      assert.equal(raid.round, 0)
      plane.paused = true
      const before = raid.elapsed
      raid.update(5, plane, true)
      assert.equal(raid.elapsed, before)
      plane.paused = false
      const kills = new Set()
      while (raid.state === 'attack' && raid.elapsed < 330) {
        plane.update(1 / 60, { pursue: true })
        raid.update(1 / 60, plane, !raid.sight(plane).hull)
        assert.equal(raid.friendlyHits, 0)
        for (const e of raid.events)
          if (e.type === 'kill') {
            assert.ok(!kills.has(e.id))
            kills.add(e.id)
          }
      }
      assert.equal(raid.state, 'won', seed + ' / ' + delay)
      assert.equal(raid.remaining, 0)
      assert.equal(kills.size, count)
      const health = raid.health
      assert.ok(health > 0)
      if (count === 5)
        console.log(
          'Five attackers, launch / win / health',
          delay.toFixed(1),
          raid.elapsed.toFixed(1),
          health.toFixed(1),
        )
      raid.update(4, plane, true)
      assert.equal(raid.health, health)
      assert.equal(raid.tracers.length, 0)
      plane.raid = null
      plane.command('return')
      let brake = false
      for (let i = 0; i < 60 * 90 && plane.active; i++) {
        if (plane.linedUp && plane.astern < 70) brake = true
        plane.update(1 / 60, { brake })
      }
      assert.equal(plane.phase, 'parked')
    }
  }
}
