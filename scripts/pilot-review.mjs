// Matched inspection views in aircraft coordinates. The renderer, materials
// and animated joints are the same ones in the game.
import assert from 'node:assert/strict'
import { review } from './review.mjs'

await review('pilot-' + (process.argv[2] || 'after'), async (page, out) => {
  await page.evaluate(() => {
    const { walk, lighting, voyage } = lounge
    voyage.setTime(Date.UTC(1936, 5, 1, 13))
    lighting.update({ automatic: true })
    walk.go('Scout bay')
  })
  await page.keyboard.press('e')
  await page.waitForFunction(() => lounge.flight.active)
  await page.evaluate(() => {
    const { flight: f } = lounge
    f.update(14)
    f.position.set(-350, 10, 120)
  })
  await page.waitForTimeout(900)
  await page.evaluate(() => {
    const { flight: f } = lounge
    f.position.set(-350, 10, 120)
    f.paused = true
  })
  const shots = [
    ['chase'],
    ['front', [-0.19, 1.12, 0.48], [0.51, 0.77, 0], 38],
    ['port', [0.37, 0.98, 1.4], [0.69, 0.73, 0], 32],
    ['rear', [1.71, 1.14, -0.67], [0.65, 0.74, 0], 34],
    ['above', [0.31, 1.62, -0.16], [0.51, 0.52, 0], 49],
    ['gloves', [0.04, 0.88, -0.25], [0.39, 0.53, 0.003], 52],
  ]
  for (const [name, eye, target, fov] of shots) {
    if (eye)
      await page.evaluate(
        ({ eye, target, fov }) => {
          const w = lounge
          const { camera, ship, T } = w
          const plane = ship.children.find((n) => n.userData.scoutPart === 'airframe')
          w.beginRender = () => {
            camera.position.copy(plane.localToWorld(new T.Vector3(...eye)))
            camera.up.set(0, 1, 0).applyQuaternion(plane.quaternion)
            camera.near = 0.04
            camera.fov = fov
            camera.updateProjectionMatrix()
            camera.lookAt(plane.localToWorld(new T.Vector3(...target)))
            camera.updateMatrixWorld()
          }
        },
        { eye, target, fov },
      )
    await page.waitForTimeout(300)
    await page.screenshot({ path: out + '/' + name + '.jpg', quality: 96 })
    console.log(name)
  }
  assert.equal(await page.evaluate(() => lounge.flight.phase), 'flying')
})
