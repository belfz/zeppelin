import { browseTo } from './mission-fixture.mjs'
import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import { crane } from './crane-fixture.mjs'
import { climb } from './departure-fixture.mjs'

await review(
  'parachute/offers',
  async (page, out, errors) => {
    const { click, action, press, shot, use, load, advance } = await captain(page, out, errors)
    await press('1')
    await click('#sail')
    await action('freight')
    await shot('office')
    for (const key of ['ridge', 'alpine', 'valley']) {
      await browseTo(page, action, key)
      await shot(key)
    }
    await action('accept')
    await use()
    const { raise, lower, travel } = crane(page)
    for (const [i, bay] of ['P03', 'S05', 'P06'].entries()) {
      if (i) await travel('S04')
      await raise()
      await page.waitForFunction(() => lounge.passage.handling.stage === 'raised')
      await shot('pack-' + i)
      await travel(bay)
      await lower()
      await page.waitForFunction(() => !lounge.passage.handling.attached)
    }
    await shot('all-secure')
    assert.deepEqual(await page.evaluate(() => lounge.passage.trip.freight.map((f) => f.bay)), [
      'P03',
      'S05',
      'P06',
    ])
    await load('bridge')
    await click('#quay')
    await click('#quay')
    await climb(page)
    if (!(await page.evaluate(() => lounge.walk.active))) await press('3')
    await press('m')
    await shot('chart')
    await action('target')
    assert.equal(await page.evaluate(() => lounge.passage.trip.fix.destination.name), 'Valdora')
    await action('target')
    await action('close')
    assert.equal(await page.evaluate(() => lounge.passage.trip.fix.destination.name), 'Auenhof')
    await page.evaluate(() => {
      const r = lounge.passage.trip
      for (let i = 0; i < 10000 && r.fix.range > 7450; i++) r.advance(0.2, (dt, v) => r.step(dt, v, {}))
      if (r.fix.range > 7450) throw Error('Approach missed')
      r.setCompression(1)
      lounge.walk.pitch = -0.18
    })
    await advance(0)
    await shot('approach')
    await page.evaluate(() => {
      const r = lounge.passage.trip
      for (let i = 0; i < 2000 && r.fix.range > 1830; i++) r.advance(0.2, (dt, v) => r.step(dt, v, {}))
      lounge.walk.pitch = -0.39
    })
    await shot('short-final')
    await press('1')
    await page.evaluate(() => {
      const r = lounge.passage.trip
      for (let i = 0; i < 2000 && r.fix.range > 225; i++) r.advance(0.2, (dt, v) => r.step(dt, v, {}))
      const { camera, controls } = lounge
      controls.target.set(-10, 0, 0)
      camera.position.set(186, 328, 96)
      camera.lookAt(controls.target)
      controls.update()
    })
    await shot('field')
  },
  { viewport: { width: 1440, height: 900 } },
)
