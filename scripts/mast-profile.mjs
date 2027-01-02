// Fixed freight workloads. Navigation between samples is accelerated.
// Inside each sample every display frame has its ordinary timestamp.
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import { unloadAtMast } from './receiving-fixture.mjs'
import { climb } from './departure-fixture.mjs'

const viewport = { width: 1440, height: 900 }
const deviceScaleFactor = process.argv.includes('--density=2') ? 2 : 1
const target = deviceScaleFactor === 1 ? 'masts.json' : 'masts-2x.json'
await review(
  'trials',
  async (page, out, errors) => {
    const { begin, use, lift, advance, press, stop, closer, load } = await captain(page, out, errors)
    await page.evaluate(() => {
      const change = lounge.lighting.geometryChanged
      lounge.yardEdits = []
      lounge.lighting.geometryChanged = () => {
        const start = performance.now()
        change()
        lounge.yardEdits.push({
          phase: lounge.passage.trip?.phase ?? 'inspection',
          ms: Math.round((performance.now() - start) * 100) / 100,
          workBakes: lounge.lighting.stats.workBakes,
        })
      }
    })
    await begin('quiet')
    await use()
    await lift()
    await load('bridge')
    const rows = []
    const gpu = await page.evaluate(() => {
      const w = lounge
      w.renderer.info.autoReset = false
      w.beginRender = () => w.renderer.info.reset()
      const gl = w.renderer.getContext()
      return gl.getParameter(
        gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
      )
    })
    async function sample(name, ms = 3000) {
      const row = await page.evaluate(
        async ({ name, ms }) => {
          const w = lounge,
            {
              renderer,
              passage: { trip },
            } = w
          const next = () => new Promise(requestAnimationFrame)
          const dist = (xs) => {
            xs.sort((a, b) => a - b)
            return [0.5, 0.95, 0.99, 1].map((q) => Number(xs[Math.ceil(xs.length * q) - 1].toFixed(2)))
          }
          const deltas = [],
            calls = [],
            triangles = [],
            slow = []
          const start = await next()
          let last = start
          while (last - start < ms) {
            const t = await next()
            const dt = t - last
            last = t
            const work = renderer.info.render
            deltas.push(dt)
            calls.push(work.calls)
            triangles.push(work.triangles)
            if (dt > 50.01)
              slow.push({
                frame: deltas.length,
                ms: Math.round(dt),
                km: Math.round(trip.ship.s / 1000),
                calls: work.calls,
                triangles: work.triangles,
              })
          }
          return {
            name,
            frames: deltas.length,
            intervals: dist(deltas),
            calls: dist(calls),
            triangles: dist(triangles),
            scale: renderer.getPixelRatio(),
            slow: slow.slice(0, 8),
            long: slow.length,
          }
        },
        { name, ms },
      )
      console.log(row.name, ...row.intervals, row.calls[0], row.triangles[0], row.long)
      rows.push(row)
      writeFileSync(out + '/' + target, JSON.stringify({ gpu, viewport, deviceScaleFactor, rows }, null, 2))
      assert.deepEqual(errors, [])
    }
    await sample('seeburg')
    await press('k')
    await press('k')
    await advance(1.5)
    await sample('yard')
    await page.mouse.move(447, 311)
    await page.mouse.down()
    await page.mouse.move(552, 355, { steps: 10 })
    await page.mouse.up()
    await page.waitForTimeout(1400)
    const camera = () => page.evaluate(() => lounge.camera.position.toArray())
    const manual = await camera()
    await advance(2)
    const held = await camera()
    assert.ok(Math.hypot(...held.map((x, i) => x - manual[i])) < 1)
    await climb(page)
    await press('h')
    await closer(199000)
    await sample('river')
    await press('e')
    await stop('Cargo hold')
    // The hold stop faces the switch. Turn to follow the keel toward the cabins.
    await page.evaluate(() => lounge.walk.turn(-Math.PI, 0))
    await page.keyboard.down('w')
    await sample('walkway to cabins', 5850)
    await page.keyboard.up('w')
    assert.equal(await page.textContent('#location span'), 'Cabins')
    await stop('Lounge')
    await sample('lounge')
    await press('1')
    await closer(151000)
    await sample('over pass')
    await press('2')
    await sample('cutaway')
    await press('h')
    await closer(29500)
    await press('g')
    await closer(1460)
    await sample('approach')
    await closer(400)
    await press('z')
    await advance(4.5, { lift: -1 })
    await closer(135)
    await sample('final')
    await closer(57)
    await press('l')
    await sample('winch')
    await advance(10)
    await sample('coupling', 2500)
    await advance(6)
    await unloadAtMast(page, { advance })
    await page.waitForSelector('.invoice')
    const edits = await page.evaluate(() => lounge.yardEdits)
    assert.ok(edits.length >= 5)
    assert.ok(edits.every((a, i) => !i || a.workBakes === edits[i - 1].workBakes + 1))
    console.table(edits)
    writeFileSync(
      out + '/' + target,
      JSON.stringify({ gpu, viewport, deviceScaleFactor, rows, edits }, null, 2),
    )
  },
  { viewport, deviceScaleFactor },
)
