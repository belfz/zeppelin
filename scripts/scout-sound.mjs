import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { Sortie } from '../src/sortie.js'

// Render the real Web Audio nodes on the same timeline as a straight sortie.
const f = new Sortie(JSON.parse(readFileSync('public/deck.json')))
f.launch()
f.update(5)
const frames = []
for (let i = 0; i < 12 * 60; i++) {
  const t = i / 60
  f.update(1 / 60, { boost: t >= 5 && t < 8, brake: t >= 8 })
  frames.push({ rpm: f.rpm, power: f.power, paused: t >= 11 })
}
const browser = await chromium.launch({
  channel: existsSync(chromium.executablePath()) ? 'chromium' : 'chrome',
})
try {
  const page = await browser.newPage()
  const url = 'data:text/javascript;base64,' + readFileSync('src/radial.js').toString('base64')
  const samples = await page.evaluate(async ({ url, frames }) => {
    const { radialBuffers, radialEngine } = await import(url)
    const ctx = new OfflineAudioContext(1, 12 * 24000, 24000)
    const engine = radialEngine(ctx, radialBuffers(ctx), ctx.destination)
    frames.forEach((f, i) => engine.update(f, i / 60))
    const rendered = await ctx.startRendering()
    return Array.from(rendered.getChannelData(0))
  }, { url, frames })
  const rms = (end) => {
    const block = samples.slice((end - 0.4) * 24000, end * 24000)
    return Math.sqrt(block.reduce((s, x) => s + x * x, 0) / block.length)
  }
  const peak = samples.reduce((m, x) => Math.max(m, Math.abs(x)), 0)
  const cruise = rms(5), boost = rms(8), brake = rms(11)
  console.log({ peak, cruise, boost, brake, paused: rms(12) })
  assert.ok(peak < 0.85 && cruise > 0.02)
  assert.ok(boost > cruise * 1.12 && brake < cruise * 0.8)
  assert.ok(rms(0.5) === 0 && rms(12) < 0.0001)
  if (process.argv[2]) writeFileSync(process.argv[2], Buffer.from(Float32Array.from(samples).buffer))
} finally {
  await browser.close()
}
