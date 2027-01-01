import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import { storageKey } from '../src/passage/storage.js'
const touch = process.argv.includes('--touch')
const small = process.argv.includes('--wide')
const viewport = small
  ? { width: 844, height: 390 }
  : touch
    ? { width: 390, height: 844 }
    : { width: 1440, height: 900 }

// Check what is visible. The old countdown kept updating all the readings
// behind hidden dials, leaving just the altimeter in view.
async function helm(page, casting) {
  const state = await page.locator('#quadrant').evaluate((panel) => {
    const all = (selector) => [...panel.querySelectorAll(selector)]
    const read = (name) => panel.querySelector('[data-value=' + name + ']').textContent
    const visible = (el) => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    return {
      hidden: all('.dial, .lubber, .dial [data-value], button')
        .filter((el) => !visible(el))
        .map((el) => el.dataset.value || el.dataset.axis || el.dataset.order || el.getAttribute('class')),
      buttons: all('button').map((el) => ({
        key: el.dataset.axis || el.dataset.order,
        disabled: el.disabled,
        dim: Number(getComputedStyle(el).opacity) < 1,
      })),
      top: panel.getBoundingClientRect().top,
      agl: parseFloat(read('agl')),
      altitude: parseFloat(read('altitude')),
    }
  })
  assert.deepEqual(state.hidden, [], 'hidden helm components')
  for (const { key, disabled, dim } of state.buttons) {
    assert.equal(disabled, casting && key !== 'camera', key + ' availability')
    assert.equal(dim, disabled, key + ' appearance')
  }
  return state
}

await review(
  'departure-' + viewport.width,
  async (page, out, errors) => {
    const { advance, click, action, shot, press } = await captain(page, out, errors, touch)
    const voyage = readFileSync('docs/passage/bookmarks/01-departure.json', 'utf8')
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [storageKey('voyage'), voyage])
    const position = () =>
      page.evaluate(() => {
        const { passage, camera } = lounge
        const r = passage.trip
        return [
          r.phase,
          r.phaseTime,
          r.ship.order,
          r.ship.heading,
          r.ship.altitude,
          r.helm,
          camera.position.toArray(),
        ]
      })
    for (const cabin of [false, true]) {
      await click('nav button[data-mode=exterior]')
      await click('#sail')
      await action('continue-voyage')
      await click('#quay')
      await click('#quay')
      await page.waitForSelector('#quadrant.casting')
      if (cabin) await click('[data-order=camera]')
      await advance(1.4)
      const reverse = await helm(page, true)
      await shot(cabin ? 'line-bridge' : 'line')
      await advance(2.4)
      const released = await helm(page, true)
      assert.ok(released.agl > reverse.agl && released.altitude > reverse.altitude)
      await shot(cabin ? 'field-bridge' : 'field')
      await click('#halt')
      const frozen = await position()
      assert.equal(frozen[0], 'casting')
      await advance(25)
      assert.deepEqual(await position(), frozen)
      if (cabin) await click('input[name=pace][value="1"]')
      await action('close')
      await helm(page, true)
      if (!touch) {
        // Release only after the bell. None of these inputs may carry over.
        const cruise = await page.locator('[data-order=cruise]').boundingBox()
        await page.mouse.move(cruise.x + cruise.width / 2, cruise.y + cruise.height / 2)
        await page.mouse.down()
        await page.keyboard.down('d')
        await page.keyboard.down('w')
        await page.keyboard.down('ArrowUp')
      }
      await advance(Math.max(0, 9.3 - (await position())[1]))
      const end = await position()
      await page.waitForSelector('#quadrant:not(.casting)')
      const manual = await helm(page, false)
      assert.equal(manual.top, released.top, 'helm moved on handover')
      if (!touch) await page.mouse.up()
      await page.waitForTimeout(300)
      const handed = await position()
      if (!touch) for (const key of ['w', 'd', 'ArrowUp']) await page.keyboard.up(key)
      assert.equal(handed[0], 'cruise')
      assert.equal(handed[2], 0)
      assert.equal(handed[3], 270)
      assert.ok(Math.abs(handed[4] - 463.41) < 0.02)
      assert.ok(handed[5])
      assert.ok(Math.hypot(...handed[6].map((v, i) => v - end[6][i])) < 8)
      assert.match(await page.textContent('#orders'), /You have control.*Valdora.*90.0°/)
      assert.equal(await page.textContent('[data-order=camera] span'), cabin ? 'Exterior' : 'Bridge')
      await shot(cabin ? 'bridge' : 'handover')
      await click('[data-order=cruise]')
      await advance(4, { steer: -1, lift: 1 })
      const turning = await position()
      assert.ok(turning[2] > 0 && turning[3] < 300 && turning[4] > 475)
      await click('#halt')
      await action('files')
      await action('write')
      const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), storageKey('voyage'))
      assert.equal(saved.state.compression, cabin ? 1 : 20)
      assert.ok(saved.state.helm)
      assert.equal(saved.cabin.camera || 'interior', cabin ? 'interior' : 'exterior')
      await action('close')
      await action('viewer')
      await action('discard')
      await page.evaluate(([k, v]) => localStorage.setItem(k, v), [storageKey('voyage'), voyage])
    }
  },
  { viewport, hasTouch: touch },
)
