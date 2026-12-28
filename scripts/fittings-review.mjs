import assert from 'node:assert/strict'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { canStand } from '../src/walk.js'
import { review } from './review.mjs'

const nav = JSON.parse(readFileSync('public/deck.json'))
const x = nav.passengerRooms[4].station
const views = {
  library: [69.4, -9.83, 0.33, -0.22],
  bindings: [68.81, -7.04, 0.57, -0.1],
  shelves: [72.43, -7.03, -0.64, -0.24],
  washroom: [x - 0.76, -2.16, 2.24, -0.23],
  closet: [x - 0.32, -4.01, 1.99, -0.46],
  cistern: [x + 0.19, -4.1, 1.98, 0.075],
  seat: [x + 0.1, -4.27, 1.92, -0.85],
  taps: [x + 0.35, -3.08, 1.76, -0.64],
  towels: [x - 0.29, -4.5, 2.85, -0.39],
  linen: [x + 0.15, -3.76, -1.32, -0.27],
}
await review('fittings', async (page, output) => {
  await page.evaluate(() => {
    window.lounge.voyage.setTime(Date.UTC(1936, 5, 1, 13))
    window.lounge.lighting.update({ automatic: true })
  })
  for (const [name, [x, y, yaw, pitch]] of Object.entries({ ...views, midnight: views.closet })) {
    if (name === 'midnight') await page.evaluate(() => window.lounge.voyage.setTime(Date.UTC(1936, 5, 1, 0)))
    assert.ok(canStand(nav, x, y), 'Obstructed ' + name)
    await page.evaluate(
      (pose) => {
        Object.assign(window.lounge.walk, pose)
      },
      { x, y, yaw, pitch, bob: 0 },
    )
    await page.waitForTimeout(500)
    await page.screenshot({ path: join(output, name + '.jpg'), quality: 95 })
    console.log(
      name,
      await page.evaluate(() => {
        const { calls, triangles } = window.lounge.renderer.info.render
        return { calls, triangles }
      }),
    )
  }
})
