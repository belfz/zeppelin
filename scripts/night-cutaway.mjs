// Compare the real cutaway to the same frame with all compartments visible.
// Cover both door positions and both sides of the docked ship. No clock or camera
// movement can take place between the two pixel reads.
import assert from 'node:assert/strict'
import { visibleLayers } from '../src/visibility.js'
import { watch } from './night-watch-fixture.mjs'

const full = visibleLayers('cutaway', { x: 0, y: -14, z: 0 })
await watch(
  async (page) => {
    await page.keyboard.press('2')
    await page.waitForSelector('[data-mode=cutaway][aria-pressed=true]')
    const checks = await page.evaluate(async (full) => {
      const {
        renderer,
        controls,
        camera,
        ship,
        doors,
        passage: { trip },
      } = lounge
      const gl = renderer.getContext()
      const a = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4)
      const b = new Uint8Array(a.length)
      function draw(pixels) {
        renderer.render(ship.parent, camera)
        gl.readPixels(
          0,
          0,
          gl.drawingBufferWidth,
          gl.drawingBufferHeight,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          pixels,
        )
        return renderer.info.render.calls
      }
      const result = []
      const compare = () => {
        const mask = camera.layers.mask
        const draws = draw(a)
        camera.layers.mask |= full
        const total = draw(b)
        camera.layers.mask = mask
        let changed = 0,
          peak = 0
        for (let i = 0; i < a.length; i += 4) {
          const d = Math.max(
            Math.abs(a[i] - b[i]),
            Math.abs(a[i + 1] - b[i + 1]),
            Math.abs(a[i + 2] - b[i + 2]),
          )
          if (d) changed++
          if (d > peak) peak = d
        }
        result.push({
          pose: camera.position.toArray().map((n) => +n.toFixed(2)),
          draws,
          total,
          changed,
          peak,
        })
      }
      await framesOfGame(12)
      compare()
      const views = [
        [68, -14.5, 14],
        [90, -14.5, 15],
        [68.01, -15.96, 14],
        [89.99, -15.99, 13],
        [68, -7, 44],
        [90, 0, 44],
        [79, -12, 12],
        [79, -14.5, 10.1],
        [79, -15, 140],
        [78, 20, 220],
        [60, -3, 21],
        [97, -3, 21],
        [79, 10, 4],
        [53, 26, 80],
        [110, 30, 79],
        [30, 27, 4],
        [134, 32, 3],
        [60, -14, 0],
        [91, -18, 8],
        [91, -13.1, 45],
        // Just inside and outside the shadow of each end bulkhead.
        [66, -15.99, 12.01],
        [92, -15, 12.01],
        [60, -14.5, 19],
        [98, -14.5, 19],
        [48, -14, 15.99],
        [48, -14, 16.01],
        [110, -14, 15.99],
        [110, -14, 16.01],
        [18, -15.7, 40.01],
        [140, -15.7, 40.01],
        [18, 10, 140],
        [140, 10, 140],
      ]
      for (const phase of [0, 1]) {
        trip.clock.setCalendar(Date.UTC(1936, 5, 3, phase ? 11 : 22, 30))
        doors.restore(doors.snapshot().map((d) => ({ ...d, phase, goal: phase })))
        for (const [station, y, z] of views)
          for (const sign of [-1, 1]) {
            controls.target.set(-46, -14.4, 0)
            camera.position.set(station - 125, y, sign * z)
            controls.update()
            await framesOfGame(2)
            compare()
          }
      }
      return result
    }, full)
    const masked = checks.filter((c) => c.draws < c.total)
    const bad = checks.filter((c) => c.changed)
    console.log(
      'Initial cutaway',
      checks[0],
      'masked',
      masked.length,
      'of',
      checks.length,
      'different',
      bad.length,
      bad.slice(0, 5),
    )
    assert.ok(checks.some((c) => c.total - c.draws >= 300))
    assert.ok(masked.length >= 80)
    assert.deepEqual(bad, [])
  },
  { onFoot: true, save: 'docs/night-watch/rollout/saves/apron.json' },
)
