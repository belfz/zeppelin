// A short airborne watch. Keep the HUD and real collision, interaction
// and steering paths. Only stage the sky, remote master and end of combat.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { clocks, watch } from './night-watch-fixture.mjs'

const out = 'artifacts/lounge/night-watch/walk'
mkdirSync(out, { recursive: true })

await watch(
  async (page, errors) => {
    page.setDefaultTimeout(10000)
    const press = (key) => page.keyboard.press(key)
    const wait = (ready) => page.waitForFunction(ready)
    const hint = (name) => page.locator('#ladder').filter({ hasText: name }).waitFor()
    const shot = async (label) => {
      await page.waitForTimeout(300)
      await page.screenshot({ path: out + '/' + label + '.png' })
      assert.deepEqual(errors, [])
      console.log(label)
    }
    const hold = async (key, ready) => {
      await page.keyboard.down(key)
      try {
        await wait(ready)
      } finally {
        await page.keyboard.up(key)
      }
    }
    const face = (id) =>
      page.evaluate((id) => {
        const { camera, walk, ship, T } = lounge
        const target =
          id === 'chart'
            ? new T.Box3()
                .setFromObject(ship.getObjectByName('Helm_navigation_chart'))
                .getCenter(new T.Vector3())
            : ship.children.find((n) => n.userData.switchCircuit === id).position.clone()
        const d = target.sub(camera.position).normalize()
        walk.yaw = Math.atan2(d.x, -d.z)
        walk.pitch = Math.asin(d.y)
      }, id)
    // Sample the paper itself, not the HUD or an electrical setting.
    const chart = async (label) => {
      await face('chart')
      await shot(label)
      return page.evaluate(async () => {
        await framesOfGame(2)
        const gl = lounge.renderer.getContext()
        const pixels = new Uint8Array(64 * 64 * 4)
        gl.readPixels(
          gl.drawingBufferWidth / 2 - 32,
          gl.drawingBufferHeight / 2 - 32,
          64,
          64,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          pixels,
        )
        let luma = 0
        for (let i = 0; i < pixels.length; i += 4)
          luma += 0.213 * pixels[i] + 0.715 * pixels[i + 1] + 0.072 * pixels[i + 2]
        return Math.round(luma / (64 * 64))
      })
    }
    const check = async (bridge, dials, master = true, alarm = false) => {
      const state = await page.evaluate(async () => {
        await framesOfGame(3)
        const { circuits: c, emergency } = lounge.lighting
        return [
          c.level('bridge'),
          c.level('instruments'),
          c.master,
          c.tripped,
          emergency.uniforms.alarm.value,
        ]
      })
      assert.deepEqual(state, [bridge, dials, master, alarm, alarm])
    }
    const helm = async () => {
      await hint('Take helm')
      await press('e')
      await page.waitForSelector('body.at-wheel #quadrant')
    }

    await page.evaluate(async () => {
      await stageWatch({ view: 'ladder', time: 'moonless' })
      const { clock } = lounge.passage.trip
      // Restore real time after staging, including the rudder and alarm.
      delete clock.frameDelta
      clock.disconnect()
    })
    await check(0, 0)
    await page.locator('#orders').filter({ hasText: 'Voyage resumed' }).waitFor({ state: 'hidden' })
    await shot('ladder')
    await hold('w', () => lounge.walk.x <= 41.6)
    await helm()
    await shot('dark-helm')
    await press('e')
    await hint('Take helm')
    await hold('s', () => lounge.walk.x >= 45)
    const dark = await chart('chart-off')
    await face('instruments')
    await hint('Brighten · Instruments')
    await press('e')
    await hint('Dim · Instruments')
    await check(0, 1)
    const bright = await chart('bright')
    await face('instruments')
    await hint('Dim · Instruments')
    await press('e')
    await hint('Turn off · Instruments')
    await check(0, 0.24)
    const dim = await chart('dim')
    console.log('Chart luma', { dark, dim, bright })
    assert.ok(dim > dark + 5 && bright > dim + 5)
    await face('bridge')
    await hint('Turn on · Pilots’ cabin')
    await press('e')
    await check(1, 0.24)

    // The master is up by the fuses. Cutting it must leave the dim chart
    // and indicators alone. A raid cuts both feeds, then restores this mix.
    await page.evaluate(() => lounge.lighting.circuits.toggle('master'))
    await check(0, 0.24, false)
    await page.evaluate(() => {
      Object.assign(lounge.walk, { yaw: -Math.PI / 2, pitch: -0.22 })
    })
    await hold('w', () => lounge.walk.x <= 41.6)
    await helm()
    await shot('dim-helm')
    await page.click('#help')
    await page.click('#test-pirates')
    await page.waitForSelector('.pirate-alarm')
    await page.click('[data-action=close]')
    await wait(() => lounge.lighting.circuits.tripped && !lounge.passage.trip.paused)
    await check(0, 0, false, true)
    await shot('alarm')
    await page.evaluate(() => {
      const { raid } = lounge.passage.trip
      for (const plane of raid.planes) while (plane.hp) raid.strike(plane)
    })
    await wait(() => !lounge.passage.trip.raid)
    await check(0, 0.24, false)
    await shot('all-clear')
    await page.evaluate(() => lounge.lighting.circuits.toggle('master'))
    await check(1, 0.24)

    // Restart in moonlight and exercise the real wheel. Check both the
    // projected shadows and the cabin-only eye response across camera cuts.
    await page.evaluate(async (time) => {
      const { lighting, passage } = lounge
      lighting.circuits.toggle('bridge')
      lighting.circuits.toggle('instruments')
      passage.trip.clock.setCalendar(Date.parse(time))
      await framesOfGame(3)
    }, clocks.moon)
    await check(0, 0)
    await wait(() => lounge.sky.moon.elevation > 0)
    const before = await page.evaluate(() => [lounge.sky.heading, lounge.lighting.stats.projections])
    await hold('d', () => lounge.sky.heading > 100)
    const after = await page.evaluate(() => [lounge.sky.heading, lounge.lighting.stats.projections])
    assert.ok(after[0] - before[0] > 9 && after[1] > before[1])
    await shot('moon-turn')
    await press('1')
    await wait(() => lounge.passage.trip.helm && lounge.controls.enabled && !lounge.walk.active)
    assert.equal(
      await page.evaluate(async () => {
        await framesOfGame(2)
        return lounge.lighting.bridgeGain.value
      }),
      1,
    )
    await shot('outside')
    await press('3')
    await wait(
      () =>
        lounge.passage.trip.helm &&
        lounge.walk.active &&
        lounge.walk.onBridge &&
        lounge.lighting.bridgeGain.value > 1,
    )
    await check(0, 0)
    assert.ok(await page.locator('#quadrant').isVisible())
    console.log('Back on the bridge', before, after)
  },
  { save: 'docs/scout/freight/02-free-flight.json' },
)
