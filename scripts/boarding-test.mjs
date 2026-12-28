import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Vector2 } from 'three'
import { boarding, boardingStep, arrivals, rigPosition } from '../src/boarding.js'
import { Walk, canStand } from '../src/walk.js'

export function verifyAccess(data, gltf) {
  const nav = structuredClone(data)
  const ship = new Group()
  const plan = nav.access
  const parts = new Map()
  for (const { extras } of gltf.nodes) {
    if (!extras?.accessPart) continue
    const node = new Group()
    node.userData = extras
    parts.set(extras.accessPart, node)
    ship.add(node)
  }
  assert.equal(parts.size, 24)
  const access = boarding(ship, nav, { geometryChanged() {} })
  const camera = new PerspectiveCamera()
  const p = Object.assign(Object.create(Walk.prototype), {
    nav,
    keys: new Set(),
    stick: new Vector2(),
    phase: 0,
  })
  const pace = (key, n) => {
    p.keys.add(key)
    for (let i = 0; i < n; i++) {
      const h = camera.position.y
      p.update(camera, 1 / 60)
      assert.ok(Math.abs(camera.position.y - h) < 0.05, 'discontinuity on stairs')
    }
    p.keys.clear()
  }
  for (const name of Object.keys(arrivals)) {
    p.go(name)
    assert.equal(p.update(camera, 0), name)
    if (!p.level) assert.ok(canStand(nav, p.x, p.y))
  }
  // From beside the last dining table, cross aft of the cabins, turn
  // down the stair, walk through the landing to the range and retrace.
  Object.assign(p, { x: 92.01, y: 7.07, level: null, yaw: 0, pitch: 0 })
  p.update(camera, 0)
  pace('KeyS', 346)
  pace('KeyA', 24)
  pace('KeyW', 257)
  assert.equal(p.level, 'galley')
  pace('KeyA', 60)
  assert.ok(Math.abs(p.x - 88.65) < 0.01)
  pace('KeyW', 40)
  assert.ok(p.y > 4.12 && p.y < 4.2)
  pace('KeyS', 16)
  pace('KeyD', 60)
  pace('KeyS', 257)
  assert.equal(p.level, null)
  pace('KeyD', 24)
  pace('KeyW', 346)
  assert.ok(Math.abs(p.x - 92.01) < 0.01 && Math.abs(p.y - 7.07) < 0.05)
  const { equipment, provisions } = plan.galley
  for (const [a, b, c, d] of Object.values(equipment))
    assert.equal(boardingStep(nav, 'galley', (a + b) / 2, (c + d) / 2, canStand), false)
  for (const [x, y] of [
    [87, 3.98],
    [88.64, 3.53],
    [89.93, 2.95],
    [91.14, 4.14],
    [92.02, 4.26],
  ])
    assert.equal(boardingStep(nav, 'galley', x, y, canStand), 'galley')
  assert.ok(!canStand(nav, 93.12, 4.53))
  const jars = gltf.nodes.filter((n) => n.extras?.provision)
  assert.equal(jars.length, provisions.length)
  assert.equal(new Set(jars.map((n) => n.mesh)).size, 3)
  assert.equal(gltf.nodes.filter((n) => n.extras?.trayId).length, 2)
  assert.equal(gltf.nodes.filter((n) => n.extras?.liftCarriage).length, 1)
  console.log('Walked dining room to galley and back. Checked the pantry, lift, workstations and provisions.')
  p.go('Saloon stairs')
  p.update(camera, 0)
  pace('KeyW', 165)
  assert.equal(p.level, 'landing')
  pace('KeyD', 49)
  pace('KeyS', 32)
  assert.equal(p.level, 'landing')
  assert.ok(p.y > -1.31)
  assert.equal(access.apply(true, 5, p), true)
  pace('KeyS', 237)
  assert.equal(p.level, 'stage')
  assert.ok(Math.abs(camera.position.y - 1.66 - plan.ground) < 0.03)
  assert.equal(access.apply(false, 5, p), false)
  pace('KeyW', 264)
  assert.equal(p.level, 'landing')
  pace('KeyA', 49)
  pace('KeyS', 165)
  assert.equal(p.level, null)
  assert.ok(Math.abs(p.y + 6.77) < 0.01, String(p.y))
  assert.ok(!canStand(nav, 126, 4.55))
  for (let x = 109; x <= 147; x += 0.125) {
    for (const y of [0, 1.4, 8.85]) assert.ok(canStand(nav, x, y))
  }
  for (const x of [109, 147]) for (const y of [-9, 9]) assert.ok(canStand(nav, x, y))
  const [a, b, c, d] = plan.well
  const [w, l, h] = plan.skid
  for (let stop = 0; stop < 6; stop++) {
    assert.ok(access.apply(true, stop, p))
    const pose = rigPosition(plan, stop)
    if (stop < 5) assert.ok(!access.apply(false, 5, p))
    if (stop < 3) {
      assert.ok(126 - w / 2 > a && 126 + w / 2 < b)
      assert.ok(pose.y - l / 2 > c && pose.y + l / 2 < d)
    }
    if (stop === 2 || stop === 3) assert.ok(pose.z > nav.floor + 1.12)
    assert.ok(pose.hook < -10.4 && pose.hook > pose.z + h)
    assert.equal(parts.get('S04 test skid').position.y, pose.z)
    assert.equal(!!parts.get('S04 lashings').parent, pose.secured)
  }
  assert.ok(access.apply(false, 5, p))
  assert.ok(canStand(nav, 126, 4.55))
  assert.ok(!access.apply(true, 5, { x: 126, y: 4.55 }))
  console.log(
    'Walked A Deck to the stage and back. Verified landing, hoist clearance, hatch interlocks and hold bypass.',
  )
}
