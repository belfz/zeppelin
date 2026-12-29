import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
const touch = process.argv.includes('--touch')
const viewport = touch ? { width: 390, height: 844 } : { width: 1440, height: 900 }
await review(
  touch ? 'pilotage-touch' : 'pilotage',
  async (page, out, errors) => {
    const { depart, closer, advance, press, click, action, shot } = await captain(
      page,
      out,
      errors,
      touch,
    )
    await depart('fuse', touch ? 'valdora' : 'seeburg')
    // Stepping the yard in the review harness bypasses its camera handover.
    if (!(await page.evaluate(() => lounge.passage.trip.helm))) await click('#to-helm')
    await closer(287000)
    const open = () => (touch ? click('#route-card') : press('t'))
    const sail = () => (touch ? action('plot') : press('c'))
    await open()
    await page.waitForSelector('#chart-fix')
    await sail()
    await page.waitForSelector('#chart-fix', { state: 'detached' })
    await closer(220000)
    await open()
    await page.waitForFunction(() =>
      document.querySelector('#chart-watch').textContent.includes('Approach bell'),
    )
    await shot('sailing')
    assert.ok(
      await page.evaluate(() =>
        [...document.querySelectorAll('#chart-fix div')].every(
          (e) => e.scrollWidth <= e.clientWidth + 1,
        ),
      ),
    )
    const elapsed = await page.textContent('#chart-watch')
    await advance(6)
    assert.notEqual(await page.textContent('#chart-watch'), elapsed)
    await advance(50)
    await page.waitForSelector('#chart-watch.fault')
    assert.ok(await page.isHidden('[data-action=plot]'))
    await shot('fault')
    if (touch) await action('find-board')
    else await press('i')
    await page.waitForSelector('#ladder')
    assert.match(await page.innerText('#ladder'), /Isolate/)
    await open()
    if (touch) await action('bridge')
    else await press('b')
    await page.waitForSelector('#quadrant')
    assert.ok(await page.evaluate(() => lounge.passage.trip.helm && !lounge.passage.trip.ship.gyro))
    await open()
    await press('p')
    await page.waitForSelector('#logbook [data-action=files]')
    await press('p')
    assert.ok(!(await page.evaluate(() => lounge.passage.trip.paused)))
  },
  { viewport, hasTouch: touch },
)
