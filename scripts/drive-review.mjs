// Run after npm run build. Exercise the shipping offline UI using only
// imported voyages, keyboard controls and a normal quicksave.
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { currentFlow, estimate, fuelPlan } from '../src/passage/accounts.js'
import { equip } from '../src/passage/airship.js'
import { driveFor } from '../src/passage/drive.js'
import { forecastFor, officeKeys, quotation } from '../src/passage/logistics.js'
import { alongside, fromYard, masts, pin } from '../src/passage/mooring.js'
import { tick } from '../src/passage/route.js'
import { storageKey } from '../src/save-file.js'
import { advance } from './dispatch-fixture.mjs'
import { driveLeg, driveWorkshop } from './drive-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'
import { browseTo } from './mission-fixture.mjs'
import { openGame, passageBrowser } from './passage-browser.mjs'

const { browser, name } = await passageBrowser()
const page = await browser.newPage({ offline: true, reducedMotion: 'reduce' })
page.setDefaultTimeout(15000)
// Inspect the upgraded exhaust at the output of the real offline mixer.
// Nothing is added to the shipped page to expose or control its audio.
await page.addInitScript(() => {
  const start = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (...args) {
    if (this.loop && this.buffer.sampleRate === 22050 && this.buffer.duration === 3)
      window.exhaust = this
    return start.apply(this, args)
  }
})
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const action = (id) => page.click('[data-action=' + id + ']')
const press = (key) => page.keyboard.press(key)
const upload = (raw) =>
  page.setInputFiles('#trip-import', {
    name: 'Aurelia.json',
    mimeType: 'application/json',
    buffer: Buffer.from(raw),
  })
const mk2 = ['engine-1', 'tank-1', 'engine-2']
const race = driveWorkshop(...mk2, 'kestrel', 'clutch')
const governor = driveWorkshop(...mk2, 'albatross', 'governor')
const order = '#quadrant [data-value=order]'

try {
  await openGame(page, pathToFileURL('dist/Aurelia.html'))
  await page.click('[data-title=load]', { timeout: 60000 })
  await upload(record(governor, 'port'))
  await page.waitForSelector('.mission-power', { timeout: 45000 })
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all(document.querySelector('#logbook').getAnimations().map((a) => a.finished))
  })
  for (const [width, height] of [[1280, 720], [1440, 900], [1024, 768]]) {
    await page.setViewportSize({ width, height })
    let top
    for (const key of officeKeys(governor.port)) {
      await browseTo(page, action, key)
      const q = quotation(key, governor.port)
      const cost = (s) => estimate(q, forecastFor(q), undefined, undefined, governor.upgrades, s)
      const { speed, ahead } = driveFor(governor)
      const { rangeKm } = fuelPlan(q, governor.upgrades)
      const cruise = 'Cruise fuel · ' + cost().kg.toLocaleString('en-GB') + ' kg'
      assert.ok((await page.innerText('.mission-costs')).includes(cruise))
      const range = Math.round(rangeKm).toLocaleString('en-GB') + ' km'
      assert.ok((await page.innerText('.mission-fuel')).includes(range))
      assert.equal(
        await page.innerText('.mission-power'),
        'Fuel at ' + speed + ' km/h ≈ ' + cost(ahead).fuel + ' ℳ',
      )
      const bounds = await page.locator('#logbook').evaluate((book) => [
        book.scrollWidth - book.clientWidth,
        book.scrollHeight - book.clientHeight,
        Math.round(book.querySelector('.take-mission').getBoundingClientRect().top),
      ])
      top ??= bounds[2]
      assert.deepEqual(bounds, [0, 0, top], width + ' · ' + key)
    }
  }

  for (const [yard, rate] of [[race, 20], [governor, 1]]) {
    const { speed, ahead } = driveFor(yard)
    const full = speed.toFixed(1)
    const r = driveLeg(yard, { speed: ahead, rate, scenario: 'wind' })
    await action('files')
    await upload(record(r))
    await action('open-record')
    await page.waitForSelector(order + ':has-text("' + full + ' km/h")')
    assert.equal(await page.innerText('#quadrant [data-value=airspeed]'), full)
    const orderBox = await page.locator(order).boundingBox()
    const gap = await page.locator('#quadrant .engine .lever').evaluate((lever) => {
      const [left, reading, right] = Array.from(lever.children, (node) => node.getBoundingClientRect())
      return Math.min(reading.left - left.right, right.left - reading.right)
    })
    assert.ok(gap > 0)
    await page.waitForFunction(fast => window.exhaust?.context.state === 'running' &&
      (fast ? exhaust.playbackRate.value >= 1.18 : exhaust.playbackRate.value < 1.09),
      yard === race)
    if (yard === race) {
      await page.click('#sound')
      await page.waitForFunction(() => exhaust.context.state === 'suspended')
      await page.click('#sound')
      await page.waitForFunction(() => exhaust.context.state === 'running')
    }
    await press('5')
    await page.waitForSelector('#save-toast[data-state=saved] span')
    const saved = restore(await page.evaluate((k) => localStorage[k], storageKey('voyage')))
    assert.equal(saved.ship.order, ahead)
    assert.equal(saved.ship.airspeed, ahead)
    assert.equal(saved.ship.rpm, 1)
    await press('m')
    const chart = await page.innerText('#chart-fix')
    assert.ok(chart.includes(full + ' km/h'))
    assert.ok(chart.includes(Math.round(currentFlow(r)) + ' kg/h'))
    await action('close')
    await page.keyboard.down('s')
    await page.waitForFunction(
      ([sel, max]) => parseFloat(document.querySelector(sel).textContent) < max - 3,
      [order, speed],
    )
    await page.keyboard.up('s')
    await page.keyboard.down('w')
    await page.waitForSelector(order + ':has-text("' + full + ' km/h")')
    await page.keyboard.up('w')
    // Cruise is an integer order. Its trailing zero should keep the
    // telegraph in exactly the same place after moving outside.
    await press('1')
    await page.waitForSelector('[data-order=camera] span:has-text("Bridge")')
    await press('v')
    await page.waitForSelector(order + ':has-text("108.0 km/h")')
    assert.deepEqual(await page.locator(order).boundingBox(), orderBox)
    await press('m')
    assert.ok((await page.innerText('#chart-fix')).includes('108.0 km/h'))
    await action('close')
    await press('p')
  }

  // The Kestrel needs its slow button well before the stock 400 m call.
  Object.assign(race.ship, alongside(race.to), fromYard(masts[race.to], -pin - 995))
  race.ship.altitude += 24
  equip(race.ship, driveFor(race).ahead, driveFor(race))
  race.setCompression(1)
  advance(race, tick)
  await action('files')
  await upload(record(race))
  await action('open-record')
  await page.waitForSelector('#beacon:has-text("Brake now")')
  await page.click('[data-landing=slow]')
  await page.waitForSelector(order + ':has-text("18.0 km/h")')
  assert.deepEqual(errors, [])
  console.log(name, 'verified fitted estimates, held orders, gauges, chart fuel and full-speed saves.')
} finally {
  await browser.close()
}
