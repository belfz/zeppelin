import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { pilot } from './drop-browser.mjs'
import { advance as fly } from './dispatch-fixture.mjs'
import { rig, workshopLoad } from './boreas-fixture.mjs'
import { record } from './drop-fixture.mjs'
import { storageKey } from '../src/save-file.js'

const shop = process.argv.includes('--shop'),
  mk = process.argv.includes('--first') ? 1 : 2
const small = process.argv.includes('--laptop')
const viewport = small ? { width: 1280, height: 720 } : { width: 1600, height: 980 }
const dest = 'parachute/' + (shop ? 'works' : 'boreas' + mk) + (small ? '-laptop' : '')
await review(
  dest,
  async (page, out, errors) => {
    const { press, shot, loadFlight, advance, wait, action } = await pilot(page, out, errors)
    if (shop) {
      await action('freight')
      await action('market')
      await page.check('[name=instrument][value=boreas-1]')
      await shot('short')
      assert.ok(await page.isDisabled('[data-action=fit]'))
      await press('Escape')
      await action('files')
      const yard = workshopLoad()
      await page.setInputFiles('#trip-import', {
        name: 'workshop.json',
        mimeType: 'application/json',
        buffer: Buffer.from(record(yard)),
      })
      await action('open-record')
      await page.waitForFunction(
        () => lounge.passage.trip?.balance > 1000 && !document.querySelector('#logbook[open]'),
      )
      await press('t')
      await shot('yard')
      const portState = () =>
        page.evaluate((k) => JSON.parse(localStorage.getItem(k))?.state, storageKey('port'))
      await press('o')
      for (let i = 1; i <= 2; i++) {
        if (i > 1) await page.click('#market-tab')
        await page.check('[name=instrument][value=boreas-' + i + ']')
        await shot('offer-' + i)
        await action('fit')
        const state = await portState()
        assert.equal(state.upgrades.boreas.length, i)
        assert.equal(state.balance, yard.balance - (i === 1 ? 300 : 1200))
      }
      await shot('both')
      assert.ok(await page.isDisabled('[data-action=fit]'))
      await press('Escape')
      await action('market')
      await page.check('[name=instrument][value=trim]')
      await action('fit')
      await shot('installed')
      assert.ok((await portState()).upgrades.trim)
      return
    }
    const r = rig(mk, { phase: 17 })
    fly(r, 4)
    const park = async () => {
      await loadFlight(r)
      // The gust can end during the approach. Wait for all three
      // seconds below the speed limit, including on a second load.
      await page.waitForSelector('#drop-inbound.made [data-field=boreas]')
    }
    await park()
    const steer = () => page.evaluate(() => !!lounge.passage.trip.delivery.lock)
    await shot('standby')
    const point = await page.evaluate(() => {
      const { ship, T, camera } = lounge
      const lever = ship.getObjectByName('Boreas lever')
      const ball = lever.localToWorld(new T.Vector3(0, 0, 0.125)).project(camera)
      return [((1 + ball.x) * innerWidth) / 2, ((1 - ball.y) * innerHeight) / 2]
    })
    const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id, point)
    assert.equal(hit, 'view', 'Lever must clear the controls')
    await page.mouse.move(...point)
    await page.mouse.click(...point)
    assert.ok(await steer())
    await shot('locked')
    async function stateAt(selector, state) {
      for (let k = 0; k < 110; k++) {
        const label = await page.locator(selector).innerText()
        if (label.startsWith(state)) return
        await advance(0.35)
      }
      throw Error('Missing ' + state)
    }
    const dial = '#drop-inbound aside b'
    await advance(8.7)
    await stateAt(dial, 'Correcting')
    await shot('correct')
    await stateAt(dial, 'At limit')
    await advance(0.65)
    await shot('limit')
    await press('1')
    await shot('orbit')
    assert.ok(await steer())
    await press('3')
    await page.keyboard.down('w')
    await page.waitForFunction(() => !lounge.passage.trip.delivery.lock)
    await page.keyboard.up('w')
    await shot('takeover')
    await park()
    await press('u')
    assert.ok(await steer())
    await press('e')
    await page.evaluate(() => lounge.walk.go('Freight hatch'))
    await press('e')
    await wait('idle')
    const seek = (state) => stateAt('#drop-board .drive span', state)
    await seek('Holding')
    await shot('crane')
    await seek('Correcting')
    await shot('effort')
    await seek('At limit')
    await shot('stops')
  },
  { viewport },
)
