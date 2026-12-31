import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { review } from './review.mjs'
import { pilot } from './drop-browser.mjs'
import { canStand } from '../src/walk.js'

const nav = JSON.parse(readFileSync('public/deck.json'))
const before = process.argv.includes('--before')

await review(
  'helm-235/' + (before ? 'before' : 'after'),
  async (page, out, errors) => {
    const { click, press, action, shot, advance } = await pilot(page, out, errors)
    async function load(name) {
      const active = await page.evaluate(() => !!lounge.passage.trip)
      if (active) await click('#halt')
      await action('files')
      await page.setInputFiles('#trip-import', 'docs/parachute/bookmarks/' + name + '.json')
      if (active) await action('open-record')
      if (name === '04-workshop') await fromOffice()
      await page.waitForFunction(
        () => lounge.passage.trip && !document.querySelector('#logbook[open]'),
      )
    }
    async function pose(x, y, tx, ty, height) {
      assert.ok(canStand(nav, x, y, true))
      await page.evaluate(
        (p) => {
          Object.assign(lounge.walk, p, { bob: 0 })
        },
        {
          x,
          y,
          yaw: Math.atan2(tx - x, ty - y),
          pitch: Math.atan2(height - 1.66, Math.hypot(tx - x, ty - y)),
        },
      )
    }
    async function pair(view) {
      for (const [light, h, m] of [
        ['day', 11, 16],
        ['night', 23, 40],
      ]) {
        await page.evaluate(
          ([h, m]) => lounge.passage.trip.clock.setTime(Date.UTC(1936, 5, 1, h, m)),
          [h, m],
        )
        await page.waitForTimeout(770)
        await page.screenshot({ path: out + '/' + view + '-' + light + '.jpg', quality: 96 })
        console.log(view, light)
        assert.deepEqual(errors, [])
      }
    }
    const seated = () => page.waitForFunction(() => lounge.passage.trip?.helm && lounge.walk.active)
    async function reopen(slot) {
      await page.reload()
      await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
      await press('1')
      await click('#sail')
      await action('files')
      await action('read-' + slot)
      if (slot === 'port') await fromOffice()
      await seated()
    }

    async function fromOffice() {
      await page.waitForSelector('.dispatch-title')
      await action('close')
      await press('h')
    }

    function state() {
      return page.evaluate(() => {
        const { ship, passage, camera, T } = lounge
        const part = (name) => ship.getObjectByName('Boreas ' + name)
        const grip = part('grip')
        const tip = grip?.getWorldPosition(new T.Vector3()).project(camera)
        return {
          mounts: ship.getObjectsByProperty('name', 'Helm_Boreas').length,
          level: passage.trip.upgrades.boreas?.length || 0,
          second: part('second inlay')?.visible,
          angle: part('lever')?.rotation.z,
          rotation: part('rotor')?.rotation.y,
          glow: ship.getObjectByName('Helm_Boreas_lamp')?.material.emissiveIntensity,
          point: tip && [(innerWidth * (1 + tip.x)) / 2, (innerHeight * (1 - tip.y)) / 2],
          locked: !!passage.trip.delivery?.lock,
          hover: document.querySelector('#view').classList.contains('at-clutch'),
          looking: !!document.pointerLockElement,
        }
      })
    }
    async function check(on, level = 1) {
      const ready = await state()
      assert.equal(ready.level, level)
      assert.equal(ready.second, level === 2)
      assert.equal(ready.mounts, 1)
      assert.equal(ready.locked, on)
      assert.equal(ready.looking, false)
      assert.ok(on ? ready.angle < -0.65 : ready.angle > 0.65)
      assert.equal(ready.glow > 0, on)
      await advance(0.1)
      const next = await state()
      assert.equal(next.rotation !== ready.rotation, on)
      return next
    }

    async function gripClick() {
      const { point } = await state()
      await page.mouse.move(...point)
      assert.ok((await state()).hover, 'The grip is out of reach')
      await page.mouse.click(...point)
    }
    async function clearance() {
      // The full wheel sweep is contained in an axial slab. Measure its
      // forward edge from the exported vertices, then sweep the clutch.
      const result = await page.evaluate(() => {
        const { ship, T } = lounge
        const installation = ship.getObjectByName('Helm_Boreas')
        const wheel = ship.getObjectByName('Helm_rudder_wheel')
        const lever = ship.getObjectByName('Boreas lever')
        const arm = lever.rotation.z
        const local = ship.matrixWorld.clone().invert()
        const box = new T.Box3()
        function extend(obj) {
          obj.updateWorldMatrix(true, true)
          obj.traverse((n) => {
            if (!n.isMesh) return
            const p = n.geometry.attributes.position
            const transform = local.clone().multiply(n.matrixWorld),
              v = new T.Vector3()
            for (let i = 0; i < p.count; i++)
              box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(transform))
          })
        }
        extend(wheel)
        const plane = box.min.x
        box.makeEmpty()
        extend(installation)
        for (let i = -16; i <= 16; i++) {
          lever.rotation.z = (i * arm) / 16
          extend(lever)
        }
        lever.rotation.z = arm
        lever.updateWorldMatrix(true, true)
        let calls = 0,
          triangles = 0
        installation.traverse((n) => {
          if (!n.isMesh) return
          calls++
          triangles += n.geometry.attributes.position.count / 3
        })
        return {
          axis: wheel.userData.controlAxis,
          clearance: plane - box.max.x,
          bounds: [125 + box.min.x, 125 + box.max.x, -box.max.z, -box.min.z],
          calls,
          triangles,
        }
      })
      console.log('Rudder wheel and column', result)
      assert.deepEqual(result.axis, [1, 0, 0])
      assert.ok(result.clearance > 0.025)
      assert.ok(result.calls <= 16 && result.triangles < 30000)
      const [x0, x1, y0, y1] = result.bounds,
        [a, b, c, d] = nav.bridge.walls[0]
      assert.ok(x0 > a && x1 < b && y0 > c && y1 < d, 'Hardware projects into the walking lane')
    }

    async function verify() {
      await load('04-workshop')
      await seated()
      const empty = await state()
      assert.equal(empty.mounts, 0)
      assert.equal(empty.angle, undefined)
      assert.equal(empty.point, undefined)
      await shot('bare')
      await press('o')
      await page.check('[name=instrument][value=boreas-1]')
      await action('fit')
      await page.waitForSelector('#equipped-panel [data-item=boreas-1]')
      await press('Escape')
      const installed = await check(false)
      await shot('purchased')
      await clearance()
      await reopen('port')
      await check(false)
      await gripClick()
      await page.locator('#orders').filter({ hasText: 'Undock first' }).waitFor()
      await check(false)
      await press('u')
      await check(false)
      console.log('Mk I fitted, saved, reloaded and correctly refused at berth')

      await load('05-alpine')
      await seated()
      await check(true)
      await press('Escape')
      await page.waitForFunction(() => lounge.passage.trip.paused)
      const frozen = await state()
      await page.waitForTimeout(240)
      assert.deepEqual(await state(), frozen)
      await action('files')
      await action('write')
      await reopen('voyage')
      await check(true)
      await press('1')
      await page.waitForFunction(
        () => !lounge.walk.active && !lounge.ship.getObjectByName('Helm_Boreas'),
      )
      assert.equal((await state()).mounts, 0)
      await press('3')
      await seated()
      await page.waitForFunction(() => lounge.ship.getObjectByName('Boreas lever')?.rotation.z < 0)
      const on = await check(true)
      // Stop wall time and sample the real motion on exact flight ticks. This
      // also checks that the rotor coasts after the lamp has gone dark.
      await page.evaluate(() => {
        lounge.passage.trip.clock.frameDelta = () => 0
      })
      await gripClick()
      await advance(0.15)
      const rising = await state()
      assert.ok(!rising.locked && Math.abs(rising.angle) < 0.15)
      assert.ok(rising.glow > 0 && rising.glow < on.glow)
      await advance(0.6)
      const coast = await state()
      assert.ok(coast.angle > 0.65 && coast.glow === 0)
      await advance(0.1)
      assert.notEqual((await state()).rotation, coast.rotation)
      await advance(1)
      const off = await check(false)
      await advance(0.2)
      assert.equal((await state()).rotation, off.rotation)
      await gripClick()
      await advance(0.15)
      const falling = await state()
      assert.ok(falling.locked && Math.abs(falling.angle) < 0.15)
      assert.ok(falling.glow > 0 && falling.glow < on.glow)
      assert.notEqual(falling.rotation, off.rotation)
      await advance(1)
      await page.evaluate(() => {
        delete lounge.passage.trip.clock.frameDelta
      })
      await check(true)
      await press('u')
      await advance(1.8)
      await check(false)
      await press('u')
      await advance(1.2)
      await check(true)
      await page.keyboard.down('a')
      await page.waitForFunction(() => !lounge.passage.trip.delivery.lock)
      await page.keyboard.up('a')
      await advance(1.8)
      await check(false)
      console.log('Saved lock, pause, exterior return, both controls and hand steering')

      await load('07-ridge-held')
      await page.waitForFunction(() => lounge.ship.getObjectByName('Boreas lever')?.rotation.z < 0)
      await check(true, 2)
      await shot('ridge')
      // Exceed the ceiling. Let the normal simulation enforce the breach.
      await page.evaluate(() => {
        const r = lounge.passage.trip
        r.ship.altitude = r.job.site.high + 2
      })
      await page.waitForFunction(() => !lounge.passage.trip.delivery.lock)
      await advance(1.8)
      await check(false, 2)
      await load('04-workshop')
      await seated()
      await page.waitForFunction(() => !lounge.ship.getObjectByName('Helm_Boreas'))
      await page.mouse.move(...installed.point)
      const removed = await state()
      assert.equal(removed.mounts, 0)
      assert.equal(removed.rotation, undefined)
      assert.equal(removed.point, undefined)
      assert.equal(removed.hover, false)
      console.log('Mk II automatic release and no leftover target after loading a bare column')
    }

    if (!before && !process.argv.includes('--views')) await verify()
    await load('05-alpine')
    await page.waitForFunction(() => lounge.passage.trip.helm)
    await page.evaluate(() => {
      lounge.lighting.update({ automatic: true })
      lounge.passage.trip.pause(true)
    })
    const note = await page.addStyleTag({ content: '#orders{display:none!important}' })
    await pair('helm')
    await page.evaluate(() => lounge.passage.trip.pause(false))
    await press('e')
    await page.waitForFunction(() => !lounge.passage.trip.helm && lounge.walk.onBridge)
    await page.evaluate(() => {
      lounge.walk.releaseMouse()
      lounge.passage.trip.pause(true)
    })
    const curtain = await page.addStyleTag({
      content: 'body > :not(canvas){display:none!important}',
    })
    await pose(40.55, 0.59, 40.08, 0.005, 1.35)
    await pair('side')
    await pose(40.14, 0.55, 40.055, 0.025, 1.38)
    await pair('detail')
    await pose(41.25, 0.04, 40.08, -0.198, 1.275)
    await pair('wheel')
    await pose(41.35, 0.27, 40.53, 0.61, 1.355)
    await pair('sill')
    await curtain.evaluate((el) => el.remove())
    await note.evaluate((el) => el.remove())
  },
  { viewport: { width: 1600, height: 1000 } },
)
