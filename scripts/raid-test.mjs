import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { Sortie, boardPrompt } from '../src/sortie.js'
import { Raid, clearRange } from '../src/raid.js'
import { spatial } from '../src/raid-sound.js'
import { Circuits } from '../src/circuits.js'
import { canStand, stops, WALK_SPEED } from '../src/walk.js'

export function verifyRaids(nav) {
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
        raid.update(1 / 60, plane, true)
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
