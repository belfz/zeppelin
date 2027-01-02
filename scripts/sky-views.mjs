// node scripts/sky-views.mjs — a frozen night over the freight route, no full flight.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { Matrix3, Vector3 } from 'three'
import { skyAt } from '../src/astronomy.js'
import { attitude } from '../src/ship-shadows.js'
import { captain } from './captain-fixture.mjs'
import { review } from './review.mjs'

const utc = Date.parse('1936-01-20T21:00:00Z')
const catalog = JSON.parse(readFileSync('public/stars.json'))
// Identify a group in Canis Major and a low star in Pegasus by HYG J2000 RA (hours).
const anchors = { Sirius: 6.75248, Adhara: 6.9771, Wezen: 7.13986, Aludra: 7.40158, Matar: 22.7167 }

// Predict directions from the observer and the source catalogue, independently of
// the renderer’s object matrices, uniforms and point buffer. See planetarium-test.mjs
// for the separate XEphem check of the underlying equatorial transform.
function directions(clock, names) {
  assert.equal(clock.utcMs, utc)
  const sky = skyAt(clock)
  const matrix = new Matrix3().fromArray(sky.stars)
  const tilt = attitude(sky)
  return names.map((name) => {
    const matches = catalog.filter(([h]) => h === anchors[name])
    assert.equal(matches.length, 1, name)
    const [[h, d]] = matches
    const a = (h * Math.PI) / 12,
      b = (d * Math.PI) / 180
    const v = new Vector3(Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b))
    return { name, dir: v.applyMatrix3(matrix).applyQuaternion(tilt).toArray() }
  })
}

// Called in Chromium at the end of one real frame. Difference against that same
// frame without the star draw so that lamps, moonlight and reflections cannot pass.
function capture({ points, remove }) {
  return new Promise((resolve, reject) => {
    lounge.endRender = () => {
      delete lounge.endRender
      const { T, ship, camera, renderer } = lounge
      const scene = ship.parent
      const hidden = []
      let stars
      try {
        scene.traverseVisible((node) => {
          if (node.isPoints && node.material.uniforms?.eqToShip) stars = node
          if (remove && node.material?.name === remove) hidden.push(node)
        })
        if (remove === 'hull') hidden.push(ship)
        if (remove === 'clouds') {
          const clouds = scene.getObjectByName('Valley mist and cumulus')
          if (clouds?.visible) hidden.push(clouds)
        }
        if (!stars || (remove && !hidden.length)) throw Error('Missing star field or ' + remove)
        const canvas = renderer.domElement
        const { width, height } = canvas
        const png = canvas.toDataURL('image/png').split(',')[1]
        const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
        ctx.canvas.width = width
        ctx.canvas.height = height
        function pixels() {
          ctx.drawImage(canvas, 0, 0)
          return ctx.getImageData(0, 0, width, height).data
        }
        function signal() {
          const lit = pixels()
          stars.visible = false
          renderer.render(scene, camera)
          const dark = pixels()
          stars.visible = true
          return (i) => Math.max(0, lit[i] - dark[i], lit[i + 1] - dark[i + 1], lit[i + 2] - dark[i + 2])
        }
        const original = signal()
        let clear
        if (remove) {
          for (const node of hidden) node.visible = false
          renderer.render(scene, camera)
          clear = signal()
        }
        const report = {}
        for (const { name, dir } of points) {
          const p = new T.Vector3(...dir).multiplyScalar(1090).add(camera.position).project(camera)
          if (Math.abs(p.x) > 0.98 || Math.abs(p.y) > 0.98 || Math.abs(p.z) > 1)
            throw Error(name + ' outside frame')
          const u = ((1 + p.x) * width) / 2,
            v = ((1 - p.y) * height) / 2
          let total = 0,
            bare = 0,
            x = 0,
            y = 0
          // Measure the light centroid relative to the predicted subpixel centre.
          for (let j = Math.floor(v) - 3; j <= Math.floor(v) + 3; j++) {
            for (let i = Math.floor(u) - 3; i <= Math.floor(u) + 3; i++) {
              const offset = (j * width + i) * 4
              const weight = original(offset)
              total += weight
              if (clear) bare += clear(offset)
              x += weight * (i + 0.5 - u)
              y += weight * (j + 0.5 - v)
            }
          }
          report[name] = { u, v, total, bare, error: total ? Math.hypot(x, y) / total : null }
        }
        resolve({ report, png, width, height })
      } catch (e) {
        reject(e)
      } finally {
        if (stars) stars.visible = true
        for (const node of hidden) node.visible = true
        renderer.render(scene, camera)
      }
    }
  })
}

await review('sky-views', async (page, out, errors) => {
  const { press, advance } = await captain(page, out, errors)
  await page.evaluate(() => {
    const scale = document.querySelector('#render-scale')
    scale.value = 'native'
    scale.dispatchEvent(new Event('change'))
    lounge.lighting.update({ automatic: true })
    Object.getPrototypeOf(lounge.voyage).frameDelta = () => 0
    lounge.passage.enter('load')
  })
  await page.setInputFiles('#trip-import', 'docs/scout/freight/02-free-flight.json')
  await page.waitForSelector('body.at-wheel #quadrant', { timeout: 45000 })
  await page.evaluate((utc) => {
    lounge.aurora.chance = 0
    lounge.passage.trip.setCompression(1)
    lounge.passage.trip.clock.setCalendar(utc)
    for (const room of ['dining', 'lounge', 'bridge']) lounge.lighting.circuits.setLevel(room, 0)
    lounge.lighting.circuits.setLevel('instruments', 0.24)
  }, utc)

  const pose = (heading, opts = {}) =>
    page.evaluate(
      async (opts) => {
        const { heading, pitch = 0, roll = 0, station, yaw, look, orbit } = opts
        const {
          walk,
          camera,
          controls,
          passage: { trip },
        } = lounge
        Object.assign(trip.ship, { heading, setHeading: heading, pitch, roll })
        trip.clock.setObserver({ ...trip.clock.observer, heading, pitch, roll })
        if (station) walk.go(station)
        if (yaw !== undefined) walk.yaw = yaw
        if (look !== undefined) walk.pitch = look
        if (orbit) {
          controls.target.set(0, 0, 0)
          camera.position.set(...orbit)
          controls.update()
        }
        for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
      },
      { heading, ...opts },
    )

  const views = {}
  async function shot(label, names, remove, blocked) {
    const clock = await page.evaluate(() => {
      const {
        flight,
        passage: { trip },
      } = lounge
      const { observer, utcMs } = flight.carrier?.skyClock(trip.clock) ?? trip.clock
      const mode = document.querySelector('[data-mode][aria-pressed=true]').dataset.mode
      return { observer, utcMs, mode, helm: trip.helm, phase: flight.phase, bank: flight.bank }
    })
    if (label.startsWith('helm')) assert(clock.helm)
    if (label === 'lark') assert(clock.phase === 'flying' && Math.abs(clock.bank) > 1)
    const points = directions(clock, blocked ? [...names, blocked] : names)
    const { report, png, width, height } = await page.evaluate(capture, { points, remove })
    assert.deepEqual([width, height], [1280, 800])
    views[label] = { ...clock, width, height, remove, blocked, report }
    writeFileSync(out + '/' + label + '.png', Buffer.from(png, 'base64'))
    for (const name of names) {
      const { total, error } = report[name]
      assert(total > 30 && error < 0.65, label + ' ' + name + ' ' + JSON.stringify(report[name]))
    }
    if (blocked) {
      const { total, bare } = report[blocked]
      assert(bare > 100 && total < 0.02 * bare, blocked + ' leaks through the hull')
    } else if (remove) {
      const { total, bare } = report[names[0]]
      assert(
        remove === 'clouds' ? total < 0.8 * bare : total > 0.55 * bare && total < bare,
        label + ' transmission ' + total / bare,
      )
    }
    const target = report[blocked ?? names[0]]
    const transmission = remove
      ? ((100 * target.total) / target.bare).toFixed(1) + '% through ' + remove
      : ''
    console.log(
      label,
      names.map((n) => n + ' ' + report[n].error.toFixed(2) + 'px').join(', '),
      transmission,
    )
    return report
  }

  await pose(120, { look: 0.03 })
  const before = await shot('helm120', ['Aludra', 'Adhara'], 'Bridge glass')
  await pose(134, { look: 0.03 })
  const after = await shot('helm134', ['Aludra'], 'Bridge glass')
  assert(before.Aludra.u - after.Aludra.u > 100)
  await press('e')
  await pose(70, { station: 'Starboard window', look: 0.06, yaw: 0.08 })
  await shot('deck', ['Aludra', 'Adhara', 'Wezen'], 'Panorama glass')
  await press('1')
  await page.waitForSelector('[data-mode=exterior][aria-pressed=true]')
  await pose(70, { orbit: [110, -70, 220] })
  await shot('exterior', ['Sirius', 'Adhara', 'Aludra'], 'hull', 'Wezen')
  await press('2')
  await page.waitForSelector('[data-mode=cutaway][aria-pressed=true]')
  await pose(70, { orbit: [-50, -8, 250] })
  await shot('cutaway', ['Aludra', 'Adhara', 'Wezen'])
  await pose(70, { roll: 6, pitch: 2, orbit: [100, -35, 200] })
  await shot('banked', ['Adhara', 'Wezen'], 'hull', 'Aludra')
  await pose(240, { orbit: [60, -40, 240] })
  await shot('cloudscape', ['Matar'], 'clouds')

  // Launch directly from the saved cruise. Restore the exact same UTC after
  // advancing only the launch and first turn, and use the pilot’s new position.
  await press('3')
  await page.waitForSelector('[data-mode=interior][aria-pressed=true]')
  await pose(140, { station: 'Scout bay' })
  await press('e')
  await page.waitForFunction(() => lounge.flight.active)
  await advance(16)
  await advance(0.82, { lark: { turn: 1, climb: 1 } })
  await page.evaluate(async (utc) => {
    lounge.passage.trip.clock.setCalendar(utc)
    // The chase camera eases through the bank even with the simulation frozen.
    const attitude = lounge.camera.quaternion
    const last = attitude.clone()
    let steady = 0
    for (let i = 0; i < 240; i++) {
      await new Promise(requestAnimationFrame)
      steady = last.angleTo(attitude) < 0.00005 ? steady + 1 : 0
      if (steady >= 3) return
      last.copy(attitude)
    }
    throw Error('Chase camera did not settle')
  }, utc)
  await shot('lark', ['Sirius', 'Adhara', 'Aludra'])
  writeFileSync(out + '/views.json', JSON.stringify(views, null, 2) + '\n')
})
