import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector2 } from 'three'
import { Walk, WALK_SPEED, canStand, pilots } from '../src/walk.js'
import { floorHeight } from '../src/boarding.js'

export function verifyJumps(data) {
  const nav = structuredClone(data)
  const camera = new PerspectiveCamera()
  const walk = Object.assign(Object.create(Walk.prototype), {
    nav, active: true, keys: new Set(), stick: new Vector2(), phase: 0,
  })
  const close = (actual, expected) =>
    assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} vs ${expected}`)
  function start(x, y, yaw = Math.PI / 2) {
    walk.keys.clear()
    walk.go('Cargo hold')
    Object.assign(walk, { x, y, yaw })
    assert.ok(canStand(nav, x, y))
  }
  function arc(fps, check = () => {}) {
    const contacts = []
    walk.onFootfall = (_, kind) => contacts.push(kind)
    walk.jump()
    const first = walk.air
    assert.ok(first)
    let apex = 0, frames = 0
    while (walk.air) {
      assert.ok(++frames <= fps)
      walk.jump()
      assert.equal(walk.air, first, 'A second press restarted the arc')
      walk.update(camera, 1 / fps)
      if (walk.air) assert.equal(contacts.length, 0)
      if (!walk.level) assert.ok(canStand(nav, walk.x, walk.y, walk.onBridge))
      const floor = walk.onBridge ? nav.bridge.floor :
        walk.level ? floorHeight(nav, walk.level, walk.y) : nav.floor
      const height = camera.position.y - floor - 1.66
      assert.ok(height >= -1e-6 && height < 0.45)
      apex = Math.max(apex, height)
      check(frames, height)
      if (!walk.air) close(height, 0)
    }
    assert.deepEqual(contacts, ['touchdown'])
    return { apex, duration: frames / fps }
  }

  for (const fps of [30, 60, 120]) {
    for (const speed of [0, WALK_SPEED, 5]) {
      start(115, 0)
      if (speed) walk.keys.add('KeyW')
      if (speed === 5) walk.keys.add('ShiftLeft')
      const { apex, duration } = arc(fps, () => {
        walk.keys.clear() // coast after takeoff
        walk.turn(0.01, 0.002)
      })
      close(apex, 0.44145)
      close(duration, 0.6)
      close(walk.x, 115 + speed * duration)
      close(walk.y, 0)
      assert.ok(walk.yaw > Math.PI / 2)
    }
    // At either pace the same distance produces the same footfalls.
    for (const run of [false, true]) {
      start(115, 0)
      const strikes = []
      walk.onFootfall = () => strikes.push(walk.x)
      walk.keys.add('KeyW')
      if (run) walk.keys.add('ShiftLeft')
      const frames = Math.round((6 * fps) / (run ? 5 : WALK_SPEED))
      for (let i = 0; i < frames; i++) walk.update(camera, 1 / fps)
      assert.equal(strikes.length, 4)
      for (let i = 0; i < frames; i++) walk.update(camera, 0)
      walk.go('Cabins')
      assert.equal(strikes.length, 4, 'Paused time and relocation must not play steps')
    }
    console.log(`Jump at ${fps} fps passed for standing, walking and running (44.1 cm, 600 ms).`)
  }

  start(115, 0)
  walk.keys.add('KeyW')
  arc(60, () => walk.keys.add('KeyA'))
  assert.ok(walk.x > 115.9 && walk.y > 0.1 && walk.y < 0.6)
  walk.keys.clear()
  assert.ok(walk.canJump)
  walk.jump()
  walk.update(camera, 0.1)
  walk.go('Cabin 01')
  assert.equal(walk.air, null)
  assert.ok(arc(60).apex <= 0.201)
  walk.go(pilots)
  assert.ok(arc(60).apex < 0.14)
  start(nav.scout.station, 0)
  assert.ok(arc(60).apex < 0.35)
  start(137.5, 0)
  walk.keys.add('KeyW')
  walk.keys.add('ShiftLeft')
  arc(60, (_, h) => {
    if (walk.x >= nav.scout.well[0]) assert.ok(h + 1.86 <= 2.212)
  })

  // Pass underneath the BV-1 in both directions, including a running
  // jump into the well. Only a genuinely empty berth has full headroom.
  nav.scout.fitted = false
  nav.scout.cradle = true
  for (const dir of [-1, 1]) {
    start(dir > 0 ? 137.5 : 148.5, 0, dir * Math.PI / 2)
    walk.keys.add('KeyW')
    walk.keys.add('ShiftLeft')
    arc(60, (_, h) => {
      if (walk.x >= nav.scout.well[0] && walk.x <= nav.scout.well[1]) assert.ok(h + 1.86 < 2.20)
    })
    for (let i = 0; i < 120; i++) walk.update(camera, 1 / 60)
    assert.ok(dir > 0 ? walk.x > nav.scout.well[1] : walk.x < nav.scout.well[0])
  }
  nav.scout.cradle = false
  start(nav.scout.station, 0)
  close(arc(60).apex, 0.44145)

  // Full-speed attempts against a closed door, a rail and the end of the keel.
  nav.doors[0].open = 0
  for (const [x, y, yaw, check] of [
    [nav.doors[0].station, 0, Math.PI, () => walk.y > -1.3],
    [165, 0, 0, () => walk.y < 1.82],
    [172, 0, Math.PI / 2, () => walk.x < 174],
  ]) {
    start(x, y, yaw)
    walk.keys.add('ShiftLeft')
    walk.keys.add('KeyW')
    arc(30)
    assert.ok(check())
    walk.onFootfall = () => assert.fail('Holding a movement key against an obstacle is silent')
    for (let i = 0; i < 100; i++) walk.update(camera, 1 / 60)
  }

  walk.go('Saloon stairs')
  walk.keys.delete('ShiftLeft')
  arc(60)
  assert.equal(walk.level, 'stair')
  close(walk.y, -6.77 + WALK_SPEED * 0.6)
  arc(60)
  assert.equal(walk.level, 'stair')
  walk.keys.clear()
  walk.go('Forward service')
  walk.jump()
  walk.useLadder()
  assert.ok(!walk.climb)
  walk.land()
  walk.useLadder()
  assert.ok(walk.climb)
  walk.jump()
  assert.ok(!walk.air)
  walk.go('B Deck landing')
  for (const level of ['boarding', 'stage']) {
    walk.level = level
    walk.jump()
    assert.ok(!walk.air)
  }
  walk.go('Scout bay')
  walk.active = false
  walk.jump()
  assert.ok(!walk.air)
  console.log('Checked jump clearance, momentum, steering, landing, obstacles and transition guards.')
}
