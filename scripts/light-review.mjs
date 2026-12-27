import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, preview } from 'vite'
import { chromium } from 'playwright'

const output = 'artifacts/lounge/light'
mkdirSync(output, { recursive: true })
const outDir = mkdtempSync(join(tmpdir(), 'aurelia-light-'))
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
  const settle = () =>
    page.evaluate(async () => {
      // Let both staggered reflection captures complete before sampling.
      await new Promise((resolve) => setTimeout(resolve, 290))
      await new Promise(requestAnimationFrame)
    })
  async function shot(name) {
    await settle()
    await page.screenshot({ path: join(output, name + '.jpg'), quality: 92 })
    return page.evaluate(async () => {
      await new Promise(requestAnimationFrame)
      const ctx = document.createElement('canvas').getContext('2d')
      ctx.drawImage(document.querySelector('canvas'), 0, 0, 96, 60)
      return Array.from(ctx.getImageData(0, 0, 96, 60).data)
    })
  }
  const difference = (a, b) => a.reduce((s, c, i) => s + Math.abs(c - b[i]), 0) / (a.length * 0.75)
  const report = {}
  for (const [view, stop] of Object.entries({
    port: 'Seating bay',
    starboard: 'Dining room',
    helm: 'Pilots’ cabin',
    hold: 'Cargo hold',
    outside: null,
  })) {
    if (!stop) await page.keyboard.press('1')
    const frames = []
    for (const [label, heading, hour] of [
      ['port', 145, 5],
      ['starboard', 325, 5],
      ['noon', 325, 11],
    ]) {
      await page.evaluate(
        ({ heading, hour, stop }) => {
          const { walk, voyage, lighting } = window.lounge
          if (stop) walk.go(stop)
          voyage.setTime(Date.UTC(1936, 5, 1, hour))
          voyage.setObserver({ ...voyage.observer, heading })
          lighting.update({ automatic: true })
        },
        { heading, hour, stop },
      )
      frames.push(await shot(view + '-' + label))
    }
    report[view] = { turn: difference(frames[0], frames[1]), time: difference(frames[1], frames[2]) }
    console.log(view, report[view], errors.slice(0, 2))
    assert.deepEqual(errors, [])
  }
  await page.keyboard.press('3')
  await page.evaluate(() => {
    const { walk, voyage } = window.lounge
    walk.go('Seating bay')
    voyage.setObserver({ ...voyage.observer, heading: 161 })
    voyage.setTime(Date.UTC(1936, 5, 1, 5))
  })
  const before = await shot('clear')
  // An invisible test caster isolates the shadow from the crate's own pixels.
  await page.evaluate(() => {
    const { T, ship, lighting } = window.lounge
    const crate = new T.Mesh(new T.BoxGeometry(1.5, 2, 1.3), new T.MeshStandardMaterial())
    crate.name = 'test-crate'
    crate.position.set(-49, -15, 11)
    crate.visible = false
    ship.add(crate)
    lighting.geometryChanged()
  })
  const blocked = await shot('shadow')
  await page.evaluate(() => {
    const { ship, lighting } = window.lounge
    ship.remove(ship.getObjectByName('test-crate'))
    lighting.geometryChanged()
  })
  const after = await shot('restored')
  report.crate = { blocked: difference(before, blocked), restored: difference(before, after) }
  console.log(report.crate)
  report.performance = await page.evaluate(async () => {
    const l = window.lounge
    const { voyage, renderer, lighting } = l
    const gl = renderer.getContext()
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    const result = { gpu: gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) }
    const pixel = new Uint8Array(4)
    for (const key of ['steady', 'turning']) {
      const start = { ...lighting.stats }
      const cpu = [],
        sync = [],
        intervals = []
      let t
      l.beginRender = () => {
        t = performance.now()
      }
      l.endRender = () => {
        cpu.push(performance.now() - t)
        // Force completion. This includes the readback and driver overhead.
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
        sync.push(performance.now() - t)
      }
      let last = await new Promise(requestAnimationFrame)
      for (let i = 0; i < 90; i++) {
        if (key === 'turning') voyage.setObserver({ ...voyage.observer, heading: 163 + i * 2 })
        const time = await new Promise(requestAnimationFrame)
        intervals.push(time - last)
        last = time
      }
      delete l.beginRender
      delete l.endRender
      const summary = (arr) => {
        arr.sort((a, b) => a - b)
        return ['median', 'p95'].reduce(
          (o, k, i) => ({ ...o, [k]: +arr[Math.floor(arr.length * [0.5, 0.95][i])].toFixed(2) }),
          {},
        )
      }
      result[key] = {
        cpu: summary(cpu),
        sync: summary(sync),
        interval: summary(intervals),
        updates: Object.fromEntries(Object.entries(lighting.stats).map(([k, v]) => [k, v - start[k]])),
      }
    }
    return result
  })
  console.log(report.performance)
  writeFileSync(join(output, 'results.json'), JSON.stringify(report, null, 2) + '\n')
  assert.deepEqual(errors, [])
  assert.ok(report.crate.blocked > 1 && report.crate.restored < 0.1)
  assert.ok(report.port.turn > 1 && report.starboard.turn > 1 && report.helm.turn > 1)
  assert.ok(report.hold.turn < 1 && report.hold.time < 1)
  assert.equal(report.performance.steady.updates.projections, 0)
} finally {
  await browser?.close()
  await server?.close()
  rmSync(outDir, { recursive: true, force: true })
}
