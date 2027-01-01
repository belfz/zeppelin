import assert from 'node:assert/strict'
import { build } from 'vite'
import { review } from './review.mjs'
import { pilot } from './drop-browser.mjs'
import { fieldRun, gaugeParts, assisted } from './trim-fixture.mjs'
import { releases } from '../src/passage/catalogue.js'
import { trimShots } from '../src/passage/drop/trim-instruments.js'

// Before the controls shelf ships, exercise the standalone installation
// against the real pedestal and deck lighting in the measurement build.
// Released builds must supply the hardware through the normal registry.
async function workshop(page) {
  if (releases.controls) return
  const [bundle] = await build({
    configFile: false, logLevel: 'error',
    build: {
      lib: { entry: 'src/passage/drop/trim-instruments.js', name: 'trimBench', formats: ['iife'] },
      write: false,
      rolldownOptions: { external: ['three'], output: { globals: { three: 'lounge.T' } } },
    },
  })
  await page.addScriptTag({ content: bundle.output[0].code })
  await page.evaluate(() => {
    const { ship, lighting: deckLighting, passage } = lounge
    const shop = trimBench.trimInstruments({ ship, deckLighting })
    let previous
    lounge.beginRender = () => {
      const r = passage.trip
      if (r !== previous) {
        shop.sync(new Set(Object.keys(r?.upgrades ?? {})))
        previous = r
      }
      shop.update(r)
    }
  })
}

await review('parachute/trim', async (page, out, errors) => {
  const { press, shot, loadFlight, wait, advance } = await pilot(page, out, errors)
  await workshop(page)
  const read = () => page.evaluate(() => {
    const { ship, passage } = lounge
    const part = (name) => ship.getObjectByName('S04 ' + name)
    return {
      fore: part('fore needle')?.rotation.z,
      side: part('side needle')?.rotation.z,
      roll: part('roll beam')?.rotation.z,
      lift: part('lift slide')?.position.x,
      lit: ship.getObjectByName('S04_automatic_trim_lamp')?.material.emissiveIntensity,
      trim: passage.trip.trim,
    }
  })
  async function visit(run) {
    await loadFlight(run)
    await press('e')
    await page.evaluate(() => {
      lounge.passage.trip.clock.frameDelta = () => 0
      lounge.walk.go('Freight hatch')
    })
    await advance(0.1)
  }
  async function frame(name, view) {
    const hide = await page.addStyleTag({ content: 'body > :not(canvas) {display:none!important}' })
    await page.evaluate(([eye, aim, fov]) => {
      const { camera, beginRender } = lounge
      const old = camera.clone()
      lounge.beginRender = () => {
        beginRender?.()
        camera.position.set(...eye)
        camera.lookAt(...aim)
        camera.fov = fov
        camera.updateProjectionMatrix()
      }
      lounge.restoreCamera = () => {
        lounge.beginRender = beginRender
        camera.copy(old)
      }
    }, view)
    await shot(name)
    await page.evaluate(() => lounge.restoreCamera())
    await hide.evaluate((node) => node.remove())
  }
  async function enter() {
    await press('e')
    await wait('idle')
    await advance(1.4)
    assert.ok(await page.locator('#drop-board canvas').isVisible())
    assert.match(await page.locator('.weight').innerText(), /Now.*After release/)
  }
  const gauge = page.locator('#load-gauge')
  const drive = gauge.locator('.auto-trim')
  async function lowerFirst() {
    await press('e')
    await advance(2)
    await wait('raised')
    for (const [key, seconds] of [['d', 1.38], ['w', 1.98]]) {
      await page.keyboard.down(key)
      await advance(seconds)
      await page.keyboard.up(key)
      await advance(0.45)
    }
    await press('e')
    await advance(5.5)
    await wait('staged')
    // Let the sling draw again after the camera cuts below the hull.
    await advance(0.05)
    assert.match(await gauge.innerText(), /On hook · 1/)
    assert.match(await drive.innerText(), /List at limit/)
  }
  async function parked() {
    const release = page.locator('[data-load=operate]')
    for (let i = 0; i < 80 && await release.isDisabled(); i++) await advance(0.25)
    assert.ok(await release.isEnabled())
    assert.match(await release.innerText(), /Release/)
  }
  const checkCase = () => page.evaluate(() => {
    const { T, ship, passage } = lounge
    const h = passage.handling
    const item = h.item || h.pickup
    const crate = ship.children.find((n) => n.userData.orderId === item.id)
    if (!crate?.visible) throw Error('Missing case at ' + h.stage)
    const { min, max } = new T.Box3().setFromObject(crate, true)
    const bounds = new T.Box2()
    for (const x of [min.x, max.x])
      for (const y of [min.y, max.y])
        for (const z of [min.z, max.z]) {
          const point = new T.Vector3(x, y, z).project(passage.target())
          bounds.expandByPoint(new T.Vector2(
            (point.x + 1) * innerWidth / 2,
            (1 - point.y) * innerHeight / 2,
          ))
        }
    for (const id of ['#drop-board', '#load-gauge', '.crane-head', '.crane-controls']) {
      const { left, right, top, bottom } = document.querySelector(id).getBoundingClientRect()
      if (bounds.intersectsBox(new T.Box2(new T.Vector2(left, top), new T.Vector2(right, bottom))))
        throw Error(item.bay + ' obscured by ' + id + ' at ' + innerWidth)
    }
  })
  await visit(fieldRun('valley', []))
  assert.equal((await read()).fore, undefined)
  await enter()
  assert.ok(!await gauge.isVisible())
  await shot('valley-stock')
  await press('h')
  await visit(fieldRun('valley', gaugeParts))
  assert.equal((await read()).roll, undefined)
  for (const [i, view] of trimShots.gauge.entries()) await frame('gauge-' + i, view)
  await enter()
  assert.match(await gauge.innerText(), /Best balance · 3/)
  assert.match(await gauge.innerText(), /136% Stern/)
  assert.ok(!await drive.isVisible())
  await shot('valley-gauge')
  await press('h')

  await visit(fieldRun('ridge', assisted, { lock: true }))
  const idle = await read()
  assert.ok(Math.abs(idle.fore + idle.trim.fore * Math.PI / 2) < 1e-6)
  assert.equal(idle.lift, -45)
  assert.ok(idle.lit > 0)
  await shot('pedestal')
  for (const [i, view] of trimShots['auto-trim'].entries()) await frame('servo-' + i, view)
  await enter()
  for (const [width, height] of [[1024, 600], [1280, 720], [1600, 960]]) {
    await page.setViewportSize({ width, height })
    await shot('ridge-' + width)
    await checkCase()
    assert.ok(await gauge.evaluate((el) => {
      const rect = el.getBoundingClientRect()
      const field = el.parentElement.getBoundingClientRect()
      return rect.top >= field.top && rect.bottom <= field.bottom && rect.right <= field.right &&
        rect.left > innerWidth * 0.7 && el.scrollWidth <= el.clientWidth + 1
    }))
  }
  await lowerFirst()
  const loaded = await read()
  assert.ok(loaded.side < 0 && idle.side > 0 && loaded.roll > 0.65)
  await shot('ridge-staged')
  await checkCase()
  await parked()
  await press('e')
  await advance(0.25)
  await wait('reeling')
  assert.match(await drive.innerText(), /Lift at limit/)
  assert.equal((await read()).lift, 33)
  await shot('ridge-inflating')
  await advance(5.1)
  await wait('idle')
  assert.equal(await page.evaluate(() => lounge.passage.trip.freight[0].location), 'delivered')
  await press('Escape')
  await advance(0.1)
  await frame('servo-working', trimShots['auto-trim'].at(-1))
  await enter()
  await page.evaluate(() => {
    const r = lounge.passage.trip
    r.ship.gyro = false
    r.gyropilot.state = 'blown'
  })
  await advance(0.1)
  assert.match(await drive.innerText(), /No power/)
  const dark = await read()
  assert.equal(dark.lit, 0)
  assert.equal(Math.abs(dark.roll), 0)
  assert.equal(dark.lift, -45)
  await shot('no-power')
  for (const [width, height] of [[1280, 720], [1024, 600], [860, 550]]) {
    await page.setViewportSize({ width, height })
    await shot('case-2-' + width)
    await checkCase()
  }
  await press('h')
  await page.setViewportSize({ width: 1280, height: 720 })
  await visit(fieldRun('valley', assisted, { pads: ['P06', 'S02', 'P03'] }))
  await enter()
  for (const [width, height] of [
    [1440, 900], [1280, 720], [1280, 800], [1024, 768], [860, 550], [768, 1024], [430, 934],
  ]) {
    await page.setViewportSize({ width, height })
    await shot('aft-' + width + '-' + height)
    await checkCase()
  }
  await press('h')
  for (const pads of [
    ['P02', 'P03', 'S06'], ['P05', 'P02', 'S03'], ['S02', 'P03', 'P06'],
    ['S03', 'P02', 'P06'], ['S06', 'P02', 'P03'],
  ]) {
    await page.setViewportSize({ width: 1024, height: 768 })
    await visit(fieldRun('valley', assisted, { pads }))
    await enter()
    await checkCase()
    await press('h')
  }
  await page.setViewportSize({ width: 1280, height: 720 })
  await visit(fieldRun('ridge', []))
  assert.equal((await read()).fore, undefined)
  assert.equal((await read()).roll, undefined)
  await enter()
  assert.ok(!await gauge.isVisible())
  await press('h')

  // Deliberately ignore the original ceiling warning on a fully fitted ship.
  await visit(fieldRun('ridge', assisted, { lock: true, level: 1579.8 }))
  await enter()
  await lowerFirst()
  await parked()
  const warning = page.locator('#drop-board .drop-warning')
  assert.match(await warning.innerText(), /Lift may exceed ceiling/)
  await shot('ridge-ceiling')
  await press('e')
  await advance(3)
  assert.match(await warning.innerText(), /Case 1 lost/)
  await shot('ridge-miss')
  await advance(2.4)
  await wait('idle')
  assert.equal(await page.evaluate(() => lounge.passage.trip.freight[0].location), 'lost')
}, { viewport: { width: 1600, height: 960 } })
