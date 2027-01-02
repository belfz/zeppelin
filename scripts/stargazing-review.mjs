// Matched in-game stills, through the ordinary on-foot camera. --root may
// point to an older checkout. --label names the output in artifacts/lounge/night-watch.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { watch, captureLoop, destination, option } from './night-watch-fixture.mjs'
import { galacticChecks } from './galactic-checks.mjs'
import { starChecks } from './starlight-checks.mjs'
import { clearApron } from '../src/passage/apron.js'

const ref = JSON.parse(readFileSync('docs/stargazing/reference/xephem.json'))
const shots = {
  // watch index, compass bearing, elevation, station, starboard
  dipper: [1, 39.65, 30, -34, -44],
  cassiopeia: [1, 314.18, 34, -34, -44],
  orion: [1, 180.36, 31, -28, -40, 95],
  sisters: [1, 232.93, 42, -28, -40, 95],
  binoculars: [1, 232.93, 56.15, -28, -40, 95],
  orionMoon: [6, 180.36, 31, -28, -40, 95],
  orionDusk: [8, 180.36, 31, -28, -40, 95],
  cygnus: [0, 100, 54, -34, -44],
  rift7x: [0, 96.95, 67.23, -34, -44],
  scutum7x: [0, 177.38, 36.06, -34, 44],
  north: [0, 49, 37, -34, -44],
  south: [0, 177, 32, -34, 44],
  moon: [5, 100, 54, -34, -44],
  dusk: [7, 100, 54, -34, -44],
  aurora: [0, 49, 37, -34, -44],
  clouds: [1, 180.36, 31, -28, -40, 95],
  julyMoon: [5, 177, 32, -34, 44],
  julyDusk: [7, 177, 32, -34, 44],
  midnight: [2, 100, 54, -34, -44],
  late: [3, 100, 54, -34, -44],
  southern: [4, 321, 78, -34, -44],
  seam: [1, 175, 71, -34, -44],
}
const output = (file, data) => writeFileSync(join(destination, file), data)
const record = process.argv.includes('--record')
const bench = +option('bench', 0)
const only = option('only', '').split(',').filter(Boolean)
const images = {}
async function winterFilm(page) {
  const dir = join(destination, 'winter')
  mkdirSync(dir, { recursive: true })
  const eased = (t) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)))
  let frame = 0
  for (const [name, delta, alt, n] of [
    ['dipper', -85.47, 34, 360],
    ['orion', 52.57, 56.15, 405],
  ]) {
    const start = shots[name]
    await page.evaluate(({ start, name }) => dome.stage(start, name), { start, name })
    for (let i = 0; i < n; i++) {
      const progress = eased((i - 24) / (name === 'dipper' ? 300 : 216))
      const target = join(dir, String(frame++).padStart(4, '0') + '.png')
      if (name === 'orion' && i >= 268) {
        if (i === 268 || i === 375) await page.keyboard.press('b')
        await page.evaluate(() => dome.draw())
        await page.screenshot({ path: target })
      } else {
        const data = await page.evaluate(
          ([az, el]) => {
            dome.point(az, el)
            return dome.capture()
          },
          [start[1] + delta * progress, start[2] + (alt - start[2]) * progress],
        )
        writeFileSync(target, Buffer.from(data, 'base64'))
      }
    }
    console.log('Captured', frame, 'winter frames')
  }
}
await watch(
  async (page) => {
    await page.evaluate((ref) => {
      const { walk, camera, renderer, passage, ship, T, eyes, aurora } = lounge
      const { clock } = passage.trip
      const field = document.querySelector('#adaptation')
      field.value = 'adaptive'
      field.dispatchEvent(new Event('change'))
      renderer.setAnimationLoop(null)
      let stamp = performance.now()
      const draw = (frames = 1) => {
        for (let i = 0; i < frames; i++) window.frameCallback((stamp += 1000 / 30))
      }
      const scene = ship.parent
      const clouds = scene.getObjectByName('Valley mist and cumulus')
      let stars
      scene.traverse((node) => {
        if (node.isPoints && node.geometry.attributes.photometry) stars = node
      })
      if (!stars || !clouds || walk.level !== 'apron') throw Error('Expected the stars over the apron')
      const rad = Math.PI / 180
      function point(az, alt) {
        walk.yaw = (az - clock.observer.heading - 90) * rad
        walk.pitch = alt * rad
      }
      function stage([index, az, alt, x, y, heading = 105], name) {
        const [utc, latitude, longitude, altitude] = ref.watches[index]
        const time = Date.parse(utc)
        aurora.chance = name === 'aurora' ? 100 : 0
        aurora.seed = null
        clouds.visible = name === 'clouds'
        Object.assign(walk, { x, y })
        clock.setCalendar(time)
        clock.setObserver({ latitude, longitude, altitude, heading })
        passage.trip.ship.heading = passage.trip.ship.setHeading = heading
        point(az, alt)
        // Let the game meter settle at each stop independently of capture order.
        eyes.update = (value) => Object.getPrototypeOf(eyes).update.call(eyes, value, 0, true)
        draw(3)
        delete eyes.update
        const pos = camera.getWorldDirection(new T.Vector3())
        const bearing = T.MathUtils.euclideanModulo(
          Math.atan2(-pos.z, -pos.x) / rad + lounge.sky.heading,
          360,
        )
        if (
          Math.abs(bearing - az) > 0.01 ||
          Math.abs(Math.asin(pos.y) / rad - alt) > 0.01 ||
          clock.utcMs !== time ||
          Math.abs(clock.observer.latitude - latitude) > 0.001 ||
          aurora.visibility > 0 !== (name === 'aurora')
        )
          throw Error(
            'Camera or clock drift at ' +
              name +
              JSON.stringify({
                bearing,
                utc,
                actual: clock.utcMs,
                angle: Math.asin(pos.y) / rad,
                eye: clock.observer,
                aurora: aurora.visibility,
              }),
          )
        return {
          utc,
          ...clock.observer,
          bearing,
          alt,
          x,
          y,
          fov: camera.fov,
          zoom: camera.zoom,
          exposure: renderer.toneMappingExposure,
          sun: lounge.sky.sun.geometric,
          moon: lounge.sky.moon.geometric,
          phase: lounge.sky.moon.fraction,
          aurora: aurora.visibility,
          clouds: clouds.visible,
        }
      }
      const capture = () => {
        draw()
        return renderer.domElement.toDataURL('image/png').split(',')[1]
      }
      window.dome = { scene, clouds, stars, draw, point, stage, capture, clock, ref }
    }, ref)
    await page.addStyleTag({ content: 'body > :not(canvas,#binoculars) { opacity:0!important }' })
    for (const [name, values] of Object.entries(shots)) {
      if (only.length && !only.includes(name)) continue
      assert.ok(clearApron(values[3], values[4]))
      const glasses = name === 'binoculars' || name.endsWith('7x')
      if (glasses) {
        await page.keyboard.press('b')
        await page.evaluate(() => dome.draw(12))
      }
      const info = await page.evaluate(([values, name]) => dome.stage(values, name), [values, name])
      if (glasses) {
        assert.equal(info.zoom, 7)
        await page.evaluate(() => dome.draw())
        await page.screenshot({ path: join(destination, name + '.png') })
        await page.keyboard.press('b')
        await page.evaluate(() => dome.draw(12))
      } else {
        assert.equal(info.zoom, 1)
        output(name + '.png', Buffer.from(await page.evaluate(() => dome.capture()), 'base64'))
      }
      images[name] = info
      console.log(
        name,
        info.utc,
        'at',
        info.bearing.toFixed(2),
        info.alt,
        'FOV',
        info.fov,
        'zoom',
        info.zoom,
        'EV',
        info.exposure.toFixed(3),
      )
    }
    output('views.json', JSON.stringify(images, null, 2))
    if (record) await winterFilm(page)
    if (process.argv.includes('--check')) {
      await starChecks(page, shots, output)
      await galacticChecks(page, output)
    }
    if (bench) {
      // Include submission and GPU work, excluding vsync, encoding and file I/O.
      const timings = await page.evaluate(
        ({ shots, bench }) => {
          const { camera, renderer } = lounge
          const { stage, draw, clock } = dome
          const gl = renderer.getContext()
          const pixel = new Uint8Array(4)
          const frame = () => {
            draw()
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
          }
          const result = {}
          for (const name of ['cygnus', 'dipper', 'day', 'rift7x']) {
            stage(name === 'day' ? shots.dipper : shots[name], name)
            if (name === 'day') clock.setCalendar(Date.parse('1936-01-20T11:00:00Z'))
            if (name === 'rift7x') {
              camera.zoom = 7
              camera.updateProjectionMatrix()
            }
            for (let i = 0; i < 60; i++) frame()
            const durations = []
            for (let i = 0; i < bench; i++) {
              const start = performance.now()
              frame()
              durations.push(performance.now() - start)
            }
            durations.sort((a, b) => a - b)
            result[name] = {
              median: durations[Math.floor(0.5 * bench)],
              p95: durations[Math.floor(0.95 * bench)],
              ...renderer.info.render,
              programs: renderer.info.programs.length,
              durations,
            }
          }
          return result
        },
        { shots, bench },
      )
      output('timings.json', JSON.stringify(timings))
      for (const [name, { median, p95, calls, triangles, points }] of Object.entries(timings))
        console.log(name, median.toFixed(2), p95.toFixed(2), calls, triangles, points)
    }
  },
  { setup: captureLoop, onFoot: true, save: 'docs/night-watch/rollout/saves/apron.json' },
)
