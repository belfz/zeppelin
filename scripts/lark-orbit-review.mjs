// Exercise the real pointer handlers without flying an entire route.
import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'

await review('lark-orbit', async (page, out, errors) => {
  const { press, shot, stop, advance, click } = await captain(page, out, errors)
  page.setDefaultTimeout(15000)
  const { mouse, keyboard } = page
  const input = () => page.evaluate(() => lounge.scout.input())
  const drag = async (x, y, button = 'left') => {
    await mouse.move(530, 400)
    await mouse.down({ button })
    await mouse.move(x, y, { steps: 6 })
  }
  const launch = async () => {
    await stop('Scout bay')
    await page.waitForSelector('#ladder:has-text("the Lark")')
    await press('e')
    await page.waitForSelector('body.flying #sortie')
  }
  // Measure the rendered camera relative to the moving airframe. Wait for
  // damping to settle in simulation frames, even on a slow software GPU.
  const view = () =>
    page.evaluate(async () => {
      const { camera, flight: f, T } = lounge
      const offset = new T.Vector3()
      const last = new T.Vector3()
      for (let frame = 0, still = 0; frame < 240; frame++) {
        await new Promise(requestAnimationFrame)
        offset.copy(camera.position).sub(f.position)
        still = offset.distanceTo(last) < 0.001 ? still + 1 : 0
        if (still >= 3) {
          const center = f.position.clone().project(camera)
          if (Math.abs(center.x) > 0.45 || Math.abs(center.y) > 0.45 || Math.abs(center.z) > 1)
            throw Error('Lark out of frame')
          return {
            distance: offset.length(),
            angle: Math.atan2(offset.z, offset.x),
            elevation: offset.y / offset.length(),
            position: f.position.toArray(),
          }
        }
        last.copy(offset)
      }
      throw Error('Camera never settled')
    })
  const same = (a, b) => {
    for (const key of ['angle', 'elevation', 'distance'])
      assert.ok(Math.abs(a[key] - b[key]) < 0.03, key + ' changed from ' + a[key] + ' to ' + b[key])
  }
  // Sample rendered frames, so a hard cut to the correct endpoint cannot pass.
  const sweep = async (control) => {
    const trace = await page.evaluateHandle(() => {
      const { camera, flight } = lounge
      const angles = []
      lounge.beginRender = () => {
        const eye = camera.position.clone().sub(flight.position)
        angles.push(Math.abs(Math.atan2(eye.z, eye.x)))
      }
      return angles
    })
    await control()
    const end = await view()
    await page.evaluate(() => delete lounge.beginRender)
    const frames = await trace.jsonValue()
    await trace.dispose()
    const max = Math.max(...frames)
    assert.ok(
      frames.some((a) => a > 0.1 && a < max - 0.1),
      'Expected a smooth camera sweep',
    )
    return end
  }

  // Sandbox uses the live flight clock. An orbit must not survive stowing.
  await launch()
  await page.evaluate(() => lounge.flight.update(12))
  const chase = await view()
  assert.ok(Math.abs(chase.angle) < 0.01)
  await drag(875, 400)
  assert.equal((await input()).turn, 0)
  await mouse.up()
  assert.ok(Math.abs((await view()).angle) > 1)
  await shot('sandbox-side')
  await press('Escape')
  await click('[data-flight=end]')
  await launch()
  await page.evaluate(() => lounge.flight.update(12))
  same(chase, await view())
  // Looking back toward the propeller must not project a mirrored gunsight
  // onto the aircraft. Guns still aim forward as the camera moves.
  await page.evaluate(() => lounge.encounter.start(1234))
  await page.waitForSelector('#sight')
  await drag(1155, 400)
  await mouse.up()
  assert.ok(Math.abs((await view()).angle) > 3)
  assert.ok(await page.locator('#sight').isHidden())
  await shot('sandbox-head-on')
  await press('v')
  same(chase, await view())
  assert.ok(await page.locator('#sight').isVisible())
  await press('Escape')
  await click('[data-flight=end]')

  // Freeze only the Freight clock so camera travel can be checked in isolation.
  await page.evaluate(() => lounge.passage.enter('load'))
  await page.setInputFiles('#trip-import', 'docs/scout/freight/02-free-flight.json')
  await page.waitForSelector('#quadrant')
  await page.evaluate(() => {
    lounge.passage.trip.clock.frameDelta = () => 0
  })
  await press('e')
  await page.evaluate(() => lounge.walk.releaseMouse())
  await launch()
  await advance(16)
  const behind = await view()
  await drag(935, 550)
  const neutral = await input()
  assert.deepEqual([neutral.turn, neutral.climb, neutral.rudder, !!neutral.fire], [0, 0, 0, false])
  await keyboard.down('a')
  assert.equal((await input()).turn, -1)
  await keyboard.up('a')
  await mouse.up()
  const side = await view()
  assert.ok(Math.abs(side.angle) > 1)
  assert.ok(Math.abs(side.elevation - behind.elevation) > 0.2)
  assert.match(await page.locator('.flight-camera:visible').innerText(), /V.*Chase/i)
  await advance(2)
  const moving = await view()
  assert.ok(Math.abs(moving.position[0] - side.position[0]) > 25)
  same(side, moving)
  await shot('freight-orbit')

  same(behind, await sweep(() => press('v')))
  await mouse.wheel(0, -5000)
  const near = await view()
  assert.ok(near.distance > 4 && near.distance < behind.distance - 1)
  await mouse.wheel(0, 10000)
  const far = await view()
  assert.ok(far.distance > behind.distance + 1 && far.distance < 100)
  await mouse.move(530, 400)
  await mouse.down()
  const opposite = await sweep(() => mouse.move(210, 400))
  await mouse.up()
  assert.ok(opposite.angle * side.angle < 0)
  await shot('freight-wide')
  await mouse.dblclick(530, 400)
  same(behind, await view())

  // Interrupt a captured drag before releasing the pointer. Neither the
  // chart nor the pause menu should let it resume behind the player's back.
  for (const key of ['m', 'Escape']) {
    await drag(705, 330)
    const before = await view()
    await press(key)
    await page.waitForSelector(key === 'm' ? '#scout-map[open]' : '.flight-menu')
    await mouse.move(760, 420)
    await mouse.wheel(0, 600)
    await press(key)
    await page.waitForFunction(() => !lounge.flight.paused)
    await mouse.move(900, 470)
    await mouse.up()
    same(before, await view())
    await press('v')
    same(behind, await view())
  }
  await drag(625, 305, 'right')
  const steer = await input()
  assert.ok(steer.turn > 0.5 && steer.climb > 0.5)
  await mouse.up({ button: 'right' })
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, x, y) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y }] : [] })
  await touch('touchStart', 640, 380)
  await touch('touchMove', 530, 490)
  const stick = await input()
  assert.ok(stick.turn < -0.5 && stick.climb < -0.5)
  await touch('touchEnd')
  await cdp.detach()
  same(behind, await view())
  assert.deepEqual(await input(), neutral)
  await shot('freight-chase')

  // Hold two short survey poses. Even at full zoom-out, an orbit straight
  // up under Aurelia or down over the valley must stop before the surface.
  await page.evaluate(() => lounge.flight.position.set(0, -36, 0))
  await mouse.wheel(0, 10000)
  await drag(530, 730)
  await mouse.up()
  assert.ok((await view()).distance < far.distance)
  const gap = await page.evaluate(() => {
    const { camera, flight } = lounge
    const { x, y, z } = camera.position
    return Math.hypot(y, z) - flight.nav.hull[Math.round(125 + x)]
  })
  assert.ok(gap > 0.6 && gap < 1, 'Expected a clear view just below the hull')
  await page.evaluate(() => {
    const {
      flight,
      passage: { trip },
    } = lounge
    const { s, t, altitude } = trip.ship
    flight.position
      .set(s - 17800, trip.heightAt(17800, 1800) + 10 - altitude, t - 1800)
      .applyQuaternion(flight.carrier.toChart.clone().invert())
  })
  await mouse.move(530, 745)
  await mouse.down()
  await mouse.move(530, 55, { steps: 8 })
  await mouse.up()
  assert.ok((await view()).distance < far.distance)
  const clearance = await page.evaluate(() =>
    lounge.flight.carrier.height(lounge.camera.position, true),
  )
  assert.ok(clearance >= 1.49 && clearance < 1.6, 'Expected an orbit above the terrain')
})
