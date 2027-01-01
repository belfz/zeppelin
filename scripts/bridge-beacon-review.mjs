// Start in cruise and advance only a few seconds of each attack. Drive the
// normal Help trigger, alarm, blackout, rifle posts and all-clear.
import assert from 'node:assert/strict'
import { captain } from './captain-fixture.mjs'
import { review } from './review.mjs'

// Look at the same piece of double-sided roof from above and below, with
// the actual bridge shader. Bypass the outer hull so it cannot hide a leak.
function roofProbe() {
  const { T, ship, renderer, lighting } = lounge
  const { alarm, beacon } = lighting.emergency.uniforms
  const lamp = beacon.value.find((b) => b.y < -18.51)
  const roof = ship
    .getObjectByName('Control_car_and_keel_ladder')
    .children.find((o) => o.material.name === 'Flight deck ivory')
  const scene = new T.Scene()
  scene.add(new T.Mesh(roof.geometry, roof.material))
  const camera = new T.OrthographicCamera(-0.45, 0.45, 0.45, -0.45, 0.01, 0.6)
  const target = new T.WebGLRenderTarget(48, 48)
  const previous = renderer.getRenderTarget()
  const sample = (on) => {
    alarm.value = on
    renderer.render(scene, camera)
    const bytes = new Uint8Array(48 * 48 * 4)
    renderer.readRenderTargetPixels(target, 0, 0, 48, 48, bytes)
    return bytes
  }
  const changed = (side) => {
    camera.position.set(lamp.x, -18.51 + side * 0.4, lamp.z)
    camera.rotation.x = -side * Math.PI / 2
    const dark = sample(false)
    const lit = sample(true)
    return lit.filter((v, i) => i % 4 === 0 && v > dark[i] + 1).length
  }
  try {
    renderer.setRenderTarget(target)
    return [changed(1), changed(-1)]
  } finally {
    alarm.value = true
    renderer.setRenderTarget(previous)
    target.dispose()
  }
}

await review(
  'bridge-beacon',
  async (page, out, errors) => {
    const { click, press, shot, advance, action } = await captain(page, out, errors)
    page.setDefaultTimeout(15000)
    await page.evaluate(() => lounge.passage.enter('load'))
    await page.setInputFiles('#trip-import', 'docs/scout/freight/02-free-flight.json')
    await page.waitForSelector('body.at-wheel #quadrant')
    await page.evaluate(() => {
      lounge.passage.trip.clock.frameDelta = () => 0
      lounge.lighting.update({ automatic: true })
    })
    await advance(4)
    const read = () =>
      page.evaluate(() => {
        const { circuits, emergency } = lounge.lighting
        const { alarm, beacon, beamAxis } = emergency.uniforms
        const i = beacon.value.findIndex((b) => b.y < -18.51)
        const panes = lounge.ship.children.filter((o) => o.userData.casementAxis)
        return {
          alarm: alarm.value,
          master: circuits.master,
          axis: beamAxis.value[i].toArray(),
          tripped: circuits.tripped,
          lights: [circuits.level('bridge'), circuits.level('instruments')],
          panes: panes.filter((o) => o.quaternion.angleTo(new lounge.T.Quaternion()) > 1.5).length,
        }
      })
    for (const time of ['day', 'night']) {
      const night = time === 'night'
      if (night) {
        await page.evaluate(() => {
          lounge.passage.trip.clock.setTime(Date.UTC(1936, 5, 2, 23))
          const c = lounge.lighting.circuits
          c.setLevel('bridge', 0)
          c.setLevel('instruments', 0.24)
          c.setMaster(false)
        })
      }
      const before = await read()
      assert.equal(before.alarm, false)
      assert.equal(before.tripped, false)
      assert.equal(before.master, !night)
      assert.deepEqual(before.lights, night ? [0, 0.24] : [1, 1])
      await shot(time + '-before')
      await click('#help')
      await click('#test-pirates')
      await page.waitForSelector('.pirate-alarm')
      await action('close')
      await page.waitForFunction(() => !lounge.passage.trip.paused)
      await advance(1.25)
      const on = await read()
      assert.ok(on.alarm && on.tripped)
      assert.equal(on.master, before.master)
      assert.deepEqual(on.lights, [0, 0])
      assert.equal(on.panes, 4)
      const clearHud = await page.evaluate(() => {
        const { camera, lighting } = lounge
        const lamp = lighting.emergency.uniforms.beacon.value.find((b) => b.y < -18.51)
        const screen = lamp.clone().project(camera)
        const x = ((1 + screen.x) * innerWidth) / 2
        const y = ((1 - screen.y) * innerHeight) / 2
        const rect = (name) => document.querySelector(name).getBoundingClientRect()
        return (
          x > rect('#lookout').right + 45 &&
          x < rect('#integrity').left - 45 &&
          y < innerHeight / 4
        )
      })
      assert.ok(clearHud, 'Lamp visible above the glass and clear of alarm HUD')
      const [outside, inside] = await page.evaluate(roofProbe)
      console.log('Roof samples lit', { outside, inside })
      assert.equal(outside, 0)
      assert.ok(inside > 500)
      await shot(time + '-sweep')
      await advance(0.25)
      const next = await read()
      const dot = on.axis[0] * next.axis[0] + on.axis[2] * next.axis[2]
      assert.ok(Math.abs(dot) < 0.01, 'A quarter-turn in 250 ms')
      await shot(time + '-bow')
      await advance(0.25)
      await shot(time + '-aft')
      await advance(0.25)
      await shot(time + '-lens')
      await press('e')
      await page.evaluate(() => {
        Object.assign(lounge.walk, { x: 42, y: 0.19, yaw: -1.57, pitch: -0.91 })
      })
      await shot(time + '-floor')
      for (const side of [1, -1]) {
        await page.evaluate((side) => {
          Object.assign(lounge.walk, { x: 43.24, y: -0.96 * side })
        }, side)
        await page.waitForSelector('#ladder:has-text("Raise rifle")')
        await press('e')
        await page.waitForSelector('#bead:not(.blocked)')
        assert.ok((await page.evaluate(() => lounge.camera.position.z)) * side > 1.86)
        await shot(time + (side === 1 ? '-port' : '-starboard'))
        await press('e')
      }
      await press('h')
      await page.waitForSelector('body.at-wheel #quadrant')
      await page.evaluate(() => {
        const { raid } = lounge.passage.trip
        for (const plane of raid.planes) while (plane.hp) raid.strike(plane)
      })
      await advance(4.1)
      await page.waitForFunction(() => !lounge.passage.trip.raid)
      const clear = await read()
      assert.ok(!clear.alarm && !clear.tripped && !clear.panes)
      assert.equal(clear.master, before.master)
      assert.deepEqual(clear.lights, before.lights)
      await shot(time + '-clear')
    }
    await page.evaluate(() => lounge.lighting.circuits.setMaster(true))
    assert.deepEqual((await read()).lights, [0, 0.24])
  },
  { viewport: { width: 1440, height: 900 } },
)
