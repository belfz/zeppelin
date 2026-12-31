import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { observerAt } from '../src/passage/route.js'
import { captain } from './captain-fixture.mjs'
import { review } from './review.mjs'

// A few fixed survey poses from a saved quiet flight. Keep real frame time
// disconnected and advance only the samples needed for the camera checks.
const town = [111060, -1070, 1610, 93]
const village = [109970, -540, 1620, 122]
const city = [150300, -117670, 1340, 10]
const empty = [173000, 38000, 3800, 90]
const start = Date.UTC(1937, 0, 1)
const label = 'New Year · village fireworks'
const clips = process.argv.includes('--clips')

await review(
  'fireworks',
  async (page, out, errors) => {
    const { press, shot, stop, advance, action } = await captain(page, out, errors)
    await page.evaluate(() => {
      const game = lounge.passage
      const frame = game.beforeFrame
      game.beforeFrame = (time) => {
        game.trip?.clock.disconnect()
        return frame(time)
      }
      return game.enter('load')
    })
    await page.setInputFiles('#trip-import', 'docs/scout/freight/02-free-flight.json')
    await page.waitForSelector('#quadrant')
    await page.evaluate(() => {
      const scale = document.querySelector('#render-scale')
      scale.value = 'native'
      scale.dispatchEvent(new Event('change'))
    })
    // Preserve the original saved fix and accounts for an actual load/save
    // round trip before placing the separate camera fixtures below.
    await press('1')
    await page.evaluate(
      (midnight) => lounge.passage.trip.clock.setCalendar(midnight + 60000),
      start,
    )
    async function live() {
      return page.evaluate(async (label) => {
        const { camera, controls, ship } = lounge
        controls.target.set(0, 0, 0)
        camera.position.set(157, 122, 128)
        controls.update()
        await new Promise(requestAnimationFrame)
        await new Promise(requestAnimationFrame)
        const lights = ship.parent.getObjectByName(label)
        const { origins, shells } = lights.material.uniforms
        return origins.value
          .slice(0, lights.geometry.instanceCount)
          .map((v, i) => [...v, ...shells.value[i]])
      }, label)
    }
    const saved = await live()
    assert.ok(saved.length)
    await press('5')
    await page.waitForSelector('#save-toast[data-state=saved]')
    await press('p')
    await action('files')
    await action('read-voyage')
    await action('open-record')
    await page.waitForSelector('body.at-wheel #quadrant')
    assert.deepEqual(await live(), saved)
    // Set midnight through the captain's actual T panel, not the fixture API.
    await press('t')
    await page.click('#logbook [data-action=date-time]')
    const dial = page.locator('#chronometer')
    await dial.locator('[name=year]').fill('1938')
    await dial.locator('[data-day="1"]').click()
    await dial.locator('[name=hour]').fill('00')
    await dial.locator('[name=minute]').fill('00')
    await dial.locator('[data-action=apply]').click()
    await press('t')
    assert.equal(await page.evaluate(() => lounge.passage.trip.clock.utcMs), Date.UTC(1938, 0, 1))
    assert.deepEqual(await live(), [])
    let seen = false
    for (let second = 1; second <= 10; second++) {
      await advance(1)
      const visible = await live()
      for (const origin of visible) assert.ok(origin[3] <= second + 0.001)
      if (visible.length) {
        seen = true
        break
      }
    }
    assert.ok(seen, 'setting midnight starts a fresh launch')
    await press('3')
    async function pose([s, t, altitude, heading], seconds, speed = 1, utc = start + 120000) {
      const fix = {
        s,
        t,
        altitude,
        heading,
        pitch: 0,
        roll: 0,
        setAltitude: altitude,
        setHeading: heading,
      }
      await page.evaluate(
        async ({ fix, observer, seconds, speed, utc }) => {
          const r = lounge.passage.trip
          Object.assign(r.ship, fix)
          r.setCompression(speed)
          r.steps = Math.round(seconds * 60)
          r.clock.setObserver(observer)
          r.clock.setCalendar(utc)
          await new Promise(requestAnimationFrame)
          await new Promise(requestAnimationFrame)
        },
        { fix, observer: observerAt(fix), seconds, speed, utc },
      )
    }
    async function inspect(name, expected = 'visible') {
      const stats = await page.evaluate((label) => {
        const { renderer, ship, camera } = lounge
        const scene = ship.parent
        const lights = scene.getObjectByName(label)
        if (!lights?.visible) return { count: 0, pixels: 0 }
        // Compare only the fireworks pass. No clock tick between renders.
        const gl = renderer.getContext()
        const w = gl.drawingBufferWidth,
          h = gl.drawingBufferHeight
        function draw(on) {
          lights.visible = on
          renderer.render(scene, camera)
          const buffer = new Uint8Array(4 * w * h)
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buffer)
          return buffer
        }
        const off = draw(false),
          on = draw(true)
        let pixels = 0
        for (let i = 0; i < off.length; i += 4)
          if (on[i] - off[i] + on[i + 1] - off[i + 1] + on[i + 2] - off[i + 2] > 45) pixels++
        return { count: lights.geometry.instanceCount, pixels }
      }, label)
      console.log(name, stats)
      if (expected === 'visible') assert.ok(stats.count && stats.pixels > 20, name)
      else if (expected === 'occluded') assert.ok(stats.count && !stats.pixels, name)
      else assert.deepEqual(stats, { count: 0, pixels: 0 })
      await shot(name)
    }
    await pose(town, 10.1, 1, start - 1000)
    await inspect('eve', 'empty')
    for (const speed of [1, 20]) {
      await pose(village, 21.95, speed)
      assert.equal(await page.evaluate(() => lounge.passage.trip.rate), speed)
      await inspect('village-' + speed)
      await pose(town, 10.1, speed)
      assert.equal(await page.evaluate(() => lounge.passage.trip.rate), speed)
      await inspect('town-' + speed)
      await pose(empty, 0.6, speed)
      assert.equal(await page.evaluate(() => lounge.passage.trip.rate), speed)
      await inspect('empty-' + speed, 'empty')
    }
    // Same launch, hidden first behind a bridge upright and then a ridge.
    // Both still intersect the frustum, only the depth buffer hides them.
    await pose(town, 9.4)
    await inspect('clear-pane')
    await pose([111060, -1070, 1610, 98.5], 9.4)
    await inspect('behind-upright', 'occluded')
    await pose([110200, 2860, 1272, 27], 10.1)
    await inspect('behind-ridge', 'occluded')
    await pose([110200, 2860, 1750, 27], 10.1)
    await inspect('above-ridge')
    await pose(city, 0.6)
    await inspect('city')
    await pose(town, 10.1, 1, Date.UTC(1937, 0, 2))
    await inspect('ordinary', 'empty')

    async function orbit() {
      await press('1')
      await page.evaluate(() => {
        const { camera, controls } = lounge
        controls.target.set(-36, 0, 0)
        camera.position.set(213, 42, 110)
        controls.update()
      })
    }
    // Optional 20 fps frames, from the main canvas at the same two fixes.
    async function clip(name) {
      const folder = out + '/' + name + '/'
      mkdirSync(folder, { recursive: true })
      await page.waitForTimeout(1000)
      for (let i = 0; i < 120; i++) {
        const url = await page.evaluate(
          () =>
            new Promise((resolve) => {
              lounge.endRender = () => {
                delete lounge.endRender
                resolve(lounge.renderer.domElement.toDataURL('image/jpeg', 0.965))
              }
              const trip = lounge.passage.trip
              trip.advance(0.05, (dt, v) => trip.step(dt, v, {}))
            }),
        )
        writeFileSync(
          folder + String(i).padStart(3, '0') + '.jpg',
          Buffer.from(url.split(',')[1], 'base64'),
        )
      }
      assert.deepEqual(errors, [])
    }
    if (clips) {
      await pose(town, 6.85, 1, start - 400)
      await clip('bridge')
    }
    await pose([109800, -1120, 1850, 90], 1)
    await orbit()
    await inspect('outside')
    if (clips) {
      await pose([109800, -1120, 1850, 90], 16.8, 1, start - 300)
      await clip('outside')
    }

    // The Lark looks down on the same square with its carrier several
    // kilometres away. The active surface, not the carrier, owns the origin.
    await press('3')
    await pose([101000, -1300, 2240, 90], 1)
    await press('e')
    await page.evaluate(() => lounge.walk.releaseMouse())
    await stop('Scout bay')
    await page.waitForSelector('#ladder:has-text("Launch the Lark")')
    await press('e')
    await page.waitForSelector('body.flying #sortie')
    await advance(11)
    await page.evaluate(([s, t, altitude]) => {
      const {
        flight: f,
        passage: { trip: r },
      } = lounge
      if (f.phase !== 'flying') throw Error('Expected free flight')
      const a = r.ship
      f.position
        .set(a.s - s, altitude - a.altitude, a.t - t)
        .applyQuaternion(f.carrier.toChart.clone().invert())
      f.yaw = 0.045
      f.pitch = -0.09
      f.bank = 0
      f.track.set(
        -Math.cos(f.yaw) * Math.cos(f.pitch),
        Math.sin(f.pitch),
        -Math.sin(f.yaw) * Math.cos(f.pitch),
      )
      r.steps = 611
    }, town)
    await page.waitForTimeout(950)
    await inspect('scout')
  },
  { viewport: { width: 1440, height: 900 } },
)
