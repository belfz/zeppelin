import assert from 'node:assert/strict'
import { join } from 'node:path'
import { canStand, stops } from '../src/walk.js'
import { review } from './review.mjs'
import { readFileSync } from 'node:fs'

const nav = JSON.parse(readFileSync('public/deck.json'))
await review('passenger', async (page, output, errors) => {
  const shot = async (name) => {
    await page.waitForTimeout(500)
    await page.screenshot({ path: join(output, name + '.jpg'), quality: 95 })
    assert.deepEqual(errors, [])
    console.log(name, await page.evaluate(() => {
      const { calls, triangles } = window.lounge.renderer.info.render
      return { calls, triangles }
    }))
  }
  async function view(name, [x, y, yaw, pitch]) {
    assert.ok(canStand(nav, x, y), name + ' obstructed')
    await page.evaluate((pose) => {
      Object.assign(window.lounge.walk, pose)
    }, { x, y, yaw, pitch, bob: 0 })
    await shot(name)
  }
  await page.evaluate(() => {
    window.lounge.voyage.setTime(Date.UTC(1936, 5, 1, 13))
    window.lounge.lighting.update({ automatic: true })
  })
  await view('lounge', stops.Lounge)
  await view('walk', stops.Promenade)
  await view('library', [69.4, -9.83, .33, -.22])
  await view('bureau', [86.14, -8.97, 0, -.19])
  await view('writing', [86.04, -7.22, -.71, -.77])
  await view('sash', [76.34, 11.9, .92, -.48])
  await view('dining', stops['Dining room'])
  await view('restaurant', [67.22, 9.18, 1.87, -.16])
  await view('service', [73.5, 8.66, Math.PI, -.84])
  await view('linen', [78.97, 8.32, -1.99, -.46])
  await view('sideboard', [91.68, 7.54, Math.PI / 2, -.18])
  // Use the ordinary walk controller from both end passages, including the posts.
  await page.evaluate(async () => {
    const { walk } = window.lounge
    for (const [sign, y] of [[-1, -10.5], [1, 10.5], [-1, 9]]) {
      Object.assign(walk, { x: sign < 0 ? 65 : 93, y, yaw: -sign * Math.PI / 2, pitch: -.11 })
      walk.keys.add('KeyW')
      walk.keys.add('ShiftLeft')
      while (sign * (walk.x - 79) > -14) {
        const last = walk.x
        await new Promise(requestAnimationFrame)
        if (last === walk.x) throw Error('Obstructed at ' + [last, walk.y])
      }
      walk.keys.clear()
    }
  })
  await page.keyboard.press('2')
  await page.evaluate(() => {
    const { controls, camera } = window.lounge
    controls.target.set(-46, -14.6, 7)
    camera.position.set(-46, -14.3, 36)
    controls.update()
  })
  await shot('section')
  await page.evaluate(() => {
    const { controls, camera } = window.lounge
    controls.target.set(-46, -14.6, -7)
    camera.position.set(-46, -14.3, -36)
    controls.update()
  })
  await shot('restaurant-section')
})
