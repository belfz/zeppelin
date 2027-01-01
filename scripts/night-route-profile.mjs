// Profile a single unmodified production build. Use the same checkout (fixture),
// hardware, browser, viewport and area list for both sides of the comparison.
// node scripts/night-route-profile.mjs --dir=../bridge/dist --label=bridge
// node scripts/night-route-profile.mjs --dir=dist --label=rollout
// Optional --areas=saloon,cabins,service,hold,apron --format=standalone --pilot
// Use --output=path/to/report.json to choose the report and save directory.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { cpus, platform, release } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { preview } from 'vite'
import { skyAt } from '../src/astronomy.js'
import { consignment, record, restore } from './drop-fixture.mjs'
import { openGame, passageBrowser } from './passage-browser.mjs'

export function profileOptions(routes, { flag, suffix = '' }) {
  const { values } = parseArgs({
    options: {
      dir: { type: 'string', default: 'dist' },
      label: { type: 'string', default: 'rollout' },
      areas: { type: 'string', default: routes.join(',') },
      format: { type: 'string', default: 'both' },
      [flag]: { type: 'boolean', default: false },
      output: { type: 'string' },
    },
  })
  const { label, format } = values
  const dir = resolve(values.dir)
  const areas = values.areas.split(',')
  assert.match(label, /^[a-zA-Z0-9._-]+$/)
  assert.ok(
    areas.every((area) => routes.includes(area)),
    'Unknown area',
  )
  assert.ok(['both', 'standalone', 'hosted'].includes(format), 'Expected both, hosted or standalone')
  const destination = resolve(
    values.output ?? join('artifacts/lounge/night-telemetry', label + suffix + '.json'),
  )
  assert.ok(destination.endsWith('.json'), '--output must name a JSON file')
  const output = dirname(destination)
  mkdirSync(output, { recursive: true })
  return { ...values, dir, areas, output, destination }
}
const viewport = { width: 1440, height: 900 }
export const sha = (data) => createHash('sha256').update(data).digest('hex')

// Three exposes the actual renderer in both distributions. Leave timing and
// camera control to the game. Count every submitted pass between animation
// frames, including occasional shadow updates, without forcing a GPU sync.
function observeRenderer() {
  const tools = (window.__THREE_DEVTOOLS__ = new EventTarget())
  tools.addEventListener('observe', ({ detail }) => {
    if (detail.isWebGLRenderer && detail.domElement.id === 'view') window.watchRenderer = detail
    if (detail.isScene)
      detail.onAfterRender = (renderer, scene, camera) => {
        if (
          renderer === window.watchRenderer &&
          !renderer.getRenderTarget() &&
          camera.isPerspectiveCamera
        ) {
          window.watchCamera = camera
          window.watchScene = scene
        }
      }
  })
}

function setup() {
  const { info, domElement: canvas } = window.watchRenderer
  const gl = window.watchRenderer.getContext()
  // Start the meter on the frame before the menu click / keydown to capture
  // even a synchronous first-entry stall. No DOM reads inside this loop.
  window.startWatch = (duration, pan) =>
    new Promise((ready) => {
      requestAnimationFrame((first) => {
        const previous = info.autoReset
        info.autoReset = false
        info.reset()
        const intervals = [],
          calls = []
        const pose = window.watchCamera.quaternion.clone()
        const from = window.watchCamera.position.toArray()
        let last = first,
          angle = 0,
          x = 0,
          y = 0
        window.result = new Promise((resolve) => {
          requestAnimationFrame(function tick(now) {
            intervals.push(now - last)
            calls.push(info.render.calls)
            info.reset()
            last = now
            const t = Math.min(1, (now - first) / duration)
            angle = Math.max(angle, pose.angleTo(window.watchCamera.quaternion))
            if (pan) {
              const nextX = Math.round(210 * Math.sin(t * 2 * Math.PI))
              const nextY = Math.round(85 * (1 - Math.cos(t * 2 * Math.PI)))
              canvas.dispatchEvent(
                new MouseEvent('mousemove', { movementX: nextX - x, movementY: nextY - y }),
              )
              x = nextX
              y = nextY
            }
            if (t < 1) return requestAnimationFrame(tick)
            info.autoReset = previous
            resolve({ intervals, calls, from, to: window.watchCamera.position.toArray(), angle })
          })
        })
        ready()
      })
    })
  return {
    gpu: gl.getParameter(
      gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
    ),
    width: canvas.width,
    height: canvas.height,
  }
}

export const round = (value) => Math.round(value * 100) / 100
// Nearest-rank percentiles, as in the original bridge measurements. For an
// even number of frames the median is the lower of the two middle ranks.
export function frameStats({ intervals, calls }) {
  assert.ok(
    intervals.length && intervals.every((ms) => Number.isFinite(ms) && ms > 0),
    'Invalid frame interval',
  )
  assert.equal(intervals.length, calls.length)
  const times = intervals.toSorted((a, b) => a - b)
  const draws = calls.toSorted((a, b) => a - b)
  const percentile = (sorted, p) => sorted[Math.ceil(sorted.length * p) - 1]
  assert.ok(
    calls.every((n) => Number.isInteger(n) && n > 0),
    'Empty WebGL frame',
  )
  // Match bridge-night-profile's 0.1 ms allowance for rAF timestamp rounding.
  // Round before comparing so 50.10000000001 and 50.1 count the same.
  const hitches = intervals.filter((ms) => round(ms) > 50.1)
  return {
    frames: intervals.length,
    median: round(percentile(times, 0.5)),
    p95: round(percentile(times, 0.95)),
    max: round(times.at(-1)),
    over50: hitches.length,
    draws: percentile(draws, 0.5),
    p95Draws: percentile(draws, 0.95),
    peakDraws: draws.at(-1),
  }
}
function summarize(frame) {
  const { intervals, angle, from, to } = frame
  return {
    ...frameStats(frame),
    ms: round(intervals.reduce((a, b) => a + b, 0)),
    metres: round(Math.hypot(...to.map((v, i) => v - from[i]))),
    degrees: round((angle * 180) / Math.PI),
  }
}

async function route(page, { pilot, areas }) {
  const samples = []
  const press = (key) => page.keyboard.press(key)
  const hint = (text) => page.locator('#ladder').filter({ hasText: text }).waitFor({ timeout: 3000 })
  async function measure(name, ms, action, pan = false) {
    await page.evaluate(([duration, sweep]) => window.startWatch(duration, sweep), [ms, pan])
    await action?.()
    const frame = await page.evaluate(() => window.result)
    const row = summarize(frame)
    if (pan) assert.ok(row.degrees > 25, name + ' did not turn the camera')
    samples.push({ name, ...row, ...frame })
    console.log(name, JSON.stringify(row))
    return row
  }
  async function go(stop) {
    if (await page.evaluate(() => !!document.pointerLockElement)) {
      await press('Tab')
      await page.waitForFunction(() => !document.pointerLockElement)
    }
    await page.click('#location')
    const button = page.locator('#list button').getByText(stop, { exact: true })
    await button.scrollIntoViewIfNeeded()
    await measure('Enter ' + stop, pilot ? 320 : 1000, () => button.click())
    await page.waitForFunction(() => !!document.pointerLockElement, null, { timeout: 3500 })
  }
  const rest = (name) => measure(name + ' still', pilot ? 350 : 2200)
  const pan = (name) => measure(name + ' pan', pilot ? 850 : 3000, null, true)
  async function toggle(name, on, ms) {
    const prompt = (state) => 'Turn ' + (state ? 'on' : 'off') + ' · ' + name
    await hint(prompt(on))
    await measure(name + (on ? ' on' : ' off'), ms ?? (pilot ? 400 : 1600), () => press('e'))
    await hint(prompt(!on))
  }
  async function walk(name, ms, minimum, fast = false) {
    if (fast) await page.keyboard.down('Shift')
    try {
      const row = await measure(name, ms, () => page.keyboard.down('w'))
      assert.ok(row.metres > minimum, name + ' stalled at ' + row.metres + ' m')
    } finally {
      await page.keyboard.up('w')
      if (fast) await page.keyboard.up('Shift')
    }
  }

  if (areas.includes('saloon')) {
    await go('Lounge')
    await rest('Lounge')
    await toggle('Lounge', false)
    await pan('Lounge dark')
    await go('Promenade')
    await walk('Promenade walk', pilot ? 1000 : 4500, pilot ? 1 : 7)
    await go('Dining room')
    await pan('Dining')
  }
  if (areas.includes('cabins')) {
    await go('Cabin 01')
    await pan('Cabin dark')
    await go('Bathrooms')
    await hint('Close')
    await measure('Close washroom door', pilot ? 750 : 1700, () => press('e'))
    await hint('Open')
    await measure('Open washroom door', pilot ? 750 : 1700, () => press('e'))
    await hint('Close')
  }
  if (areas.includes('service')) {
    await go('Forward service')
    // Historical report key. This pan faces the forward ladder at station
    // 49.6. night-transitions.mjs measures the real fuse board at station 56.
    await pan('Fuse board')
    await go('Saloon stairs')
    await walk('Descend saloon stairs', 2700, 5)
    await go('Galley')
    await toggle('Galley', false)
    await pan('Galley dark')
  }

  // Keep the first view of the hold on the physical approach. Do not warm it
  // up by jumping to a cargo stop, boarding the crane or orbiting first.
  if (areas.includes('cabins') || areas.includes('service') || areas.includes('hold')) {
    await go('Cabins')
    await walk('Open cabin aisle', pilot ? 4450 : 9200, 18, pilot)
    if (areas.includes('service') || areas.includes('hold')) {
      await walk('Keel to hold', pilot ? 4000 : 8400, 16, pilot)
      assert.equal(await page.textContent('#location span'), 'Cargo hold')
    }
  }
  if (areas.includes('hold')) {
    await go('Cargo hold')
    await toggle('Hold & gallery', false, 3800)
    await rest('Unlit hold')
    await toggle('Hold & gallery', true, 3800)
    await go('Scout bay')
    await pan('Scout bay')
    await go('Aft gallery')
    await rest('Aft gallery')
  }
  if (areas.includes('apron')) {
    await go('Boarding ramp')
    // The full sample reaches the platform, still short of the boarding stairs.
    await walk('Apron to ramp', pilot ? 1400 : 5400, pilot ? 2 : 10)
    await go('Airport apron')
    await rest('Apron')
    await pan('Apron')
    await measure('Go outside', pilot ? 500 : 1200, () => press('1'))
    await page.waitForSelector('[data-mode=exterior][aria-pressed=true]')
    await page.mouse.move(960, 410)
    await page.mouse.down()
    try {
      const orbit = await measure('Exterior orbit', pilot ? 900 : 3200, () =>
        page.mouse.move(490, 370, { steps: pilot ? 35 : 130 }),
      )
      assert.ok(orbit.degrees > 15, 'No orbital motion')
    } finally {
      await page.mouse.up()
    }
    // Historical report key. Key 3 returns the camera to the apron. The
    // walk up to the B Deck landing is measured in night-transitions.mjs.
    await measure('Reboard', pilot ? 500 : 1200, () => press('3'))
  }
  if (areas.includes('hold')) {
    await go('Freight hatch')
    await measure('Crane entry', pilot ? 500 : 1300, () => press('e'))
    await page.waitForSelector('#loading-desk[open] [data-load=operate]:enabled')
    await measure('Crane lift', pilot ? 1200 : 3700, () => press('e'))
    await page.waitForSelector('[data-load=rotate]')
    const position = async () =>
      Number(await page.locator('#loading-desk [role=meter]').first().getAttribute('aria-valuenow'))
    const start = await position()
    try {
      await measure('Crane travel', pilot ? 650 : 2000, () => page.keyboard.down('d'))
    } finally {
      await page.keyboard.up('d')
    }
    assert.ok((await position()) > start, 'No trolley motion')
  }
  return samples
}

async function profile(browser, offline, address, { area, save, run }) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, offline })
  const errors = []
  page.setDefaultTimeout(11000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (req) => {
    if (offline && /^https?:/.test(req.url())) errors.push(req.url())
  })
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text().slice(-300))
  })
  try {
    await page.addInitScript(observeRenderer)
    await openGame(page, address)
    await page.waitForSelector('#opening', { timeout: 60000 })
    await page.selectOption('#render-scale', 'native', { force: true })
    await page.locator('#aurora').evaluate((input) => {
      input.value = 0
      input.dispatchEvent(new Event('input'))
    })
    await page.click('[data-title=load]')
    await page.setInputFiles('#trip-import', {
      name: 'night.json',
      mimeType: 'application/json',
      buffer: Buffer.from(save),
    })
    await page.waitForSelector(JSON.parse(save).state.helm ? 'body.at-wheel #quadrant' : '#to-helm')
    await page.waitForSelector('#orders:has-text("Voyage resumed")', { state: 'hidden' })
    const meta = await page.evaluate(setup)
    assert.equal(meta.width, viewport.width)
    assert.equal(meta.height, viewport.height)
    console.log(offline ? 'standalone' : 'hosted', meta)
    const samples = await run(page)
    assert.deepEqual(errors, [])
    return { format: offline ? 'standalone' : 'hosted', area, ...meta, samples }
  } catch (error) {
    console.error(
      errors,
      await page.locator('#location, #ladder, #orders, #loading-desk[open]').allTextContents(),
    )
    throw error
  } finally {
    await page.close()
  }
}

// Keep the production entry, settings, GPU checks and offline isolation
// identical across both scripts. Each save starts in a fresh browser context.
export async function profileBuild({ dir, format, destination }, report, cases, hashKey = 'htmlSha256') {
  const html = join(dir, 'Aurelia.html')
  const fingerprint = sha(readFileSync(html))
  Object.assign(report, {
    viewport,
    system: [platform(), release(), cpus()[0]?.model],
    [hashKey]: fingerprint,
    started: new Date().toISOString(),
    runs: [],
  })
  const { browser, name } = await passageBrowser()
  try {
    report.browser = name + ' ' + browser.version()
    for (const offline of [false, true]) {
      if (format !== 'both' && offline !== (format === 'standalone')) continue
      const server = offline
        ? null
        : await preview({
            configFile: false,
            build: { outDir: dir },
            preview: { host: '127.0.0.1', port: 0, open: false },
            logLevel: 'error',
          })
      try {
        const address = offline ? pathToFileURL(html) : server.resolvedUrls.local[0]
        for (const scenario of cases) {
          report.runs.push(await profile(browser, offline, address, scenario))
          writeFileSync(destination, JSON.stringify(report))
        }
      } finally {
        await server?.close()
      }
    }
  } finally {
    await browser.close()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const options = profileOptions(['saloon', 'cabins', 'service', 'hold', 'apron'], { flag: 'pilot' })
  const { label, pilot, areas, output } = options
  const utc = '1936-06-03T22:30:00Z'
  const trip = consignment({ key: 'optics', docked: true, utcMs: Date.parse(utc), compression: 1 })
  const packet = JSON.parse(record(trip))
  packet.state.helm = false
  packet.cabin.mode = 'interior'
  packet.cabin.walk = { x: 44.2, y: 0, yaw: -Math.PI / 2, pitch: -0.14, level: null, onBridge: true }
  for (const door of packet.cabin.doors) door.phase = door.goal = 1
  packet.cabin.lights.off = ['cabin-01', 'cabin-04', 'cabin-07', 'cabin-11']
  const save = JSON.stringify(packet)
  const { sun, moon } = skyAt(restore(save).clock)
  assert.ok(sun.geometric < -18 && moon.elevation > 15 && moon.fraction > 0.95)
  const report = {
    label,
    pilot,
    areas,
    utc,
    sun: sun.geometric,
    moon: moon.elevation,
    fraction: moon.fraction,
    saveSha256: sha(save),
  }
  writeFileSync(join(output, label + '.aurelia.json'), save)

  await profileBuild(options, report, [{ save, run: (page) => route(page, options) }])
}
