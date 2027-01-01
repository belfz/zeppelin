// Compare unmodified production bundles. First build both with npm run build.
// node scripts/bridge-night-profile.mjs path/to/original/dist [--rounds=2]
// --pilot only exercises the original for a short setup check.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { cpus, platform, release } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { skyAt } from '../src/astronomy.js'
import { Circuits } from '../src/circuits.js'
import { equip } from '../src/passage/airship.js'
import { advance, nav } from './dispatch-fixture.mjs'
import { consignment, record, restore } from './drop-fixture.mjs'
import { openGame, passageBrowser } from './passage-browser.mjs'

const args = process.argv.slice(2)
const pilot = args.includes('--pilot')
const rounds = pilot ? 1 : Number(args.find((a) => a.startsWith('--rounds='))?.split('=')[1] ?? 2)
assert.ok(Number.isInteger(rounds) && rounds > 0)
const original = resolve(args.find((a) => !a.startsWith('--')) || 'artifacts/lounge/watch343/dist')
const candidate = resolve('dist')
const out = 'artifacts/lounge/night-profile'
mkdirSync(out, { recursive: true })
const viewport = { width: 1440, height: 900 }
const utc = '1936-06-03T22:30:00Z'
const duration = pilot ? 2000 : 5000

// Use the same signed freight save for both editions, away from any
// automatic approach. Stop in still air and yaw in place with the rudder.
// This keeps the terrain and load comparable while window shadows move.
function fixture(lit) {
  const trip = consignment({
    key: 'optics',
    scenario: 'quiet',
    utcMs: Date.parse(utc) - 41000,
    compression: 1,
  })
  Object.assign(trip.ship, { s: 60000, t: 0, heading: 90, altitude: 3500, pitch: 0, roll: 0 })
  equip(trip.ship, 0)
  assert.equal(trip.order('altitude'), '')
  advance(trip, 30)
  const packet = JSON.parse(record(trip))
  const lights = new Circuits(nav.electrical)
  for (const id of ['bridge', 'instruments']) lights.setLevel(id, Number(lit))
  packet.cabin.lights = lights.toJSON()
  const raw = JSON.stringify(packet)
  const { sun, moon } = skyAt(restore(raw).clock)
  assert.ok(sun.geometric < -18 && moon.elevation > 15 && moon.fraction > 0.95)
  return { raw, sun: sun.geometric, moon: moon.elevation, fraction: moon.fraction }
}
const scenes = { off: fixture(false), on: fixture(true) }

// Keep the report traceable to the emitted HTML even after the next build.
const version = (dir) =>
  createHash('sha256')
    .update(readFileSync(join(dir, 'Aurelia.html')))
    .digest('hex')
const builds = { original: version(original) }
if (!pilot) {
  builds.candidate = version(candidate)
  assert.notEqual(
    builds.candidate,
    builds.original,
    'Build the new game before comparing it with the original.',
  )
}

// Three's development event reports the real renderer even in a minified
// build. Count all passes between frames, including cached shadow refreshes.
// No GL fences, screenshots or layout reads during the timed window.
function observeRenderer() {
  const tools = (window.__THREE_DEVTOOLS__ = new EventTarget())
  tools.addEventListener('observe', ({ detail }) => {
    if (detail.isWebGLRenderer && detail.domElement.id === 'view') window.profileRenderer = detail
    if (detail.isScene) {
      detail.onAfterRender = (renderer, scene, camera) => {
        if (
          renderer === window.profileRenderer &&
          !renderer.getRenderTarget() &&
          camera.isPerspectiveCamera
        )
          window.profileCamera = camera
      }
    }
  })
  // Register before the game loop. The per-scene sampler below registers
  // after it, so each diagnostic frame includes the full rendering work.
  requestAnimationFrame(function mark() {
    window.profileStart = performance.now()
    requestAnimationFrame(mark)
  })
}

async function sample({ duration, motion }) {
  const renderer = window.profileRenderer
  const gl = renderer.getContext()
  const gpu = gl.getParameter(
    gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
  )
  const heading = () => parseFloat(document.querySelector('#quadrant [data-value=heading]').textContent)
  const start = heading()
  const frame = () => new Promise(requestAnimationFrame)
  const { info } = renderer
  const previous = info.autoReset
  const intervals = [],
    calls = []
  info.autoReset = false
  const first = await frame()
  let last = first
  // Keep the ship stationary for the head movement test. Go from the
  // forward view to each side, glancing down at the wheel between them.
  const sweep = motion === 'look'
  const pose = window.profileCamera.quaternion.clone()
  let x = 0,
    y = 0,
    angle = 0
  function pan(t) {
    const dx = Math.round(200 * Math.sin(t)) - x
    const dy = Math.round(90 * (1 - Math.cos(t))) - y
    gl.canvas.dispatchEvent(new MouseEvent('mousemove', { movementX: dx, movementY: dy }))
    x += dx
    y += dy
  }
  info.reset()
  while (last - first < duration) {
    const next = await frame()
    intervals.push(next - last)
    calls.push(info.render.calls)
    info.reset()
    last = next
    if (sweep) {
      angle = Math.max(angle, pose.angleTo(window.profileCamera.quaternion))
      pan(((last - first) * 2 * Math.PI) / duration)
    }
  }
  const end = heading()
  info.autoReset = previous
  // Separate diagnostic only. This includes JS, draw submission, waiting
  // for the GPU and the readback itself. It is not pure GPU time.
  const fenced = []
  const pixel = new Uint8Array(4)
  for (let i = 0; i < 48; i++) {
    const now = await frame()
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
    fenced.push(performance.now() - window.profileStart)
    if (sweep) pan(((now - first) * 2 * Math.PI) / duration)
  }
  if (sweep) pan(0)
  return {
    gpu,
    size: [gl.drawingBufferWidth, gl.drawingBufferHeight],
    start,
    end,
    angle,
    intervals,
    calls,
    fenced,
  }
}

function distribution(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const q = (p) => +sorted[Math.ceil(p * sorted.length) - 1].toFixed(2)
  return { median: q(0.5), p95: q(0.95), p99: q(0.99), max: q(1) }
}
function summary(samples) {
  const intervals = samples.flatMap((s) => s.intervals)
  return {
    frames: intervals.length,
    fps: +((intervals.length * 1000) / intervals.reduce((a, b) => a + b)).toFixed(1),
    frameMs: distribution(intervals),
    draws: distribution(samples.flatMap((s) => s.calls)),
    fencedMs: distribution(samples.flatMap((s) => s.fenced)),
    over50ms: intervals.filter((v) => v > 50.1).length,
  }
}

async function profile(browser, edition, format, round) {
  const dir = edition === 'original' ? original : candidate
  const offline = format === 'standalone'
  const server = offline
    ? null
    : await preview({
        configFile: false,
        build: { outDir: dir },
        preview: { host: '127.0.0.1', port: 0, open: false },
        logLevel: 'error',
      })
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, offline })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (req) => {
    if (offline && /^https?:/.test(req.url())) errors.push(req.url())
  })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(-300))
  })
  const press = (key) => page.keyboard.press(key)
  const action = (id) => page.click('[data-action=' + id + ']')
  try {
    await page.addInitScript(observeRenderer)
    await openGame(
      page,
      offline ? pathToFileURL(join(dir, 'Aurelia.html')) : server.resolvedUrls.local[0],
    )
    await page.waitForSelector('#opening', { timeout: 60000 })
    await page.selectOption('#render-scale', 'native', { force: true })
    await page.locator('#aurora').evaluate((input) => {
      input.value = 0
      input.dispatchEvent(new Event('input'))
    })
    await page.click('[data-title=load]')
    for (const [light, { raw }] of Object.entries(scenes)) {
      if (light === 'on') {
        await press('p')
        await action('files')
      }
      await page.setInputFiles('#trip-import', {
        name: 'night.json',
        mimeType: 'application/json',
        buffer: Buffer.from(raw),
      })
      if (light === 'on') await action('open-record')
      await page.waitForSelector('body.at-wheel #quadrant [data-order=camera] span:has-text("Exterior")')
      await page.waitForSelector('#orders:has-text("Voyage resumed")', { state: 'hidden' })
      await page.waitForTimeout(pilot ? 1000 : light === 'off' ? 21000 : 3500)
      if (!(await page.evaluate(() => !!document.pointerLockElement))) {
        await page.mouse.click(viewport.width / 2, viewport.height / 2)
        await page.waitForFunction(() => document.pointerLockElement?.id === 'view')
      }
      for (const motion of ['rest', 'look', 'turn']) {
        if (motion === 'turn') {
          await page.keyboard.down('d')
          await page.waitForTimeout(1000)
        }
        const data = await page.evaluate(sample, { duration, motion })
        if (motion === 'look') assert.ok(data.angle > 0.6, 'The pilot must look around')
        if (motion === 'turn') await page.keyboard.up('d')
        assert.deepEqual(errors, [])
        assert.deepEqual(data.size, [viewport.width, viewport.height])
        assert.ok(data.calls.every((value) => value > 0))
        const delta = data.end - data.start
        assert.ok(
          motion === 'turn' ? delta > duration / 1000 : delta === 0,
          motion + ' heading change ' + delta,
        )
        const stats = summary([data])
        console.log({ round, edition, format, light, motion, delta: +delta.toFixed(1), ...stats })
        report.runs.push({ round, edition, format, light, motion, ...data, ...stats })
      }
    }
  } finally {
    await page.close()
    await server?.close()
  }
}

const { browser, name } = await passageBrowser()
const { sun, moon, fraction } = scenes.off
const report = {
  system: [platform(), release(), cpus()[0]?.model],
  browser: [name, browser.version()],
  viewport,
  utc,
  sun,
  moon,
  fraction,
  duration,
  rounds,
  builds,
  runs: [],
}
const path = join(out, pilot ? 'pilot.json' : 'comparison.json')
try {
  for (let round = 1; round <= rounds; round++) {
    // Match pairs next to each other, reversing warm-up order across rounds.
    for (const format of ['hosted', 'standalone']) {
      const pair = pilot ? ['original'] : ['original', 'candidate']
      if ((round % 2 === 0) !== (format === 'standalone')) pair.reverse()
      for (const edition of pair) {
        await profile(browser, edition, format, round)
        writeFileSync(path, JSON.stringify(report))
      }
    }
  }
  const groups = new Map()
  for (const run of report.runs) {
    const key = [run.format, run.light, run.motion, run.edition].join(' ')
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(run)
  }
  report.summary = Object.fromEntries([...groups].map(([key, rows]) => [key, summary(rows)]))
  writeFileSync(path, JSON.stringify(report))
  console.table(
    Object.fromEntries(
      Object.entries(report.summary)
        .sort()
        .map(([key, row]) => [
          key,
          {
            fps: row.fps,
            ms: row.frameMs.median,
            p95: row.frameMs.p95,
            over50: row.over50ms,
            draws: row.draws.median,
            drawP95: row.draws.p95,
            fenced: row.fencedMs.median,
            fencedP95: row.fencedMs.p95,
          },
        ]),
    ),
  )
  console.log(path, report.runs[0].gpu)
} finally {
  await browser.close()
}
