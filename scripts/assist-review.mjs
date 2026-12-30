import { browseTo } from './mission-fixture.mjs'
import assert from 'node:assert/strict'
import { crane } from './crane-fixture.mjs'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
const touch = process.argv.includes('--touch')
await review(
  touch ? 'assist-touch' : 'assist',
  async (page, out, errors) => {
    const { depart, receive, load, action, shot, use, advance, press } = await captain(
      page,
      out,
      errors,
      touch,
    )
    try {
      await depart('quiet')
      await receive()
      await page.locator('.stamp').evaluate((seal) => Promise.all(seal.getAnimations().map((a) => a.finished)))
      await shot('invoice')
      await action('market')
      await page.check('[name=instrument][value=trim]')
      await shot('offer')
      const opening = await page.evaluate(() => lounge.passage.trip.balance)
      assert.equal(opening, 342)
      await action('fit')
      await shot('fitted')
      assert.equal(await page.evaluate(() => lounge.passage.trip.balance), 62)
      assert.equal(await page.locator('[data-action=fit]').isDisabled(), true)
      assert.match(await page.innerText('.plate[data-state=installed]'), /Trim assist/)
      await action('close')
      await action('dispatch')
      await browseTo(page, action, 'machinery')
      await action('accept')
      await use()
      await shot('assisted')
      const { raise, travel, turn, lower } = crane(page, touch, advance)
      const suggested = () => page.locator('.cargo-pad.advised').getAttribute('data-pad')
      assert.equal(await suggested(), 'P03')
      await raise()
      await turn()
      assert.equal(await suggested(), 'P05')
      await shot('rotate')
      const pick = () => (touch ? load('suggest') : press('f'))
      await pick()
      assert.notEqual(await suggested(), 'P05')
      assert.ok(await page.evaluate(() => lounge.passage.handling.atHatch))
      assert.equal(await page.evaluate(() => lounge.passage.trip.freight[0].bay), null)
      await travel('P05')
      await lower()
      await shot('next')
      assert.equal(await suggested(), 'S03')
      await travel('S04')
      await raise()
      await travel(await suggested())
      await turn()
      await shot('balanced')
      await lower()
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
