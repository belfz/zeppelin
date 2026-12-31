import { climb } from './departure-fixture.mjs'
import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import { storageKey } from '../src/passage/storage.js'
import { apron, fieldName, rampName } from '../src/passage/apron.js'

const touch = process.argv.includes('--touch')
const north = process.argv.includes('--north')
const from = north ? 'falkenau' : process.argv.includes('--return') ? 'valdora' : 'seeburg'
const to = from === 'seeburg' ? 'valdora' : 'seeburg'
const lap = process.argv.includes('--lap')
const viewport = touch ? { width: 390, height: 844 } : { width: 1440, height: 900 }

await review(
  touch ? 'apron-touch' : 'apron',
  async (page, out, errors) => {
    const { begin, press, shot, action, stop, click, use, advance, receive, lift, load } = await captain(
      page,
      out,
      errors,
      touch,
    )
    const pause = () => (touch ? click('#halt') : press('Escape'))
    const cdp = touch && (await page.context().newCDPSession(page))
    const state = () =>
      page.evaluate(() => {
        const { x, y, yaw, pitch, level, onBridge } = lounge.walk
        return { x, y, yaw, pitch, level, onBridge }
      })
    const at = async (level, port) => {
      await page.waitForFunction(
        ([level, port]) =>
          lounge.walk.active &&
          lounge.walk.level === level &&
          lounge.passage.trip?.port === port &&
          !lounge.passage.trip.helm,
        [level, port],
      )
      assert.equal(await page.locator('#joystick').isVisible(), touch)
      assert.ok(await page.locator('#ladder').isHidden())
    }
    // Hold actual movement controls. The optional lap also renders every step
    // around the mast and along both sides of the hull at normal walk speed.
    async function travel(axis, to) {
      const pos = await state()
      const initial = pos[axis]
      const sign = Math.sign(to - initial)
      const aim = Math.cos(pos.yaw) < 0 ? -sign : sign
      const key = axis === 'x' ? (aim > 0 ? 'd' : 'a') : aim > 0 ? 'w' : 's'
      const run = !touch && Math.abs(initial - to) > 4
      if (touch) {
        const b = await page.locator('#joystick').boundingBox()
        const point = {
          x: b.x + b.width / 2 + (axis === 'x' ? 36 * aim : 0),
          y: b.y + b.height / 2 - (axis === 'y' ? 36 * aim : 0),
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
      } else {
        if (run) await page.keyboard.down('Shift')
        await page.keyboard.down(key)
      }
      try {
        await page.waitForFunction(
          ({ axis, to, sign }) => (to - lounge.walk[axis]) * sign <= 0.035,
          { axis, to, sign },
          { timeout: 4200 + Math.abs(initial - to) * (run ? 290 : 570) },
        )
      } finally {
        if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        else {
          await page.keyboard.up(key)
          if (run) await page.keyboard.up('Shift')
        }
      }
      const actual = (await state())[axis]
      assert.ok(Math.abs(actual - to) < 0.31, axis + ' stopped at ' + actual + ' on route to ' + to)
    }
    async function circle(port) {
      const picture = async (side, yaw) => {
        await page.evaluate((yaw) => {
          Object.assign(lounge.walk, { yaw, pitch: 0.32 })
        }, yaw)
        await shot(port + '-' + side)
        await page.evaluate(() => {
          Object.assign(lounge.walk, { yaw: 0, pitch: 0 })
        })
      }
      await travel('x', -27)
      await travel('y', 42)
      await picture('nose', 2.08)
      await travel('x', 265)
      await travel('y', -42)
      await picture('stern', -0.91)
      await travel('x', 93)
      assert.equal((await state()).level, 'apron')
    }
    async function aboard() {
      await travel('y', -14.4)
      assert.equal((await state()).level, 'stage')
      await travel('y', -5)
      assert.equal((await state()).level, 'boarding')
      await travel('y', -0.3)
      assert.equal((await state()).level, 'landing')
      await travel('x', 91.05)
      await travel('y', -6.8)
      assert.equal((await state()).level, null)
    }
    async function walkOut(port) {
      await stop('Saloon stairs')
      await travel('y', -0.3)
      await travel('x', 93)
      await travel('y', -10.74)
      assert.equal((await state()).level, 'stage')
      await travel('y', -23.48)
      await at('apron', port)
      if (lap) await circle(port)
    }
    async function gear(port, deployed) {
      // The shore gear is a separate kit from the fold-out flight of steps.
      await page.waitForFunction(
        ([port, deployed]) => {
          const field = lounge.ship.parent.getObjectByName(port + ' · mast and customs apron')
          const apron = field?.getObjectByName('Passenger ramp and wheel guards')
          return field?.visible && apron?.visible === deployed && lounge.walk.nav.access.field === deployed
        },
        [port, deployed],
      )
    }
    async function descend(port) {
      await gear(port, true)
      await at('boarding', port)
      const pos = await state()
      assert.equal(pos.x, 93)
      assert.ok(pos.y < -1.6 && pos.y > -8.8 && pos.pitch < 0 && Math.cos(pos.yaw) < -0.999)
      await advance(6)
      await shot(port + '-stairs')
      await travel('y', -11)
      await at('stage', port)
      await travel('y', -17)
      await at('apron', port)
      await page.evaluate(() => Object.assign(lounge.walk, { yaw: 0, pitch: 0.1 }))
      await aboard()
    }
    try {
      await begin('quiet', 'apron', from)
      await descend(from)
      await stop(fieldName)
      await at('apron', from)
      await shot(from)
      const start = await state()
      await click('nav button[data-mode="exterior"]')
      await click('nav button[data-mode="interior"]')
      await at('apron', from)
      assert.deepEqual(await state(), start)
      // The mast lies forward of station 0, where a save used to be invalid.
      assert.ok((await state()).x < 0)
      await pause()
      await action('files')
      await action('write')
      const record = await page.evaluate(
        (k) => JSON.parse(localStorage.getItem(k)),
        storageKey('voyage'),
      )
      assert.deepEqual(record.cabin.walk, await state())
      await action('close')
      await action('close')
      await stop(rampName)
      await pause()
      await action('files')
      await action('read-voyage')
      await action('open-record')
      await at('apron', from)
      assert.deepEqual(await state(), record.cabin.walk)
      // The ground position travels with the active camera. Loading it
      // from inside a different room must restore both parts together.
      const orbit = touch ? 'exterior' : 'cutaway'
      const orbitButton = 'nav button[data-mode="' + orbit + '"]'
      await click(orbitButton)
      await pause()
      await action('files')
      await action('write')
      await action('close')
      await action('close')
      await click('nav button[data-mode="interior"]')
      await stop('Saloon stairs')
      await pause()
      await action('files')
      await action('read-voyage')
      await action('open-record')
      assert.equal(await page.getAttribute(orbitButton, 'aria-pressed'), 'true')
      await click('nav button[data-mode="interior"]')
      await at('apron', from)
      assert.deepEqual(await state(), start)
      await stop(rampName)
      await advance(3)
      await shot('boarding')
      if (!touch) {
        await page.keyboard.down('Shift')
        await page.keyboard.down('s')
        await page.waitForFunction((y) => lounge.walk.y < y + 0.5, apron.bounds[2])
        await page.waitForTimeout(280)
        await page.keyboard.up('s')
        await page.keyboard.up('Shift')
        assert.ok((await state()).y > apron.bounds[2])
        await stop(rampName)
      }
      await aboard()
      await click(touch ? '#route-card' : '#quay')
      await action('accept')
      await use()
      await lift()
      await load('close')
      await walkOut(from)
      await press('k')
      await page.locator('#orders').filter({ hasText: 'back aboard' }).waitFor()
      assert.ok(await page.evaluate(() => !lounge.passage.trip.sealed && lounge.walk.nav.access.field))
      await aboard()
      await click('#to-helm')
      await click('#quay')
      assert.ok(await page.evaluate(() => lounge.passage.trip.sealed && !lounge.walk.nav.access.field))
      await gear(from, false)
      await click('#location')
      assert.ok(await page.locator('#list button').getByText(fieldName, { exact: true }).isHidden())
      await click('#location')
      await click('#quay')
      if (north) {
        await gear(from, false)
        console.log('Verified the northern stair, shore kit, walking bounds, saved poses and casting off.')
        return
      }
      await climb(page)
      await receive()
      await action('apron')
      await descend(to)
      const { balance, receipts } = await page.evaluate(() => {
        const { balance, receipts } = lounge.passage.trip
        return { balance, receipts }
      })
      assert.equal(receipts.length, 1)
      assert.equal(balance, receipts[0].net)
      if (from === 'seeburg') assert.equal(balance, 342)
      await stop(fieldName)
      await shot(to)
      await walkOut(to)
      await aboard()
      await stop(fieldName)
      // Change the light only for the last two reference frames.
      for (const [name, hour] of [
        ['dusk', 19],
        ['night', 22],
      ]) {
        await page.evaluate((h) => {
          lounge.passage.trip.clock.utcMs = Date.UTC(1936, 5, 1, h)
        }, hour)
        await shot(name)
      }
      await stop(rampName)
      await shot('night-boarding')
      await click('#to-helm')
      assert.ok(await page.evaluate(() => lounge.walk.onBridge && lounge.passage.trip.helm))
      await pause()
      await action('viewer')
      assert.ok(await page.evaluate(() => !lounge.walk.nav.access.field))
      console.log(
        'Verified both aprons, pause, field save, ramp and stair returns, departure, payment and night lighting.',
      )
    } catch (error) {
      console.log(await state(), errors)
      await shot('problem')
      throw error
    } finally {
      if (cdp) await cdp.detach()
    }
  },
  { hasTouch: touch, viewport },
)
