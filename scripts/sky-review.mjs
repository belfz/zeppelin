// Exercise the shipped controls and asset paths, without exposing test hooks in the viewer.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { preview } from 'vite'

const output = 'artifacts/lounge/sky'
const channel = existsSync(chromium.executablePath()) ? 'chromium' : 'chrome'
const browser = await chromium.launch({ channel })
const errors = []
const presets = ['dawn', 'noon', 'sunset', 'twilight', 'moonless', 'moonlit']

async function run(url, kind) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  if (kind === 'offline') await page.context().setOffline(true)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('GL_INVALID')) errors.push(m.text().slice(-800))
  })
  const folder = output + '/' + kind
  mkdirSync(folder, { recursive: true })
  // Hold the original astronomical comparison free of the optional curtains.
  await page.addInitScript(() => localStorage.setItem('aurelia.aurora', '0'))
  await page.goto(url)
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
  await page.click('[data-title=sandbox]')
  await page.addStyleTag({ content: 'body > :not(canvas) {opacity:0!important}' })
  const paint = () =>
    page.evaluate(async () => {
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
    })
  const metadata = {}
  const brightness = {}
  async function capture(view, name) {
    await paint()
    await page.screenshot({ path: folder + '/' + view + '-' + name + '.jpg', quality: 92 })
  }
  async function series(view) {
    const levels = (brightness[view] = {})
    if (await page.evaluate(() => !!document.pointerLockElement)) {
      await page.keyboard.press('Escape')
      await page.waitForFunction(() => !document.pointerLockElement)
    }
    await page.click('#clock-toggle')
    for (const [i, name] of presets.entries()) {
      await page.selectOption('#sky-preset', { index: i + 1 })
      await capture(view, name)
      levels[name] = await page.evaluate(async () => {
        await new Promise(requestAnimationFrame)
        const ctx = document.createElement('canvas').getContext('2d')
        ctx.drawImage(document.querySelector('#view'), 0, 0, 64, 40)
        const rgba = ctx.getImageData(0, 0, 64, 40).data
        return rgba.reduce((sum, c, i) => sum + (i % 4 === 3 ? 0 : c), 0) / (64 * 40 * 3)
      })
      const sample = await page.evaluate(() => ({
        utc: document.querySelector('#utc').dateTime,
        altitude: document.querySelector('#sun-alt').textContent,
        moon: document.querySelector('#moon-alt').textContent,
        phase: document.querySelector('#moon-phase').textContent,
      }))
      if (metadata[name]) assert.deepEqual(metadata[name], sample)
      metadata[name] = sample
    }
    assert.ok(levels.noon > levels.sunset && levels.sunset > levels.twilight, JSON.stringify(levels))
    assert.ok(levels.moonlit > levels.moonless + 3, JSON.stringify(levels))
    await page.keyboard.press('Escape')
  }
  await series('exterior')
  await page.keyboard.press('2')
  await capture('cutaway', 'moonlit')
  await page.keyboard.press('3')
  await page.waitForFunction(() => !!document.pointerLockElement)
  async function go(stop) {
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.pointerLockElement)
    await page.click('#location')
    await page.getByRole('button', { name: stop, exact: true }).first().click()
    await page.waitForFunction(() => !!document.pointerLockElement)
    await page.waitForFunction((s) => document.querySelector('#location span').textContent === s, stop)
  }
  await go('Starboard window')
  await series('window')
  await go('Pilots’ cabin')
  await capture('helm', 'moonlit')
  await go('Seating bay')
  await capture('lounge', 'moonlit')
  await page.keyboard.press('1')
  await page.click('#clock-toggle')
  await page.selectOption('#sky-preset', { index: 2 })
  await page.selectOption('#rate', '3600')
  await page.click('#pause')
  const times = await page.evaluate(async () => {
    const clock = document.querySelector('#utc')
    const start = Date.parse(clock.dateTime)
    let last = start,
      frames = 0,
      maxStep = 0
    const base = performance.now()
    const ctx = document.createElement('canvas').getContext('2d')
    const view = document.querySelector('#view')
    let sampledAt = start,
      previous,
      maxChange = 0,
      midnightChange = 0
    while (last - start < 86400000) {
      await new Promise(requestAnimationFrame)
      const now = Date.parse(clock.dateTime)
      if (now < last || performance.now() - base > 60000) throw Error('Voyage clock stalled or reversed')
      maxStep = Math.max(maxStep, now - last)
      // Sample the frame every five simulated minutes, including midnight.
      if (now - sampledAt >= 300000) {
        ctx.drawImage(view, 0, 0, 32, 20)
        const pixels = ctx.getImageData(0, 0, 32, 20).data
        if (previous) {
          const change = pixels.reduce((s, c, i) => s + Math.abs(c - previous[i]), 0) / (32 * 20 * 3)
          maxChange = Math.max(maxChange, change)
          if (new Date(now).getUTCDate() !== new Date(sampledAt).getUTCDate()) midnightChange = change
        }
        previous = pixels
        sampledAt = now
      }
      last = now
      frames++
    }
    return {
      frames,
      maxChange,
      midnightChange,
      simulatedHours: (last - start) / 3600000,
      maxStepSeconds: maxStep / 1000,
    }
  })
  console.log(kind, times)
  assert.ok(times.maxChange < 25 && times.midnightChange < 4)
  writeFileSync(folder + '/results.json', JSON.stringify({ metadata, brightness, times }, null, 2) + '\n')
  await page.close()
  assert.deepEqual(errors, [])
  return metadata
}

let server
try {
  const portable = await run(pathToFileURL('dist/Aurelia.html').href, 'offline')
  server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })
  const site = await run(server.resolvedUrls.local[0], 'site')
  assert.deepEqual(site, portable)
} finally {
  await server?.close()
  await browser.close()
}
