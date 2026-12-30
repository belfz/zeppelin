import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { pilot } from './drop-browser.mjs'
import { atField } from './drop-fixture.mjs'
import { crane } from './crane-fixture.mjs'

// A valid release at the top of the band. The pilot has time to
// reconsider, and can stow the case from outside without losing it.
await review(
  'parachute/airmail',
  async (page, out, errors) => {
    const { press, shot, loadFlight, advance, wait } = await pilot(page, out, errors)
    await loadFlight(atField({ level: 1598.75, utcMs: Date.UTC(1936, 5, 1, 13, 35) }))
    await advance(4)
    await press('t')
    await shot('chart')
    await press('t')
    await press('p')
    await shot('pause')
    const overflow = await page.locator('#logbook').evaluate((el) => el.scrollHeight - el.clientHeight)
    assert.ok(overflow <= 1, 'Pause controls below the fold by ' + overflow + ' px')
    await press('p')
    await press('e')
    await page.evaluate(() => lounge.walk.go('Freight hatch'))
    await press('e')
    await wait('idle')
    const h = crane(page, false, advance)
    await h.raise()
    await h.travel('S04')
    await h.operate()
    await advance(5.5)
    await wait('staged')
    const ready = page.locator('#loading-desk[open] [data-load=operate].release:enabled')
    await ready.waitFor({ timeout: 26000 })
    const desk = page.locator('#loading-desk')
    const board = page.locator('#drop-board')
    assert.match(await board.innerText(), /Lift may exceed ceiling/)
    assert.match(await desk.innerText(), /Est. rise \+[23]\.\d m/)
    await shot('ceiling')
    await press('h')
    await advance(17)
    await page.waitForFunction(() => lounge.passage.trip.helm && !lounge.passage.handling)
    await shot('returned')
    assert.ok(
      await page.evaluate(() =>
        lounge.passage.trip.freight.every((f) => f.location === 'secured' && !f.drop),
      ),
    )
    await press('g')
    await advance(19)
    assert.ok(await page.evaluate(() => Math.abs(lounge.passage.trip.ship.altitude - 1550) < 1))
    await shot('recovered')
  },
  { viewport: { width: 1280, height: 720 } },
)
