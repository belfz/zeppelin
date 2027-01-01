import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { pilot } from './drop-browser.mjs'
import { branch, drill } from './service-fittings-fixture.mjs'
import { acknowledgeCrash, breakCrate } from '../src/passage/breakage.js'
import { serviceShots } from '../src/passage/service-fittings.js'

await review(
  'service-fittings',
  async (page, out, errors) => {
    const { click, press, use, loadFlight, advance } = await pilot(page, out, errors)
    const shot = async (label) => {
      await page.waitForTimeout(280)
      await page.screenshot({ path: out + '/' + label + '.jpg', quality: 87 })
      assert.deepEqual(errors, [])
      console.log(label)
    }
    const alert = page.locator('#gyro-alert output')
    const prompt = page.locator('#ladder')
    const duty = page.locator('#cargo-duty')
    const glow = () =>
      page.evaluate(
        () => lounge.ship.getObjectByName('Gyropilot volt scale').material.emissiveIntensity,
      )

    async function load(ids, scenario = 'quiet', split = false) {
      const run = drill(ids, scenario)
      if (split) {
        assert.ok(breakCrate(run))
        assert.ok(acknowledgeCrash(run))
      }
      await loadFlight(run)
      await page.waitForFunction((ids) => {
        const { ship, passage } = lounge
        const names = ['Cargo_P04_spares', 'Helm_fault_meter', 'Cargo_P04_bench']
        return names.every((name, i) => {
          const id = ['spares', 'meter', 'bench'][i]
          return (
            !!passage.trip.upgrades[id] === ids.includes(id) &&
            ship.getObjectsByProperty('name', name).length === Number(ids.includes(id))
          )
        })
      }, ids)
      await advance(2.5) // Let the resume notice clear.
    }

    // Use the filmed camera positions on the same loaded, paused deck.
    // Restoring the normal camera keeps the following actions first person.
    async function photos(entries) {
      const style = await page.addStyleTag({ content: 'body > :not(canvas) {display:none!important}' })
      const fov = await page.evaluate(() => {
        lounge.passage.trip.pause(true)
        return lounge.camera.fov
      })
      for (const [label, frame] of entries) {
        await page.evaluate(([eye, aim, fov]) => {
          lounge.beginRender = () => {
            const { camera } = lounge
            camera.position.set(...eye)
            camera.lookAt(...aim)
            camera.fov = fov
            camera.updateProjectionMatrix()
            camera.updateMatrixWorld()
          }
        }, frame)
        await shot(label)
      }
      await style.evaluate((el) => el.remove())
      await page.evaluate((fov) => {
        delete lounge.beginRender
        lounge.camera.fov = fov
        lounge.camera.updateProjectionMatrix()
        lounge.passage.trip.pause(false)
      }, fov)
    }

    async function wheelClearance() {
      const result = await page.evaluate(() => {
        const { ship, walk, T } = lounge
        const inverse = ship.matrixWorld.clone().invert()
        const vertex = new T.Vector3()
        function bounds(name) {
          const box = new T.Box3()
          const root = ship.getObjectByName(name)
          root.updateWorldMatrix(true, true)
          root.traverse((node) => {
            if (!node.isMesh) return
            const p = node.geometry.attributes.position
            const m = inverse.clone().multiply(node.matrixWorld)
            for (let i = 0; i < p.count; i++)
              box.expandByPoint(vertex.fromBufferAttribute(p, i).applyMatrix4(m))
          })
          return box
        }
        const meter = bounds('Helm_fault_meter')
        const wheel = bounds('Helm_rudder_wheel')
        const [x0, x1, y0, y1] = walk.nav.bridge.walls[0]
        return {
          gap: wheel.min.x - meter.max.x,
          inConsole:
            meter.min.x + 125 > x0 && meter.max.x + 125 < x1 && -meter.max.z > y0 && -meter.min.z < y1,
        }
      })
      console.log('Wheel clearance', result)
      assert.ok(result.gap > 0.025 && result.inConsole)
    }

    async function fuse(ids) {
      const fitted = ids.includes('meter')
      await load(ids, 'fuse')
      assert.equal(await alert.isVisible(), fitted)
      await shot(fitted ? 'fuse-fitted' : 'fuse-stock')
      if (fitted) {
        assert.match(await alert.textContent(), /Isolator closed · 1 spare\nIsolate gyropilot/)
        await wheelClearance()
      }
      await press('n')
      for (const [state, duration] of [
        ['isolated', 0.8],
        ['replaced', 2.2],
        ['powered', 0.9],
      ]) {
        await press('i')
        await prompt.waitFor()
        assert.ok(!(await alert.isVisible()))
        await use()
        await advance(duration)
        await press('h')
        await page.waitForFunction(
          (state) => lounge.passage.trip.helm && lounge.passage.trip.gyropilot.state === state,
          state,
        )
        if (fitted) {
          const { knife, flag, needle } = await page.evaluate(() => {
            const part = (name) => lounge.ship.getObjectByName(name)
            return {
              knife: part('Isolator repeater').rotation.z,
              flag: part('Cartridge repeater').position.z,
              needle: part('Gyropilot volt needle').rotation.z,
            }
          })
          assert.equal(knife > 0, state !== 'powered')
          assert.equal(flag > 70, state === 'isolated')
          assert.equal(needle < 0, state === 'powered')
        }
        if (fitted && state !== 'powered') {
          await alert.waitFor()
          assert.match(
            await alert.textContent(),
            state === 'isolated'
              ? /Isolator open · 1 spare\nFit spare fuse/
              : /Isolator open · No spare\nRestore power/,
          )
          await shot('fuse-' + state)
        }
      }
      assert.ok(!(await alert.isVisible()))
      if (fitted) await shot('fuse-restored')
      assert.ok(
        await page.evaluate(() => {
          const { ship, gyropilot } = lounge.passage.trip
          return ship.gyro && !ship.holdHeading && !ship.holdAltitude && gyropilot.used === 1
        }),
      )
    }

    async function caseRepair(ids, action) {
      await load(ids, 'quiet', true)
      await click('#cargo-duty')
      await prompt.filter({ hasText: 'Inspect broken crate' }).waitFor()
      await use()
      await click('#cargo-duty')
      await prompt.filter({ hasText: action }).waitFor()
      const source = ids.includes('bench') ? 'bench' : ids.includes('spares') ? 'spares' : 'aft'
      await shot(source + '-ready')
      if (source === 'bench') {
        // Hold the real stroke for a photograph once the ram reaches the timber.
        await page.evaluate(() => {
          lounge.beforeStep = () => {
            const r = lounge.passage.trip
            if (!r.breakage.kit || r.steps - r.breakage.kit.step < 16) return
            delete lounge.beforeStep
            r.pause(true)
          }
        })
      }
      await use()
      if (source === 'bench') {
        await page.waitForFunction(() => lounge.passage.trip.paused)
        await photos([['press-stroke', serviceShots.bench[1]]])
      }
      if (source !== 'aft') {
        await page.waitForFunction(() => !lounge.ship.getObjectByName('P04 reserve satchel').visible)
        await duty.filter({ hasText: 'Kit in hand' }).waitFor()
        await shot(source + '-issued')
      }
      await click('#cargo-duty')
      await prompt.filter({ hasText: 'Hold to repair crate' }).waitFor()
      await page.keyboard.down('e')
      await page.waitForFunction(() => lounge.passage.trip.breakage.work >= 80)
      await page.keyboard.up('e')
      const progress = () => page.evaluate(() => lounge.passage.trip.breakage.work)
      const work = await progress()
      await advance(0.65)
      assert.equal(await progress(), work)
      if (source === 'bench') await shot('case-stopped')
      await page.keyboard.down('e')
      try {
        await page.waitForFunction(() => lounge.passage.trip.breakage.stage === 'patched', null, {
          timeout: 15000,
        })
      } finally {
        await page.keyboard.up('e')
      }
      await duty.waitFor({ state: 'hidden' })
      assert.ok(!(await prompt.isVisible()))
    }

    // Two simultaneous calls must leave both station shortcuts and the helm usable.
    async function checkCalls() {
      await load(branch, 'fuse', true)
      for (const walking of [false, true]) {
        if (walking) {
          await press('e')
          await page.waitForFunction(() => !lounge.passage.trip.helm && lounge.walk.onBridge)
        }
        for (const [width, height] of [
          [320, 568],
          [390, 844],
          [600, 610],
          [625, 520],
          [667, 375],
          [844, 390],
          [900, 520],
          [1440, 900],
        ]) {
          await page.setViewportSize({ width, height })
          const clear = await page.evaluate((walking) => {
            const rect = (selector) => document.querySelector(selector).getBoundingClientRect()
            const boxes = ['#gyro-alert', '#cargo-duty', walking ? '#to-helm' : '#quadrant'].map(rect)
            return boxes.every(
              (a, i) =>
                a.width &&
                a.height &&
                a.left >= 0 &&
                a.right <= innerWidth &&
                a.top >= 0 &&
                a.bottom <= innerHeight &&
                boxes
                  .slice(i + 1)
                  .every(
                    (b) =>
                      a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right,
                  ),
            )
          }, walking)
          assert.ok(
            clear,
            'Overlapping calls at ' + width + '×' + height + (walking ? ' on foot' : ' at the helm'),
          )
        }
      }
    }

    const bay = [[0.38, -14.46, 0], [0.38, -15.08, 3.38], 36]
    await load([])
    await photos([
      ['p04-stock', bay],
      ['meter-stock', serviceShots.meter[1]],
    ])
    await fuse([])
    await caseRepair([], 'Take repair tools')
    await load(branch)
    assert.ok(!(await duty.isVisible()) && !(await alert.isVisible()))
    await photos([
      ['p04-fitted', bay],
      ...Object.entries(serviceShots).flatMap(([id, frames]) =>
        frames.map((f, i) => [id + '-' + i, f]),
      ),
    ])
    const lit = await glow()
    assert.ok(lit > 0)
    await page.evaluate(() => lounge.lighting.circuits.setMaster(false))
    await photos([
      ['p04-dark', bay],
      ['meter-master-off', serviceShots.meter[1]],
    ])
    assert.equal(await glow(), lit)
    await page.evaluate(() => lounge.lighting.circuits.blackout(true))
    await photos([['meter-blackout', serviceShots.meter[1]]])
    assert.equal(await glow(), 0)
    await page.evaluate(() => {
      lounge.lighting.circuits.blackout(false)
      lounge.lighting.circuits.setMaster(true)
    })
    await checkCalls()
    await fuse(branch)
    await caseRepair(['spares'], 'Take spare kit')
    await caseRepair(branch, 'Press patch')
    await click('#location')
    await page.locator('#list').getByText('Cargo hold', { exact: true }).click()
    await page.evaluate(() => {
      lounge.walk.releaseMouse()
      Object.assign(lounge.walk, { x: 122, y: -1.7, yaw: Math.PI / 2, pitch: -0.16 })
    })
    await page.keyboard.down('w')
    try {
      await page.waitForFunction(() => lounge.walk.x > 128.5, null, { timeout: 12000 })
    } finally {
      await page.keyboard.up('w')
    }
    assert.ok(!(await duty.isVisible()) && !(await prompt.isVisible()))
    await load([])
    await photos([
      ['p04-removed', bay],
      ['meter-removed', serviceShots.meter[1]],
    ])
  },
  { viewport: { width: 1440, height: 900 } },
)
