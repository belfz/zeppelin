// Launch in quiet Freight, then hold the clock at several survey fixes.
// Check the renderer against the real moving deck at both ends of the map.
import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import { fittedLark, patrolFlight } from './lark-fixture.mjs'
import { atField, record } from './drop-fixture.mjs'

await review('lark-landscape', async (page, out, errors) => {
  const { advance, shot, press, stop } = await captain(page, out, errors)
  page.setDefaultTimeout(20000)
  async function launch(run) {
    await page.evaluate(() => lounge.passage.enter('load'))
    await page.setInputFiles('#trip-import', {
      name: 'lark.json',
      mimeType: 'application/json',
      buffer: Buffer.from(record(run)),
    })
    await page.waitForSelector('#quadrant')
    await page.evaluate(() => {
      lounge.passage.trip.clock.frameDelta = () => 0
    })
    await press('e')
    await page.evaluate(() => lounge.walk.releaseMouse())
    await stop('Scout bay')
    await page.waitForSelector('#ladder:has-text("Launch the Lark")')
    await press('e')
    await page.waitForSelector('body.flying #sortie')
  }
  await launch(patrolFlight())
  await advance(11)

  async function fix(label, s, t, altitude, yaw, pitch) {
    await page.evaluate(
      ({ s, t, altitude, yaw, pitch }) => {
        const {
          flight: f,
          passage: { trip },
        } = lounge
        if (f.phase !== 'flying' || trip.raid || f !== trip.sortie)
          throw Error('Expected free flight')
        const a = trip.ship
        f.position
          .set(a.s - s, altitude - a.altitude, a.t - t)
          .applyQuaternion(f.carrier.toChart.clone().invert())
        f.yaw = yaw ?? Math.atan2(f.position.z, f.astern)
        f.pitch = pitch
        f.bank = 0
        f.track.set(
          -Math.cos(f.yaw) * Math.cos(pitch),
          Math.sin(pitch),
          -Math.sin(f.yaw) * Math.cos(pitch),
        )
      },
      { s, t, altitude, yaw, pitch },
    )
    await page.waitForFunction(() => {
      const { camera, flight: f, T } = lounge
      const aft = new T.Vector3(12.7, 3.55, 0).applyEuler(new T.Euler(0, -f.yaw, -f.pitch, 'YZX'))
      return aft.angleTo(camera.position.clone().sub(f.position)) < 0.003
    })
    await shot(label)
    const state = await page.evaluate(() => {
      const { camera, ship, flight: f, T } = lounge
      const surface = ship.parent.getObjectByName('Alpine districts').children[0]
      const { here, airship, bridge, fieldSite } = surface.material.uniforms
      const a = lounge.passage.trip.ship
      return {
        here: here.value.toArray(),
        ship: airship.value.toArray(),
        expected: [a.s, a.altitude, a.t],
        offset: surface.getWorldPosition(new T.Vector3()).distanceTo(f.position),
        camera: f.carrier.height(camera.position, true),
        near: camera.near,
        far: camera.far,
        range: f.distance,
        bridge: bridge.value.x,
        mast: fieldSite.value.x,
      }
    })
    assert.ok(Math.hypot(...state.here.map((p, i) => p - [s, altitude, t][i])) < 0.001)
    assert.deepEqual(state.ship, state.expected)
    assert.ok(state.offset < 0.001)
    assert.ok(state.camera > 1 && state.near > 0 && state.far >= 49000)
    assert.ok(state.range > 7500)
    return state
  }
  await fix('low-valley', 17800, 1800, 462, 0, -0.02)
  const climb = await fix('low-pull-up', 17800, 1800, 430, 0, 0.75)
  assert.ok(climb.camera < 1.65, 'Chase camera retracts clear of the slope')
  await fix('high-horizon', 17700, 1800, 4410, 0, 0)
  await fix('above-clouds', 56600, 6000, 4250, 0.5, -0.26)
  await fix('homeward', 39300, -9200, 2150, null, 0.02)
  const bridge = await fix('viaduct', 105030, 1100, 1235, 0, -0.08)
  assert.equal(bridge.bridge, 105400)
  const city = await fix('falkenau', 150800, -120200, 1090, 0.78, -0.2)
  assert.equal(city.mast, 151000)
  const far = await fix('valdora', 300400, 0, 922, null, -0.16)
  assert.equal(far.mast, 300000)
  assert.ok(far.range > far.far)
  // The actual marker must remain ahead even when its mesh has clipped.
  const marker = await page.locator('#sortie [data-instrument=hook]').boundingBox()
  assert.ok(Math.abs(marker.x + marker.width / 2 - page.viewportSize().width / 2) < 3)
  await press('m')
  const compass = await page.waitForSelector('#scout-map[open] .scout-compass')
  assert.equal(await page.locator('#scout-map .scout-reading').count(), 2)
  const { width, height } = await compass.boundingBox()
  assert.ok(width >= 120 && Math.abs(width - height) < 1)
  await shot('valdora-chart')
  await press('m')
  await page.waitForSelector('#scout-map', { state: 'hidden' })
  await advance(2)
  const moving = await page.evaluate(() => {
    const { ship, flight: f, T } = lounge
    const surface = ship.parent.getObjectByName('Alpine districts').children[0]
    return {
      range: f.distance,
      ship: surface.material.uniforms.airship.value.x,
      offset: surface.getWorldPosition(new T.Vector3()).distanceTo(f.position),
    }
  })
  assert.ok(moving.range < far.range - 100 && moving.ship > far.ship[0] + 30)
  assert.ok(moving.offset < 0.001)

  // Cross Adlergrat while the airship is still in the valley crosswind.
  // The sock stays pointed west as the wind at the Lark turns south.
  await page.reload()
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
  await launch(
    atField({
      carrier: fittedLark(),
      key: 'ridge',
      scenario: 'crosswind',
      ds: -16000,
      dt: -267,
      velocity: 20,
      level: 2050,
    }),
  )
  for (const [seconds, west] of [
    [219, true],
    [121, false],
  ]) {
    await advance(seconds, { lark: { boost: true } })
    await press('m')
    await page.waitForSelector('#scout-map[open] canvas')
    const wind = await page.evaluate(() => {
      const {
        ship,
        passage: { trip },
      } = lounge
      const town = ship.parent.getObjectByName('Parachute station · Adlergrat')
      const sock = town.children.find((child) => child.isGroup)
      const p = document.querySelector('#scout-map canvas').getContext('2d')
      // Sample the blue ink along the two possible axes of the arrow.
      const ink = (x, y) => p.getImageData(x, y, 1, 1).data[0] < 80
      return {
        visible: town.visible,
        angle: sock.rotation.y,
        west: ink(130, 167),
        south: ink(158, 195),
        pilot: trip.windAt(trip.sortie.carrier.observer),
        ship: trip.wind,
      }
    })
    assert.ok(wind.visible && Math.abs(wind.angle) < 1e-8)
    assert.notEqual(wind.pilot.s, wind.ship.s)
    assert.equal(wind.west, west)
    assert.equal(wind.south, !west)
    await press('m')
    await page.waitForSelector('#scout-map', { state: 'hidden' })
  }
  console.log('Verified independent wind at the Lark, Aurelia and Adlergrat.')
})
