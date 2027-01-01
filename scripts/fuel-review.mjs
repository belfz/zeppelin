// Run after npm run build. Import normal saves into the shipping offline
// game and use the same booking, crane, chart and recovery controls.
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { consume, flow, fuelCharge, fuelPlan } from '../src/passage/accounts.js'
import { officeKeys, quotation } from '../src/passage/logistics.js'
import { storageKey } from '../src/save-file.js'
import { consignment, record, restore } from './drop-fixture.mjs'
import { dock, fuelWorkshop } from './fuel-fixture.mjs'
import { browseTo } from './mission-fixture.mjs'
import { openGame, passageBrowser } from './passage-browser.mjs'
import { completeAlpine } from './tally-fixture.mjs'

const { browser, name } = await passageBrowser()
const page = await browser.newPage({ offline: true, reducedMotion: 'reduce' })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.setDefaultTimeout(15000)
const action = (id) => page.click('[data-action=' + id + ']')
const press = (key) => page.keyboard.press(key)
const read = (sel) => page.locator(sel).innerText()
const kg = (n) => n.toLocaleString('en-GB') + ' kg'
const saved = async (slot) => restore(await page.evaluate((k) => localStorage[k], storageKey(slot)))
const upload = (raw) =>
  page.setInputFiles('#trip-import', {
    name: 'Aurelia.json',
    mimeType: 'application/json',
    buffer: Buffer.from(raw),
  })

try {
  // The turbine works now ship the heavy pair from Valdora.
  const yard = consignment({ key: 'optics', carrier: fuelWorkshop(2), scenario: 'calm' })
  dock(yard)
  await openGame(page, pathToFileURL('dist/Aurelia.html'))
  await page.click('[data-title=load]', { timeout: 60000 })
  await upload(record(yard, 'port'))
  await page.waitForSelector('.mission-sheet', { timeout: 45000 })
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all(document.querySelector('#logbook').getAnimations().map((a) => a.finished))
  })
  for (const [width, height] of [[1280, 720], [1440, 900], [1024, 768]]) {
    await page.setViewportSize({ width, height })
    let position
    for (const key of officeKeys(yard.port)) {
      await browseTo(page, action, key)
      const { capacity, fuel, headroom, rangeKm } = fuelPlan(quotation(key, yard.port), yard.upgrades)
      const forecast = await page.locator('.mission-fuel dd').allTextContents()
      assert.deepEqual(forecast.slice(0, 3), [
        kg(fuel) + ' of ' + kg(capacity),
        kg(headroom),
        '≈ ' + Math.round(rangeKm).toLocaleString('en-GB') + ' km',
      ])
      assert.match(await read('.mission-fuel p'), /Still air · 108 km\/h cruise · 500 kg reserve/)
      const bounds = await page.locator('#logbook').evaluate((book) => [
        book.scrollWidth - book.clientWidth,
        book.scrollHeight - book.clientHeight,
        Math.round(book.querySelector('.take-mission').getBoundingClientRect().top),
      ])
      position ??= bounds[2]
      assert.deepEqual(bounds, [0, 0, position], width + ' · ' + key)
    }
  }
  await page.setViewportSize({ width: 1280, height: 720 })
  for (const [key, fill] of [['machinery', 4500], ['alpine', 5300]]) {
    await browseTo(page, action, key)
    await action('accept')
    await page.waitForSelector('#location span')
    await press('5')
    await page.waitForSelector('#save-toast[data-state=saved] span')
    const r = await saved('voyage')
    assert.equal(r.job.key, key)
    assert.equal(r.fuel, fill)
    await press('m')
    const bill = await read('.waybill')
    assert.ok(bill.includes('Departure fuel ' + kg(fill)))
    assert.ok(bill.includes('Est. burn ' + kg(r.job.terms.expected.kg)))
    await action('hatch')
    await press('e')
    await page.waitForSelector('#loading-desk[open]')
    assert.equal(await read('.weight strong'), kg(184900 + fill) + ' · ' + kg(7100 - fill) + ' spare')
    await page.click('[data-load=close]')
    await press('p')
    await action('abandon')
    await action('recover')
    assert.equal((await saved('port')).fuel, 5300)
  }

  const paid = completeAlpine(fuelWorkshop(2))
  paid.helm = true
  await action('files')
  await upload(record(paid))
  await action('open-record')
  const gauge = '#quadrant [data-value=tank]'
  await page.waitForSelector(gauge + ':not(.low):has-text("5299 kg fuel")')
  await press('5')
  await page.waitForSelector('#save-toast[data-state=saved] span')
  const returnLeg = await saved('voyage')
  assert.equal(returnLeg.delivery.paidAt, paid.delivery.paidAt)
  assert.ok(returnLeg.fuel > 5200)
  assert.equal(returnLeg.job.terms.fuel, 5300)
  await press('p')
  consume(paid, ((paid.fuel - 475.25) * 3600) / flow(paid.ship.rpm, 0))
  await action('files')
  await upload(record(paid))
  await action('open-record')
  assert.equal(await read(gauge + '.low'), '475 kg fuel')
  await page.waitForSelector('#orders:has-text("Low fuel")')
  await press('m')
  const charge = fuelCharge(5300 - paid.fuel)
  assert.ok((await read('#chart-fix')).includes(charge + ' ℳ'))
  await action('close')
  await press('p')
  await action('abandon')
  await action('recover')
  assert.ok((await read('.invoice')).includes('Fuel · 4,825 kg'))
  const checkpoint = await saved('port')
  assert.equal(checkpoint.balance, paid.balance - charge)
  assert.equal(checkpoint.fuel, 5300)
  assert.deepEqual(errors, [])
  console.log(name, 'verified all booking sheets, full and partial loads, reserve, chart and recovery.')
} finally {
  await browser.close()
}
