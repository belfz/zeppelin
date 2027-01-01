import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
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
      lounge.passage.trip.setCompression(1)
      lounge.lighting.update({ automatic: true })
    })
    await advance(4)
    const check = () =>
      page.evaluate(() => {
        const { lighting, passage, ship } = lounge
        const c = lighting.circuits
        function pose(id) {
          const lever = ship.children.find((n) => n.userData.switchCircuit === id)
          const y = new lounge.T.Vector3(0, 0, 1).applyQuaternion(lever.quaternion).y
          return Math.abs(y) < 1e-5 ? 0 : Math.sign(y)
        }
        const panes = []
        ship.traverse((n) => {
          if (['Panorama glass', 'Bridge glass'].includes(n.material?.name))
            panes.push(n.material.emissiveIntensity)
        })
        return {
          helm: passage.trip.helm,
          master: c.master,
          emergency: c.tripped,
          lever: pose('master'),
          cabin: [c.setting('bridge'), c.level('bridge'), pose('bridge')],
          dials: [c.setting('instruments'), c.level('instruments'), pose('instruments')],
          panes: Math.max(...panes),
          signals: Math.max(
            ...ship.children
              .filter((n) => n.userData.sector)
              .map((n) => n.material.emissiveIntensity),
          ),
          lit: [...c.fixtures.values()].filter(
            (f) => f.circuit !== 'instruments' && c.power(f.id) > 0,
          ).length,
          gyro: ['Cargo_gyro_cabinet', 'Helm_gyropilot_repeater'].map((name) => {
            const glow = ship.getObjectByName(name).children.find((n) => n.isSprite).material
            return glow.opacity > 0 ? (glow.color.g > glow.color.r ? 'green' : 'amber') : 'off'
          }),
          beacons: lighting.emergency.uniforms.alarm.value,
        }
      })
    const hint = (text) => page.waitForSelector('#ladder:has-text("' + text + '")')
    const walkUntil = async (key, arrived) => {
      await page.keyboard.down(key)
      try {
        await page.waitForFunction(arrived)
      } finally {
        await page.keyboard.up(key)
      }
    }
    const aim = (yaw, pitch = -0.1) =>
      page.evaluate(
        ([yaw, pitch]) => {
          Object.assign(lounge.walk, { yaw, pitch })
        },
        [yaw, pitch],
      )
    const point = async (id, text) => {
      await page.evaluate((id) => {
        const { ship, walk, camera } = lounge
        const lever = ship.children.find((n) => n.userData.switchCircuit === id)
        const v = lever.position.clone().sub(camera.position).normalize()
        walk.yaw = Math.atan2(v.x, -v.z)
        walk.pitch = Math.asin(v.y)
      }, id)
      await hint(text)
    }
    const use = async (next) => {
      await press('e')
      await hint(next)
    }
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
    // Leave the wheel, climb the ladder, walk along the service rail and
    // check both adjacent controls from the same spot.
    await use('Take helm')
    await walkUntil('s', () => lounge.walk.x >= 45.8)
    await hint('Climb to forward service')
    await press('e')
    await page.waitForFunction(() => !lounge.walk.onBridge && !lounge.walk.climb)
    await walkUntil('w', () => lounge.walk.x >= 56.25)
    await aim(0)
    await walkUntil('w', () => lounge.walk.y >= 0.38)
    await hint('Check gyropilot')
    await shot('day')
    await point('master', 'Turn off · Master lights')
    await page.evaluate(() => lounge.passage.trip.clock.setTime(Date.UTC(1936, 5, 2, 23)))
    await shot('lit')
    const lit = await check()
    assert.ok(lit.lever > 0 && lit.lit > 0)
    assert.deepEqual(lit.gyro, ['green', 'green'])
    // Keep a short, importable starting point for the night comparison.
    await press('5')
    await page.waitForSelector('#save-toast[data-state=saved]')
    const bookmark = await page.evaluate((k) => JSON.parse(localStorage[k]), storageKey('voyage'))
    delete bookmark.savedAt
    writeFileSync(out + '/by-the-fuses.json', JSON.stringify(bookmark) + '\n')
    await page.waitForSelector('#save-toast span', { state: 'detached' })
    const windows = await outside('lit')
    assert.ok(windows.panes > 0 && windows.signals > 0)
    await hint('Turn off · Master lights')
    await use('Turn on · Master lights')
    await shot('dark')
    const dark = await check()
    assert.ok(!dark.master && !dark.emergency && !dark.helm && dark.lever < 0 && !dark.lit)
    assert.deepEqual(dark.gyro, lit.gyro)
    assert.deepEqual(dark.dials, lit.dials)
    const hull = await outside('dark')
    assert.equal(hull.panes, 0)
    assert.equal(hull.signals, windows.signals)
    await aim(0)
    await hint('Check gyropilot')
    await press('e')
    await page.waitForFunction(() =>
      document.querySelector('#orders').textContent.includes('healthy'),
    )
    assert.equal((await check()).master, false)

    await advance(2.5)
    // Walk back down in darkness. Looking across the aisle, away from any
    // control, should not offer or take the helm.
    await aim(-Math.PI / 2)
    await walkUntil('w', () => lounge.walk.x <= 50.25)
    await hint('Descend to pilots’ cabin')
    await press('e')
    await page.waitForFunction(() => lounge.walk.onBridge && !lounge.walk.climb)
    await walkUntil('w', () => lounge.walk.x <= 45.16)
    await hint('Take helm')
    await aim(Math.PI)
    await page.waitForSelector('#ladder', { state: 'hidden' })
    await press('e')
    assert.equal((await check()).helm, false)
    await point('bridge', 'Turn off · Pilots’ cabin')
    await use('Turn on · Pilots’ cabin')
    await shot('local-dark')
    assert.deepEqual((await check()).cabin, [0, 0, -1])
    await use('Turn off · Pilots’ cabin')
    assert.equal((await check()).lit, 0)
    await use('Turn on · Pilots’ cabin')
    await point('instruments', 'Dim · Instruments')
    for (const [word, output] of [
      ['Turn off', 0.24],
      ['Brighten', 0],
      ['Dim', 1],
      ['Turn off', 0.24],
    ]) {
      await use(word + ' · Instruments')
      const state = await check()
      assert.ok(!state.helm && !state.lit && !state.master)
      assert.equal(state.dials[1], output)
      assert.deepEqual(state.gyro, lit.gyro)
    }
    await shot('dimmer-dark')
    assert.deepEqual((await check()).dials, [0.24, 0.24, 0])

    // Quick-save with the room off and the instruments dimmed. A restored
    // ship keeps the dials lit while the rooms stay dark.
    await press('h')
    await press('5')
    await page.waitForSelector('#save-toast[data-state=saved]')
    const saved = await page.evaluate((k) => JSON.parse(localStorage[k]), storageKey('voyage'))
    assert.equal(saved.cabin.lights.master, false)
    assert.ok(saved.cabin.lights.off.includes('bridge'))
    assert.equal(saved.cabin.lights.levels.instruments, 0.24)
    await press('p')
    await action('files')
    await action('read-voyage')
    await action('open-record')
    await page.waitForSelector('body.at-wheel #quadrant')
    await page.evaluate(() => {
      lounge.passage.trip.clock.frameDelta = () => 0
    })
    assert.equal((await check()).master, false)
    await use('Take helm')
    await page.evaluate(() => {
      lounge.walk.go('Forward service')
      Object.assign(lounge.walk, { x: 56.45, y: 0.55 })
    })
    await page.waitForFunction(() => lounge.camera.position.x + 125 > 56)
    await point('master', 'Turn on · Master lights')
    await use('Turn off · Master lights')
    await shot('restored')
    const restored = await check()
    assert.ok(restored.lever > 0 && restored.lit > 0 && restored.lit < lit.lit)
    assert.deepEqual(restored.cabin, [0, 0, -1])
    assert.deepEqual(restored.dials, [0.24, 0.24, 0])
    await press('h')
    // The Help trigger bypasses detection in either state.
    for (const master of [false, true]) {
      await page.evaluate((on) => lounge.lighting.circuits.setMaster(on), master)
      await click('#help')
      await click('#test-pirates')
      await page.waitForSelector('.pirate-alarm')
      await action('close')
      await advance(0.75)
      const alarm = await check()
      assert.ok(alarm.beacons && alarm.emergency && !alarm.lit && alarm.master === master)
      assert.equal(alarm.dials[1], 0)
      await page.evaluate(() => {
        const { raid } = lounge.passage.trip
        for (const plane of raid.planes) while (plane.hp) raid.strike(plane)
      })
      await advance(4.1)
      await page.waitForFunction(() => !lounge.passage.trip.raid)
      const clear = await check()
      assert.equal(clear.emergency, false)
      assert.equal(clear.beacons, false)
      assert.equal(clear.master, master)
      assert.equal(clear.lit, master ? restored.lit : 0)
      assert.equal(clear.dials[1], 0.24)
      assert.deepEqual(clear.gyro, lit.gyro)
    }
    // A blown fuse can still be isolated, replaced and closed in the dark.
    await page.evaluate(() => {
      const r = lounge.passage.trip
      lounge.lighting.circuits.setMaster(false)
      r.gyropilot.state = 'blown'
      r.ship.gyro = r.ship.holdHeading = r.ship.holdAltitude = false
    })
    await press('i')
    for (const [yaw, prompt, next, seconds] of [
      [0, 'Isolate gyropilot', 'isolated', 1],
      [0.27, 'Fit spare fuse', 'replaced', 2.4],
      [0, 'Restore power', 'powered', 1],
    ]) {
      await aim(yaw)
      await hint(prompt)
      await press('e')
      await advance(seconds)
      assert.equal(await page.evaluate(() => lounge.passage.trip.gyropilot.state), next)
      const state = await check()
      assert.equal(state.master, false)
      assert.deepEqual(state.gyro, next === 'powered' ? lit.gyro : ['amber', 'amber'])
    }
    console.log(
      'Checked service ladder, master, unpowered cabin switches, save, windows, signals, both all-clears and fuse repair.',
      { lit, dark, restored },
    )
  },
  { viewport: { width: 1440, height: 900 } },
)
