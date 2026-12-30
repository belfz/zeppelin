import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, preview } from 'vite'
import { passageBrowser } from './passage-browser.mjs'
const folder = 'artifacts/lounge/viewer-assets/'
const outDir = mkdtempSync(join(tmpdir(), 'aurelia-models-'))
mkdirSync(folder, { recursive: true })
const { browser } = await passageBrowser()
const settings = {
  logLevel: 'error',
  build: {
    outDir,
    lib: { entry: 'scripts/viewer-stage.js', formats: ['es'], fileName: () => 'stage.js' },
  },
}
let server
try {
  await build(settings)
  writeFileSync(
    join(outDir, 'index.html'),
    '<link rel="icon" href="/mark.svg"><canvas width="1060" height="546"></canvas><script type="module" src="/stage.js"></script>',
  )
  server = await preview({ ...settings, preview: { host: '127.0.0.1', port: 0, open: false } })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message.slice(-550))
  })
  page.on('console', (m) => {
    if (m.type() === 'error' || /GL_INVALID|THREE\.GLTFLoader/.test(m.text())) {
      errors.push(m.text())
      console.error(m.text().slice(-440))
    }
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForFunction(() => window.inspection || false, null, { timeout: 15000 })
  const result = await page.evaluate(() => window.inspection)
  const report = JSON.parse(readFileSync('docs/viewer/assets.json'))
  for (const part of ['exterior', 'cutaway']) {
    assert.equal(result[part].triangles, report[part].triangles)
    console.log(part, result[part].triangles, result[part].bounds)
  }
  assert.equal(result.pivots, 16)
  assert.ok(result.exterior.materials.includes('Doped linen'))
  assert.ok(!result.cutaway.materials.includes('Doped linen'))
  const { min, max } = result.exterior.bounds
  assert.ok(max.x - min.x >= 249.9 && max.x - min.x <= 251)
  const dusk = Date.UTC(1936, 5, 1, 19, 15)
  const port = { eye: [0, -22, 380], width: 274 }
  const starboard = { eye: [0, -22, -380], width: 274 }
  const compass = { eye: [99, 18, 38], aim: [95, 16, 0], width: 33 }
  const views = {
    bow: { eye: [-249, -40, 245], aim: [-24, 0, 0], width: 228 },
    broadside: port,
    reverse: starboard,
    compass,
    'port-dusk': { ...port, utcMs: dusk },
    'starboard-dusk': { ...starboard, utcMs: dusk },
    'compass-dusk': { ...compass, utcMs: dusk },
    stern: { eye: [241, 59, -239], aim: [24, 0, 0], width: 231 },
    underside: { eye: [-27, -322, 54], width: 277 },
    open: { eye: [-29, -40, 333], aim: [-4, 0, 0], width: 273, open: true },
    starboard: { eye: [12, -22, -355], width: 273, open: true },
    car: { eye: [-91, -21, 23], aim: [-80, -19, 0], width: 22 },
    pod: { eye: [25, -26, -34], aim: [34, -17, -16], width: 25 },
    windows: { eye: [-66, -24, 36], aim: [-42, -15, 11], width: 48 },
    sternlight: { eye: [128, 8, 62], aim: [101, 3, 0], width: 76 },
    bridge: { eye: [-91, -19, 24], aim: [-80, -18, 0], width: 29, open: true },
    promenade: { eye: [-54, -17, 32], aim: [-45, -14, 8], width: 37, open: true },
    cargo: { eye: [-12, -15, 31], aim: [8, -12, 0], width: 56, open: true },
    gallery: { eye: [60, -15, 18], aim: [44, -14, 0], width: 28, open: true },
  }
  for (const [name, view] of Object.entries(views)) {
    const pair = name === 'open' ? ['desktop', 'viewer', 'cutaway'] : ['desktop', 'viewer']
    for (const kind of pair) {
      const encoded = await page.evaluate((params) => window.draw(params), { ...view, kind })
      if (name === 'compass' || name === 'compass-dusk') {
        // Sample the fixed close-up just left of the compass. Use relative
        // contrast so device-specific antialiasing and exposure can vary.
        const [ink, gold, navy] = await page.evaluate(() => {
          const image = document.querySelector('canvas')
          const ctx = document.createElement('canvas').getContext('2d')
          return [249, 260, 310].map((x) => {
            ctx.drawImage(image, x - 2, 134, 5, 5, 0, 0, 1, 1)
            return [...ctx.getImageData(0, 0, 1, 1).data]
          })
        })
        const colors = JSON.stringify({ name, kind, navy, gold, ink })
        assert.ok(navy[2] > navy[1] && navy[1] > navy[0] && navy[2] > ink[2] + 10, colors)
        assert.ok(gold[0] > gold[1] && gold[1] > gold[2], colors)
      }
      if (kind === 'viewer' && !view.open) {
        const iou = await page.evaluate(() => window.overlap)
        console.log(name, 'silhouette intersection / union', iou.toFixed(5))
        assert.ok(iou > 0.99)
      }
      writeFileSync(folder + name + '-' + kind + '.jpg', Buffer.from(encoded, 'base64'))
    }
  }
  assert.deepEqual(errors, [])
  console.log(
    'Checked original pivot transforms, hull length, normals, triangles, aligned open sides and ' +
      Object.keys(views).length +
      ' camera pairs',
  )
} finally {
  await server?.close()
  await browser.close()
  rmSync(outDir, { force: true, recursive: true })
}
