import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { arch, cpus, platform, release, tmpdir, totalmem } from 'node:os'
import { join } from 'node:path'
import { build, preview } from 'vite'
import { chromium } from 'playwright'
import { skyAt } from '../src/astronomy.js'
import { origin } from '../src/voyage-clock.js'
import { canStand } from '../src/walk.js'
import { approachRail, route, views, walkBay } from './lounge.mjs'

const output = 'artifacts/lounge'
const outDir = mkdtempSync(join(tmpdir(), 'aurelia-'))
const viewport = { width: 1440, height: 900 }
const channel = existsSync(chromium.executablePath()) ? 'chromium' : 'chrome'
const round = (n) => Number(n.toFixed(3))
function stats(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const percentile = (p) => round(sorted[Math.ceil(sorted.length * p) - 1])
  return {
    min: round(sorted[0]),
    median: percentile(0.5),
    p95: percentile(0.95),
    p99: percentile(0.99),
    max: percentile(1),
  }
}
let server, browser
try {
  const options = { mode: 'baseline', build: { outDir }, logLevel: 'error' }
  await build(options)
  server = await preview({ ...options, preview: { host: '127.0.0.1', port: 0, open: false } })
  const glb = readFileSync(join(outDir, 'aurelia.glb'))
  const nav = JSON.parse(readFileSync(join(outDir, 'deck.json')))
  browser = await chromium.launch({ channel })
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200))
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 }).catch((err) => {
    throw Error(errors.join('\n') || err.message)
  })
  const setup = await page.evaluate(() => {
    const { renderer, camera } = window.lounge
    const gl = renderer.getContext()
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    const asset = performance.getEntriesByType('resource').find((r) => r.name.endsWith('/aurelia.glb'))
    return {
      gpu: gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
      pixelRatio: renderer.getPixelRatio(),
      fov: camera.fov,
      firstInteriorRenderMs: performance.getEntriesByName('first-interior-render')[0].startTime,
      glbRequestMs: asset.duration,
    }
  })
  setup.firstInteriorRenderMs = round(setup.firstInteriorRenderMs)
  setup.glbRequestMs = round(setup.glbRequestMs)
  console.log('Measuring the port lounge on', setup.gpu)
  const samples = await page.evaluate(walkBay, route)
  assert.ok(
    samples.length && samples.every(([, x, ms, calls]) => Number.isFinite(x) && ms > 0 && calls > 0),
  )
  const elapsed = samples.reduce((sum, row) => sum + row[2], 0)
  const report = {
    capturedAt: new Date().toISOString(),
    hardware: {
      cpu: cpus()[0].model,
      arch: arch(),
      memoryGiB: round(totalmem() / 2 ** 30),
      os:
        platform() === 'darwin'
          ? 'macOS ' + execFileSync('sw_vers', ['-productVersion'], { encoding: 'utf8' }).trim()
          : platform() + ' ' + release(),
    },
    channel,
    browserVersion: browser.version(),
    viewport,
    ...setup,
    glbBytes: glb.length,
    glbSha256: createHash('sha256').update(glb).digest('hex'),
    eyeHeightM: 1.66,
    views,
    route,
    frames: samples.length,
    elapsedMs: round(elapsed),
    fps: round((samples.length * 1000) / elapsed),
    frameMs: stats(samples.map((row) => row[2])),
    drawCalls: stats(samples.map((row) => row[3])),
  }
  // Keep the normal HUD for timings, then take clean scene-only photographs.
  mkdirSync(output, { recursive: true })
  await page.addStyleTag({ content: 'body > :not(canvas) {display:none!important}' })
  const entrance = views.find((v) => v.name === 'entrance')
  const handrail = views.find((v) => v.name === 'handrail')
  const reached = await page.evaluate(approachRail, { entrance, handrail, speed: route.speed })
  assert.deepEqual(reached.map(round), [handrail.x, handrail.y, handrail.yaw, handrail.pitch])
  const seating = views.find((v) => v.name === 'seating')
  for (const view of [
    ...views,
    { ...handrail, name: 'windows', yaw: 3.54, pitch: -0.22 },
    { ...seating, name: 'stern', light: { fromBow: false } },
    { ...seating, name: 'lamps', light: { daylight: 0 } },
  ]) {
    assert.ok(canStand(nav, view.x, view.y), 'Obstructed reference view: ' + view.name)
    const eye = await page.evaluate(async ({ x, y, yaw, pitch, light }) => {
      const { walk, camera, lighting } = window.lounge
      if (light) lighting.update(light)
      Object.assign(walk, { x, y, yaw, pitch, bob: 0, phase: 0 })
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      return camera.position.y - walk.nav.floor
    }, view)
    assert.equal(round(eye), report.eyeHeightM)
    await page.screenshot({ path: join(output, view.name + '.png') })
  }
  // Optical inspection after all timings and comparison shots. Aim a narrow
  // field through the starboard window without enlarging the lunar geometry.
  for (const date of ['03T02', '07T04', '16T03', '25T20']) {
    const utcMs = Date.parse('1936-03-' + date + ':00Z')
    const { moon } = skyAt({ utcMs, observer: origin })
    await page.evaluate(
      async ({ utcMs, moon }) => {
        const { voyage, camera, walk } = window.lounge
        voyage.setTime(utcMs)
        voyage.setObserver({ ...voyage.observer, heading: moon.azimuth - 90 })
        walk.go('Starboard window')
        walk.yaw = 0
        walk.pitch = (moon.elevation * Math.PI) / 180
        camera.fov = 1.7
        camera.updateProjectionMatrix()
        await new Promise(requestAnimationFrame)
        await new Promise(requestAnimationFrame)
      },
      { utcMs, moon },
    )
    await page.screenshot({
      path: join(output, 'moon-' + date + '.png'),
      clip: { x: 510, y: 240, width: 420, height: 420 },
    })
  }
  assert.deepEqual(errors, [])
  writeFileSync(
    join(output, 'frames.csv'),
    'pass,station_m,frame_ms,draw_calls\n' +
      samples.map(([p, x, ms, c]) => [p, round(x), round(ms), c].join(',')).join('\n') +
      '\n',
  )
  writeFileSync(join(output, 'results.json'), JSON.stringify(report, null, 2) + '\n')
  console.log(report, '\nSaved to ' + output)
} finally {
  await browser?.close()
  await server?.close()
  rmSync(outDir, { recursive: true, force: true })
}
