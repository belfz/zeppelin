import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector2, Vector3 } from 'three'
import { canStand, pilots, Walk, WALK_SPEED } from '../src/walk.js'

export function verifySeats(nav) {
  const camera = new PerspectiveCamera(69, 16 / 9, 0.04, 400)
  let steps = 0
  const walk = Object.assign(Object.create(Walk.prototype), {
    nav, active: true, keys: new Set(), stick: new Vector2(),
    clearInput() {
      this.keys.clear()
      this.stick.set(0, 0)
    },
    onFootfall() { steps++ },
  })
  const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} vs ${b}`)
  function walkTo(x, y) {
    const distance = Math.hypot(x - walk.x, y - walk.y)
    if (distance < 1e-6) return
    walk.yaw = Math.atan2(x - walk.x, y - walk.y)
    const frames = Math.ceil(60 * distance / WALK_SPEED)
    walk.keys.add('KeyW')
    for (let i = 0; i < frames; i++) walk.update(camera, distance / WALK_SPEED / frames)
    walk.clearInput()
    close(walk.x, x)
    close(walk.y, y)
    assert.ok(canStand(nav, x, y))
  }
  function aimAt(chair) {
    const dx = chair.x - walk.x, dy = chair.y - walk.y
    walk.yaw = Math.atan2(dx, dy)
    walk.pitch = Math.atan2(0.46 - 1.66, Math.hypot(dx, dy))
    walk.update(camera, 0)
    return walk.chairFocus(camera)
  }
  function motion(rising) {
    assert.equal(walk.chairFocus(camera), null)
    const last = camera.position.clone()
    const turn = camera.quaternion.clone()
    for (let i = 0; i < (rising ? 44 : 53); i++) {
      if (i === 22) {
        walk.clearInput()
        walk.update(camera, 0)
        assert.ok(camera.position.equals(last) && camera.quaternion.equals(turn), 'Moved during pause')
      }
      walk.keys.add('KeyW')
      walk.stick.set(1, 0)
      walk.jump()
      assert.ok(!walk.air && !walk.canJump)
      walk.update(camera, 1 / 60)
      assert.ok(camera.position.distanceTo(last) < 0.066 && camera.quaternion.angleTo(turn) < 0.13)
      assert.ok(camera.position.y >= nav.floor + 1.16)
      last.copy(camera.position)
      turn.copy(camera.quaternion)
    }
  }

  const chairs = nav.furniture.filter(f => /^(Dining|Lounge) chair/.test(f.name))
  assert.equal(chairs.length, 34)
  for (const chair of chairs) {
    const dining = chair.name.startsWith('Dining')
    const inner = chair.name.includes('reading') && chair.name.endsWith('.2')
    // Reach each chair from the window aisle. Walk around the end of the
    // reading group to get to the two narrow gaps beside the bookshelves.
    const x = chair.x - (dining ? 0.8 * Math.sign(Math.sin(chair.angle)) : inner ? 0.9 : 0)
    const y = dining || inner ? chair.y : chair.y - 1.1
    const aisle = dining ? 9 : -9
    const via = inner ? chair.x - 2.1 : x
    walk.land()
    Object.assign(walk, { x: via, y: aisle, pitch: 0 })
    walkTo(via, y)
    walkTo(x, y)
    const before = steps
    const focus = aimAt(chair)
    assert.equal(focus?.chair, chair, chair.name)
    assert.equal(focus.label, dining ? 'Sit · Dining chair' : 'Sit · Armchair')
    assert.ok(focus.position.distanceTo(new Vector3(chair.x - 125, nav.floor + 0.6, -chair.y)) < 0.4)
    assert.ok(walk.useChair(focus))
    assert.ok(!walk.useChair(focus))
    motion(false)
    close(camera.position.y, nav.floor + (dining ? 1.24 : 1.17))
    close(Math.sin(walk.yaw), Math.sin(chair.angle))
    close(Math.cos(walk.yaw), -Math.cos(chair.angle))
    const eye = camera.position.clone()
    if (dining) {
      // The place setting should be visible before the captain looks down.
      const table = nav.furniture.find(f => f.name.startsWith('Dining table') && Math.abs(f.x - chair.x) < 1.1)
      const plate = new Vector3(
        table.x + 0.343 * Math.sign(chair.x - table.x) - 125,
        nav.floor + 0.78,
        -table.y - 0.331 * Math.sign(chair.y - table.y),
      )
      camera.updateMatrixWorld()
      plate.project(camera)
      assert.ok(Math.abs(plate.x) < 1 && Math.abs(plate.y) < 1 && plate.z < 1, chair.name)
    }
    for (const fov of [69, 89, 69]) {
      camera.fov = fov
      camera.updateProjectionMatrix()
      walk.update(camera, 0)
      walk.turn(Math.PI / 2, 10)
      walk.update(camera, 0.5)
      assert.ok(camera.position.equals(eye))
      close(walk.x, x)
      close(walk.y, y)
      // The steepest visible ray must reach cushion height beyond the lap.
      camera.updateMatrixWorld()
      const down = new Vector3(0, -1, 0).unproject(camera).sub(eye).normalize()
      assert.ok((eye.y - nav.floor - 0.47) * Math.hypot(down.x, down.z) / -down.y > 0.58)
    }
    const rise = walk.chairFocus(camera)
    assert.equal(rise.label, 'Stand up')
    const bearing = walk.yaw
    assert.ok(walk.useChair(rise))
    motion(true)
    assert.equal(steps, before)
    assert.ok(!walk.seat && walk.canJump)
    close(walk.yaw, bearing)
    close(camera.position.y, nav.floor + 1.66)
    walk.turn(0, 10)
    close(walk.pitch, -1.49)
    walkTo(via, y)
    walkTo(via, aisle)
  }

  const pair = chairs.filter(f => f.name === 'Dining chair' || f.name === 'Dining chair 0.1')
  Object.assign(walk, { x: 68, y: 7.53 })
  for (const chair of pair) assert.equal(aimAt(chair)?.chair, chair)
  walk.turn(Math.PI, 0)
  walk.update(camera, 0)
  assert.equal(walk.chairFocus(camera), null)
  Object.assign(walk, { x: 68.89, y: 8.55 })
  assert.equal(aimAt(pair[0]), null, 'Reached through another chair')
  Object.assign(walk, { x: 76, y: -8.23 })
  const forward = chairs.find(f => f.name === 'Lounge chair forward')
  assert.equal(aimAt(forward), null, 'Reached over the tea table')
  for (const stop of [pilots, 'Cargo hold']) {
    walk.go('Dining room')
    assert.ok(walk.useChair(aimAt(pair[0])))
    walk.update(camera, stop === pilots ? 0.35 : 1)
    walk.go(stop)
    assert.equal(walk.update(camera, 0), stop)
    assert.ok(!walk.seat && walk.canJump)
  }
  console.log('Walked to, sat in and left all 34 passenger chairs, including both reading circles.')
}
