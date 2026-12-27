import assert from 'node:assert/strict'
import { canStand } from '../src/walk.js'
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
    await page.evaluate((p) => Object.assign(window.lounge.walk, p) && true, { x, y, yaw, pitch, bob: 0 })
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
  await pose(views.optics)
  const load = async (loaded) =>
    page.evaluate((loaded) => {
      const { setLoaded, walk, ship } = window.lounge
      setLoaded('P01-A', loaded)
      if (ship.children.some((n) => n.userData.consignment === 'P01-A') !== loaded)
        throw Error('Load visibility')
      return walk.nav
    }, loaded)
  assert.ok(canStand(await load(false), 110.5, -3.46))
  await shot('unloaded')
  assert.ok(!canStand(await load(true), 110.5, -3.46))
  await shot('reloaded')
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
      while (key === 'KeyW' ? walk.x < 170 : walk.x > 93.5) {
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
  writeFileSync(join(output, 'results.json'), JSON.stringify(results, null, 2) + '\n')
} finally {
  await browser?.close()
  await server?.close()
  rmSync(outDir, { recursive: true, force: true })
}
