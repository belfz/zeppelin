// Open the ordinary exports in the offline production build. These save
// files are also useful fixtures for checking backwards compatibility.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium, firefox, webkit } from 'playwright'
import { decode } from '../src/passage/snapshot.js'
import { storageKey } from '../src/passage/storage.js'
import { plan, nav, elevation } from './dispatch-fixture.mjs'

const stops = [
  ['01-departure', '#quay', /Stow stairs/],
  ['02-silver-pass', '#location span', /Starboard window/],
  ['03-final', '#beacon', /Bow range/],
  ['04-valdora', '.dispatch-title', /Seeburg.*62 ℳ/i],
  ['05-lounge', '#location span', /Lounge/],
  ['06-crosswind', '#route-card', /Seeburg/],
  ['07-missed', '.beacon-action', /Missed/],
]
const touch = process.argv.includes('--touch')
const engine = process.argv.includes('--webkit')
  ? webkit
  : process.argv.includes('--firefox')
    ? firefox
    : chromium
const out =
  'artifacts/lounge/trials/open-bookmarks/' +
  (process.env.AURELIA_CHROMIUM && engine === chromium ? 'other-chromium' : engine.name()) +
  '/'
mkdirSync(out, { recursive: true })
const browser = await engine.launch(
  engine !== chromium
    ? {}
    : process.env.AURELIA_CHROMIUM
      ? { executablePath: process.env.AURELIA_CHROMIUM }
      : { channel: existsSync(chromium.executablePath()) ? 'chromium' : 'chrome' },
)
console.log(engine.name(), browser.version(), touch ? 'touch' : 'keyboard and mouse')
try {
  const page = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    hasTouch: touch,
    offline: true,
  })
  const errors = []
  const failure = (message) => {
    console.error(message)
    errors.push(message)
  }
  page.on('pageerror', (e) => failure(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') failure(m.text().slice(-800))
  })
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  page.setDefaultTimeout(12000)
  page.setDefaultNavigationTimeout(45000)
  const click = (sel) => (touch ? page.tap(sel) : page.click(sel))
  for (const [label, selector, expected] of stops) {
    const file = 'docs/passage/bookmarks/' + label + '.json'
    const { trip } = decode(readFileSync(file, 'utf8'), { plan, nav, elevation })
    await page.goto(pathToFileURL('dist/Aurelia.html').href)
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
    await click('#sail')
    await click('[data-action=files]')
    await page.setInputFiles('#trip-import', file)
    await page.waitForSelector('#route-card')
    await page.waitForSelector(selector)
    await page.waitForTimeout(500)
    const shown = await page.textContent(selector)
    assert.match(shown, expected, label + ' · ' + shown)
    for (const slot of ['port', 'voyage']) {
      const saved = await page.evaluate((k) => {
        try {
          return localStorage.getItem(k)
        } catch (e) {
          if (e.name !== 'SecurityError') throw e
          return 'storage denied'
        }
      }, storageKey(slot))
      if (saved === 'storage denied') console.log('Local storage denied by browser')
      else assert.equal(saved, null)
    }
    await page.screenshot({ path: out + (touch ? 'touch-' : '') + label + '.jpg', quality: 92 })
    if (label === '03-final') {
      assert.ok(trip.approach.along > 1050 && trip.approach.along < 1240)
      assert.equal(trip.weather, 'calm')
    }
    if (label === '05-lounge') {
      assert.equal(trip.gyropilot.state, 'healthy')
      await page.waitForSelector('#gyro-alert', { timeout: 30000 })
      await click('#find-fuse')
      await page.waitForSelector('#ladder')
      assert.match(await page.textContent('#ladder'), /Isolate/)
    }
    if (label === '06-crosswind') {
      assert.ok(trip.fix.range > 10000 && trip.fix.range < 13000)
      assert.equal(trip.gyropilot.state, 'powered')
      assert.equal(trip.freight.length, 2)
    }
    if (label === '07-missed') {
      await click('[data-landing=wave]')
      await page.waitForSelector('#quadrant', { state: 'hidden' })
      await page.waitForSelector('#orders')
      assert.match(await page.textContent('#orders'), /Going around/)
    }
    console.log(label, new Date(trip.clock.utcMs).toISOString(), trip.job?.id || trip.port)
    assert.deepEqual(errors, [])
  }
} finally {
  await browser.close()
}
