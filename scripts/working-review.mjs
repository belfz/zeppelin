import assert from 'node:assert/strict'
import { canStand, stops } from '../src/walk.js'
import { readFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, preview } from 'vite'
import { chromium } from 'playwright'

const output = 'artifacts/lounge/working'
mkdirSync(output, { recursive: true })
const outDir = mkdtempSync(join(tmpdir(), 'aurelia-working-'))
const options = { mode: 'baseline', build: { outDir }, logLevel: 'error' }
let browser, server
try {
  await build(options)
  server = await preview({ ...options, preview: { host: '127.0.0.1', port: 0, open: false } })
  browser = await chromium.launch({ channel: existsSync(chromium.executablePath()) ? 'chromium' : 'chrome' })
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('GL_INVALID')) errors.push(m.text().slice(-1200))
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
  await page.addStyleTag({ content: 'body > :not(canvas) {display:none!important}' })
  const nav = JSON.parse(readFileSync('public/deck.json', 'utf8'))
  const results = {}
  async function pose([x, y, yaw, pitch]) {
    assert.ok(canStand(nav, x, y), 'Obstructed view ' + [x, y])
    await page.evaluate(
      (p) => {
        Object.assign(window.lounge.walk, p)
      },
      { x, y, yaw, pitch, bob: 0 },
    )
  }
  async function shot(name) {
    await page.waitForTimeout(330)
    await page.screenshot({ path: join(output, name + '.jpg'), quality: 93 })
    results[name] = await page.evaluate(() => {
      const { renderer } = window.lounge
      return { draws: renderer.info.render.calls, triangles: renderer.info.render.triangles }
    })
    console.log(name, results[name])
    assert.deepEqual(errors, [])
  }
  await page.evaluate(() => {
    const { voyage, lighting } = window.lounge
    voyage.setTime(Date.UTC(1936, 5, 1, 0))
    lighting.update({ automatic: true })
  })
  const views = {
    arrival: stops['Aft gallery'],
    tools: [152, -0.53, 0, -0.26],
    spanners: [152.2, 0.8, 0, -0.25],
    desk: [172, 0.38, Math.PI, -0.23],
    gauges: [172, -0.87, Math.PI, -0.05],
    ledger: [172, -0.83, Math.PI, -0.55],
    overlook: [172.75, 0, Math.PI / 2, 0.18],
    webbing: [158, -0.6, 0.95, 0.98],
    ring: [163.7, -0.1, 0.61, 0.26],
    gallery: [149, 0, Math.PI / 2, 0.08],
    entrance: [108.9, 0, Math.PI / 2, 0.02],
    optics: [109.48, -1.35, 2.52, -0.35],
    sacks: [110.6, -5.06, Math.PI, -0.52],
    trunks: [114.9, -1.15, 2.76, -0.45],
    empty: [128, 1, -0.38, -0.16],
    lane: [112.86, -8.6, 0.02, -0.09],
  }
  for (const [name, view] of Object.entries(views)) {
    await pose(view)
    await shot(name)
  }
  // A registered shadow caster hidden from the colour pass isolates the
  // change on the deck itself. Its geometry is detached only on unload.
  async function floorPixels() {
    return page.evaluate(async () => {
      await new Promise(requestAnimationFrame)
      const ctx = document.createElement('canvas').getContext('2d')
      ctx.drawImage(document.querySelector('canvas'), 0, 0, 96, 60)
      return Array.from(ctx.getImageData(0, 0, 96, 60).data)
    })
  }
  const difference = (a, b) => a.reduce((sum, c, i) => sum + Math.abs(c - b[i]), 0) / (a.length * 0.75)
  const hide = (visible) =>
    page.evaluate((visible) => {
      window.lounge.ship.children.find((n) => n.userData.consignment === 'P01-A').visible = visible
    }, visible)
  await pose([110.5, -1.35, Math.PI, -0.68])
  await hide(false)
  await shot('shadow-only')
  const shadow = await floorPixels()
  const load = async (loaded) =>
    page.evaluate((loaded) => {
      const { setLoaded, walk, ship } = window.lounge
      const previous = walk.nav.furniture
      setLoaded('P01-A', loaded)
      if (walk.nav.furniture === previous) throw Error('Stale walking index after loading change')
      if (ship.children.some((n) => n.userData.consignment === 'P01-A') !== loaded)
        throw Error('Load visibility')
      return walk.nav
    }, loaded)
  assert.ok(canStand(await load(false), 110.5, -3.46))
  await shot('clear-floor')
  const clear = await floorPixels()
  await pose(views.optics)
  await shot('unloaded')
  assert.ok(!canStand(await load(true), 110.5, -3.46))
  await pose([110.5, -1.35, Math.PI, -0.68])
  await shot('shadow-restored')
  const returned = await floorPixels()
  results.shadow = { removed: difference(shadow, clear), restored: difference(shadow, returned) }
  console.log('Floor shadow', results.shadow)
  assert.ok(results.shadow.removed > 1 && results.shadow.restored < 0.1)
  await hide(true)
  await pose(views.optics)
  await shot('reloaded')
  await pose([109.2, -1.65, -1.98, -0.05])
  await shot('guard')
  const bakes = () => page.evaluate(() => window.lounge.lighting.stats.workBakes)
  const start = await bakes()
  for (const [time, hour] of [
    ['noon', 12],
    ['night', 0],
  ]) {
    await page.evaluate((h) => window.lounge.voyage.setTime(Date.UTC(1936, 5, 1, h)), hour)
    for (const state of ['on', 'off']) {
      for (const [name, view] of Object.entries({
        entry: stops['Cargo hold'],
        load: views.optics,
        empty: views.empty,
      })) {
        await pose(view)
        await shot(time + '-' + name + '-' + state)
      }
      await pose(stops['Cargo hold'])
      await page.waitForFunction(() => !document.querySelector('#ladder').hidden)
      await page.keyboard.press('e')
      await page.waitForFunction(
        (n) => window.lounge.lighting.circuits.litRows === n,
        state === 'on' ? 0 : 15,
      )
    }
  }
  assert.equal(await bakes(), start, 'Switch or sky change rebuilt the work atlas')
  results.workBakes = start
  // Check the open sightline from both ends of the ship. Compare two
  // submissions of the very same frame so sky, lamps and rotors cannot move.
  const sightlines = await page.evaluate(async () => {
    const { camera, walk, ship, renderer, voyage } = window.lounge
    voyage.setTime(Date.UTC(1936, 5, 1, 12))
    const canvas = renderer.domElement
    const buffer = document.createElement('canvas')
    const ctx = buffer.getContext('2d', { willReadFrequently: true })
    function pixels() {
      renderer.render(ship.parent, camera)
      ctx.drawImage(canvas, 0, 0)
      return ctx.getImageData(0, 0, buffer.width, buffer.height).data
    }
    const checks = []
    for (const [direction, stations] of [
      [-1, [171, 149, 148, 147.9, 130, 112, 111.1, 108.9, 107.1, 106.9, 104, 100.1, 99.9]],
      [1, [49, 55, 61.9, 62.1, 94, 148, 165]],
    ]) {
      for (const x of stations) {
        Object.assign(walk, { x, y: 0, yaw: direction * Math.PI / 2, pitch: 0.02, bob: 0 })
        await new Promise(requestAnimationFrame)
        buffer.width = canvas.width
        buffer.height = canvas.height
        const mask = camera.layers.mask
        const actual = pixels()
        camera.layers.enableAll()
        const reference = pixels()
        camera.layers.mask = mask
        let changed = 0
        for (let i = 0; i < actual.length; i += 4) {
          const difference =
            Math.abs(actual[i] - reference[i]) +
            Math.abs(actual[i + 1] - reference[i + 1]) +
            Math.abs(actual[i + 2] - reference[i + 2])
          if (difference > 8) changed++
        }
        checks.push({ x, direction, changed })
      }
    }
    return checks
  })
  for (const { x, direction, changed } of sightlines) {
    const facing = direction < 0 ? 'bow' : 'stern'
    assert.ok(changed <= 8, `Culling changed ${changed} pixels at ${x} m facing ${facing}`)
  }
  results.sightlines = sightlines
  console.log('Checked', sightlines.length, 'aisle views against full geometry.')
  // Traverse the centre aisle in both directions with the real collision controller.
  await pose([93, 0, Math.PI / 2, 0])
  const walkReport = await page.evaluate(async () => {
    const { walk, renderer } = window.lounge
    const frames = [],
      draws = []
    walk.keys.add('ShiftLeft')
    for (const key of ['KeyW', 'KeyS']) {
      walk.keys.add(key)
      let last = await new Promise(requestAnimationFrame)
      while (key === 'KeyW' ? walk.x < 172.8 : walk.x > 93.5) {
        const previous = walk.x
        const now = await new Promise(requestAnimationFrame)
        if (previous === walk.x) throw Error('Blocked at ' + walk.x)
        frames.push(now - last)
        draws.push(renderer.info.render.calls)
        last = now
      }
      walk.keys.delete(key)
    }
    walk.keys.clear()
    const stats = (a) => {
      a.sort((a, b) => a - b)
      return [0.5, 0.95, 0.99].map((q) => +a[Math.floor(q * a.length)].toFixed(2))
    }
    const gl = renderer.getContext()
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      gpu: gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
      frames: frames.length,
      fps: +((1000 * frames.length) / frames.reduce((a, b) => a + b)).toFixed(2),
      frameMs: stats(frames),
      draws: stats(draws),
    }
  })
  results.route = walkReport
  console.log(walkReport)
  await page.keyboard.press('2')
  await page.evaluate(() => {
    const { camera, controls } = window.lounge
    controls.target.set(3, -14, 0)
    camera.position.set(1, -1, 35)
    controls.update()
  })
  await shot('cutaway')
  await page.evaluate(() => {
    const { camera, controls } = window.lounge
    controls.target.set(36, -11.4, 0)
    camera.position.set(54, -14, 24)
    controls.update()
  })
  await shot('gallery-cutaway')
  await page.keyboard.press('1')
  await page.evaluate(() => {
    const { camera, controls, voyage } = window.lounge
    voyage.setTime(Date.UTC(1936, 5, 1, 12))
    controls.target.set(91, 0, 0)
    camera.position.set(125, -17, 81)
    controls.update()
  })
  await shot('stern')
  writeFileSync(join(output, 'results.json'), JSON.stringify(results, null, 2) + '\n')
} finally {
  await browser?.close()
  await server?.close()
  rmSync(outDir, { recursive: true, force: true })
}
