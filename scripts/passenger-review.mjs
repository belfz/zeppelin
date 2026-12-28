import assert from 'node:assert/strict'
import { join } from 'node:path'
import { canStand, stops } from '../src/walk.js'
import { mirrorCost, review } from './review.mjs'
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
  // Compare identical frames with the bulkhead masks enabled and disabled.
  // Include grazing views across the ends, the open cabin door and both rails.
  const comparisons = await page.evaluate(async () => {
    const { walk, camera, renderer, ship } = window.lounge
    const canvas = renderer.domElement
    const buffer = document.createElement('canvas')
    buffer.width = canvas.width
    buffer.height = canvas.height
    const ctx = buffer.getContext('2d', { willReadFrequently: true })
    function pixels() {
      renderer.render(ship.parent, camera)
      ctx.drawImage(canvas, 0, 0)
      return ctx.getImageData(0, 0, buffer.width, buffer.height).data
    }
    const results = []
    const poses = [[69.83, -1.89, Math.PI], [70.4, -4.1, 1.57], [78, 0, 1.57]]
    for (const x of [67.99, 68, 68.01, 76, 89.99, 90, 90.01]) {
      for (const side of [-1, 1]) {
        poses.push([x, side * 10.5, (side > 0 ? Math.PI : 0) + (x < 79 ? side : -side) * .81])
      }
    }
    for (const x of [80.99, 81, 81.01]) poses.push([x, -11.96, .68, -.42])
    for (const y of [-1.61, -1.6, -1.59]) poses.push([92.2, y, -1.87, -.69])
    poses.push([91.05, -6.77, 0, -.62], [91.61, 4.12, 1.77, -.18])
    for (const [x, y, yaw, pitch = -.19] of poses) {
      Object.assign(walk, { x, y, yaw, pitch, bob: 0 })
      await new Promise(requestAnimationFrame)
      const mask = camera.layers.mask
      const a = pixels()
      const draws = renderer.info.render.calls
      camera.layers.enableAll()
      const b = pixels()
      camera.layers.mask = mask
      let changed = 0
      for (let i=0; i<a.length; i+=4) {
        if (Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]) > 8) changed++
      }
      results.push({ x, y, changed, draws, full: renderer.info.render.calls })
    }
    return results
  })
  console.log(comparisons)
  for (const { x, y, changed } of comparisons) {
    assert.ok(canStand(nav,x,y))
    assert.ok(changed <= 8, 'Partition mismatch at ' + [x, y, changed])
  }
  assert.ok(comparisons.some(({draws,full}) => draws < full))
  await view('lounge', stops.Lounge)
  await view('walk', stops.Promenade)
  await view('port-grilles', [69.6, -10.1, -2.18, -.46])
  await view('starboard-window-heads', [73, 10.6, -.59, -.02])
  await view('library', [69.4, -9.83, .33, -.22])
  await view('bureau', [86.14, -8.97, 0, -.19])
  await view('writing', [86.04, -7.22, -.71, -.77])
  await view('sash', [76.34, 11.9, .92, -.48])
  await view('dining', stops['Dining room'])
  await view('restaurant', [67.22, 9.18, 1.87, -.16])
  await view('service', [73.5, 8.66, Math.PI, -.84])
  await view('linen', [78.97, 8.32, -1.99, -.46])
  await view('sideboard', [91.68, 7.54, Math.PI / 2, -.18])
  await view('door', [69.833, -.82, Math.PI, -.12])
  await view('numbered-aisle', [68.05, .6, 1.93, -.13])
  await view('starboard-02', [69.83, 1.95, .12, -.18])
  await view('port-03', [73.5, -1.97, -3.08, -.18])
  await view('aft-12', [88.1, 2.45, .35, -.15])
  await view('cabin', stops['Cabin 01'])
  await view('berths', [70.46, -3.64, -1.84, -.23])
  await view('basin', [69.98, -4.08, 1.57, -.29])
  await view('glass', [70.58, -4.12, 1.57, .015])
  const cost = await mirrorCost(page)
  console.log('Mirror', cost)
  assert.ok(cost.mirrorFrames >= 90 && cost.calls > 0)
  await view('oblique', [70.55, -2.29, 2.67, -.18])
  await view('rack', [69.97, -3.41, 2.95, -.26])
  // Check both faces of the same leaf and wait for the full bolt stroke.
  const doorPrompt = (verb) => page.waitForFunction(
    (label) => !document.querySelector('#ladder').hidden &&
      document.querySelector('#ladder span').textContent === label,
    verb + ' · Cabin 01', { timeout: 5000 },
  )
  for (const [side, pose, close, open] of [
    ['aisle', [69.66, 0.06, Math.PI - .10, -.28], 'Close', 'Open'],
    ['inside', [69.73, -3.27, .06, -.26], 'Close and latch', 'Unlatch and open'],
  ]) {
    await view(side + '-open', pose)
    await doorPrompt(close)
    await page.keyboard.press('e')
    await doorPrompt(open)
    await shot(side + '-closed')
    await page.keyboard.press('e')
    await doorPrompt(close)
  }
  // Check the physical cabin switch with the room on, off and back on.
  for (const power of [0, 1]) {
    await view('cabin-switch', [68.78, -2.22, 0, -.33])
    await page.keyboard.press('e')
    await page.waitForFunction((level) =>
      window.lounge.lighting.circuits.power('cabin-01-wash') === level, power, {timeout:3000})
    await view(power ? 'lamp' : 'unlit', [70.04, -4.1, 1.57, -.09])
  }
  const mirrorCount = await page.evaluate(() => window.lounge.lighting.stats.mirror)
  await view('away', stops['Aft gallery'])
  assert.equal(await page.evaluate(() => window.lounge.lighting.stats.mirror),mirrorCount)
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
  // Review-only section through the cabin ceiling, using the existing orbit camera.
  await page.evaluate(() => {
    const { controls, camera } = window.lounge
    controls.minDistance = 1
    controls.target.set(69.833-125, -16, 3.55)
    camera.position.set(69.833-125, -9.3, 3.57)
    camera.near = 4.12
    camera.updateProjectionMatrix()
    controls.update()
  })
  await shot('cabin-section')
  await page.evaluate(() => {
    const { controls, camera } = window.lounge
    controls.target.set(71.67-125, -16, 0)
    camera.position.set(71.67-125, -3, .01)
    camera.fov = 56
    camera.near = 10.49
    camera.updateProjectionMatrix()
    controls.update()
  })
  await shot('forward-rooms')
})
