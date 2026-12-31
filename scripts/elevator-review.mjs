import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import { pilots, canStand } from '../src/walk.js'
import { clearApron, fieldName } from '../src/passage/apron.js'

const nav = JSON.parse(readFileSync('public/deck.json'))
const tag = process.argv.includes('--before') ? 'before' : 'after'

await review(
  'helm-234/' + tag,
  async (page, out, errors) => {
    const { begin, press, use, stop, action } = await captain(page, out, errors)
    await begin('quiet', 'apron', 'falkenau')
    await page.evaluate(() => {
      lounge.passage.trip.pause(true)
      lounge.lighting.update({ automatic: true })
      lounge.walk.releaseMouse()
    })
    async function pose(x, y, yaw, pitch, apron = false) {
      assert.ok(apron ? clearApron(x, y) : canStand(nav, x, y, true))
      await page.evaluate(
        (p) => {
          Object.assign(lounge.walk, p, { bob: 0 })
        },
        { x, y, yaw, pitch },
      )
    }
    const pair = async (label) => {
      const curtain = await page.addStyleTag({
        content: 'body > :not(canvas){display:none!important}',
      })
      for (const [light, h, m] of [
        ['day', 8, 15],
        ['night', 23, 40],
      ]) {
        await page.evaluate(
          ([h, m]) => {
            lounge.passage.trip.clock.setTime(Date.UTC(1936, 5, 1, h, m))
          },
          [h, m],
        )
        await page.waitForTimeout(740)
        await page.screenshot({ path: out + '/' + label + '-' + light + '.jpg', quality: 96 })
        console.log(
          label,
          light,
          await page.evaluate(() => [...lounge.camera.position].map((n) => n.toFixed(2))),
        )
        assert.deepEqual(errors, [])
      }
      await curtain.evaluate((el) => el.remove())
    }
    await stop(pilots)
    await pose(43.43, 0.47, -2.54, -0.62)
    await pair('inside')
    await pose(41.47, 0.19, 2.48, -0.84)
    await pair('foot')
    await stop(fieldName)
    await pose(42.4, -5.7, 0, 0.54, true)
    await pair('apron')
    await press('1')
    await page.evaluate(() => {
      const { camera, controls } = lounge
      controls.target.set(-81.15, -20.1, 0)
      camera.position.set(-89.5, -23.2, 27.1)
      controls.update()
    })
    await pair('orbit')
    await press('3')
    await stop(pilots)
    await page.evaluate(() => lounge.passage.trip.pause(false))
    for (const [key, x, direction] of [
      ['w', 41.39, -1],
      ['s', 43.45, 1],
    ]) {
      await page.keyboard.down(key)
      await page.waitForFunction(([x, sign]) => sign * (lounge.walk.x - x) > 0, [x, direction])
      await page.keyboard.up(key)
    }
    await use()
    await page.waitForFunction(() => lounge.passage.trip.helm)
    await use()
    await page.waitForFunction(() => !lounge.passage.trip.helm && lounge.walk.onBridge)

    // At altitude the wheel and the three needles must respond about their
    // own exported pivots. Run the normal input and flight code.
    await press('p')
    await action('files')
    await page.setInputFiles('#trip-import', 'docs/passage/bookmarks/02-silver-pass.json')
    await action('open-record')
    await page.waitForFunction(() => lounge.passage.trip.phase === 'cruise')
    await press('h')
    await page.waitForFunction(() => lounge.passage.trip.helm)
    const gauges = () =>
      page.evaluate(() =>
        ['elevator_wheel', 'altitude_needle', 'climb_needle', 'pitch_needle'].map((name) => {
          const mesh = lounge.ship.getObjectByName('Helm_' + name)
          return { name, centre: mesh.position.toArray(), rotation: mesh.quaternion.toArray() }
        }),
      )
    const start = await gauges()
    await page.keyboard.down('ArrowUp')
    await page.waitForFunction(() => lounge.passage.trip.ship.climb > 2.5)
    const raised = await gauges()
    await page.keyboard.up('ArrowUp')
    for (const [i, { name, centre, rotation }] of start.entries()) {
      assert.deepEqual(raised[i].centre, centre, name + ' shifted off its pivot')
      assert.notDeepEqual(raised[i].rotation, rotation, name + ' did not respond')
    }
  },
  { viewport: { width: 1440, height: 900 } },
)
