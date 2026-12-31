import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import { apron, clearApron, fieldName } from '../src/passage/apron.js'
import { berthHeight } from '../src/passage/mooring.js'

const viewport = { width: 1600, height: 1000 }
const before = process.argv.includes('--before')
const profile = process.argv.includes('--profile')
const port = process.argv.includes('--north')
  ? 'falkenau'
  : process.argv.includes('--return')
    ? 'valdora'
    : 'seeburg'
await review(
  'helm-236/' + (before ? 'before' : 'after') + (port === 'seeburg' ? '' : '/' + port),
  async (page, out, errors) => {
    const { begin, stop, press, click, action } = await captain(page, out, errors)
    await begin('quiet', 'apron', port)
    await stop(fieldName)
    await page.evaluate(() => {
      const { renderer } = lounge
      renderer.info.autoReset = false
      lounge.beginRender = () => renderer.info.reset()
      lounge.passage.trip.clock.frameDelta = () => 0
      lounge.lighting.update({ automatic: true })
    })
    const frames = {}
    async function record(view, dusk = false, measure = false) {
      const label = view + (dusk ? '-dusk' : '-day')
      await page.evaluate(
        (dusk) =>
          lounge.passage.trip.clock.setTime(Date.UTC(1936, 5, 1, ...(dusk ? [19, 40] : [10, 23]))),
        dusk,
      )
      const hide = await page.addStyleTag({
        content: 'body > :not(canvas){display:none!important}',
      })
      await page.waitForTimeout(720)
      frames[label] = await page.evaluate(
        async (n) => {
          const { camera, renderer } = lounge,
            samples = []
          let t = await new Promise(requestAnimationFrame)
          for (let i = 0; i < n; i++) {
            const now = await new Promise(requestAnimationFrame)
            samples.push(now - t)
            t = now
          }
          samples.sort((a, b) => a - b)
          const { calls, triangles } = renderer.info.render
          return {
            position: camera.position.toArray(),
            angles: camera.quaternion.toArray(),
            zoom: camera.zoom,
            scale: renderer.getPixelRatio(),
            calls,
            triangles,
            ...(n
              ? { median: samples[Math.floor(0.5 * n)], p95: samples[Math.floor(0.95 * n)] }
              : {}),
          }
        },
        profile && measure ? 120 : 0,
      )
      const f = frames[label]
      assert.equal(f.scale, 1)
      console.log(
        label,
        f.position.map((x) => +x.toFixed(2)),
        f.zoom,
        f.calls,
        f.triangles,
        f.median?.toFixed(2),
        f.p95?.toFixed(2),
      )
      await page.screenshot({ path: out + '/' + label + '.jpg', quality: 97 })
      await hide.evaluate((el) => el.remove())
      assert.deepEqual(errors, [])
    }
    const field = async (label, x, y, tx, tz, zoom = false, dusk = false) => {
      assert.ok(clearApron(x, y))
      const yaw = Math.atan2(tx - x, -y)
      const pitch = Math.atan2(tz + berthHeight - apron.surface - 1.66, Math.hypot(tx - x, y))
      await page.evaluate((p) => Object.assign(lounge.walk, p, { bob: 0 }), { x, y, yaw, pitch })
      if (zoom) {
        await press('b')
        await page.waitForFunction(() => lounge.camera.zoom === 7)
      }
      await record(label, false, true)
      assert.equal(frames[label + '-day'].zoom, zoom ? 7 : 1)
      if (dusk) await record(label, true)
      if (zoom) {
        await press('b')
        await page.waitForFunction(() => lounge.camera.zoom === 1)
      }
    }
    await field('apron', 26, -44, 43.75, -19.94, true, true)
    await field('starboard', 64, 38, 44.38, -19.93, true)
    await field('three-quarter', 36.2, -4.25, 41.36, -19.97, false, true)
    await field('wheel', 39.2, -10.65, 43.06, -21.5, true, true)
    await field('tread', 35.6, 4.3, 43, -21.52, true)
    await field('aft', 218.8, 10.6, 217, -22.85, true)
    await field('beneath', 43.8, 1.56, 43.25, -20.97)
    await field('stern', 51.6, 4.52, 46.94, -19.89)
    await field('nose', 33.7, -1.7, 39.6, -19.6)
    if (port !== 'seeburg') return
    await click('#halt')
    await action('files')
    await page.setInputFiles('#trip-import', 'docs/passage/bookmarks/02-silver-pass.json')
    await action('open-record')
    await page.waitForFunction(() => lounge.passage.trip.phase === 'cruise')
    await press('h')
    await page.waitForFunction(() => lounge.passage.trip.helm)
    await page.evaluate(() => {
      lounge.passage.trip.clock.frameDelta = () => 0
    })
    await record('helm', false, true)
    await record('helm', true)
    await press('e')
    await page.waitForFunction(() => !lounge.passage.trip.helm)
    await press('1')
    const orbit = async (x, y, z, at) =>
      page.evaluate(
        ([x, y, z, at]) => {
          const { camera, controls } = lounge
          controls.target.set(at - 125, at > 125 ? -22.3 : -19.96, 0)
          camera.position.set(x - 125, z, -y)
          controls.update()
        },
        [x, y, z, at],
      )
    await orbit(38, 27.5, -21.56, 44)
    await record('flight', false, true)
    await record('flight', true)
    await orbit(56, -25.34, -25.94, 44)
    await record('bank')
    await orbit(210, 27, -26, 217)
    await record('tail')
    await press('2')
    await orbit(31, -26, -21.54, 44)
    await record('cutaway', false, true)

    // Inspection lens only. The flight and bank frames above use the normal
    // orbit limit. Move closer here to show the seams in a 1:1 comparison.
    await press('1')
    await page.evaluate(() => (lounge.controls.minDistance = 11))
    await orbit(38.1, -11.64, -21.89, 43.9)
    await record('close')
    await record('close', true)
    writeFileSync(out + '/frames.json', JSON.stringify(frames, null, 2) + '\n')
  },
  { viewport, deviceScaleFactor: 1 },
)
