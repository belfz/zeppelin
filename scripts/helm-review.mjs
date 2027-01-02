import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import { unloadAtMast } from './receiving-fixture.mjs'
import { aglReading, airKmh, altitudeASL, degrees, side } from '../src/passage/readings.js'
import { storageKey } from '../src/passage/storage.js'

const touch = process.argv.includes('--touch')
const viewport = touch ? { width: 390, height: 844 } : { width: 1440, height: 900 }
await review(
  touch ? 'helm-touch' : 'helm',
  async (page, out, errors) => {
    const { click, press, shot, action, advance, closer, stop } = await captain(page, out, errors, touch)
    const flip = () => click('[data-order=camera]')
    let positions
    async function instruments() {
      // Read the live fix and the HUD in one frame, including on a moving approach.
      const dial = await page.evaluate(() => {
        const r = lounge.passage.trip
        const field = (name) => document.querySelector('[data-value=' + name + ']')
        const bar = document.querySelector('#quadrant .bridge-line')
        const { cross, past, ground } = r.fix
        const agl = field('agl')
        const asl = field('altitude')
        return {
          offset: field('offset').textContent,
          cross,
          past,
          ground,
          fuel: r.fuel,
          instruments: ['order', 'airspeed', 'track'].map((name) => field(name).textContent),
          controls: [...bar.children]
            .filter((el) => el.offsetWidth)
            .map((el) => el.dataset.order || el.dataset.value),
          fits: bar.scrollWidth <= bar.clientWidth,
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
      const { ship, cross, past, ground, fuel } = dial
      assert.ok(dial.fits)
      assert.deepEqual(dial.controls, ['camera', 'offset', ...(fuel == null ? [] : ['tank']), 'leave'])
      assert.deepEqual(dial.instruments, [
        airKmh(ship.order) + ' km/h',
        airKmh(ship.airspeed),
        degrees(ground.track),
      ])
      const label = Math.abs(cross) < 1 ? 'On track' : 'Offset: ' + side(cross)
      assert.equal(dial.offset, past ? 'Past mast' : label)
      assert.deepEqual(dial.readings, [
        aglReading(dial.height),
        String(Math.round(ship.altitude)),
        ship.holdAltitude ? 'Hold ' + altitudeASL(ship.setAltitude) : 'Hold ASL',
      ])
      assert.ok(dial.sizes[0] > dial.sizes[1] && dial.positions[0][1] < dial.positions[1][1])
      positions ??= dial.positions
      assert.deepEqual(dial.positions, positions)
      return dial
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
            () => lounge.walk.onBridge && lounge.walk.x === 41.37 && !lounge.walk.climb,
          ),
        )
      return (await instruments()).readings
    }
    async function importStage(name) {
      const active = await page.evaluate(() => !!lounge.passage.trip)
      await action('files')
      await page.setInputFiles('#trip-import', 'docs/passage/bookmarks/' + name + '.json')
      if (active) await action('open-record')
      await check(true)
    }
    async function checkOrbit() {
      const read = () =>
        page.evaluate(() => {
          const { camera, controls } = lounge
          return [...camera.position, ...controls.target, controls.getDistance()]
        })
      const matches = (a, b) => assert.ok(a.every((v, i) => Math.abs(v - b[i]) < 1e-6))
      const home = await read()
      assert.deepEqual(home.slice(3, 6), [0, 0, 0])
      assert.ok(home[0] > 125 && home[1] > 0, 'First helm view starts above the stern')
      // Frame the bow broadside. The scenery should move during a turn on
      // the bridge, but the orbit and its pivot should stay with the hull.
      await page.evaluate(() => {
        const { camera, controls } = lounge
        controls.target.set(-71, -3, 0)
        camera.position.set(-96, 27, 154)
        controls.update()
      })
      const bow = await read()
      await shot('bow-before')
      await flip()
      await check(true)
      const start = (await instruments()).ship
      await advance(6, { steer: 1 })
      const end = (await instruments()).ship
      assert.ok(end.heading > start.heading + 10 && end.s > start.s + 100)
      await press('1')
      await check(false)
      await shot('bow-return')
      matches(await read(), bow)
      await click('#reset')
      matches(await read(), home)
      await press('3')
      await flip()
      await check(false)
      matches(await read(), home)
    }
    async function checkHeldAxes() {
      // Wait for rudder and elevator response, including their normal decay
      // after release. Heading and altitude alone would also change coasting.
      const response = (steer, lift) =>
        page.waitForFunction(
          ([steer, lift]) => {
            const { turn, climb } = lounge.passage.trip.ship
            const matches = (v, sign) => (sign ? v * sign > 3 : Math.abs(v) < 0.4)
            return matches(turn, steer) && matches(climb, lift)
          },
          [steer, lift],
        )
      for (const [rudder, elevator, sign] of [
        ['d', 'ArrowUp', 1],
        ['ArrowLeft', 'ArrowDown', -1],
      ]) {
        await page.keyboard.down(rudder)
        await page.keyboard.down(elevator)
        await press('1')
        await flip()
        await flip()
        await response(sign, sign)
        await page.keyboard.up(rudder)
        await response(0, sign)
        await page.keyboard.up(elevator)
        await response(0, 0)
        await press('3')
      }
      // Releasing one of two opposed inputs leaves the other one active.
      await page.keyboard.down('a')
      await flip()
      await response(-1, 0)
      await page.keyboard.down('ArrowRight')
      await press('3')
      await page.keyboard.up('a')
      await response(1, 0)
      await page.keyboard.up('ArrowRight')
      await response(0, 0)
    }
    async function checkInterruptedOrder() {
      const state = () =>
        page.evaluate(() => {
          const { passage, walk } = lounge
          return {
            order: passage.trip.ship.order,
            position: [walk.x, walk.y],
            walking: walk.keys.has('KeyS'),
          }
        })
      async function idle() {
        // An OS repeat while the key is still down must not restart it.
        await page.keyboard.down('s')
        const stopped = await state()
        assert.equal(stopped.walking, false)
        const t = await page.evaluate(() => lounge.passage.trip.realSeconds)
        await page.waitForFunction((t) => lounge.passage.trip.realSeconds > t + 0.3, t)
        assert.deepEqual(await state(), stopped)
      }
      for (const interrupt of ['pause', 'blur', 'leave']) {
        await press('v')
        await page.keyboard.down('s')
        await page.waitForFunction(() => lounge.passage.trip.ship.order < 29)
        if (interrupt === 'pause') {
          await press('p')
          await page.waitForSelector('#logbook[open]')
          await press('p')
        } else if (interrupt === 'blur') {
          await page.evaluate(() => window.dispatchEvent(new Event('blur')))
        } else {
          await press('1')
          await press('e')
          await page.waitForSelector('#to-helm')
          await idle()
          await press('h')
        }
        await idle()
        await page.keyboard.up('s')
      }
    }
    assert.equal(await page.locator('#quadrant [data-value=velocity]').count(), 0)
    await press('1')
    if (!touch) {
      // Fly parallel to the route from the left in calm air. On the second
      // flight let the wind carry us right through a camera change.
      for (const weather of ['calm', 'crosswind']) {
        await click('#sail')
        await page.selectOption('#practice-wind', weather)
        await action('start')
        await check(true)
        if (weather === 'calm') {
          assert.equal((await instruments()).offset, 'On track')
          // Keep the two turns in one browser frame so stalls between
          // commands cannot change how far we fly to the left.
          await page.evaluate(() => {
            const r = lounge.passage.trip
            for (const steer of [-1, 1]) r.advance(5.8, (dt, v) => r.step(dt, v, { steer }))
          })
          await advance(4)
          assert.equal((await instruments()).offset, 'Offset: 1.6 km left')
        } else await advance(6)
        await shot('practice-' + weather)
        const inside = await instruments()
        await flip()
        await check(false)
        if (weather === 'crosswind') {
          await advance(28)
          const outside = await instruments()
          assert.match(outside.offset, /^Offset: .* km right$/)
          assert.ok(outside.cross > inside.cross && outside.ground.speed > outside.ship.airspeed)
        }
        await page.mouse.move(0, 0)
        await shot('orbit-' + weather)
        if (weather === 'calm') await checkOrbit()
        await flip()
        await check(true)
        if (weather === 'crosswind') {
          await checkHeldAxes()
          await checkInterruptedOrder()
          await check(true)
          console.log('Held axes, separate releases, pause, blur and walking at the helm passed.')
        }
        await press('p')
        await action('viewer')
      }
    }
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
    await advance(6)
    assert.equal((await instruments()).offset, 'Past mast')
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
    const level = (await instruments()).readings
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
    await unloadAtMast(page, { touch, advance })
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
