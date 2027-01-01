import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { watch, option } from './night-watch-fixture.mjs'
import { crane } from './crane-fixture.mjs'

const output = process.argv.includes('--publish')
  ? 'docs/night-watch/hold/operations'
  : 'artifacts/lounge/rollout/hold/operations'
const routes = option('areas', 'empty,loaded-s04,scout-fitted,alarm').split(',')
mkdirSync(output, { recursive: true })
for (const name of routes)
  await watch(
    async (page, errors) => {
      page.setDefaultTimeout(10000)
      const wait = (predicate) => page.waitForFunction(predicate)
      const press = async (key) => page.keyboard.press(key)
      const shot = async (id) => {
        await page.evaluate(() => framesOfGame(3))
        assert.deepEqual(errors, [])
        const s = await page.evaluate(() => {
          const { lighting, passage, flight } = lounge
          const { holdDoors, holdTrolley } = lighting.hold
          const h = passage.handling
          return {
            doors: holdDoors.value.toArray(),
            trolley: holdTrolley.value.toArray(),
            box: lighting.load.loadSize.value.x,
            rows: lighting.circuits.litRows,
            braid: lounge.ship.getObjectByName('Cargo_cable_lay_alloy')?.material.emissive.getHex(),
            bakes: lighting.stats.workBakes,
            phase: h?.phase || flight.phase,
            ev: Math.log2(lounge.renderer.toneMappingExposure),
          }
        })
        console.log(id, JSON.stringify(s))
        await page.screenshot({ path: output + '/' + id + '.jpg', quality: 92 })
        return s
      }
      await page.evaluate(() => {
        const input = document.getElementById('adaptation')
        input.value = 'adaptive'
        input.dispatchEvent(new Event('change'))
        lounge.passage.trip.clock.frameDelta = () => 1000 / 60
        lounge.relays = []
        const original = lounge.ambience.relay.bind(lounge.ambience)
        lounge.ambience.relay = (x, listener, on) => {
          lounge.relays.push([x, on])
          original(x, listener, on)
        }
      })
      await page.waitForSelector('#orders:has-text("Voyage resumed")', { state: 'hidden' })
      if (name === 'alarm') {
        await page.evaluate(() => {
          lounge.passage.trip.clock.setCalendar(Date.UTC(1936, 5, 19, 23, 15))
          lounge.walk.go('Cargo hold')
          Object.assign(lounge.walk, { x: 115.1, y: 0.3, yaw: 1.75, pitch: -0.27 })
        })
        await wait(() => Math.log2(lounge.renderer.toneMappingExposure) > 0.251)
        await shot('before-alert')
        await page.click('#help')
        await page.click('#test-pirates')
        await page.waitForSelector('.pirate-alarm')
        await page.click('[data-action=close]')
        await wait(() => lounge.lighting.circuits.tripped && !lounge.passage.trip.paused)
        await page.evaluate(() => framesOfGame(45))
        await shot('alert-floor')
        await page.evaluate(() => (lounge.walk.pitch = 0.48))
        await shot('alert-cell')
        assert.ok(
          await page.evaluate(
            () => lounge.lighting.circuits.cargoOutput === 0 && lounge.lighting.holdFeed.value.z === 0,
          ),
        )
        await page.evaluate(() => {
          const { raid } = lounge.passage.trip
          for (const plane of raid.planes) while (plane.hp) raid.strike(plane)
          lounge.walk.pitch = -0.27
        })
        await wait(() => !lounge.passage.trip.raid && !lounge.lighting.circuits.tripped)
        await page.evaluate(() => framesOfGame(100))
        await shot('after-alert')
        assert.equal(await page.evaluate(() => lounge.lighting.holdFeed.value.z), 1)
        return
      }
      if (name === 'scout-fitted') {
        await page.evaluate(() => lounge.walk.go('Scout bay'))
        await page.waitForSelector('#ladder:has-text("Launch the Lark")')
        const parked = await shot('parked')
        assert.ok(parked.doors[2] > -13)
        await press('e')
        await wait(() => lounge.lighting.hold.holdDoors.value.y > 0.93)
        await shot('well')
        await wait(() => lounge.lighting.hold.holdDoors.value.z < -30)
        const free = await shot('free')
        assert.equal(free.bakes, parked.bakes)
        return
      }
      await page.evaluate(() => lounge.walk.go('Cargo hold'))
      await page.waitForSelector('#ladder:has-text("Hold & gallery")')
      const s = await shot(name + '-live')
      assert.equal(s.doors[2], -100)
      assert.equal(s.braid, 0)
      const count = s.rows
      await press('e')
      await wait(() => lounge.lighting.circuits.litRows < 10)
      await press('e')
      await wait(() => {
        const c = lounge.lighting.circuits
        return c.litRows === c.cargoRows.length
      })
      const reversed = await page.evaluate(() => lounge.relays.splice(0))
      const down = reversed.filter((v) => !v[1]).map((v) => v[0])
      assert.ok(down.length < count && down.length >= 6)
      assert.deepEqual(
        down.slice().reverse(),
        reversed.filter((v) => v[1]).map((v) => v[0]),
      )
      await press('e')
      await wait(() => !lounge.lighting.circuits.litRows)
      const dark = await shot(name + '-dark')
      await press('e')
      await wait(() => {
        const c = lounge.lighting.circuits
        return c.litRows === c.cargoRows.length
      })
      const { relays, stations, bakes } = await page.evaluate(() => ({
        relays: lounge.relays,
        stations: lounge.lighting.circuits.cargoRows.map((x) => x + 125),
        bakes: lounge.lighting.stats.workBakes,
      }))
      assert.deepEqual(relays, [
        ...stations
          .slice()
          .reverse()
          .map((x) => [x, false]),
        ...stations.map((x) => [x, true]),
      ])
      assert.equal(s.bakes, bakes)
      assert.ok(Math.abs(dark.ev - s.ev) < 0.08)
      if (name === 'empty') return

      await page.evaluate(() => lounge.walk.go('Freight hatch'))
      await page.waitForSelector('#ladder:has-text("Parachute crane")')
      await press('e')
      await page.evaluate(() => framesOfGame(10))
      assert.ok(
        await page.evaluate(() => lounge.passage.handling?.door > 0),
        'hatch must start opening with E',
      )
      await wait(() => lounge.passage.handling?.door === 1)
      await page.waitForSelector('[data-load=operate]:enabled')
      const open = await shot('open')
      assert.ok(open.doors[0] > 0.999 && open.doors[3] > 0.999)
      const { raise, travel } = crane(page)
      await raise()
      await wait(() => lounge.passage.handling?.attached && lounge.lighting.load.loadSize.value.x > 0)
      const lift = await shot('lift')
      assert.equal(lift.braid, 0x95836e)
      await travel('S04')
      const above = await shot('travel')
      assert.equal(above.bakes, lift.bakes)
      assert.ok(Math.hypot(...above.trolley.slice(0, 3).map((v, i) => v - lift.trolley[i])) > 4)
      assert.ok(await page.locator('#loading-desk').isVisible())
    },
    {
      save:
        name === 'alarm'
          ? 'docs/scout/freight/02-free-flight.json'
          : 'docs/night-watch/hold/saves/' + name + '.json',
    },
  )
