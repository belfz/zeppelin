import assert from 'node:assert/strict'
import { canStand } from '../src/walk.js'
import { readFileSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, preview } from 'vite'
import { chromium } from 'playwright'

const output = 'artifacts/lounge/watch'
mkdirSync(output, { recursive: true })
const outDir = mkdtempSync(join(tmpdir(), 'aurelia-watch-'))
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
  async function shot(name) {
    await page.waitForTimeout(500)
    await page.screenshot({ path: join(output, name + '.jpg'), quality: 95 })
    assert.deepEqual(errors, [])
  }
  async function view(name, x, y, yaw, pitch, bridge = false) {
    assert.ok(canStand(nav, x, y, bridge), name)
    await page.evaluate((p) => Object.assign(window.lounge.walk, p) && true, {
      x,
      y,
      yaw,
      pitch,
      onBridge: bridge,
      bob: 0,
    })
    await shot(name)
  }
  await page.evaluate(() => window.lounge.lighting.update({ automatic: true }))
  await view('helm', 41.58, -0.32, -Math.PI / 2, -0.26, true)
  await view('dials', 40.94, -0.33, -Math.PI / 2, -0.36, true)
  await view('elevator', 42.4, -0.54, Math.PI, -0.38, true)
  await view('chart', 44.87, 0.55, 0, -0.82, true)
  await view('orders', 42.3, 0.46, 0, -0.75, true)
  await page.evaluate(async () => {
    const { voyage, ship } = window.lounge
    const saved = voyage.observer
    for (const heading of [0, 90, 240, 359]) {
      voyage.setObserver({ ...saved, heading })
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      const card = ship.getObjectByName('Helm_compass_card')
      if (Math.abs(card.rotation.x - (heading * Math.PI) / 180) > 1e-5)
        throw Error('Incorrect compass rotation')
    }
    voyage.setObserver(saved)
  })
  await view('service', 59, 0, -1.56, -0.11)
  await view('valve', 52.8, 0.99, -0.12, -0.05)
  await view('passage', 96, 0, 1.58, -0.12)
  await view('ladder', 49.6, 0, -Math.PI / 2, -0.55)
  await page.keyboard.press('2')
  await page.evaluate(() => {
    const { camera, controls } = window.lounge
    controls.target.set(-71, -15, 0)
    camera.position.set(-68, -11, 15)
    controls.update()
  })
  await shot('section')
  await page.keyboard.press('3')
  // Kill ordinary supply in the test build. Reserve inserts have no main circuit.
  await page.keyboard.press('m')
  await page.evaluate(() => {
    const {
      voyage,
      lighting: { circuits },
    } = window.lounge
    voyage.setTime(Date.UTC(1936, 2, 22, 3))
    for (const id of circuits.groups.keys()) if (id !== 'instruments') circuits.setLevel(id, 0)
  })
  await view('selector', 44.18, 0.48, 0, -0.34, true)
  await page.keyboard.press('e')
  await page.waitForFunction(() => window.lounge.lighting.circuits.level('instruments') === 0.24)
  await view('watch', 40.94, -0.33, -Math.PI / 2, -0.34, true)
  await view('trim-night', 42.4, -0.54, Math.PI, -0.36, true)
  await view('chart-night', 44.87, 0.55, 0, -0.82, true)
  await view('horizon', 42.1, 0, -Math.PI / 2, 0.045, true)
  await view('landing', 46.1, 0, Math.PI / 2, 0.05, true)
  await page.keyboard.press('e')
  await page.waitForFunction(() => !window.lounge.walk.onBridge && !window.lounge.walk.climb)
  await view('reserve', 49.8, 0, Math.PI / 2, -0.18)
  await page.evaluate(async () => {
    const { walk } = window.lounge
    walk.keys.add('ShiftLeft')
    for (const key of ['KeyW', 'KeyS']) {
      walk.keys.add(key)
      while (key === 'KeyW' ? walk.x < 110 : walk.x > 49.5) {
        const last = walk.x
        await new Promise(requestAnimationFrame)
        if (last === walk.x) throw Error('Night route obstructed at ' + last)
      }
      walk.keys.delete(key)
    }
    walk.keys.clear()
  })
  await shot('return')
  await page.keyboard.press('e')
  await page.waitForFunction(() => window.lounge.walk.onBridge && !window.lounge.walk.climb)
  await page.keyboard.press('1')
  for (const [label, x, z] of [
    ['bow', -265, 0],
    ['port', 0, 255],
    ['stern', 265, 0],
    ['starboard', 0, -255],
  ]) {
    await page.evaluate(
      ([x, z]) => {
        const { camera, controls } = window.lounge
        controls.target.set(0, 0, 0)
        camera.position.set(x, 8, z)
        controls.update()
      },
      [x, z],
    )
    await shot('lights-' + label)
  }
  await page.keyboard.press('2')
  await shot('night-cutaway')
} finally {
  await browser?.close()
  await server?.close()
  rmSync(outDir, { recursive: true, force: true })
}
