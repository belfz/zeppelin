import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import { shelfPosition } from '../src/passage/plotter.js'
import { chartPosition, width, height } from '../src/passage/chart.js'

const touch = process.argv.includes('--touch')
const viewport = touch ? { width: 390, height: 844 } : { width: 1440, height: 900 }
for (const s of [-22000, 322000])
  for (const t of [-138000, 76500]) {
    const fix = chartPosition({ s, t, heading: 90 })
    assert.ok(fix.x > 40 && fix.x < width - 40 && fix.y > 40 && fix.y < height - 40)
  }
await review(
  touch ? 'plotter-touch' : 'plotter',
  async (page, out, errors) => {
    const { click, press, shot, action, advance, use } = await captain(page, out, errors, touch)
    const texture = () =>
      page.evaluate(() => lounge.ship.getObjectByName('Helm_navigation_chart').material.map.uuid)
    const original = await texture()
    await click('nav button[data-mode="exterior"]')
    await click('#sail')
    if (touch) await action('valdora')
    await page.selectOption('#practice-wind', 'crosswind')
    await action('start')
    assert.notEqual(await texture(), original)
    await advance(230)
    if (touch) {
      await click('[data-order=leave]')
      await page.evaluate(() => {
        Object.assign(lounge.walk, { x: 44.86, y: 0.36, yaw: 0, pitch: -0.65 })
      })
    } else {
      await press('e')
      async function move(key, test) {
        await page.keyboard.down(key)
        await page.waitForFunction(test)
        await page.keyboard.up(key)
      }
      await move('s', () => lounge.walk.x > 44.8)
      await move('ArrowRight', () => lounge.walk.yaw > -0.015)
      await move('ArrowDown', () => lounge.walk.pitch < -0.635)
    }
    await page.waitForFunction(() =>
      document.querySelector('#ladder').innerText.includes('Read the chart'),
    )
    await shot('shelf')
    async function check() {
      const { cursor, ship, slide } = await page.evaluate(() => {
        const needle = lounge.ship.getObjectByName('Plotting_cursor')
        return {
          cursor: [needle.position.z, needle.rotation.y],
          ship: lounge.passage.trip.ship,
          slide: needle.parent.position.x,
        }
      })
      const fix = shelfPosition(ship)
      assert.ok(Math.abs(slide - fix.x) < 1e-6)
      assert.ok(Math.abs(cursor[0] - fix.z) < 1e-6)
      assert.ok(Math.abs(cursor[1] + fix.angle) < 1e-6)
      return slide
    }
    const first = await check()
    await use()
    await page.waitForSelector('#chart-fix')
    await shot('live')
    await advance(18)
    const second = await check()
    assert.ok((second - first) * (touch ? -1 : 1) > 0.012)
    await action('close')
    await use()
    await action('bridge')
    assert.ok(await page.evaluate(() => lounge.passage.trip.helm))
    await press('p')
    await action('viewer')
    assert.equal(await texture(), original)
    assert.ok(await page.evaluate(() => !lounge.ship.getObjectByName('Helm_route_plotter').visible))
  },
  { viewport, hasTouch: touch },
)
