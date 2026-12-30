import { freightOffice } from './mission-fixture.mjs'
import { takeoff } from './takeoff.mjs'
import { crane } from './crane-fixture.mjs'
// A round trip through two fresh file:// contexts with persistent storage
// denied. Use only visible touch controls and the exported document.
import assert from 'node:assert/strict'
import { existsSync, readFileSync, mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
const out = 'artifacts/lounge/save-offline/'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({
  channel: existsSync(chromium.executablePath()) ? 'chromium' : 'chrome',
})
let page
const errors = []
async function fresh() {
  await page?.context().close()
  page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  await page.context().setOffline(true)
  page.setDefaultTimeout(9000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text().slice(-700))
  })
  page.on('request', (r) => {
    if (r.url().startsWith('http')) errors.push(r.url())
  })
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Denied', 'SecurityError')
      },
    })
    const raf = window.requestAnimationFrame.bind(window)
    let extra = 0,
      previous
    window.requestAnimationFrame = (cb) =>
      raf((time) => {
        if (previous !== time && window.skipMs) extra += window.skipMs
        if (previous !== time && window.untilVisible) {
          if (document.querySelector(window.untilVisible)?.offsetWidth) window.untilVisible = null
          else extra += 950
        }
        previous = time
        cb(time + extra)
      })
  })
  await page.goto(pathToFileURL('dist/Aurelia.html').href)
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
  await tap('[data-title=settings]')
  await tap('#audio-pref')
  await tap('#menu-back')
  await tap('#sail')
}
const tap = (s) => page.tap(s)
const action = (k) => tap('[data-action=' + k + ']')
const shot = async (label) => {
  await page.waitForTimeout(320)
  await page.screenshot({ path: out + label + '.jpg', quality: 92 })
  console.log(label)
  assert.deepEqual(errors, [])
}
const until = async (s) => {
  await page.evaluate((sel) => (window.untilVisible = sel), s)
  await page.waitForFunction(() => !window.untilVisible, null, { timeout: 45000 })
}
async function exportFile(name) {
  const downloaded = page.waitForEvent('download')
  await action(name)
  return readFileSync(await (await downloaded).path())
}
try {
  await fresh()
  await freightOffice(page, action, 1)
  await action('accept')
  await tap('#ladder')
  await crane(page, true).lift()
  await until('[data-load=bridge]')
  await tap('[data-load=bridge]')
  await tap('#quay')
  await tap('#quay')
  await takeoff(page, { touch: true })
  await until('#gyro-alert')
  await shot('amber')
  await tap('#find-fuse')
  await tap('#ladder')
  await page.waitForFunction(() => document.querySelector('#ladder').textContent.includes('Fit spare'))
  await shot('isolated')
  await tap('#halt')
  await action('files')
  await action('write')
  await shot('backup')
  assert.match(await page.locator('#file-result').textContent(), /this tab/)
  const raw = await exportFile('export')
  const file = JSON.parse(raw.toString())
  assert.equal(file.state.gyropilot.state, 'isolated')
  assert.equal(file.state.freight[0].bay, 'P03')
  assert.equal(file.cabin.walk.x, 56)
  await action('close')
  await action('viewer')
  await action('write-exit')
  assert.match(await page.textContent('#file-result'), /this tab only/)
  const newer = JSON.parse((await exportFile('copy-session-voyage')).toString())
  assert.ok(newer.savedAt >= file.savedAt)
  assert.deepEqual(newer, { ...file, savedAt: newer.savedAt })
  await action('close')
  await action('discard')
  await tap('#sail')
  await shot('continue-touch')
  assert.ok(
    await page
      .locator('.bookmarks button')
      .evaluateAll(
        (nodes) =>
          nodes.length === 2 &&
          nodes.every(
            (n) =>
              n.scrollWidth <= n.clientWidth &&
              n.lastElementChild.getBoundingClientRect().top >=
                n.firstElementChild.getBoundingClientRect().bottom,
          ),
      ),
  )
  assert.match(await page.textContent('[data-action=continue-session-voyage]'), /This tab/)
  await action('continue-session-voyage')
  await page.waitForFunction(() => document.querySelector('#ladder').textContent.includes('Fit spare'))
  await fresh()
  await action('files')
  assert.equal(await page.locator('[data-action^="read-"]').count(), 0)
  await page
    .locator('#trip-import')
    .setInputFiles({ name: 'saved.json', mimeType: 'application/json', buffer: raw })
  await page.waitForFunction(() => document.querySelector('#ladder').textContent.includes('Fit spare'))
  await shot('import')
  await tap('#ladder')
  await page.waitForFunction(() =>
    document.querySelector('#ladder').textContent.includes('Restore power'),
  )
  await tap('#ladder')
  await page.waitForSelector('#gyro-alert', { state: 'hidden' })
  await tap('#to-helm')
  await tap('[data-order=plot]')
  await tap('[data-order=altitude]')
  await tap('#halt')
  await action('files')
  const repaired = JSON.parse((await exportFile('export')).toString())
  assert.equal(repaired.state.gyropilot.state, 'powered')
  assert.equal(repaired.state.gyropilot.used, 1)
  assert.equal(repaired.state.job.id, file.state.job.id)
  assert.deepEqual(repaired.state.freight, file.state.freight)
  assert.ok(repaired.state.ship.holdHeading && repaired.state.ship.holdAltitude)
  assert.ok(repaired.state.clock.utcMs - file.state.clock.utcMs < 350000)
  assert.deepEqual(errors, [])
  console.log('Portable file · no storage or network · reloaded the fuse, cases, helm and controls.')
} catch (e) {
  console.log(errors)
  await shot('problem')
  throw e
} finally {
  await browser.close()
}
