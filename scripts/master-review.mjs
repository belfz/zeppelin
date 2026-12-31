import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import { storageKey } from '../src/save-file.js'

// A short, repeatable watch. Keep the ship and observer still between
// comparisons. Exercise real controls in the same position each time.
await review(
  'master',
  async (page, out, errors) => {
    const { click, press, shot, action, advance } = await captain(page, out, errors)
    page.setDefaultTimeout(12000)
    await page.evaluate(() => lounge.passage.enter('load'))
    await page.setInputFiles('#trip-import', 'docs/scout/freight/02-free-flight.json')
    await page.waitForSelector('body.at-wheel #quadrant')
    await page.evaluate(() => {
      lounge.passage.trip.clock.frameDelta = () => 0
      lounge.lighting.update({ automatic: true })
    })
    await advance(4)
    const check = () =>
      page.evaluate(() => {
        const { lighting, passage, ship } = lounge
        const c = lighting.circuits
        const lever = ship.children.find((n) => n.userData.switchCircuit === 'master')
        const panes = []
        ship.traverse((n) => {
          if (['Panorama glass', 'Bridge glass'].includes(n.material?.name))
            panes.push(n.material.emissiveIntensity)
        })
        return {
          helm: passage.trip.helm,
          master: c.master,
          emergency: c.tripped,
          lever: new lounge.T.Vector3(0, 0, 1).applyQuaternion(lever.quaternion).y,
          panes: Math.max(...panes),
          signals: Math.max(
            ...ship.children
              .filter((n) => n.userData.sector)
              .map((n) => n.material.emissiveIntensity),
          ),
          lit: [...c.fixtures.keys()].filter((id) => c.power(id) > 0).length,
        }
      })
    const point = async () => {
      await page.waitForFunction(
        () =>
          lounge.walk.active &&
          lounge.camera.position.distanceTo(
            lounge.ship.children.find((n) => n.userData.switchCircuit === 'master').position,
          ) < 1.8,
      )
      await page.evaluate(() => new Promise(requestAnimationFrame))
      const { x, y } = await page.evaluate(() => {
        lounge.camera.updateWorldMatrix(true, false)
        const lever = lounge.ship.children.find((n) => n.userData.switchCircuit === 'master')
        const v = lever.position.clone().project(lounge.camera)
        return { x: ((1 + v.x) * innerWidth) / 2, y: ((1 - v.y) * innerHeight) / 2 }
      })
      assert.ok(x > 0 && y > 0)
      await page.mouse.move(900, 400)
      await page.mouse.move(x, y)
    }
    const lampHint = (word) =>
      page.waitForSelector('[data-order=leave]:has-text("Lights ' + word + '")')
    const outside = async (label) => {
      await press('1')
      await page.waitForSelector('nav [data-mode=exterior][aria-pressed=true]', {
        state: 'attached',
      })
      await page.evaluate(() => {
        lounge.controls.target.set(-58, -16, 0)
        lounge.camera.position.set(-73, -23, 58)
        lounge.controls.update()
      })
      await shot('outside-' + label)
      const result = await check()
      await press('3')
      await page.waitForSelector('nav [data-mode=interior][aria-pressed=true]', {
        state: 'attached',
      })
      return result
    }
    await point()
    await shot('day')
    await lampHint('off')
    await page.evaluate(() => lounge.passage.trip.clock.setTime(Date.UTC(1936, 5, 2, 23)))
    await shot('lit')
    const lit = await check()
    assert.ok(lit.lever > 0 && lit.lit > 0)
    const windows = await outside('lit')
    assert.ok(windows.panes > 0 && windows.signals > 0)
    await point()
    await lampHint('off')
    await press('e')
    await lampHint('on')
    await shot('dark')
    const dark = await check()
    assert.ok(!dark.master && !dark.emergency && dark.helm && dark.lever < 0 && !dark.lit)
    const hull = await outside('dark')
    assert.equal(hull.panes, 0)
    assert.equal(hull.signals, windows.signals)
    await press('5')
    await page.waitForSelector('#save-toast[data-state=saved]')
    const saved = await page.evaluate((k) => JSON.parse(localStorage[k]), storageKey('voyage'))
    assert.equal(saved.cabin.lights.master, false)
    await page.mouse.move(930, 435)
    await page.waitForSelector('[data-order=leave]:has-text("Walk")')
    await press('e')
    await page.waitForSelector('#ladder:has-text("Take helm")')
    await page.evaluate(() => {
      const { ship, walk, camera } = lounge
      const lever = ship.children.find((n) => n.userData.switchCircuit === 'master')
      const v = lever.position.clone().sub(camera.position).normalize()
      walk.yaw = Math.atan2(v.x, -v.z)
      walk.pitch = Math.asin(v.y)
    })
    await page.waitForSelector('#ladder:has-text("Turn on · Master lights")')
    await shot('lever-off')
    await press('e')
    await page.waitForSelector('#ladder:has-text("Turn off · Master lights")')
    await shot('lever-on')
    assert.equal((await check()).lit, lit.lit)
    await press('h')
    // Load the short night save, including its physical switch position.
    await press('p')
    await action('files')
    await action('read-voyage')
    await action('open-record')
    await page.waitForSelector('body.at-wheel #quadrant')
    await page.evaluate(() => {
      lounge.passage.trip.clock.frameDelta = () => 0
    })
    assert.equal((await check()).master, false)
    // The Help trigger bypasses detection in either state.
    for (const master of [false, true]) {
      await page.evaluate((on) => lounge.lighting.circuits.setMaster(on), master)
      await click('#help')
      await click('#test-pirates')
      await page.waitForSelector('.pirate-alarm')
      await action('close')
      await advance(0.75)
      const alarm = await check()
      assert.ok(alarm.emergency && !alarm.lit && alarm.master === master)
      await page.evaluate(() => {
        const { raid } = lounge.passage.trip
        for (const plane of raid.planes) while (plane.hp) raid.strike(plane)
      })
      await advance(4.1)
      await page.waitForFunction(() => !lounge.passage.trip.raid)
      const clear = await check()
      assert.equal(clear.emergency, false)
      assert.equal(clear.master, master)
      assert.equal(clear.lit, master ? lit.lit : 0)
    }
    console.log(
      'Checked wheel, walk, night restore, window glow, navigation lights, both all-clears.',
      { lit, dark, hull },
    )
  },
  { viewport: { width: 1440, height: 900 } },
)
