// Aircraft-local lenses keep both versions at the same scale. The bar is
// independent of the plane and stays at the bottom of its travel on release.
import assert from 'node:assert/strict'
import { releaseTime } from '../src/sortie.js'
import { review } from './review.mjs'

await review('lark-gear/after', async (page, out) => {
  await page.evaluate(() => {
    const { walk, lighting, voyage } = lounge
    voyage.setTime(Date.UTC(1936, 5, 1, 13))
    voyage.rate = 0
    lighting.update({ automatic: true })
    walk.go('Scout bay')
  })

  async function shot(name, eye, target, fov) {
    await page.evaluate(
      ({ eye, target, fov }) => {
        const { camera, ship, T } = lounge
        const plane = ship.children.find((n) => n.userData.scoutPart === 'airframe')
        const p = new T.Vector3(...eye)
        const q = new T.Vector3(...target)
        lounge.beginRender = () => {
          camera.position.copy(plane.localToWorld(p.clone()))
          camera.up.set(0, 1, 0).applyQuaternion(plane.quaternion)
          camera.near = 0.035
          camera.fov = fov
          camera.updateProjectionMatrix()
          camera.lookAt(plane.localToWorld(q.clone()))
          camera.updateMatrixWorld()
        }
      },
      { eye, target, fov },
    )
    await rendered()
    await page.screenshot({ path: out + '/' + name + '.png' })
  }
  async function rendered() {
    await page.evaluate(() => new Promise((resolve) => {
      lounge.endRender = () => {
        delete lounge.endRender
        resolve()
      }
    }))
  }
  async function step(until) {
    await page.evaluate((until) => {
      const f = lounge.flight
      f.paused = false
      f.update(until - f.time)
      f.paused = true
      if (f.phase === 'flying') f.position.set(-134, 5, -280)
    }, until)
  }
  await shot('bay', [-2.32, -1.88, 2.34], [-0.76, -0.94, 0.58], 37)
  await page.keyboard.press('e')
  await page.waitForFunction(() => lounge.flight.active)
  await step(releaseTime - 0.5)
  await shot('attached', [0.63, 2.203, 1.01], [0.051, 1.795, 0], 35)
  if (process.argv.includes('--record')) {
    // At 24 fps the clip plays back at half speed.
    for (let frame = 0; frame < 78; frame++) {
      await step(releaseTime - 0.5 + frame / 48)
      await rendered()
      await page.screenshot({ path: out + '/release-' + String(frame).padStart(3, '0') + '.png' })
    }
  }
  await step(12)
  await shot('wheel', [-1.52, -0.87, 1.85], [-0.82, -1, 0.88], 36)
  await shot('axle', [-3.13, -1.41, 0.52], [-0.83, -0.811, 0], 40)
  await shot('starboard', [0.23, -0.63, -1.88], [-0.83, -1.0, -0.87], 31)
  await shot('brake', [0.23, -0.95, 0.09], [-0.84, -0.979, 0.78], 35)
  await shot('tail', [3.59, -0.19, 1.01], [3.024, -0.347, 0], 30)
  await shot('hook', [0.47, 1.924, 1.13], [-0.105, 1.763, 0], 33)
  await shot('rig', [-1.92, 1.6, 1.81], [-0.45, 1.53, 0], 33)
  await shot('aircraft', [-6.15, 2.56, 8.19], [-0.14, 0.3, 0], 32)
  assert.equal(await page.evaluate(() => lounge.flight.phase), 'flying')
  console.log('Captured the scout bay, trapeze, wheels, hook and airframe in', out)
}, { viewport: { width: 1440, height: 900 } })
