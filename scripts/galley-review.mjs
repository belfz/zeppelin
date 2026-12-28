import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { boardingStep } from '../src/boarding.js'
import { canStand } from '../src/walk.js'
import { readFileSync } from 'node:fs'

const nav = JSON.parse(readFileSync('public/deck.json'))
await review('galley', async (page, out, errors) => {
  const shot = async (name) => {
    await page.waitForTimeout(380)
    await page.screenshot({ path: out + '/' + name + '.jpg', quality: 94 })
    assert.deepEqual(errors, [])
    const metric = await page.evaluate(async () => {
      await new Promise(requestAnimationFrame)
      const { renderer } = window.lounge
      const { calls, triangles } = renderer.info.render
      const c = document.createElement('canvas')
      c.width = 48
      c.height = 30
      const ctx = c.getContext('2d')
      ctx.drawImage(renderer.domElement, 0, 0, 48, 30)
      const rgb = ctx.getImageData(0, 0, 48, 30).data
      let luma = 0
      for (let i = 0; i < rgb.length; i += 4)
        luma += 0.2126 * rgb[i] + 0.7152 * rgb[i + 1] + 0.0722 * rgb[i + 2]
      return { calls, triangles, luma: luma / 1440 }
    })
    console.log(name, metric)
    return metric.luma
  }
  async function pose(name, x, y, yaw, pitch, level = 'galley') {
    assert.equal(boardingStep(nav, level, x, y, canStand), level, name)
    await page.evaluate(
      (p) => {
        Object.assign(window.lounge.walk, p)
      },
      { x, y, yaw, pitch, level, bob: 0 },
    )
    return shot(name)
  }
  const prep = (name) => pose(name, 90.34, 2.95, 0.13, -0.25)
  const pantry = (name) => pose(name, 91.14, 3.98, 1.51, -0.14, null)
  let litPrep, litPantry
  for (const [key, hour] of [
    ['noon', 12],
    ['midnight', 0],
  ]) {
    await page.evaluate((hour) => {
      const { voyage, lighting } = window.lounge
      voyage.setTime(Date.UTC(1936, 5, 1, hour))
      lighting.update({ automatic: true })
    }, hour)
    await pose('galley-' + key, 91.51, 2.45, -1.03, -0.21)
    litPantry = await pantry('pantry-' + key)
    litPrep = await prep('prep-' + key)
  }
  await pose('range', 88.62, 3.05, 0, -0.21)
  await pose('sink', 89.31, 4.03, -2.62, -0.35)
  await pose('lift', 90.67, 3.82, 1.22, -0.165)
  await pose('entrance', 91.15, 0.42, 0, -0.08, 'landing')
  const operate = async () => {
    await page.evaluate(() => window.lounge.walk.go('Galley'))
    await page.waitForTimeout(300)
    await page.keyboard.press('e')
    await page.waitForTimeout(230)
  }
  await operate()
  assert.equal(await page.evaluate(() => window.lounge.lighting.circuits.level('galley')), 0)
  const dark = await prep('unlit')
  assert.ok(litPrep > dark + 12)
  assert.ok(Math.abs(litPantry - (await pantry('pantry-isolation'))) < 2)
  await operate()
  assert.equal(await page.evaluate(() => window.lounge.lighting.circuits.level('galley')), 1)
  await page.keyboard.press('2')
  await page.evaluate(() => {
    const { controls, camera, voyage } = window.lounge
    voyage.setTime(Date.UTC(1936, 5, 1, 12))
    controls.minDistance = 1
    controls.target.set(93.15 - 125, -16, -4.55)
    camera.position.set(80 - 125, -15.99, -4.55)
    camera.near = 12.9
    camera.fov = 32
    camera.updateProjectionMatrix()
    controls.update()
  })
  await shot('shaft-section')
})
