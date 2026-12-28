import { review } from './review.mjs'

// A repeatable approach and a continuous bank, with the production HUD and auto scale.
const display = { viewport: { width: 1512, height: 900 }, deviceScaleFactor: 2 }

await review('scout-performance', async (page, out) => {
  await page.addStyleTag({ content: 'body > #sortie:not([hidden]) {display:block!important}' })
  await page.evaluate(() => {
    const { walk, lighting } = window.lounge
    lighting.update({ automatic: true })
    walk.go('Scout bay')
  })
  await page.keyboard.press('e')
  await page.waitForFunction(() => window.lounge.flight.active)
  await page.evaluate(() => {
    const { flight: f } = window.lounge
    f.update(11)
    f.position.set(350, -42, 0)
  })
  for (const turn of [false, true]) {
    if (turn) {
      await page.evaluate(() => {
        window.lounge.flight.position.set(800, 150, 500)
      })
      await page.keyboard.down('d')
    }
    const result = await page.evaluate(async () => {
      const w = window.lounge
      const times = [], scales = [], calls = [], triangles = []
      let last
      await new Promise((resolve) => {
        w.endRender = () => {
          const now = performance.now()
          if (last) times.push(now - last)
          last = now
          scales.push(w.renderer.getPixelRatio())
          calls.push(w.renderer.info.render.calls)
          triangles.push(w.renderer.info.render.triangles)
          if (times.length === 180) {
            delete w.endRender
            resolve()
          }
        }
      })
      const median = (list) => list.sort((a, b) => a - b)[90]
      const medianMs = median(times)
      return {
        minScale: Math.min(...scales),
        endScale: scales.at(-1),
        medianCalls: median(calls),
        medianTriangles: median(triangles),
        medianMs: medianMs.toFixed(1),
        p95Ms: times[170].toFixed(1),
      }
    })
    const label = turn ? 'bank' : 'approach'
    console.log(label, result)
    await page.screenshot({ path: out + '/' + label + '.jpg', quality: 94 })
  }
}, display)
