import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
await review('recovery', async (page, out, errors) => {
  const { depart, click, action, advance, shot, press } = await captain(page, out, errors)
  await depart('wind', 'valdora')
  await advance(69)
  await press('t')
  await shot('expenses')
  await action('close')
  await page.evaluate(() => (lounge.passage.trip.fuel = 360))
  await shot('reserve')
  assert.match(await page.locator('#orders').textContent(), /Low fuel/)
  await click('#halt')
  await action('abandon')
  await action('pause')
  await action('close')
  await page.evaluate(() => (lounge.passage.trip.fuel = 0.01))
  await advance(1)
  await shot('shortfall')
  assert.match(await page.locator('#logbook h2').textContent(), /Fuel exhausted/)
  await press('Escape')
  assert.ok(await page.locator('#logbook').isVisible())
  await action('abandon')
  await shot('retry')
  await action('recover')
  await shot('recovered')
  assert.deepEqual(
    await page.evaluate(() => {
      const { trip: r } = lounge.passage
      return [
        r.port,
        r.job,
        r.gyropilot.spares,
        r.fuel,
        r.balance,
        r.receipts.length,
        lounge.walk.nav.access.moored,
      ]
    }),
    ['valdora', null, 1, 4100, 0, 0, true],
  )
  await action('accept')
  assert.equal(await page.evaluate(() => lounge.passage.trip.job.id), 'AL-0002')
  await press('p')
  await action('viewer')
  await shot('leaving')
  await press('Escape')
  assert.equal(await page.evaluate(() => lounge.passage.trip.paused), true)
  await action('viewer')
  await action('write-exit')
  await page.waitForSelector('#sail')
  await click('#sail')
  await action('continue-voyage')
  assert.equal(await page.evaluate(() => lounge.passage.trip.job.id), 'AL-0002')
  await press('p')
  await action('viewer')
  await action('discard')
})
