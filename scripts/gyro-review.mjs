import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
const touch = process.argv.includes('--touch')
await review(
  touch ? 'gyro-touch' : 'gyro',
  async (page, out, errors) => {
    const { press, click, action, use, advance, shot, depart, stop } = await captain(
      page,
      out,
      errors,
      touch,
    )
    if (touch) await click('#sound')
    const part = () => page.evaluate(() => lounge.passage.trip.gyropilot)
    const wait = (stage) => page.waitForFunction((s) => lounge.passage.trip.gyropilot.state === s, stage)
    const bridge = () => (touch ? click('#to-helm') : press('h'))
    const visit = () => (touch ? click('#find-fuse') : press('i'))
    await depart('fuse')
    await advance(128)
    await press('e')
    await click('[data-mode=interior]')
    await stop('Lounge')
    await page.evaluate(() => {
      // Count the service bell's unique first partial on the actual Web
      // Audio graph. The rest of the ship keeps sounding independently.
      lounge.serviceStrikes = 0
      const set = AudioParam.prototype.setValueAtTime
      AudioParam.prototype.setValueAtTime = function (f, t) {
        if (f === 1149) lounge.serviceStrikes++
        return set.call(this, f, t)
      }
    })
    const before = await page.evaluate(() => [
      lounge.passage.trip.ship.t,
      lounge.lighting.circuits.tripped,
    ])
    assert.equal((await part()).state, 'healthy')
    await advance(37)
    await wait('blown')
    if (touch) assert.equal(await page.evaluate(() => lounge.ambience.muted), true)
    await shot('warning')
    const strikes = () => page.evaluate(() => lounge.serviceStrikes)
    assert.equal(await strikes(), touch ? 0 : 6)
    await advance(16)
    assert.equal(await strikes(), touch ? 0 : 12)
    assert.ok(await page.locator('#gyro-alert').isVisible())
    if (touch) await click('#silence-fuse')
    else await press('n')
    assert.equal((await part()).acknowledged, true)
    await bridge()
    await press('c')
    await shot('repeater')
    assert.match(await page.locator('#orders').textContent(), /offline/)
    await visit()
    await shot('blown')
    assert.equal((await part()).state, 'blown')
    const yaw = (angle) => page.evaluate((a) => (lounge.walk.yaw = a), angle)
    if (!touch) {
      await yaw(0.27)
      await use()
      await shot('live')
      assert.match(await page.locator('#orders').textContent(), /Live contacts/)
      await yaw(0)
    }
    await use()
    await wait('isolated')
    await shot('open')
    await bridge()
    // Allow the balanced machinery load to drift with the holds released.
    await advance(30)
    await visit()
    assert.equal((await part()).state, 'isolated')
    await use()
    await page.waitForTimeout(930)
    await shot('spare')
    await wait('replaced')
    assert.equal((await part()).used, 1)
    await shot('ready')
    await use()
    await wait('powered')
    await shot('powered')
    assert.equal((await part()).spares, 0)
    assert.ok(await page.locator('#gyro-alert').isHidden())
    const after = await page.evaluate(() => [
      lounge.passage.trip.ship.t,
      lounge.lighting.circuits.tripped,
      lounge.passage.trip.ship.holdHeading,
    ])
    assert.equal(before[1], after[1])
    assert.ok(Math.abs(after[0] - before[0]) > 100)
    assert.equal(after[2], false)
    if (!touch) {
      await yaw(Math.PI)
      await page.evaluate(() => (lounge.walk.y = 0.01))
      await shot('opposite')
      await yaw(-Math.PI / 2)
      await page.keyboard.down('w')
      await page.waitForFunction(() => lounge.walk.x < 51.8)
      await page.keyboard.up('w')
      await page.evaluate(() =>
        Object.assign(lounge.walk, { x: 52, y: -0.88, pitch: -0.27, yaw: Math.PI }),
      )
      await shot('forward-light')
      const beforeSwitch = await page.evaluate(() => lounge.lighting.circuits.level('forward'))
      await use()
      assert.notEqual(await page.evaluate(() => lounge.lighting.circuits.level('forward')), beforeSwitch)
      await use()
      await yaw(Math.PI / 2)
      await page.keyboard.down('w')
      await page.waitForFunction(() => lounge.walk.x > 58.1)
      await page.keyboard.up('w')
    }
    await bridge()
    await press('c')
    await press('j')
    await advance(19)
    assert.deepEqual(
      await page.evaluate(() => [
        lounge.passage.trip.ship.holdHeading,
        lounge.passage.trip.ship.holdAltitude,
      ]),
      [true, true],
    )
    await shot('reengaged')
    assert.equal(await strikes(), touch ? 0 : 12)
    await click('#halt')
    await action('viewer')
    await action('discard')
    assert.equal(
      await page.evaluate(() => lounge.walk.nav.furniture.some((f) => f.name === 'Gyropilot')),
      false,
    )
  },
  touch ? { hasTouch: true, viewport: { width: 844, height: 390 } } : {},
)
