import { review } from './review.mjs'
import assert from 'node:assert/strict'
await review('raid', async (page) => {
  const cdp = await page.context().newCDPSession(page)
  await page.evaluate(() => {
    document.querySelectorAll('style').forEach((el) => {
      if (el.textContent.includes('body > :not(canvas)')) el.remove()
    })
    lounge.walk.go('Scout bay')
  })
  await page.keyboard.press('e')
  await page.waitForFunction(() => lounge.flight.phase === 'launch')
  await page.evaluate(() => lounge.flight.update(10))
  async function sample(attack) {
    await page.evaluate((active) => {
      const { flight: f, encounter } = lounge
      encounter.stop()
      f.stow()
      f.launch()
      f.update(10)
      if (active) {
        encounter.start(1234)
        f.raid.update(9.8, f)
        lounge.walk.keys.add('Space')
      }
    }, attack)
    await page.waitForTimeout(600)
    await cdp.send('HeapProfiler.collectGarbage')
    const { usedSize } = await cdp.send('Runtime.getHeapUsage')
    const timing = await page.evaluate(async () => {
      const frames = [],
        calls = []
      let last = await new Promise(requestAnimationFrame)
      for (let i = 0; i < 120; i++) {
        const now = await new Promise(requestAnimationFrame)
        frames.push(now - last)
        calls.push(lounge.renderer.info.render.calls)
        last = now
      }
      frames.sort((a, b) => a - b)
      return {
        p50: frames[60],
        p95: frames[114],
        maxCalls: Math.max(...calls),
        ...lounge.renderer.info.memory,
      }
    })
    console.log(attack ? 'raid' : 'cruise', timing, (usedSize / 1048576).toFixed(2) + ' MiB heap')
    return timing
  }
  await sample(false)
  const first = await sample(true)
  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => {
      lounge.encounter.stop()
      lounge.encounter.start(1234)
    })
    await page.waitForTimeout(180)
  }
  const last = await sample(true)
  for (const key of ['geometries', 'textures']) assert.equal(last[key], first[key])
  await sample(false)
})
