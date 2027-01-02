// Run twice, first with --root=<bridge archive> --label=before and then
// --label=after --compare=before. Keep the HUD for the pilot's sight lines.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { storageKey } from '../src/save-file.js'
import { clocks, option, watch } from './night-watch-fixture.mjs'

const label = option('label', option('root') ? 'before' : 'after')
const folder = join('artifacts/lounge/rollout/airborne', label)
const docs = join('docs/night-watch/airborne', label)
const publish = process.argv.includes('--publish')
const compare = option('compare', '')
const old = compare && JSON.parse(readFileSync(join(folder, '..', compare, 'conditions.json')))
const shots = {}
mkdirSync(folder, { recursive: true })
if (publish) mkdirSync(docs, { recursive: true })

// The held-helm camera is fixed at 16:9. Read small squares on the dial,
// the ground through the right window and the roof beacon below the HUD.
function measure(paper) {
  const { renderer } = lounge
  return new Promise((resolve) => {
    const end = lounge.endRender
    lounge.endRender = (sky) => {
      lounge.endRender = end
      end(sky)
      const gl = renderer.getContext()
      const size = Math.round(gl.drawingBufferWidth * 0.044)
      const pixels = new Uint8Array(size * size * 4)
      const sample = (x, y, red = false) => {
        gl.readPixels(
          x * gl.drawingBufferWidth - size / 2,
          (1 - y) * gl.drawingBufferHeight - size / 2,
          size,
          size,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          pixels,
        )
        let sum = 0
        for (let i = 0; i < pixels.length; i += 4)
          sum += red
            ? pixels[i] - pixels[i + 1]
            : 0.213 * pixels[i] + 0.715 * pixels[i + 1] + 0.072 * pixels[i + 2]
        return +(sum / (size * size)).toFixed(2)
      }
      if (paper) return resolve(sample(0.5, 0.5))
      resolve({
        dial: sample(0.306, 0.58),
        terrain: sample(0.68, 0.606),
        beacon: sample(0.69, 0.174, true),
      })
    }
  })
}

async function inspect(page, final) {
  page.setDefaultTimeout(9000)
  const press = (key) => page.keyboard.press(key)
  const visible = (selector) => page.locator(selector).waitFor()
  const wheel = async (held = true) => {
    await press(held ? 'h' : 'e')
    if (held) await visible('body.at-wheel #quadrant')
    else await page.waitForFunction(() => lounge.walk.active && !lounge.passage.trip.helm)
  }
  const advance = (ticks) =>
    page.evaluate(async (ticks) => {
      const { trip } = lounge.passage
      const before = trip.steps
      trip.clock.frameDelta = () => {
        trip.clock.frameDelta = () => 0
        return (ticks * 1000) / 60
      }
      await framesOfGame(6)
      if (trip.steps - before !== ticks) throw Error('Unexpected game time')
    }, ticks)
  const shot = async (name) => {
    const { state, gain, moon, sun } = await page.evaluate(async () => {
      const {
        camera,
        eyes,
        lighting,
        passage: { trip },
      } = lounge
      const { circuits } = lighting
      await framesOfGame(3)
      // Take one settled meter reading after each cut, then use the same
      // adaptation period without moving the ship.
      const meter = eyes.update
      eyes.update = (target) => {
        delete eyes.update
        return meter.call(eyes, target, 0, true)
      }
      eyes.bridgeEV = 0
      for (let n = 0; n < 24 * 60; n++) eyes.bridgeGain(true, lounge.sky, circuits, 1 / 60)
      await framesOfGame(3)
      return {
        state: {
          utc: trip.clock.utcMs,
          observer: trip.clock.observer,
          steps: trip.steps,
          camera: [...camera.position, ...camera.quaternion].map((x) => +x.toFixed(5)),
          settings: circuits.toJSON(),
          alarm: circuits.tripped,
          width: innerWidth,
        },
        gain: lighting.bridgeGain.value,
        moon: lounge.sky.moon.elevation,
        sun: lounge.sky.sun.elevation,
      }
    })
    if (old) assert.deepEqual(state, old[name].state, name + ' must be matched')
    assert.ok(sun < -10)
    await visible('body.at-wheel #quadrant [data-value=heading]')
    for (const mark of ['course', 'track']) await visible('#quadrant [data-tape=' + mark + ']')
    const light = await page.evaluate(measure)
    if (old)
      for (const [area, luma] of Object.entries(light))
        assert.ok(Math.abs(luma - old[name].light[area]) < 4, name + ' changed ' + area)
    shots[name] = { state, gain, moon, sun, light }
    console.log(name, { gain, moon, ...light })
    await page.screenshot({ path: join(folder, name + '.png') })
    if (publish) await page.screenshot({ path: join(docs, name + '.jpg'), quality: 93 })
    // Export the exact wheel pose through the same save key the player
    // uses. Leave time frozen until the confirmation has gone away.
    if (publish && label === 'after' && ['dim', 'blackout', 'moon', 'approach'].includes(name)) {
      await press('5')
      await visible('#save-toast[data-state=saved]')
      const saved = await page.evaluate((key) => localStorage.getItem(key), storageKey('voyage'))
      const packet = JSON.parse(saved)
      assert.equal(packet.state.clock.utcMs, state.utc)
      assert.equal(packet.state.helm, true)
      assert.deepEqual(packet.cabin.lights, state.settings)
      const saves = join('docs/night-watch/rollout/saves')
      mkdirSync(saves, { recursive: true })
      writeFileSync(join(saves, name + '.json'), saved)
      await page.locator('#save-toast').waitFor({ state: 'hidden' })
    }
    return shots[name]
  }
  // Skip the walk between stations. Target the actual levers, use E, and
  // check both the saved setting and the electrical output behind the master.
  const face = async (id, hint) => {
    await page.evaluate(async (id) => {
      const { T, camera, ship, walk } = lounge
      const master = id === 'master'
      Object.assign(walk, {
        x: master ? 56.45 : 45.1,
        y: master ? 0.55 : 0.34,
        onBridge: !master,
        level: null,
        bob: 0,
      })
      await framesOfGame(2)
      const target =
        id === 'chart'
          ? new T.Box3()
              .setFromObject(ship.getObjectByName('Helm_navigation_chart'))
              .getCenter(new T.Vector3())
          : ship.children.find((n) => n.userData.switchCircuit === id).position.clone()
      const v = target.sub(camera.position).normalize()
      walk.yaw = Math.atan2(v.x, -v.z)
      walk.pitch = Math.asin(v.y)
      await framesOfGame(2)
    }, id)
    await page.locator('#ladder').filter({ hasText: hint }).waitFor()
  }
  const lever = async (id, hint, setting, output = setting) => {
    await face(id, hint)
    await press('e')
    const result = await page.evaluate(async (id) => {
      await framesOfGame(3)
      const c = lounge.lighting.circuits
      return id === 'master' ? [c.master, c.level('bridge')] : [c.setting(id), c.level(id)]
    }, id)
    assert.deepEqual(result, [setting, output], hint)
  }
  const paper = async () => {
    await face('chart', 'Read the chart')
    return page.evaluate(measure, true)
  }
  await page.evaluate((time) => {
    // The measurement entry starts fixed. Select the normal game mode.
    const mode = document.querySelector('#adaptation')
    mode.value = 'adaptive'
    mode.dispatchEvent(new Event('change'))
    lounge.passage.trip.clock.setCalendar(Date.parse(time))
  }, clocks.moonless)
  await advance(150)
  if (final) {
    await wheel()
    await visible('#beacon')
    await visible('#mast-mark')
    assert.match(await page.innerText('#route-card'), /Valdora/)
    const { x, y } = await page.locator('#mast-mark').boundingBox()
    const { width, height } = page.viewportSize()
    assert.ok(x > 0 && x < width && y > 0 && y < height)
    await shot('approach')
    return
  }

  await lever('master', 'Turn off · Master lights', false, 0)
  await lever('bridge', 'Turn off · Pilots’ cabin', 0)
  await lever('bridge', 'Turn on · Pilots’ cabin', 1, 0)
  const fullPaper = await paper()
  await wheel()
  const bright = await shot('bright')
  await wheel(false)
  await lever('instruments', 'Dim · Instruments', 0.24)
  const dimPaper = await paper()
  await wheel()
  const dim = await shot('dim')
  await press('m')
  await visible('#logbook[open] .live-chart')
  await visible('#chart-watch')
  assert.match(await page.innerText('#chart-fix'), /km\/h/)
  await press('m')
  await page.locator('#logbook[open]').waitFor({ state: 'hidden' })

  await page.click('#help')
  await page.click('#test-pirates')
  await visible('.pirate-alarm')
  assert.ok(await page.evaluate(() => lounge.passage.trip.paused))
  await page.click('[data-action=close]')
  await page.waitForFunction(() => lounge.lighting.circuits.tripped && !lounge.passage.trip.paused)
  await advance(75)
  const alarm = await shot('alarm')
  await visible('#integrity')
  await visible('#lookout')
  assert.deepEqual(alarm.state.settings, dim.state.settings)
  const axis = () =>
    page.evaluate(() => {
      const { camera, lighting } = lounge
      const { beacon, beamAxis, alarm } = lighting.emergency.uniforms
      const i = beacon.value.findIndex((b) => b.y < -18.51)
      const p = beacon.value[i].clone().project(camera)
      const x = ((1 + p.x) * innerWidth) / 2
      const y = ((1 - p.y) * innerHeight) / 2
      const rect = (selector) => document.querySelector(selector).getBoundingClientRect()
      if (
        x <= rect('#lookout').right + 45 ||
        x >= rect('#integrity').left - 45 ||
        y < 0 ||
        y > innerHeight / 4
      )
        throw Error('Alarm obscured at wheel')
      const c = lighting.circuits
      if (!alarm.value || !c.tripped || c.level('bridge') || c.level('instruments'))
        throw Error('Missing raid blackout')
      return beamAxis.value[i].toArray()
    })
  const a = await axis()
  await advance(15)
  const b = await axis()
  assert.ok(Math.abs(a[0] * b[0] + a[2] * b[2]) < 0.01, 'Beacon turns in game time')
  // Finish combat using normal hits. Allow the game to restore the prior watch.
  await page.evaluate(() => {
    const { raid } = lounge.passage.trip
    for (const plane of raid.planes) while (plane.hp) raid.strike(plane)
  })
  await advance(246)
  await page.waitForFunction(() => !lounge.passage.trip.raid && !lounge.lighting.circuits.tripped)
  const clear = await shot('all-clear')
  assert.deepEqual(clear.state.settings, dim.state.settings)
  assert.ok(alarm.light.beacon > dim.light.beacon + 30, 'Visible red beacon')
  assert.ok(Math.abs(clear.light.beacon - dim.light.beacon) < 3, 'Beacon dark after all-clear')
  assert.ok(Math.abs(clear.light.dial - dim.light.dial) < 3, 'Watch lighting restored')
  assert.deepEqual(
    await page.evaluate(() => {
      const { circuits, emergency } = lounge.lighting
      return [emergency.uniforms.alarm.value, circuits.level('bridge'), circuits.level('instruments')]
    }),
    [false, 0, 0.24],
  )

  await wheel(false)
  await lever('instruments', 'Turn off · Instruments', 0)
  const darkPaper = await paper()
  console.log('Chart luma', { fullPaper, dimPaper, darkPaper })
  assert.ok(fullPaper > dimPaper + 5 && dimPaper > darkPaper + 5)
  await wheel()
  const dark = await shot('blackout')
  assert.ok(dark.moon < 0 && dark.gain > 3)
  assert.ok(dim.light.dial > dark.light.dial + 5 && bright.light.dial > dim.light.dial + 5)
  assert.ok(Math.abs(dim.light.terrain - bright.light.terrain) < 2)
  await wheel(false)
  await lever('master', 'Turn on · Master lights', true, 1)
  await lever('bridge', 'Turn off · Pilots’ cabin', 0)
  await page.evaluate((time) => lounge.passage.trip.clock.setCalendar(Date.parse(time)), clocks.moon)
  await wheel()
  const start = await shot('moon')
  assert.ok(start.moon > 0)
  const projections = () => page.evaluate(() => lounge.lighting.stats.projections)
  const before = await projections()
  const course = () => page.getAttribute('#quadrant [data-tape=course]', 'transform')
  const bearing = await course()
  await page.keyboard.down('d')
  try {
    await advance(300)
  } finally {
    await page.keyboard.up('d')
  }
  const turn = await shot('turn')
  assert.ok(dark.light.terrain > 5 && turn.light.terrain > dark.light.terrain + 10)
  assert.ok(turn.state.observer.heading - start.state.observer.heading > 5)
  assert.ok((await projections()) > before)
  assert.notEqual(await course(), bearing)
  await press('1')
  await page.waitForFunction(
    () => lounge.passage.trip.helm && !lounge.walk.active && lounge.lighting.bridgeGain.value === 1,
  )
  await press('3')
  await page.waitForFunction(
    () => lounge.passage.trip.helm && lounge.walk.onBridge && lounge.lighting.bridgeGain.value > 1,
  )
  await visible('body.at-wheel #quadrant')
}

for (const final of [false, true])
  await watch((page) => inspect(page, final), {
    save: final ? 'docs/passage/bookmarks/03-final.json' : 'docs/scout/freight/02-free-flight.json',
  })
writeFileSync(join(folder, 'conditions.json'), JSON.stringify(shots, null, 2))
