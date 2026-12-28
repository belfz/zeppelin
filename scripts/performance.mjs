// Fixed automatic-lighting workloads, separate from the manual lounge walk.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { build, preview } from 'vite'
import { chromium } from 'playwright'
import { origin, departure } from '../src/voyage-clock.js'

const full = process.argv.includes('--full')
const economy = process.argv.includes('--economy')
const folder = 'artifacts/lounge/performance' + (full ? '-full' : economy ? '-economy' : '')
const viewport = { width: 1440, height: 900 }
const outDir = mkdtempSync(join(tmpdir(), 'aurelia-perf-'))
const options = { mode: 'baseline', build: { outDir }, logLevel: 'error' }
const scenarios = [
  ['gallery', 'Aft gallery'],
  ['hold', 'Cargo hold'],
  ['shutdown', 'Cargo hold'],
  ['startup', 'Cargo hold'],
  ['ladder', 'Forward service'],
  ['helm', 'Pilots’ cabin'],
  ['turn', 'Pilots’ cabin'],
  ['fast', 'Pilots’ cabin'],
  ['cutaway', null, '2'],
  ['exterior', null, '1'],
]
mkdirSync(folder, { recursive: true })
const report = {
  quality: full ? 'native' : economy ? 'economy' : 'auto',
  viewport,
  origin,
  utc: new Date(departure).toISOString(),
  glbBytes: statSync('public/aurelia.glb').size,
  offlineBytes: statSync('dist/Aurelia.html').size,
  runs: [],
}

function setup() {
  const w = window.lounge
  const { renderer, lighting, ship, switches } = w
  const gl = renderer.getContext()
  lighting.update({ automatic: true })
  // Count every main, depth and probe pass, including the first after a switch.
  renderer.info.autoReset = false
  w.beginRender = () => renderer.info.reset()
  w.samples = []
  const focus = switches.focus
  const { circuits } = lighting
  const bulbs = [...circuits.fixtures.keys()]
  const active = () => bulbs.reduce((sum, id) => sum + Number(circuits.power(id) > 0), 0)
  let focusMs = 0
  switches.focus = (camera) => {
    const start = performance.now()
    const result = focus(camera)
    focusMs += performance.now() - start
    return result
  }
  w.endRender = () => {
    const { calls, triangles } = renderer.info.render
    w.samples.push({ calls, triangles, focusMs, active: active(), scale: renderer.getPixelRatio() })
    focusMs = 0
  }
  const sources = new Set()
  ship.traverse((node) => {
    if (node.isMesh)
      for (const texture of Object.values(node.material))
        if (texture?.isTexture && texture.image?.width && !texture.isRenderTargetTexture)
          sources.add(texture.image)
  })
  return {
    gpu: gl.getParameter(
      gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
    ),
    firstInteriorMs: Math.round(performance.getEntriesByName('first-interior-render')[0].startTime),
    ...renderer.info.memory,
    rgbaMipMiB: Math.round(([...sources].reduce((n, t) => n + t.width * t.height, 0) * 4 * 4) / 3 / 2 ** 20),
  }
}

async function measure({ name, stop, origin, departure }) {
  const w = window.lounge
  const { walk, voyage, lighting } = w
  const { circuits, stats } = lighting
  const frame = () => new Promise(requestAnimationFrame)
  if (stop) walk.go(stop)
  voyage.rate = 1
  voyage.setTime(departure)
  voyage.setObserver(origin)
  const switching = name === 'shutdown' || name === 'startup'
  // Settle shader compilation, probe captures and resolution changes.
  for (let i = 0; i < 60; i++) await frame()
  const start = await frame()
  const initial = { ...stats }
  w.samples.length = 0
  let last = start
  const times = []
  if (switching) circuits.toggle('cargo')
  if (name === 'fast') voyage.rate = 3600
  while (last - start < (switching ? 4200 : 2500)) {
    if (name === 'turn') voyage.setObserver({ ...origin, heading: origin.heading + (last - start) * 0.004 })
    const t = await frame()
    times.push(t - last)
    last = t
  }
  if (switching && circuits.litRows !== (name === 'startup' ? 15 : 0))
    throw Error('Incomplete relay sequence')
  const summary = (values) => {
    values.sort((a, b) => a - b)
    return [0.5, 0.95, 0.99, 1].map((q) => +values[Math.ceil(values.length * q) - 1].toFixed(3))
  }
  const result = {
    frames: times.length,
    fps: +((times.length * 1000) / (last - start)).toFixed(1),
    ms: summary(times),
  }
  for (const key of ['calls', 'triangles', 'focusMs', 'scale', 'active'])
    result[key] = summary(w.samples.map((row) => row[key]))
  for (const key in stats) result[key] = stats[key] - initial[key]
  return result
}

let browser, server
try {
  await build(options)
  server = await preview({ ...options, preview: { host: '127.0.0.1', port: 0, open: false } })
  browser = await chromium.launch({ channel: existsSync(chromium.executablePath()) ? 'chromium' : 'chrome' })
  report.browser = browser.version()
  for (const deviceScaleFactor of full || economy ? [2] : [1, 2]) {
    const page = await browser.newPage({ viewport, deviceScaleFactor })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(-300))
    })
    await page.goto(server.resolvedUrls.local[0])
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
    if (full || economy)
      await page.evaluate((mode) => {
        const quality = document.querySelector('#render-scale')
        quality.value = mode
        quality.dispatchEvent(new Event('change'))
      }, report.quality)
    const run = { deviceScaleFactor, ...(await page.evaluate(setup)), scenes: {} }
    report.runs.push(run)
    for (const [name, stop, key] of scenarios) {
      if (key) await page.keyboard.press(key)
      const r = await page.evaluate(measure, { name, stop, origin, departure })
      assert.deepEqual(errors, [])
      assert.ok(r.frames > 0 && r.calls[0] > 0 && r.workBakes === 0)
      run.scenes[name] = r
      console.log(
        deviceScaleFactor,
        name,
        r.fps,
        r.ms[1],
        r.calls[0],
        r.triangles[0],
        r.focusMs[0],
        r.scale[0],
      )
      if (
        deviceScaleFactor === 1 &&
        ['hold', 'gallery', 'ladder', 'helm', 'cutaway', 'exterior'].includes(name)
      )
        await page.screenshot({ path: join(folder, name + '.jpg'), quality: 93 })
    }
    // Check both manual choices after timing, including the actual bound texture.
    for (const mode of ['economy', 'native', 'auto']) {
      const result = await page.evaluate(async (mode) => {
        const { ship, renderer } = window.lounge
        const quality = document.querySelector('#render-scale')
        quality.value = mode
        quality.dispatchEvent(new Event('change'))
        await new Promise(requestAnimationFrame)
        const widths = new Set()
        ship.traverse((node) => {
          if (node.material?.name === 'Doped linen') widths.add(node.material.map.image.width)
        })
        return [[...widths], renderer.domElement.width]
      }, mode)
      assert.deepEqual(result, [
        [mode === 'economy' ? 4096 : 8192],
        viewport.width * Math.min(deviceScaleFactor, { economy: 1, auto: 1.5, native: 2 }[mode]),
      ])
    }
    assert.deepEqual(errors, [])
    await page.close()
  }
  writeFileSync(join(folder, 'results.json'), JSON.stringify(report, null, 2) + '\n')
} finally {
  await browser?.close()
  await server?.close()
  rmSync(outDir, { force: true, recursive: true })
}
