import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { pilot } from './drop-browser.mjs'
import { atField } from './drop-fixture.mjs'

await review(
  'parachute/station',
  async (page, out, errors) => {
    const { press, shot, loadFlight, advance } = await pilot(page, out, errors)
    const r = atField({ ds: -5200, level: 2050, velocity: 27 })
    await loadFlight(r)
    await press('g')
    await press('c')
    await shot('inbound')
    await page.evaluate(() => {
      const r = lounge.passage.trip
      for (let i = 0; i < 3000 && r.station.range > 176; i++)
        r.advance(0.05, (dt, v) => r.step(dt, v, {}))
      if (r.station.range > 176) throw Error('Missed field')
    })
    await press('z')
    await shot('brake')
    await advance(19)
    await page.waitForFunction(() => lounge.passage.trip.station.parked)
    assert.ok(await page.locator('#drop-inbound').isVisible())
    await shot('station')
    await press('1')
    await page.evaluate(() => {
      const { camera, controls } = lounge
      controls.target.set(-10, 0, 0)
      camera.position.set(44, 412, 147)
      camera.lookAt(controls.target)
      controls.update()
    })
    await shot('circle')
    await press('e')
    await advance(18)
    assert.ok(await page.locator('#drop-inbound').isHidden())
    assert.equal(await page.evaluate(() => lounge.passage.trip.helm), false)
    await press('h')
    await press('x')
    await advance(18)
    await shot('adrift')
    assert.ok(!(await page.evaluate(() => lounge.passage.trip.station.parked)))
  },
  { viewport: { width: 1440, height: 900 } },
)
