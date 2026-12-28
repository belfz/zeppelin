import assert from 'node:assert/strict'
import { review } from './review.mjs'

await review('scout', async (page, out, errors) => {
  page.on('pageerror', (e) => console.log(e.message))
  await page.addStyleTag({ content: 'body > #sortie:not([hidden]) {display:block!important}' })
  const shot = async (n) => {
    await page.waitForTimeout(280)
    await page.screenshot({ path: out + '/' + n + '.jpg', quality: 94 })
    assert.deepEqual(errors, [])
    console.log(
      n,
      await page.evaluate(() => {
        const { flight: f, renderer: r } = window.lounge
        return [f.phase, f.time, f.caption, r.info.render.calls]
      }),
    )
  }
  await page.evaluate(() => {
    const { walk, lighting, voyage } = window.lounge
    voyage.setTime(Date.UTC(1936, 5, 1, 13))
    lighting.update({ automatic: true })
    walk.go('Scout bay')
  })
  await shot('parked')
  await page.keyboard.press('e')
  await page.waitForFunction(() => window.lounge.flight.active, null, { timeout: 4000 })
  async function advance(t, name) {
    await page.evaluate((t) => {
      const f = window.lounge.flight
      f.update(Math.max(0, t - f.time))
    }, t)
    await shot(name)
  }
  await advance(1.7, 'doors')
  await advance(4.85, 'lower')
  const horizon = page.locator('[data-instrument=horizon]')
  await advance(7.1, 'runup')
  assert.ok(await horizon.isHidden())
  await advance(9.56, 'chase')
  await page.keyboard.press('c')
  await shot('gates')
  assert.ok(await horizon.isVisible())
  await page.keyboard.press('c')
  await page.keyboard.down('d')
  await page.waitForTimeout(210)
  await shot('bank')
  await page.waitForFunction(() => window.lounge.flight.bank > 2.35, null, { timeout: 3500 })
  await shot('inverted')
  // Return assist should also recover from an inverted approach.
  await page.keyboard.up('d')
  await page.keyboard.press('r')
  await page.evaluate(() => {
    const f = window.lounge.flight
    for (let i = 0; i < 6000 && !(f.linedUp && f.astern < 94) && f.phase === 'flying'; i++) f.update(1 / 60)
  })
  await shot('final')
  await page.keyboard.down('s')
  await page.evaluate(() => {
    const f = window.lounge.flight
    for (let i = 0; i < 2000 && f.astern > 19 && f.phase === 'flying'; i++) f.update(1 / 60, { brake: true })
  })
  await shot('approach')
  await page.waitForFunction(() => window.lounge.flight.phase === 'recover', null, { timeout: 8000 })
  await page.keyboard.up('s')
  await shot('caught')
  assert.ok(await horizon.isHidden())
  await advance(4.25, 'hoist')
  await advance(7.36, 'stow')
  await page.waitForFunction(() => window.lounge.walk.active, null, { timeout: 4000 })
  await shot('restored')
  await page.keyboard.press('2')
  await page.evaluate(() => {
    const { camera, controls } = window.lounge
    controls.minDistance = 1
    controls.target.set(17, -13, 0)
    camera.position.set(13.7, -11.8, 9.2)
    controls.update()
  })
  await shot('cutaway')
  await page.keyboard.press('3')
  await page.keyboard.press('e')
  await page.waitForFunction(() => window.lounge.flight.active)
  for (const [hour, name] of [
    [13, 'rendezvous'],
    [19, 'dusk'],
    [23, 'night'],
  ]) {
    await page.evaluate((hour) => {
      const { voyage, flight } = window.lounge
      voyage.setTime(Date.UTC(1936, 5, 1, hour))
      if (flight.phase === 'launch') flight.update(10)
      flight.position.set(95, 4, 283)
      flight.yaw = 1.29
      flight.bank = 0
      flight.pitch = 0
    }, hour)
    await shot(name)
  }
  // Check that the sky does not obscure the carrier beyond the dome radius.
  await page.evaluate(() => {
    const { voyage, flight } = window.lounge
    voyage.setTime(Date.UTC(1936, 5, 1, 13))
    flight.position.set(400, 18, 1400)
  })
  await shot('distant')
  // Exercise the real flight bindings away from the hull.
  await page.keyboard.down('w')
  await page.waitForFunction(() => window.lounge.flight.speed > 68, null, { timeout: 2000 })
  await page.keyboard.up('w')
  await page.keyboard.down('s')
  await page.waitForFunction(() => window.lounge.flight.speed < 50, null, { timeout: 2000 })
  await page.keyboard.up('s')
  assert.ok(await page.evaluate(() => Math.abs(window.lounge.flight.pitch) < 0.002))
  for (const [key, sign] of [['ArrowUp', -1], ['ArrowDown', 1]]) {
    await page.keyboard.down(key)
    await page.waitForFunction((s) => window.lounge.flight.pitch * s > 0.06, sign, { timeout: 1500 })
    await page.keyboard.up(key)
    const release = await page.evaluate(() => {
      const f = window.lounge.flight
      return { pitch: f.pitch, height: f.position.y }
    })
    await page.waitForFunction(
      ([h, s]) => (window.lounge.flight.position.y - h) * s > 3,
      [release.height, sign],
      { timeout: 3000 },
    )
    const carried = await page.evaluate(() => window.lounge.flight.pitch)
    assert.ok((carried - release.pitch) * sign > 0.008, 'Pitch should carry through release')
  }
  for (const [key, sign] of [['a', -1], ['d', 1]]) {
    await page.keyboard.down(key)
    await page.waitForFunction((s) => window.lounge.flight.bank * s > 0.6, sign, { timeout: 3000 })
    await page.keyboard.up(key)
  }
  await page.waitForFunction(() => Math.abs(window.lounge.flight.bank) < 0.002, null, { timeout: 4500 })
  for (const [key, sign] of [['q', -1], ['e', 1]]) {
    const start = await page.evaluate(() => window.lounge.flight.yaw)
    await page.keyboard.down(key)
    await page.waitForFunction(([start, sign]) => {
      const f = window.lounge.flight
      return Math.sin(f.yaw - start) * sign > 0.18 && Math.abs(f.bank) < 0.003
    }, [start, sign], { timeout: 2000 })
    await page.keyboard.up(key)
  }
  // Hold a single key. Check the rendered aircraft and camera across
  // inverted flight and the ±180° bank seam, then release on the upright pass.
  for (const [key, sign] of [['a', -1], ['d', 1]]) {
    await page.keyboard.down(key)
    await page.waitForFunction(sign => {
      const { flight: f, ship, camera, T } = window.lounge
      const plane = ship.children.find(n => n.userData.scoutPart === 'airframe')
      const up = new T.Vector3(0, 1, 0).applyQuaternion(plane.quaternion)
      return f.bank * sign > 2.75 && up.y < -0.9 && camera.up.y > 0.99
    }, sign, { timeout: 4000 })
    const heading = await page.evaluate(() => window.lounge.flight.yaw)
    await page.waitForFunction(sign => {
      const { flight: f, camera } = window.lounge
      return f.bank * sign < -0.07 && f.bank * sign > -0.32 && camera.up.y > 0.99
    }, sign, { timeout: 3000 })
    await page.keyboard.up(key)
    await page.waitForFunction(() => {
      const f = window.lounge.flight
      return !f.aerobatic && Math.abs(f.bank) < 0.018 && Math.abs(f.bankRate) < 0.04
    }, null, { timeout: 3500 })
    const after = await page.evaluate(() => window.lounge.flight.yaw)
    assert.ok(Math.abs(after - heading) < 0.14, 'Excessive yaw on rollout')
  }
  console.log('A and D each roll fully with a steady chase horizon and a smooth finish.')
  await page.keyboard.down('ArrowDown')
  await page.keyboard.down('d')
  await page.waitForFunction(() => window.lounge.flight.bank > 2.2, null, { timeout: 3500 })
  await shot('barrel')
  await page.waitForFunction(() => window.lounge.flight.bank < -1, null, { timeout: 3000 })
  await page.keyboard.up('d')
  await page.keyboard.up('ArrowDown')
  const released = await page.evaluate(() => window.lounge.flight.attitude.toArray())
  await page.waitForTimeout(300)
  const travel = await page.evaluate((q) => {
    const { T, flight } = window.lounge
    return flight.attitude.angleTo(new T.Quaternion().fromArray(q))
  }, released)
  assert.ok(travel > 0.08 && travel < 1, 'Barrel roll carries through release')
  console.log('Q and E yaw flat. Barrel rolls coast into recovery.')
  console.log('A and D reverse the bank and release to wings level.')
  console.log('W boosts, S brakes, ↑ dives and ↓ climbs. Pitch coasts after release.')

  // Read the rendered dial away from the fixed wings and pitch ladder.
  // Samples run clockwise from top left. The chase camera stays upright.
  await page.keyboard.press('Escape')
  await page.locator('#sortie .flight-menu').waitFor()
  for (const [pitch, bank, expected] of [
    [0, 0, 'SSGG'],
    [22, 0, 'SSSS'],
    [-22, 0, 'GGGG'],
    [0, 60, 'SGGS'],
    [0, -60, 'GSSG'],
    [0, 180, 'GGSS'],
  ]) {
    const colours = await horizon.evaluate(async (canvas, [pitch, bank]) => {
      const f = window.lounge.flight
      f.pitch = pitch * Math.PI / 180
      f.bank = bank * Math.PI / 180
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      const context = canvas.getContext('2d')
      const scale = canvas.width / 128
      return [[-30, -10], [30, -10], [30, 10], [-30, 10]].map(([x, y]) => {
        const [red, , blue] = context.getImageData((64 + x) * scale, (64 + y) * scale, 1, 1).data
        return blue > red ? 'S' : 'G'
      }).join('')
    }, [pitch, bank])
    assert.equal(colours, expected, 'Horizon at pitch ' + pitch + ', bank ' + bank)
  }
  console.log('Artificial horizon follows pitch and roll through inversion.')
})
