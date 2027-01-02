import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { watch, captureLoop } from './night-watch-fixture.mjs'

const file = (name) => 'docs/sky/eclipse/' + name + '.json'
const first = '01-falkenau'
const destination = 'artifacts/lounge/eclipse'
mkdirSync(destination, { recursive: true })

function capture() {
  const { renderer, camera, passage, eyes, walk } = lounge
  renderer.setAnimationLoop(null)
  const field = document.querySelector('#adaptation')
  field.value = 'adaptive'
  field.dispatchEvent(new Event('change'))
  Object.getPrototypeOf(passage.trip.clock).frameDelta = () => 0
  let stamp = performance.now()
  const draw = (count = 1) => {
    while (count-- > 0) window.frameCallback((stamp += 1000 / 30))
  }
  const rad = Math.PI / 180
  // Sample the central disc and two rings in angular coordinates, so a
  // dark scene or a bright sky alone cannot make the optical checks pass.
  function optics(body) {
    const canvas = renderer.domElement
    const scale = canvas.height / (2 * Math.tan((camera.fov * rad) / 2))
    const radius = scale * Math.tan(body.angularRadius * rad)
    const size = Math.ceil(1.7 * radius)
    const ctx = document.createElement('canvas').getContext('2d')
    ctx.canvas.width = ctx.canvas.height = 2 * size
    ctx.drawImage(canvas, size - canvas.width / 2, size - canvas.height / 2)
    const pixels = ctx.getImageData(0, 0, size * 2, size * 2).data
    const zones = Array.from({ length: 3 }, () => [0, 0, 0, 0])
    for (let i = 0; i < pixels.length; i += 4) {
      const x = ((i / 4) % (2 * size)) - size + 0.5
      const y = Math.floor(i / (8 * size)) - size + 0.5
      const r = Math.hypot(x, y) / radius
      const bin = r < 0.72 ? 0 : r > 0.962 && r < 0.99 ? 1 : r > 1.25 && r < 1.6 ? 2 : -1
      if (bin < 0) continue
      for (let k = 0; k < 3; k++) zones[bin][k] += pixels[i + k]
      zones[bin][3]++
    }
    return zones.map(([r, g, b, n]) => [r / n, g / n, b / n])
  }
  function pose({ utc, aim, observer, view, field, orbit }) {
    const { clock } = passage.trip
    if (observer) clock.setObserver({ ...clock.observer, ...observer })
    if (utc) clock.setCalendar(Date.parse(utc))
    if (view) Object.assign(walk, view)
    if (orbit) {
      lounge.controls.target.set(0, 0, 0)
      camera.position.set(...orbit)
      lounge.controls.update()
    }
    if (aim) {
      draw()
      const { azimuth, elevation } = lounge.sky[aim]
      walk.yaw = (azimuth - clock.observer.heading - 90) * rad
      walk.pitch = elevation * rad
    }
    const fov = camera.fov
    if (field)
      lounge.beginRender = () => {
        camera.fov = field
        camera.updateProjectionMatrix()
      }
    // Settle both meters independently at each static stop.
    eyes.update = (value) => Object.getPrototypeOf(eyes).update.call(eyes, value, 0, true)
    draw(3)
    const { sun, moon } = lounge.sky
    for (let i = 0; i < 240; i++) eyes.watchGain(walk, lounge.sky, lounge.lighting.circuits, 0.1)
    delete eyes.update
    draw()
    const ctx = document.createElement('canvas').getContext('2d')
    ctx.drawImage(renderer.domElement, 0, 0, 64, 36)
    const pixels = ctx.getImageData(0, 0, 64, 36).data
    const mean = pixels.reduce((s, v, i) => s + (i % 4 === 3 ? 0 : v), 0) / (64 * 36 * 3)
    const result = {
      mean,
      helm: passage.trip.helm,
      phase: lounge.flight.phase,
      circuits: lounge.lighting.circuits.toJSON(),
      optics: field ? optics(lounge.sky[aim]) : null,
      mode: document.querySelector('[data-mode][aria-pressed=true]').dataset.mode,
      position: camera.position.toArray(),
      data: renderer.domElement.toDataURL('image/jpeg', 0.97).split(',')[1],
      utc: new Date(clock.utcMs).toISOString(),
      observer: (lounge.flight.carrier?.skyClock(clock) ?? clock).observer,
      zoom: camera.zoom,
      field: camera.fov,
      coverage: sun.eclipse?.obscuration ?? 0,
      transmission: moon.shadow?.transmission ?? 1,
      exposure: renderer.toneMappingExposure,
      adaptation: eyes.mode,
    }
    if (field) {
      delete lounge.beginRender
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    return result
  }
  window.studio = { pose, draw }
}

await watch(
  async (page) => {
    await page.addStyleTag({ content: 'body > :not(canvas,#binoculars) { opacity:0!important }' })
    await page.evaluate(capture)
    const press = async (key) => {
      await page.keyboard.press(key)
      await page.evaluate(() => studio.draw(12))
    }
    const load = async (name) => {
      await page.evaluate(() => {
        window.lastTrip = lounge.passage.trip
      })
      await press('p')
      await page.click('[data-action=files]')
      await page.setInputFiles('#trip-import', file(name))
      await page.click('[data-action=open-record]')
      await page.waitForFunction(() => lounge.passage.trip !== window.lastTrip && lounge.walk.active)
      await page.evaluate(() => studio.draw(6))
    }
    const frames = {}
    async function shot(name, options = {}) {
      const { data, ...meta } = await page.evaluate((opts) => studio.pose(opts), options)
      assert.equal(meta.adaptation, 'adaptive')
      assert.equal(meta.zoom, name.endsWith('-7x') ? 7 : 1)
      const path = join(destination, name + '.jpg')
      if (meta.zoom === 7) await page.screenshot({ path, quality: 97 })
      else writeFileSync(path, Buffer.from(data, 'base64'))
      frames[name] = meta
      console.log(
        name,
        meta.mode,
        meta.helm,
        meta.utc,
        meta.zoom,
        meta.coverage.toFixed(5),
        meta.transmission.toFixed(4),
        meta.mean.toFixed(2),
      )
      return meta
    }
    const peak = '1999-08-11T10:38:00Z'
    async function sequence(name, opts) {
      const before = await shot(name + '-before', { ...opts, utc: '1999-08-11T09:00:00Z' })
      const mid = await shot(name + '-peak', { ...opts, utc: peak })
      const after = await shot(name + '-after', { ...opts, utc: '1999-08-11T12:15:00Z' })
      assert.deepEqual([before.coverage, mid.coverage, after.coverage], [0, 1, 0])
      assert.ok([before, mid, after].every((m) => m.mode === mid.mode))
      assert.deepEqual(before.circuits, mid.circuits)
      assert.deepEqual(before.circuits, after.circuits)
      assert.ok(mid.mean < Math.min(before.mean, after.mean) * 0.82, name)
    }
    await shot('falkenau')
    await press('b')
    await shot('falkenau-7x')
    await shot('edge-7x', { utc: '1999-08-11T10:37:05Z' })
    await shot('rise-7x', { utc: '1999-08-11T10:38:50Z' })
    await shot('total-7x', { utc: peak })
    await press('b')
    await shot('total')
    await shot('total-detail', { aim: 'sun', field: 2.6 })
    for (const [name, time] of [
      ['edge', '10:37:05'],
      ['glint', '10:37:10'],
      ['out', '10:38:56'],
      ['partial', '10:31:00'],
    ])
      await shot(name + '-detail', { utc: '1999-08-11T' + time + 'Z', aim: 'sun', field: 2.6 })
    await shot('annular-detail', {
      utc: '2023-10-14T16:36:54Z',
      observer: { latitude: 35.084, longitude: -106.651, altitude: 100 },
      aim: 'sun',
      field: 2.6,
    })
    const [core, , halo] = frames['total-detail'].optics
    const [centre, band, sky] = frames['annular-detail'].optics
    assert.ok(core[0] < 10 && halo[2] > 85, 'Dark limb and visible corona')
    assert.ok(centre[0] < 90 && band[0] > 210 && sky[2] < 150, 'Annulus without corona')
    await load('02-alpine-express')
    await shot('express')
    await press('b')
    await shot('express-7x')
    await press('b')
    await shot('express-normal', { utc: '2026-08-13T18:16:00Z' })
    assert.ok(frames.express.mean < 0.85 * frames['express-normal'].mean)
    await load('03-seeburg')
    await shot('seeburg')
    await press('b')
    await shot('seeburg-7x')
    await press('b')
    for (const [name, time] of [
      ['early', '02:17'],
      ['in', '04:00'],
      ['deep', '05:12'],
      ['out', '06:15'],
    ])
      await shot('lunar-' + name, {
        utc: '2019-01-21T' + time + ':00Z',
        aim: 'moon',
        field: 1.75,
        view: { x: -25, y: -42 },
      })
    const [copper] = frames['lunar-deep'].optics
    assert.ok(copper[0] > 45 && copper[0] > 2.5 * copper[2] && frames['lunar-early'].optics[0][2] > 130)
    await load('04-hochgrat')
    await sequence('wheel', { view: { pitch: -0.32 } })
    await page.evaluate(() => {
      const lights = lounge.lighting.circuits
      const initial = lights.level('instruments')
      if (!(initial > 0)) throw Error('Expected live instrument lights')
      lights.setMaster(false)
      studio.pose({ utc: '1999-08-11T10:38:00Z' })
      if (lights.level('instruments') !== initial || lights.level('bridge')) throw Error('Master bypass')
      lights.blackout(true)
      studio.pose({ utc: '1999-08-11T12:15:00Z' })
      if (!lights.tripped || lights.level('instruments')) throw Error('Blackout ended with eclipse')
      lights.blackout(false)
      lights.setMaster(true)
    })
    await press('1')
    await sequence('valley', { orbit: [155, 17, 238] })
    await press('3')
    await press('e')
    await page.evaluate(() => lounge.walk.go('Starboard window'))
    await sequence('promenade', { view: { yaw: -0.34, pitch: -0.1 } })
    await press('2')
    await sequence('cutaway', { orbit: [-76, 32, 220] })
    await press('3')
    await page.evaluate(() => lounge.walk.go('Scout bay'))
    await press('e')
    await page.evaluate(() => {
      const r = lounge.passage.trip
      if (!lounge.flight.active) throw Error('Expected launch')
      const tick = (s, keys) => r.advance(s, (dt, v) => r.step(dt, v, keys))
      tick(16, {})
      tick(0.82, { lark: { turn: 1, climb: 1 } })
      r.clock.disconnect()
      studio.draw(60)
    })
    await sequence('lark', {})
    assert.ok(frames['wheel-peak'].helm)
    assert.equal(frames['valley-peak'].mode, 'exterior')
    assert.equal(frames['cutaway-peak'].mode, 'cutaway')
    assert.notDeepEqual(frames['wheel-peak'].observer, frames['lark-peak'].observer)
    assert.equal(frames['lark-peak'].phase, 'flying')
    writeFileSync(join(destination, 'views.json'), JSON.stringify(frames, null, 2) + '\n')
  },
  { setup: captureLoop, onFoot: true, save: file(first) },
)
