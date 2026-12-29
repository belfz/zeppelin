import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
const touch = process.argv.includes('--touch')
await review(
  touch ? 'assist-touch' : 'assist',
  async (page, out, errors) => {
    const { depart, receive, load, action, shot, use, lift, press } = await captain(
      page,
      out,
      errors,
      touch,
    )
    try {
      await depart('quiet')
      await receive()
      await shot('invoice')
      await action('assist')
      await shot('offer')
      const opening = await page.evaluate(() => lounge.passage.trip.balance)
      assert.equal(opening, 342)
      await action('buy-trim')
      await shot('fitted')
      assert.equal(await page.evaluate(() => lounge.passage.trip.balance), 62)
      assert.equal(await page.locator('[data-action=assist]').count(), 0)
      await action('scene-fuse')
      await action('machinery')
      await use()
      await shot('assisted')
      const suggested = () => page.locator('.skid-bed.recommended').getAttribute('data-load')
      assert.equal(await suggested(), 'P03')
      await load('rotate')
      assert.equal(await suggested(), 'P05')
      await shot('rotate')
      const pick = () => (touch ? load('suggest') : press('f'))
      await pick()
      assert.equal(await page.evaluate(() => lounge.passage.trip.freight[0].bay), null)
      await lift()
      await shot('next')
      assert.equal(await suggested(), 'S03')
      await pick()
      await shot('balanced')
      await lift()
      assert.equal(await page.evaluate(() => lounge.passage.trip.trim.safe), true)
      await shot('secured')
      await load('bridge')
      await press('p')
      await action('viewer')
      await action('discard')
    } catch (e) {
      await shot('problem')
      throw e
    }
  },
  touch ? { hasTouch: true, viewport: { width: 844, height: 390 } } : {},
)
