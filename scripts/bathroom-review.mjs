import assert from 'node:assert/strict'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { canStand } from '../src/walk.js'
import { mirrorCost, review } from './review.mjs'

const nav = JSON.parse(readFileSync('public/deck.json'))
await review('bathrooms', async (page, output, errors) => {
  const shot = async (name) => {
    await page.waitForTimeout(360)
    const jpeg = await page.screenshot({ path: join(output, name + '.jpg'), quality: 95 })
    assert.deepEqual(errors, [])
    console.log(name)
    return jpeg
  }
  // Sample the reflected cupboard, excluding the lamp and the mirror frame.
  const brightness = (jpeg) =>
    page.evaluate(async (data) => {
      const image = new Image()
      image.src = 'data:image/jpeg;base64,' + data
      await image.decode()
      const ctx = document.createElement('canvas').getContext('2d')
      ctx.drawImage(image, 560, 270, 160, 260, 0, 0, 32, 52)
      const pixels = ctx.getImageData(0, 0, 32, 52).data
      let sum = 0
      for (let i = 1; i < pixels.length; i += 4) sum += pixels[i]
      return (sum * 4) / pixels.length
    }, jpeg.toString('base64'))
  async function pose([x, y, yaw, pitch]) {
    assert.ok(canStand(nav, x, y), 'Obstruction ' + [x, y])
    await page.evaluate(
      (p) => {
        Object.assign(window.lounge.walk, p)
      },
      { x, y, yaw, pitch, bob: 0 },
    )
    await page.evaluate(() => new Promise(requestAnimationFrame))
  }
  async function action(label) {
    await page
      .waitForFunction(
        (text) => {
          const button = document.querySelector('#ladder')
          return !button.hidden && button.lastElementChild.textContent === text
        },
        label,
        { timeout: 2500 },
      )
      .catch(async () => {
        throw Error('Expected ' + label + ' got ' + (await page.locator('#ladder').textContent()))
      })
    await page.keyboard.press('e')
  }
  await page.evaluate(() => {
    window.lounge.voyage.setTime(Date.UTC(1936, 5, 1, 13))
    window.lounge.lighting.update({ automatic: true })
  })
  await pose([75.26, 0.94, 2.29, -0.09])
  await shot('aisle')
  await pose([74.4, 0, Math.PI / 2, -0.09])
  await shot('crossing')
  for (const { station: x, number, y } of nav.doors) {
    if (nav.passengerRooms[number - 1].type !== 'bathroom') continue
    const n = String(number).padStart(2, '0')
    const s = x < 79 ? 1 : -1
    const view = ([u, v, yaw, pitch]) => pose(y < 0 ? [u, v, yaw, pitch] : [u, -v, Math.PI - yaw, pitch])
    await view([x - 0.12, -0.36, Math.PI, -0.1])
    await shot('entry-' + n)
    await view([x - 0.76 * s, -2.16, 2.24 * s, -0.23])
    await shot('washroom-' + n)
    await view([x - 0.1 * s, -4.26, 1.98 * s, -0.41])
    await shot('closet-' + n)
    await view([x + 0.45 * s, -4.69, -1.66 * s, -0.19])
    await shot('shower-' + n)
    if (number === 7) {
      await view([x + 0.11, -4.66, 1.73, 0.36])
      await shot('rose')
      await view([x + 0.08, -4.67, 1.77, -0.85])
      await shot('tray')
    }
    await view([x, -2.93, 0, -0.17])
    await action('Close and latch · WC ' + n)
    await page.waitForTimeout(1000)
    await shot('bolt-' + n)
    await view([x + 0.53 * s, -3.27, (s * Math.PI) / 2, -0.115])
    await shot('mirror-' + n)
    await page.evaluate(() => window.lounge.voyage.setTime(Date.UTC(1936, 5, 1, 0)))
    await shot('night-' + n)
    const cost = await mirrorCost(page)
    console.log('WC ' + n, cost)
    assert.equal(cost.mirrorFrames, 91)
    assert.ok(cost.calls > 0)
    const light = {}
    for (const word of ['off', 'on']) {
      await view([x - 1.05, -2.26, 0, -0.32])
      await action('Turn ' + word + ' · Bathroom ' + n)
      await view([x + 0.53 * s, -3.27, (s * Math.PI) / 2, -0.115])
      light[word] = await brightness(await shot(word + '-' + n))
    }
    assert.ok(light.on > 1.5 * light.off, 'Expected a darker reflection in WC ' + n)
    console.log('Mirror brightness', light)
    await view([x, -2.93, 0, -0.17])
    await action('Unlatch and open · WC ' + n)
    await page.waitForTimeout(930)
    await page.evaluate(() => window.lounge.voyage.setTime(Date.UTC(1936, 5, 1, 13)))
  }
  await page.keyboard.press('2')
  await page.evaluate(() => {
    const { controls, camera } = window.lounge
    controls.minDistance = 1
    controls.target.set(-46, -16, 0)
    camera.position.set(-46, 2.9, 0.02)
    camera.near = 16.25
    camera.updateProjectionMatrix()
    controls.update()
  })
  await shot('plan')
})
