import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { pilot } from './drop-browser.mjs'
import { atField } from './drop-fixture.mjs'
import { twoDown, regain, sendCase, flyToMast } from './tally-fixture.mjs'
import { advance as fly } from './dispatch-fixture.mjs'
import { crane } from './crane-fixture.mjs'
import { storageKey } from '../src/save-file.js'
const small = process.argv.includes('--laptop')
const viewport = small ? { width: 1280, height: 720 } : { width: 1440, height: 900 }
await review(
  small ? 'parachute/tally-laptop' : 'parachute/tally',
  async (page, out, errors) => {
    const { press, shot, wait, advance, loadFlight, action, load } = await pilot(page, out, errors)
    const state = () =>
      page.evaluate(() => {
        const r = lounge.passage.trip
        return [r.balance, r.receipts.length, r.job?.id ?? '', r.freight.map((f) => f.location)]
      })
    const r = twoDown()
    r.helm = true
    await loadFlight(r)
    await press('t')
    await page.waitForSelector('.drop-tally')
    await shot('chart')
    await action('target')
    await page.waitForSelector('[data-action=target]:has-text("Auenhof")')
    await shot('early')
    await action('target')
    await press('t')
    await press('e')
    await page.evaluate(() => lounge.walk.go('Freight hatch'))
    await press('e')
    await wait('idle')
    const h = crane(page, false, advance)
    await h.raise()
    await press('p')
    await shot('unsafe')
    assert.ok(!(await page.locator('[data-load=files]').isVisible()))
    await press('p')
    await h.lower()
    await press('p')
    await shot('safe')
    await load('files')
    await action('write')
    await page.waitForSelector('#file-result:has-text("saved locally")')
    await shot('saved')
    const data = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), storageKey('voyage'))
    assert.equal(data.cabin.mode, 'interior')
    assert.equal(data.state.freight[1].drop.failure.limit, 'radius')
    await page.locator('.save-record button', { hasText: 'Resume voyage' }).click()
    await action('open-record')
    await page.waitForFunction(() => lounge.passage.trip && !document.querySelector('#logbook[open]'))
    assert.deepEqual(await state(), [0, 0, 'AL-0001', ['delivered', 'lost', 'secured']])
    assert.ok(await page.evaluate(() => Math.abs(lounge.walk.x - 126) < 4))
    await press('h')
    await page.waitForSelector('#quadrant')
    const arrive = async (trip) => {
      await loadFlight(flyToMast(trip, 61))
      await press('l')
      await page.waitForFunction(() => lounge.passage.trip.phase === 'hauling')
      await advance(21)
      await page.waitForSelector('.invoice')
    }
    await arrive(regain())
    await shot('slip')
    const bounds = await page.locator('#logbook').evaluate((el) => ({
      inside: el.scrollHeight - el.clientHeight,
      width: el.scrollWidth - el.clientWidth,
    }))
    console.log('overflow', bounds)
    assert.ok(bounds.width <= 1 && bounds.inside <= 1)
    const rows = await page.locator('.invoice .slip-case').allInnerTexts()
    assert.equal(rows.length, 3)
    assert.match(rows[1], /Lost at [\d.]+ s · Outside circle by/)
    assert.match(await page.locator('.invoice .gross').innerText(), /440 ℳ/)
    const paid = await state()
    assert.deepEqual(paid.slice(1), [1, '', []])
    await action('dispatch')
    await action('receipt')
    assert.deepEqual(await state(), paid)
    const port = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), storageKey('port'))
    assert.equal(port.state.receipts[0].fee, 440)
    await action('close')
    if (!small) {
      const early = atField()
      fly(early, 20)
      sendCase(early, 1)
      await arrive(early)
      await shot('partial')
      assert.equal(await page.locator('.invoice .returned').count(), 2)
      await action('close')
      await arrive(atField())
      await shot('zero')
      assert.deepEqual(await state(), [0, 1, '', []])
      await action('dispatch')
      await action('accept')
      assert.equal((await state())[2], 'AL-0002')
    }
  },
  { viewport },
)
