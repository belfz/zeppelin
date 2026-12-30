import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { pilot } from './drop-browser.mjs'
import { atField } from './drop-fixture.mjs'
import { crane } from './crane-fixture.mjs'
await review(
  'parachute/crane',
  async (page, out, errors) => {
    const { press, shot, loadFlight, walkToCrane, wait } = await pilot(page, out, errors)
    await loadFlight(atField())
    if (process.argv.includes('--walk')) await walkToCrane()
    else {
      await press('e')
      await page.evaluate(() => lounge.walk.go('Freight hatch'))
    }
    await shot('console')
    const { raise, travel, operate } = crane(page)
    const status = async () =>
      console.log(
        await page.evaluate(() => {
          const { trip: r, handling: h } = lounge.passage
          return [
            h?.stage,
            h?.reason,
            h?.door,
            r.station.status,
            h?.item?.id,
            r.freight.map((f) => f.location),
            lounge.walk.x,
            lounge.walk.y,
          ]
        }),
      )
    const go = async () => {
      await press('e')
      await status()
      await wait('idle')
      await page.waitForFunction(() => {
        const { passage, ship } = lounge
        const h = passage.handling
        return (
          h.door === 1 &&
          !h.attached &&
          ship.children.some((part) => part.userData.accessPart === 'S04 safety rail')
        )
      })
      assert.ok(await page.locator('[data-pad=S04].source').isVisible())
      await shot('start')
      await raise()
      await shot('carrying')
      await travel('S04')
      await shot('above')
      await page.keyboard.down('e')
      await page.waitForTimeout(1450)
      await shot('lowering')
      await wait('staged')
      // Another keydown without a keyup is a repeat, even after this long stroke.
      await page.keyboard.down('e')
      await page.keyboard.up('e')
      await status()
      await shot('below')
      assert.ok(await page.evaluate(() => lounge.passage.handling.stage === 'staged'))
      await press('p')
      const stamp = await page.evaluate(() => lounge.passage.trip.steps)
      await press('e')
      await page.waitForTimeout(200)
      assert.equal(await page.evaluate(() => lounge.passage.trip.steps), stamp)
      await press('p')
    }
    await go()
    await page.waitForFunction(() => lounge.passage.trip.station.parked, null, { timeout: 26000 })
    await operate()
    await page.waitForTimeout(70)
    await shot('released')
    assert.ok(
      await page.evaluate(() => {
        const { ship, passage } = lounge
        return (
          ship.getObjectByName('S04_gate').rotation.z > 1 &&
          ship.parent.getObjectByName('Airdrop ' + passage.trip.freight[0].id)?.position.y < -26.41
        )
      }),
    )
    await wait('idle')
    await status()
    await shot('result')
    await travel('S05')
    await raise()
    await travel('S04')
    await operate()
    await wait('staged')
    await shot('second')
    await press('r')
    await wait('raised')
    await press('Escape')
    await page.waitForFunction(() => !lounge.passage.handling)
    await shot('back')
    assert.deepEqual(await page.evaluate(() => lounge.passage.trip.freight.map((f) => f.location)), [
      'delivered',
      'secured',
      'secured',
    ])
    await press('h')
    assert.ok(await page.evaluate(() => lounge.passage.trip.helm))
  },
  { viewport: { width: 1440, height: 900 } },
)
