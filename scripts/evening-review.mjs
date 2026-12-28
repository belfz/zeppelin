import assert from 'node:assert/strict'
import { join } from 'node:path'
import { canStand } from '../src/walk.js'
import { review } from './review.mjs'

await review('evening', async (page, out) => {
  await page.evaluate(() => {
    const { lighting, voyage } = window.lounge
    voyage.setTime(Date.UTC(1936, 5, 1, 17, 15))
    lighting.update({ automatic: true })
  })
  const shot = async name => {
    await page.waitForTimeout(380)
    await page.screenshot({path: join(out, name + '.jpg'), quality: 95})
  }
  const poses = {
    forward: [70, -10.58, -1.51, 0],
    aft: [88, -10.58, 1.48, 0],
    dining: [88, 10.58, 1.67, 0],
    starboard: [70, 10.58, -1.68, 0],
    pilots: [69, 0, -1.57, .1],
    hold: [88.1, 0, 1.57, .12],
    saloon: [99.15, 0, -1.57, .1],
    gallery: [141, 0, 1.57, .15],
    book: [86.14, -7.16, 0, -.82],
    menu: [70.54, 6.41, -.46, -.64],
    case: [70.1, -4.43, Math.PI, -.6],
    watch: [172, -.85, Math.PI, -.64],
    mail: [110.6, -5.06, Math.PI, -.52],
    chart: [44.87, .55, 0, -.82, true],
  }
  const nav = await page.evaluate(() => window.lounge.walk.nav)
  for (const [name, [x, y, yaw, pitch, onBridge = false]] of Object.entries(poses)) {
    assert.ok(canStand(nav, x, y, onBridge), name + ' obstructed')
    await page.evaluate(p => { Object.assign(window.lounge.walk, p) }, {x,y,yaw,pitch,onBridge})
    await shot(name)
  }
  await page.keyboard.press('2')
  await page.evaluate(() => {
    const { controls, camera } = window.lounge
    controls.minDistance = 1
    controls.target.set(-46, -14.6, 7)
    camera.position.set(-46, -14.3, 36)
    controls.update()
  })
  await shot('section')
})
