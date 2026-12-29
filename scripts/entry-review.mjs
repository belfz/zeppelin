// Start with the packaged exterior. The usual graphics benchmark starts
// inside the lounge, which already paid for its first reflection and shaders.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const browser = await chromium.launch({
  channel: existsSync(chromium.executablePath()) ? 'chromium' : 'chrome',
})
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 840 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.context().setOffline(true)
  await page.addInitScript(() => {
    window.programs = 0
    const create = WebGL2RenderingContext.prototype.createProgram
    WebGL2RenderingContext.prototype.createProgram = function () {
      window.programs++
      return create.call(this)
    }
  })
  await page.goto(pathToFileURL('dist/Aurelia.html').href)
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 90000 })
  await page.click('[data-title=sandbox]')
  await page.click('[data-mode=interior]')
  await page.waitForFunction(() => document.pointerLockElement === document.querySelector('#view'))
  const prompt = page.locator('#ladder')
  await prompt.waitFor()
  const move = (movementX, movementY) =>
    page.evaluate(({ movementX, movementY }) => {
      document.querySelector('#view').dispatchEvent(new MouseEvent('mousemove', { movementX, movementY }))
    }, { movementX, movementY })
  // Reproduce a browser recenter event followed by a two-pixel turn.
  await move(0, 0)
  await move(-640, 360)
  await move(-2, 0)
  await page.waitForTimeout(100)
  assert.ok(await prompt.isVisible(), 'The first mouse movement should still face the Lark')

  // Cross from Scout bay into the centre aisle, then run forward. These
  // deliberate large turns must work even when the first event was rejected.
  await move(-320, 95)
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  await page.waitForTimeout(740)
  await page.keyboard.up('w')
  await move(-524, 0)
  const location = (name) =>
    page.waitForFunction((s) => document.querySelector('#location span').textContent === s, name, { timeout: 15000 })
  await page.keyboard.down('w')
  await location('Cargo hold')
  await page.evaluate(() => {
    window.walkFrames = []
    let last = performance.now()
    const sample = () => {
      const now = performance.now()
      walkFrames.push({ ms: now - last, programs, area: document.querySelector('#location span').textContent })
      last = now
      window.sampleId = requestAnimationFrame(sample)
    }
    sample()
  })
  await location('Service walkway')
  await location('Cabins')
  await page.waitForTimeout(1300)
  await page.keyboard.up('w')
  await page.keyboard.up('Shift')
  const rows = await page.evaluate(() => {
    cancelAnimationFrame(window.sampleId)
    return window.walkFrames
  })
  const crossing = rows.filter((r) => r.area === 'Service walkway' || r.area === 'Cabins')
  const times = crossing.map((r) => r.ms).sort((a, b) => a - b)
  console.log('Walkway and cabin approach, median / p95 / max ms',
    [0.5, 0.95, 1].map((p) => times[Math.floor(p * (times.length - 1))].toFixed(1)))
  assert.equal(rows.at(-1).programs, rows[0].programs, 'No shader compilation on the first walk')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
