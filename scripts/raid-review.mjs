import { review } from './review.mjs'
import assert from 'node:assert/strict'
await review('raid', async (page, out, errors) => {
  page.on('pageerror', (e) => console.log(e.stack))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(-1100))
  })
  await page.evaluate(() =>
    [...document.querySelectorAll('style')]
      .find((el) => el.textContent.includes('body > :not(canvas)'))
      .remove(),
  )
  const shot = async (name) => {
    await page.waitForTimeout(330)
    await page.screenshot({ path: out + '/' + name + '.jpg', quality: 90 })
    console.log(
      name,
      await page.evaluate(() => {
        const { flight: f, walk, camera, renderer } = lounge
        return [
          f.phase,
          f.raid?.elapsed,
          f.raid?.health,
          camera.position.toArray(),
          f.raid?.planes[0].position.toArray(),
          renderer.info.render.calls,
        ]
      }),
    )
  }
  await page.evaluate(() => {
    const { walk } = lounge
    walk.go('Aft gallery')
    walk.x = 159
    walk.yaw = 0.91
    walk.pitch = 0.01
  })
  await shot('gallery')
  const visible = await page.evaluate(() => {
    const { ship, camera } = lounge
    return ship.children
      .filter((root) => root.name.startsWith('Gallery_windows'))
      .map((root) => {
        let glass = false,
          frame = false
        root.traverseVisible((node) => {
          if (!node.isMesh || !camera.layers.test(node.layers)) return
          if (node.material.name === 'Panorama glass') glass = true
          else frame = true
        })
        return glass && frame
      })
  })
  assert.deepEqual(visible, [true, true], 'Both gallery assemblies must survive aft culling')
  await page.evaluate(() => lounge.walk.go('Promenade'))
  await page.click('#help')
  await page.click('#attack')
  await page.evaluate(() => {
    const {
      encounter,
      lighting: { circuits },
    } = lounge
    if (!circuits.tripped || encounter.start(1234)) throw Error('Duplicate raid or missing blackout')
    encounter.stop()
    circuits.toggle('dining')
    circuits.toggle('instruments')
    encounter.start(1234)
  })
  await shot('lounge')
  await page.evaluate(() => lounge.walk.go('Dining room'))
  await shot('dining')
  await page.evaluate(() => {
    const { walk, flight: f } = lounge
    walk.go('Starboard window')
    walk.yaw = f.raid.side === 1 ? Math.PI : 0
    walk.y = -11.93 * f.raid.side
    // Allow for the capture delay as the faster pair cross the promenade.
    f.raid.update(8.6 - f.raid.elapsed, f)
  })
  await shot('window')
  await page.evaluate(() => {
    const { walk, flight: f } = lounge
    walk.yaw = f.raid.side === 1 ? 0 : Math.PI
    walk.y = 11.93 * f.raid.side
    f.raid.update(8.9 + f.raid.planes[1].delay - f.raid.elapsed, f)
  })
  await shot('opposite')
  await page.evaluate(() => {
    const { walk, flight: f } = lounge
    walk.go('Aft gallery')
    walk.yaw = f.raid.side === 1 ? Math.PI : 0
    walk.pitch = 0
    const p = f.raid.planes[0]
    f.raid.update(p.period + 5.9 - f.raid.elapsed, f)
  })
  await shot('aft')
  await page.evaluate(() => {
    const { walk, flight: f } = lounge
    walk.x = 167
    walk.yaw = f.raid.side === 1 ? 0 : Math.PI
    const p = f.raid.planes[1]
    f.raid.update(p.period + p.delay + 5.73 - f.raid.elapsed, f)
  })
  await shot('aft-opposite')
  await page.evaluate(() => {
    const { walk } = lounge
    walk.go('Cargo hold')
    walk.yaw = Math.PI / 2
    walk.pitch = 0.13
  })
  await shot('hold')
  // Look along the vertical axis of the rotating lamps. A bearing-only
  // shader projects a pointed wedge onto the gas cell and the carpet.
  await page.evaluate(() => {
    Object.assign(lounge.walk, { x: 134, y: -0.5, yaw: 1.58, pitch: 0.65 })
  })
  await shot('hold-overhead')
  await page.evaluate(() => {
    lounge.walk.go('Promenade')
    Object.assign(lounge.walk, { x: 68, y: -9.6, yaw: 1.58, pitch: -0.64 })
  })
  await shot('lounge-floor')
  await page.evaluate(() => lounge.walk.go('Scout bay'))
  await shot('scout')
  await page.keyboard.press('e')
  await page.waitForTimeout(200)
  await page.evaluate(() => {
    const { flight: f } = lounge
    while (f.phase === 'launch') {
      f.update(0.05, {})
      f.raid.update(0.05, f)
    }
  })
  await shot('launch')
  await page.keyboard.down('x')
  await page.keyboard.down('Space')
  await page.waitForFunction(() => lounge.flight.raid.remaining < 5, null, {
    timeout: 22000,
  })
  await shot('guns')
  await page.keyboard.up('x')
  await page.keyboard.up('Space')
  await page.evaluate(() => {
    const { flight: f } = lounge
    for (let i = 0; i < 6500 && f.raid.health > 0.25; i++) f.raid.update(0.05, f)
  })
  await page.waitForFunction(() => lounge.flight.raid.ending > 3)
  await shot('fire')
  await page.waitForSelector('#again')
  await shot('loss')
  console.log(errors)
  await page.click('#again', { timeout: 4000 })
  await shot('retry')
  assert.equal(await page.evaluate(() => lounge.flight.raid.seed), 1234)
  await page.evaluate(() => {
    const { flight: f } = lounge
    for (let i = 0; i < 6500 && f.raid.health > 0.25; i++) f.raid.update(0.05, f)
  })
  await page.waitForFunction(() => lounge.flight.raid.ending > 4)
  await shot('aboard-fire')
  await page.click('#leave')
  assert.deepEqual(
    await page.evaluate(() => {
      const {
        lighting: { circuits },
        flight: f,
      } = lounge
      return [circuits.tripped, circuits.level('dining'), circuits.level('instruments'), f.raid]
    }),
    [false, 0, 0.24, null],
  )
  await page.evaluate(() => lounge.encounter.start(1234))
  await page.keyboard.press('e')
  await page.evaluate(() => {
    lounge.flight.update(10)
    lounge.flight.crash('Hull strike')
  })
  await page.click('#again')
  await page.keyboard.press('e')
  await page.evaluate(() => {
    const f = lounge.flight
    f.update(10)
    f.raid.update(10, f)
  })
  await page.keyboard.down('x')
  await page.keyboard.down('Space')
  await page.waitForFunction(() => lounge.flight.raid?.state === 'won', null, { timeout: 85000 })
  await shot('won')
  await page.keyboard.up('x')
  await page.keyboard.up('Space')
  await page.waitForFunction(() => !lounge.flight.raid)
  assert.deepEqual(
    await page.evaluate(() => [
      lounge.flight.phase,
      lounge.lighting.circuits.tripped,
      lounge.lighting.emergency.uniforms.alarm.value,
    ]),
    ['flying', false, false],
  )
  console.log('Victory, both losses, retry, exit, beacon and circuit recovery verified')
  await page.evaluate(() => {
    const { flight: f, encounter } = lounge
    f.resetControls()
    f.position.set(0, 0, 110)
    f.track.set(0, 0, -1)
    f.bank = f.pitch = 0
    f.yaw = Math.PI / 2
    encounter.start(1234)
  })
  await page.waitForSelector('#sight.unsafe')
  await page.keyboard.down('Space')
  await page.waitForFunction(() => lounge.flight.raid.friendlyHits >= 3)
  await page.keyboard.up('Space')
  await shot('friendly')
  assert.match(await page.locator('#raid-call').innerText(), /hit Aurelia/)
  assert.ok(await page.evaluate(() => lounge.flight.raid.health < 100 && lounge.flight.raid.hits === 0))
})
