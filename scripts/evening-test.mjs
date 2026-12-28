import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector2 } from 'three'
import { Walk, WALK_SPEED } from '../src/walk.js'

// Follow the cross-passages at the two ends of the window row without
// jumping over the stair opening, furnishings or the ladder.
export function verifyDirections(nav, gltf) {
  const transfers = gltf.materials.findIndex(m => m.name === 'Enamel and passage prints')
  assert.ok(transfers >= 0)
  const printed = gltf.nodes.filter(n => n.mesh !== undefined &&
    gltf.meshes[n.mesh].primitives.some(p => p.material === transfers))
  assert.equal(printed.filter(n => n.extras?.tableService).length, 6)
  assert.equal(printed.filter(n => n.name.endsWith('valise')).length, 8)
  for (const name of ['Saloon enamel directions', 'Cargo inspection gallery transom',
    'Correspondence 0', 'Correspondence 1', 'Lake diary open at the evening boats']) {
    assert.ok(printed.some(n => n.name === name), name)
  }
  const camera = new PerspectiveCamera()
  const walk = Object.assign(Object.create(Walk.prototype), {
    nav, active: true, keys: new Set(), stick: new Vector2(), phase: 0,
  })
  function follow(x, y) {
    const length = Math.hypot(x - walk.x, y - walk.y)
    walk.yaw = Math.atan2(x - walk.x, y - walk.y)
    const frames = Math.ceil(length / WALK_SPEED * 60)
    walk.keys.add('KeyW')
    for (let i = 0; i < frames; i++) walk.update(camera, length / frames / WALK_SPEED)
    walk.keys.clear()
    assert.ok(Math.hypot(x - walk.x, y - walk.y) < .001, 'Blocked en route to ' + [x, y])
    assert.ok(!walk.level)
    return walk.update(camera, 0)
  }
  for (const start of ['Promenade', 'Starboard window']) {
    walk.go(start)
    follow(walk.x, Math.sign(walk.y) * 10.58)
    follow(66, walk.y)
    follow(66, 0)
    follow(49.6, 0)
    assert.equal(walk.ladderAction, 'Descend to pilots’ cabin')
    walk.useLadder()
    for (let i = 0; i < 210; i++) walk.update(camera, 1 / 60)
    assert.ok(walk.onBridge)
    walk.go(start)
    follow(walk.x, Math.sign(walk.y) * 10.58)
    follow(92, walk.y)
    follow(92, 0)
    assert.equal(follow(112, 0), 'Cargo hold')
    assert.equal(follow(151, 0), 'Aft gallery')
  }
  console.log('Walked from both window rows to the pilots’ cabin, hold and aft gallery.')
}
