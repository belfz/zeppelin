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
      await advance(1.7)
      if (!cabin) await shot('line')
      if (cabin) await click('[data-order=camera]')
      await advance(2.4)
      if (!cabin) await shot('field')
      await click('#halt')
      const frozen = await position()
      assert.equal(frozen[0], 'casting')
      await advance(25)
      assert.deepEqual(await position(), frozen)
      if (cabin) await click('input[name=pace][value="1"]')
      await action('close')
      if (!touch) {
        await page.keyboard.down('d')
        await page.keyboard.down('w')
        await page.keyboard.down('ArrowUp')
      }
      await advance(Math.max(0, 9.3 - (await position())[1]))
      const end = await position()
      await page.waitForSelector('#quadrant:not(.casting)')
      await page.waitForTimeout(300)
      const handed = await position()
      if (!touch) for (const key of ['w', 'd', 'ArrowUp']) await page.keyboard.up(key)
      assert.equal(handed[0], 'cruise')
      assert.equal(handed[2], 0)
      assert.equal(handed[3], 302)
      assert.ok(Math.abs(handed[4] - 463.41) < 0.02)
      assert.ok(handed[5])
      assert.ok(Math.hypot(...handed[6].map((v, i) => v - end[6][i])) < 8)
      assert.match(await page.textContent('#orders'), /You have control.*Valdora.*122.0°/)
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
