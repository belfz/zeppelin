import assert from 'node:assert/strict'
import { review } from './review.mjs'

// Inspection cameras follow the production rig. Freeze the same manoeuvre
// for the close-ups so the surfaces are legible at full deflection.
await review('scout', async (page, out) => {
  await page.evaluate(() => {
    const { walk, lighting, voyage } = window.lounge
    voyage.setTime(Date.UTC(1936, 5, 1, 13))
    lighting.update({ automatic: true })
    walk.go('Scout bay')
  })
  await page.keyboard.press('e')
  await page.waitForFunction(() => window.lounge.flight.active)
  await page.evaluate(() => {
    const { flight: f } = window.lounge
    f.update(14)
    f.position.set(-350, 10, 120)
    f.update(0.28, { turn: -1, climb: 1, rudder: -1 })
    f.paused = true
  })
  for (const [name, eye, target, fov] of [
    ['three-quarter', [-7, 3.6, 8], [0, 0.26, 0], 33],
    ['pilot', [-0.13, 1.01, 1.32], [0.46, 0.673, 0], 32],
    ['empennage', [5.8, 1.43, 2.45], [2.91, 0.46, 0], 38],
    ['radial', [-4.6, 0.05, 2.12], [-1.57, -0.07, 0], 34],
  ]) {
    await page.evaluate(({ eye, target, fov }) => {
      const w = window.lounge
      const { camera, ship, T } = w
      const plane = ship.children.find(n => n.userData.scoutPart === 'airframe')
      w.beginRender = () => {
        camera.position.copy(plane.localToWorld(new T.Vector3(...eye)))
        camera.up.set(0, 1, 0).applyQuaternion(plane.quaternion)
        camera.near = 0.3
        camera.fov = fov
        camera.updateProjectionMatrix()
        camera.lookAt(plane.localToWorld(new T.Vector3(...target)))
        camera.updateMatrixWorld()
      }
    }, { eye, target, fov })
    await page.waitForTimeout(300)
    await page.screenshot({ path: out + '/' + name + '.jpg', quality: 95 })
  }
  // Probe points aft of all seven pins in local aircraft coordinates.
  // Starboard is -Z in the exported scene and a climb moves both elevators up.
  for (const sign of [-1, 1]) {
    const travel = await page.evaluate(async (sign) => {
      const w = window.lounge
      const { flight: f, ship, T } = w
      delete w.beginRender
      if (sign > 0) {
        f.paused = false
        f.update(0.35, { turn: sign, climb: -sign, rudder: sign })
        f.paused = true
      }
      await new Promise(resolve => {
        w.endRender = () => {
          delete w.endRender
          resolve()
        }
      })
      const plane = ship.children.find(n => n.userData.scoutPart === 'airframe')
      const offsets = {}
      plane.traverse(node => {
        const { scoutPart, hinge } = node.userData
        if (!hinge && scoutPart !== 'helmet') return
        const local = new T.Vector3(1, 0, 0).applyQuaternion(node.quaternion)
        offsets[scoutPart] = hinge === 'rudder' ? -local.z : hinge ? local.y : local.z
      })
      return offsets
    }, sign)
    for (const level of ['upper', 'lower']) {
      assert.ok(travel[level + '1'] * sign > 0.19)
      assert.ok(travel[level + '-1'] * sign < -0.19)
    }
    assert.ok(travel.elevator1 * sign < -0.38 && travel['elevator-1'] * sign < -0.38)
    assert.ok(travel.rudder * sign > 0.36)
    assert.ok(travel.helmet * sign > 0.18)
  }
})
