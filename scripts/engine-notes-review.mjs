// Render through the game's own Web Audio sources, including the stock
// recording, four exhaust stacks and bridge filter. No microphone or music.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'
import { driveWorkshop } from './drive-fixture.mjs'
import { driveFor } from '../src/passage/drive.js'
import { shaftRpm } from '../src/propellers.js'
import { passageBrowser } from './passage-browser.mjs'

const mk2 = ['engine-1', 'tank-1', 'engine-2']
const builds = [[], ['engine-1'], mk2, [...mk2, 'kestrel'], [...mk2, 'albatross']]
const tunes = builds.map(ids => driveFor(driveWorkshop(...ids)))
const rpm = tunes.map(tune => shaftRpm({ rpm: 1, airspeed: tune.ahead, order: tune.ahead }, tune))
const [stock, first, second, race, quiet] = rpm
assert.equal(stock, 536)
assert.ok(stock < first && first < second && second < race && quiet < second)
assert.ok(tunes.every(tune => !shaftRpm({ rpm: 0, airspeed: 0, order: 0 }, tune)))
console.log('Full shaft RPM', rpm.map(Math.round))

const { browser } = await passageBrowser()
const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false, watch: null }, logLevel: 'error' })
const out = 'artifacts/lounge/engines'
const rate = 24000
try {
  await server.listen()
  const page = await browser.newPage()
  await page.route('**/engine-test.html', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }))
  await page.goto(server.resolvedUrls.local[0] + 'engine-test.html')
  const result = await page.evaluate(async ({ tunes, rate }) => {
    const { Ambience } = await import('/src/ambience.js')
    const audio = new Ambience([], () => {})
    const order = [0, 1, 2, 3, 4, 2, 0]
    const ctx = new OfflineAudioContext(1, rate * 6 * order.length, rate)
    audio.master = ctx.createGain()
    audio.master.connect(ctx.destination)
    await audio.load(ctx)
    audio.filter.frequency.value = 1400
    // Same command on each ship. Return through Mk II to stock on the same
    // audio graph so a stale exhaust source would register in the stop test.
    for (const [k, index] of order.entries()) {
      for (let i = 0; i < 120; i++) {
        const t = i / 20
        const power = t < 3.75 ? Math.min(1, 0.53 + 0.32 * t) : 0
        audio.motor(tunes[index], power, 0.84, 6 * k + t, true)
      }
    }
    const rendered = (await ctx.startRendering()).getChannelData(0)
    return Array.from(rendered)
  }, { tunes, rate })
  const rms = (start, end) => {
    const values = result.slice(start * rate, end * rate)
    return Math.sqrt(values.reduce((sum, x) => sum + x * x, 0) / values.length)
  }
  const peak = result.reduce((m, x) => Math.max(m, Math.abs(x)), 0)
  assert.ok(peak < 0.8 && peak > 0.1, 'peak ' + peak)
  const levels = []
  for (let t = 0; t < 42; t += 6) {
    const full = rms(t + 2.45, t + 3.75)
    levels.push(full)
    assert.ok(full > 0.012 && full > 1.18 * rms(t + 0.1, t + 0.8))
    assert.ok(rms(t + 5.85, t + 6) < 0.00015)
  }
  assert.ok(levels[3] > levels[4] * 1.1)
  console.log('Engine RMS', levels.map(n => n.toFixed(4)), 'peak', peak)
  mkdirSync(out, { recursive: true })
  const edits = [12, 18, 24].flatMap(t => result.slice(t * rate, (t + 4.85) * rate))
  writeFileSync(out + '/engines.f32le', Buffer.from(Float32Array.from(edits).buffer))
} finally {
  await browser.close()
  await server.close()
}
