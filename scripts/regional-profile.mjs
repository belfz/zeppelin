// Run on a production build, outside other graphics workloads. Compare the
// same exported games on both builds with ordinary, unscaled frame times.
import assert from 'node:assert/strict'
import { mkdirSync, statSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { passageBrowser, openGame } from './passage-browser.mjs'

const before = process.argv.includes('--before')
const root = 'artifacts/lounge/region'
const build = before ? root + '/base' : 'dist'
const { browser, name } = await passageBrowser()
const server = await preview({
  build: { outDir: build },
  preview: { host: '127.0.0.1', port: 0, open: false },
  logLevel: 'error',
})
const viewport = { width: 1280, height: 720 }
const fixtures = ['01-departure', '02-silver-pass', '03-final'].map((key) => [
  'docs/passage/bookmarks/' + key + '.json',
  key,
])
if (!before)
  fixtures.push(
    ...process.argv
      .slice(2)
      .filter((s) => s.endsWith('.json'))
      .map((s) => [s, s.split('/').pop().split('.')[0]]),
  )
const results = {
  viewport,
  name,
  version: browser.version(),
  portableBytes: statSync(build + '/Aurelia.html').size,
  reliefBytes: statSync(build + '/relief.bin').size,
  samples: [],
}
async function measure([file, label], offline) {
  const page = await browser.newPage({ viewport, offline })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (offline && /^https?:/.test(r.url())) errors.push(r.url())
  })
  const session = await page.context().newCDPSession(page)
  try {
    await openGame(
      page,
      offline ? pathToFileURL(build + '/Aurelia.html').href : server.resolvedUrls.local[0],
    )
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
    await page.click('[data-title=load]')
    await page.setInputFiles('#trip-import', file)
    await page.waitForSelector('#route-card')
    await page.evaluate(async () => {
      for (let i = 0; i < 60; i++) await new Promise(requestAnimationFrame)
    })
    await session.send('HeapProfiler.collectGarbage')
    const heap = await session.send('Runtime.getHeapUsage')
    const stats = await page.evaluate(async () => {
      const next = () => new Promise(requestAnimationFrame)
      for (let i = 0; i < 20; i++) await next()
      const canvas = document.getElementById('view')
      const gl = canvas.getContext('webgl2')
      const gpu = gl.getParameter(
        gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
      )
      const samples = []
      const start = await next()
      let last = start
      while (last - start < 4000) {
        const now = await next()
        samples.push(now - last)
        last = now
      }
      samples.sort((a, b) => a - b)
      const p = (q) => +samples[Math.ceil(samples.length * q) - 1].toFixed(2)
      return {
        gpu,
        width: canvas.width,
        height: canvas.height,
        frames: samples.length,
        ms: [p(0.5), p(0.95), p(0.99)],
        over50: samples.filter((x) => x > 50.01).length,
      }
    })
    assert.deepEqual(errors, [])
    const mb = (n) => +(n / 1048576).toFixed(1)
    results.gpu = stats.gpu
    delete stats.gpu
    const sample = {
      label,
      offline,
      ...stats,
      heapMiB: mb(heap.usedSize),
      buffersMiB: mb(heap.backingStorageSize),
    }
    results.samples.push(sample)
    console.log(JSON.stringify(sample))
  } finally {
    await page.close()
  }
}
try {
  for (const offline of [false, true]) for (const entry of fixtures) await measure(entry, offline)
  mkdirSync(root, { recursive: true })
  const target = before ? 'before' : 'after'
  writeFileSync(`${root}/${target}.json`, JSON.stringify(results, null, 2) + '\n')
} finally {
  await server.close()
  await browser.close()
}
