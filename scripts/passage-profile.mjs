import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { review } from './review.mjs'

const full = process.argv.includes('--full')
await review(
  'passage',
  async (page, out) => {
    await page.evaluate(() =>
      [...document.querySelectorAll('style')]
        .find((el) => el.textContent.includes('body > :not(canvas)'))
        .remove(),
    )
    await page.keyboard.press('1')
    await page.click('#sail')
    await page.click('[data-action=start]')
    const result = await page.evaluate(async (full) => {
      const w = window.lounge
      const {
        renderer,
        passage: { trip },
        lighting,
      } = w
      const gl = renderer.getContext()
      const frame = () => new Promise(requestAnimationFrame)
      for (let i = 0; i < 60; i++) await frame()
      renderer.info.autoReset = false
      w.beginRender = () => renderer.info.reset()
      const profile = (values) => {
        const sorted = values.slice().sort((a, b) => a - b)
        return [0.5, 0.95, 0.99, 1].map((q) =>
          Number(sorted[Math.ceil(sorted.length * q) - 1].toFixed(2)),
        )
      }
      const start = await frame()
      let last = start
      const samples = [],
        calls = [],
        tris = [],
        long = [],
        resources = []
      const record = () =>
        resources.push({
          km: Math.round(trip.ship.s / 1000),
          ...renderer.info.memory,
          scale: renderer.getPixelRatio(),
          probes: lighting.stats.rooms,
        })
      record()
      while (trip.phase === 'practice' && (full || last - start < 12000)) {
        const t = await frame()
        const delta = t - last
        samples.push(delta)
        calls.push(renderer.info.render.calls)
        tris.push(renderer.info.render.triangles)
        last = t
        if (delta > 50.01)
          long.push({
            km: Math.round(trip.ship.s / 1000),
            ms: Math.round(delta),
            calls: calls.at(-1),
            tris: tris.at(-1),
          })
        if (trip.ship.s / 1000 >= resources.at(-1).km + 25) record()
      }
      record()
      return {
        gpu: gl.getParameter(
          gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
        ),
        full,
        wallMs: Math.round(last - start),
        seconds: trip.realSeconds,
        metres: trip.distance,
        frames: samples.length,
        intervals: profile(samples),
        calls: profile(calls),
        triangles: profile(tris),
        longFrames: long.length,
        slowest: long.sort((a, b) => b.ms - a.ms).slice(0, 8),
        resources,
      }
    }, full)
    console.log(result)
    if (full) assert.ok(result.metres >= 299000 && result.metres < 299012)
    writeFileSync(
      out + '/profile-' + (full ? 'full' : 'short') + '.json',
      JSON.stringify(result, null, 2),
    )
  },
  { viewport: { width: 1440, height: 900 } },
)
