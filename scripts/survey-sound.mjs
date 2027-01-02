// Render the in-game winch, engine and water sounds at capture time.
// This keeps them in sync even when WebGL needs longer to render a frame.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'
import { passageBrowser } from './passage-browser.mjs'
import { sample } from './survey-fixture.mjs'
import { advance } from './dispatch-fixture.mjs'
import { driveFor } from '../src/passage/drive.js'
import { beginDeployment } from '../src/passage/survey/deployment.js'

const run = sample('hit')
assert.equal(beginDeployment(run), '')
const lift = { ...run.deployment }
const tune = driveFor(run)
advance(run, 11.9)
const drop = run.freight[0].drop
assert.ok(drop.hit && drop.end)
const { browser, name } = await passageBrowser()
const server = await createServer({
  optimizeDeps: { entries: ['index.html'], noDiscovery: true, include: ['three'] },
  server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
  logLevel: 'error',
})
const rate = 24000
try {
  await server.listen()
  const page = await browser.newPage()
  page.on('console', (m) => console.log(m.text().slice(-110)))
  await page.route('**/winch.html', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'winch.html')
  const result = await page.evaluate(
    async ({ tune, rpm, rate, lift, drop }) => {
      const { Ambience } = await import('/src/ambience.js')
      const { surveySound } = await import('/src/passage/survey/sound.js')
      const { signals } = await import('/src/passage/signals.js')
      const audio = new Ambience([], () => {})
      const ctx = new OfflineAudioContext(2, 12 * rate, rate)
      audio.passage = true
      audio.master = ctx.createGain()
      audio.master.connect(ctx.destination)
      await audio.load(ctx)
      audio.filter.frequency.value = 1400
      // An offline suspension is a sampling boundary, not a game pause.
      audio.context = new Proxy(ctx, {
        get(target, prop) {
          if (prop === 'state') return 'running'
          const value = target[prop]
          return typeof value === 'function' ? value.bind(target) : value
        },
      })
      const heard = []
      const { sound } = signals(audio)
      const gear = surveySound(audio, {
        sound(name, level) {
          heard.push(name)
          sound(name, level)
        },
      })
      const received = { steps: lift.start, deployment: null, freight: [{}] }
      if (!(await gear.update(received))) throw Error('Splash could not load')
      received.deployment = lift
      const frames = Array.from({ length: 360 }, (_, i) => ctx.suspend(i / 30))
      const rendered = ctx.startRendering()
      for (let i = 0; i < frames.length; i++) {
        await frames[i]
        received.steps = lift.start + i * 2
        if (received.steps >= drop.start)
          received.freight[0].drop = received.steps >= drop.end ? drop : { ...drop, end: null }
        audio.motor(tune, rpm, i < 104 ? 0.53 : 0.68, ctx.currentTime, true)
        await gear.update(received)
        await ctx.resume()
      }
      const buffer = await rendered
      const left = buffer.getChannelData(0),
        right = buffer.getChannelData(1)
      const data = new Float32Array(2 * buffer.length)
      for (let i = 0; i < buffer.length; i++) {
        data[2 * i] = left[i]
        data[2 * i + 1] = right[i]
      }
      return { heard, data: new Uint8Array(data.buffer).toBase64() }
    },
    { tune, rpm: run.ship.rpm, rate, lift, drop },
  )
  for (const effect of ['lock', 'snap', 'ding'])
    assert.equal(result.heard.filter((name) => name === effect).length, 1)
  const samples = Buffer.from(result.data, 'base64')
  const pcm = new Float32Array(samples.buffer, samples.byteOffset, samples.length / 4)
  const level = pcm.reduce((m, x) => Math.max(m, Math.abs(x)), 0)
  assert.ok(level > 0.02 && level < 1)
  const dir = 'artifacts/lounge/survey/' + name
  mkdirSync(dir, { recursive: true })
  writeFileSync(dir + '/release.f32', samples)
  console.log('12 s stereo @ 24 kHz. Peak', level, '· splash at', (drop.end - lift.start) / 60, 's')
} finally {
  await browser.close()
  await server.close()
}
