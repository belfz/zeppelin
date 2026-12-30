import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import { aglReading, altitudeASL } from '../src/passage/readings.js'
import { storageKey } from '../src/passage/storage.js'

const touch = process.argv.includes('--touch')
const viewport = touch ? { width: 390, height: 844 } : { width: 1440, height: 900 }
await review(
  touch ? 'helm-touch' : 'helm',
  async (page, out, errors) => {
    const { click, press, shot, action, advance, closer, stop } = await captain(page, out, errors, touch)
    const flip = () => click('[data-order=camera]')
    let positions
    async function altimeter() {
      // Read the live fix and the HUD in one frame, including on a moving approach.
      const dial = await page.evaluate(() => {
        const r = lounge.passage.trip
        const field = (name) => document.querySelector('[data-value=' + name + ']')
        const agl = field('agl')
        const asl = field('altitude')
        return {
          readings: [agl.textContent, asl.textContent, field('holdAltitude').textContent],
          height: r.heightAGL,
          ship: r.ship,
          sizes: [agl, asl].map((node) => parseFloat(getComputedStyle(node).fontSize)),
          positions: [agl, asl].map((node) => {
            const { right, top } = node.getBoundingClientRect()
            return [right, top]
          }),
        }
      })
      const { ship } = dial
      assert.deepEqual(dial.readings, [
        aglReading(dial.height),
        String(Math.round(ship.altitude)),
        ship.holdAltitude ? 'Hold ' + altitudeASL(ship.setAltitude) : 'Hold ASL',
      ])
      assert.ok(dial.sizes[0] > dial.sizes[1] && dial.positions[0][1] < dial.positions[1][1])
      positions ??= dial.positions
      assert.deepEqual(dial.positions, positions)
      return dial.readings
    }
    async function check(inside) {
      await page.waitForFunction(
        (inside) =>
          lounge.passage.trip?.helm &&
          lounge.walk.active === inside &&
          lounge.controls.enabled === !inside &&
          document.querySelector('[data-order=camera] span').textContent ===
            (inside ? 'Exterior' : 'Bridge'),
        inside,
      )
      assert.ok(await page.locator('#quadrant').isVisible())
      assert.ok(await page.locator('#to-helm').isHidden())
      assert.ok(await page.locator('#joystick').isHidden())
      if (inside)
        assert.ok(
          await page.evaluate(
            () => lounge.walk.onBridge && lounge.walk.x === 42.12 && !lounge.walk.climb,
          ),
        )
      return altimeter()
    }
    async function importStage(name) {
      const active = await page.evaluate(() => !!lounge.passage.trip)
      await action('files')
      await page.setInputFiles('#trip-import', 'docs/passage/bookmarks/' + name + '.json')
      if (active) await action('open-record')
      await check(true)
    }
    await press('1')
    await click('#sail')
    await importStage('03-final')
    await flip()
    await check(false)
    const pilot = () =>
      page.evaluate(() => {
        const { trip: r } = lounge.passage
        return [
          r.job.id,
          r.ship.setAltitude,
          r.ship.setHeading,
          r.ship.holdHeading,
          r.ship.holdAltitude,
          r.openDeckSeconds,
        ]
      })
    const before = await pilot()
    for (let i = 0; i < 2; ++i) {
      await flip()
      await check(true)
      await flip()
      await check(false)
    }
    assert.deepEqual(await pilot(), before)
    await click('#halt')
    await action('files')
    await action('write')
    const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), storageKey('voyage'))
    assert.ok(saved.state.helm)
    assert.equal(saved.cabin.camera, 'exterior')
    await action('close')
    await action('close')
    await click('[data-order=leave]')
    assert.ok(
      await page.evaluate(() => lounge.walk.active && lounge.walk.onBridge && !lounge.passage.trip.helm),
    )
    await stop('Lounge')
    await press('1')
    await press('3')
    assert.ok(await page.evaluate(() => lounge.walk.active && !lounge.passage.trip.helm))
    await click('#halt')
    await action('files')
    await action('read-voyage')
    await action('open-record')
    await check(false)
    assert.deepEqual(await pilot(), before)
    await shot('approach')
    // Reverse a fast pass by loading the same voyage. Neither switching
    // views nor passing the mast at 108 km/h can take a line.
    await closer(46)
    await press('l')
    assert.equal(await page.evaluate(() => lounge.passage.trip.phase), 'cruise')
    assert.equal(await page.evaluate(() => lounge.passage.trip.receipts.length), 0)
    await click('#halt')
    await action('files')
    await action('read-voyage')
    await action('open-record')
    await check(false)
    await closer(900)
    await advance(5.1, { lift: -1 })
    await closer(400)
    await click('[data-landing=slow]')
    await closer(58)
    const level = await altimeter()
    assert.deepEqual(level.slice(0, 2), ['24.6', '857'])
    assert.equal(await page.textContent('.deviations > div:nth-child(4) b'), '0 m')
    await shot('line')
    await click('#halt')
    await advance(2)
    await action('close')
    await flip()
    assert.deepEqual(await check(true), level)
    await page.mouse.move(0, 0)
    await shot('line-bridge')
    await flip()
    await check(false)
    await click('[data-landing=line]')
    await page.waitForSelector('#quadrant', { state: 'hidden' })
    await advance(21)
    await page.waitForSelector('.invoice')
    assert.equal(await page.evaluate(() => lounge.passage.trip.receipts.length), 1)
    await action('close')
    await press('p')
    await importStage('06-crosswind')
    await flip()
    await check(false)
    await shot('crosswind')
    await click('[data-order=altitude]')
    await page.waitForSelector('[data-landing=pattern]')
    assert.match(await page.textContent('[data-landing=pattern]'), /^Hold 465 m ASL/)
    await click('[data-landing=pattern]')
    await page.waitForSelector('[data-order=altitude][aria-pressed=true]')
    assert.equal(await page.textContent('[data-value=holdAltitude]'), 'Hold 465 m ASL')
    await click('[data-order=plot]')
    await flip()
    await check(true)
    await stop('Dining room')
    assert.equal(await page.evaluate(() => lounge.passage.trip.helm), false)
    assert.deepEqual(errors, [])
    console.log(
      'Helm, manual final, fast refusal, save, return crossing and deliberate stand-down passed.',
    )
  },
  { viewport, hasTouch: touch },
)
