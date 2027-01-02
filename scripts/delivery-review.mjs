import { freightOffice } from './mission-fixture.mjs'
import { climb } from './departure-fixture.mjs'
import { crane } from './crane-fixture.mjs'
import { unloadAtMast } from './receiving-fixture.mjs'
import assert from 'node:assert/strict'
import { review } from './review.mjs'

await review('delivery', async (page, out, errors) => {
  page.on('pageerror', (e) => console.log(e.stack))
  page.on('console', (e) => {
    if (e.type() === 'error') console.log(e.text().slice(-800))
  })
  await page.evaluate(() =>
    [...document.querySelectorAll('style')]
      .find((el) => el.textContent.includes('body > :not(canvas)'))
      .remove(),
  )
  const shot = async (label) => {
    await page.waitForTimeout(380)
    await page.screenshot({ path: out + '/' + label + '.jpg', quality: 92 })
    console.log(label)
  }
  const action = (name) => page.click('[data-action=' + name + ']', { timeout: 4500 })
  const press = (key) => page.keyboard.press(key)
  const orbit = ([x, y, z], target = [0, 0, 0]) =>
    page.evaluate(
      ({ x, y, z, target }) => {
        const { controls, camera } = lounge
        controls.target.fromArray(target)
        camera.position.set(x, y, z)
        controls.update()
      },
      { x, y, z, target },
    )
  const advance = (seconds) =>
    page.evaluate((s) => {
      const r = lounge.passage.trip
      r.advance(s, (dt, v) => r.step(dt, v, {}))
      r.clock.disconnect()
    }, seconds)
  const asset = async (loaded) => {
    const status = await page.evaluate(() => [
      lounge.ship.children.some((n) => n.userData.consignment === 'P01-A'),
      lounge.walk.nav.furniture.some((i) => i.consignment === 'P01-A'),
    ])
    assert.deepEqual(status, [loaded, loaded])
  }
  await press('1')
  await page.click('#sail')
  await freightOffice(page, action)
  await shot('offer')
  await asset(false)
  await action('close')
  await shot('jetty')
  await orbit([-181, 9, 38], [-125, -6, 0])
  await shot('pin')
  await press('m')
  await action('accept')
  await press('e')
  await crane(page).lift()
  await press('h')
  await shot('moored')
  await asset(true)
  assert.equal(await page.evaluate(() => lounge.passage.trip.job.manifest.length), 1)
  await press('k')
  await shot('ready')
  await press('k')
  await shot('cast')
  await advance(2)
  await shot('yards')
  await advance(3)
  await shot('turning')
  await advance(2)
  await shot('aft')
  await climb(page)
  await page.waitForFunction(() => lounge.passage.trip.phase === 'cruise', null, { timeout: 5000 })
  await shot('clear')
  const closer = async (target) =>
    page.evaluate((range) => {
      const r = lounge.passage.trip
      for (let i = 0; i < 6000 && r.approach.along > range; i++)
        r.advance(0.1, (dt, v) => r.step(dt, v, {}))
      r.clock.disconnect()
      if (r.approach.along > range) throw Error('Approach stalled')
    }, target)
  await press('h')
  await closer(28000)
  await shot('arrival-radio')
  await press('g')
  await closer(700)
  await shot('alignment')
  await closer(396)
  await press('z')
  await page.keyboard.down('ArrowDown')
  await page.waitForFunction(() => lounge.passage.trip.approach.vertical < 3)
  await page.keyboard.up('ArrowDown')
  await shot('final')
  await closer(57)
  await shot('line')
  await press('l')
  await shot('hawser')
  await page.waitForTimeout(3150)
  await shot('winch')
  await press('p')
  assert.equal(await page.locator('[data-action=practice],[data-action=abandon]').count(), 0)
  await action('files')
  assert.match(await page.textContent('#logbook'), /mast winch/)
  assert.equal(await page.locator('[data-action=write]').count(), 0)
  await action('close')
  await press('p')
  await page.waitForFunction(
    () => lounge.passage.trip.phase === 'secured' || lounge.passage.trip.port === 'valdora',
    null,
    { timeout: 21000 },
  )
  await shot('val-dora')
  await unloadAtMast(page, { advance })
  await page.waitForSelector('[data-action=dispatch]')
  await page.waitForTimeout(620)
  await shot('paid')
  await asset(false)
  await action('close')
  await press('p')
  assert.equal(await page.locator('[data-action=practice]').count(), 0)
  await action('dispatch')
  await shot('return')
  await action('receipt')
  const paid = await page.evaluate(() => lounge.passage.trip.receipts.at(-1))
  assert.equal(paid.agreed, 480)
  assert.equal(await page.evaluate(() => lounge.passage.trip.balance), 480 - paid.bunker)
  await action('dispatch')
  await action('accept')
  await asset(false)
  assert.equal(await page.evaluate(() => lounge.passage.trip.job.id), 'AL-0002')
  await press('p')
  await action('viewer')
  await action('discard')
  await asset(true)
  assert.equal(errors.length, 0)
})
