import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { pilot } from './drop-browser.mjs'
import { atField } from './drop-fixture.mjs'

await review(
  'parachute/plot',
  async (page, out, errors) => {
    const { press, loadFlight, shot, advance, wait } = await pilot(page, out, errors)
    await loadFlight(atField({ key: 'ridge', ds: 13 }))
    await press('e')
    assert.equal(await page.locator('#drop-board:visible').count(), 0)
    await page.evaluate(() => lounge.walk.go('Freight hatch'))
    await press('e')
    await wait('idle')
    if ((await page.locator('[data-load=mute]').textContent()) === 'Mute') await press('m')
    assert.equal(await page.locator('[data-load=mute]').textContent(), 'Unmute')
    await press('e')
    await wait('raised')
    const board = page.locator('#drop-board')
    const check = async (state) => {
      await page.waitForSelector('#drop-board[data-state=' + state + ']', { timeout: 14000 })
      for (const [name, width, height] of [
        ['book', 1280, 720],
        ['wide', 1920, 1080],
      ]) {
        await page.setViewportSize({ width, height })
        await shot(name + '-' + state)
        const stats = await board.evaluate((b) => {
          const { trip: r } = lounge.passage
          const rect = b.getBoundingClientRect()
          const head = document.querySelector('.crane-head').getBoundingClientRect()
          const foot = document.querySelector('.crane-controls').getBoundingClientRect()
          return {
            gap: Math.min(rect.top - head.bottom, foot.top - rect.bottom),
            overflow: b.scrollWidth - b.clientWidth,
            range: Math.round(r.station.range),
            level: Math.round(r.ship.altitude),
            status: r.station.status,
            text: b.innerText,
          }
        })
        console.log(name, state, stats.gap, stats.text.replaceAll('\n', ' '))
        assert.ok(stats.gap >= 0 && stats.overflow <= 1)
        assert.ok(stats.text.includes(stats.level + ' m ASL'))
        assert.ok(
          stats.text.includes(stats.range + ' m') ||
            stats.text.includes(stats.range - 1 + ' m') ||
            stats.text.includes(stats.range + 1 + ' m'),
        )
      }
    }
    await check('ready')
    await check('caution')
    await advance(7)
    await check('outside')
    await advance(26)
    assert.ok((await board.innerText()).includes('Off map'))
    await shot('beyond')
    for (const [width, height] of [
      [1152, 648],
      [1024, 600],
      [1440, 720],
    ]) {
      await page.setViewportSize({ width, height })
      await shot('fit-' + width)
    }
    await press('h')
    await page.waitForFunction(() => lounge.passage.trip.helm)
    assert.equal(await page.locator('#drop-board:visible').count(), 0)
  },
  { viewport: { width: 1280, height: 720 } },
)
