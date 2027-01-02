import { flyDeparture } from './departure-fixture.mjs'
// Exercise the observer's offline worksheet with synthetic trips. This does
// not represent anyone's experience or populate a player report in the repo.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { prepared, advance, manualApproach, unloadDue } from './dispatch-fixture.mjs'
import { settle } from '../src/passage/settlement.js'
import { encode } from '../src/passage/snapshot.js'

const receipts = []
for (const options of [
  { from: 'seeburg', scenario: 'quiet', job: 'optics' },
  { from: 'valdora', scenario: 'fuse', job: 'machinery' },
]) {
  const r = prepared(options)
  flyDeparture(r)
  for (let i = 0; i < 9000 && !r.port; i++) advance(r, 0.1, manualApproach(r))
  assert.equal(r.phase, 'secured')
  r.helm = false
  advance(r, 12, { onDeck: true })
  unloadDue(r)
  receipts.push(settle(r, r.job.id).receipt)
}
const sample = JSON.parse(
  encode({ phase: 'berth', kind: 'freight', port: 'seeburg', receipts }, { private: 'OMIT' }, 'port'),
)
const browser = await chromium.launch({
  channel: existsSync(chromium.executablePath()) ? 'chromium' : 'chrome',
  args: ['--disable-gpu'],
})
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 375, height: 815 } })
  page.setDefaultTimeout(4500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  await page.goto(pathToFileURL('docs/passage/first-watch.html').href)
  const upload = (obj) =>
    page.setInputFiles('#file', {
      name: 'OMIT.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(obj)),
    })
  const noOverflow = async () =>
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await noOverflow()
  await page.click('#outward button:first-child')
  await page.click('#outward button:first-child')
  await page.waitForSelector('#outward button.alt')
  await page.click('#preview summary')
  await page.waitForFunction(() => document.querySelector('#draft').textContent.includes('Untested'))
  for (const bad of [
    { version: 7 },
    { state: { receipts: [] } },
    { state: { receipts: [{ ...receipts[1], origin: 'constructor' }] } },
    { state: { receipts: [{ ...receipts[1], timings: {} }] } },
  ]) {
    await upload({ ...sample, ...bad })
    await page.waitForSelector('#result.warning')
    assert.equal(await page.textContent('#legs'), '')
  }
  await upload({ ...sample, version: 1 })
  const leg = 'Valdora → Seeburg · Turbine bearings · Crosswind'
  await page.waitForFunction(text => document.querySelector('#legs').textContent.includes(text), leg)
  const legacy = await page.textContent('#legs')
  sample.state.receipts[0].scenario = 'calm'
  sample.state.receipts[1].scenario = 'crosswind'
  for (const version of [2, sample.version]) {
    await upload({ ...sample, state: { receipts: [] } })
    await page.waitForSelector('#result.warning')
    await upload({ ...sample, version })
    await page.waitForFunction(text => document.querySelector('#legs').textContent.includes(text), leg)
    assert.equal(await page.textContent('#legs'), legacy)
  }
  const copy = await page.textContent('#legs')
  assert.match(copy, /Unload 0m 12s/)
  assert.match(copy, /Seeburg → Valdora · Survey optics · Calm/)
  assert.match(copy, /Valdora → Seeburg · Turbine bearings/)
  assert.match(copy, /On foot beyond bridge/)
  await noOverflow()
  await page.setViewportSize({ width: 1150, height: 840 })
  await page.selectOption('#choice', { label: 'Declined' })
  await page.fill('#help', '<span>Test note</span>')
  await page.fill('#build', 'test')
  const download = page.waitForEvent('download')
  await page.click('#save')
  const file = await download
  const report = readFileSync(await file.path(), 'utf8')
  assert.match(report, /Declined/)
  assert.match(report, /<span>Test note<\/span>/)
  assert.ok(report.includes(copy) && !report.includes('OMIT'))
  assert.equal(await page.locator('#draft span').count(), 0)
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')))
  assert.equal(await page.textContent('#paper'), report)
  assert.deepEqual(errors, [])
  console.log(
    'Offline worksheet · checked two receipts, privacy, missing and malformed data, layout, timing, decision, print and download.',
  )
  await page.goto(pathToFileURL('docs/parachute/watch.html').href)
  const air = (file) => JSON.parse(readFileSync('docs/parachute/bookmarks/' + file + '.json', 'utf8'))
  await upload(sample)
  await page.waitForSelector('#receipt.error')
  const paid = air('04-workshop')
  paid.state.upgrades.boreas = [{ after: paid.state.receipts[0].id }]
  await upload(paid)
  await page.waitForSelector('#receipt:has-text("660 ℳ gross")')
  assert.match(await page.textContent('#receipt'), /Settled · Stock/)
  await upload(air('06-ridge-hand'))
  await page.waitForSelector('#receipt:has-text("Mk II · Standby at save")')
  await upload(air('07-ridge-held'))
  await page.waitForSelector('#receipt:has-text("Mk II · Engaged at save")')
  await upload(air('09-collect'))
  await page.waitForSelector('#receipt:has-text("440 ℳ paid in flight")')
  await upload(air('08-recover'))
  await page.waitForSelector('#receipt:has-text("lost (radius)")')
  await page.selectOption('[name="Drive use"]', { label: 'Took over by hand' })
  await page.selectOption('[name="Route to S04"]', { label: 'Walked' })
  await page.fill('[name="Confidence"]', '<b>sample</b>')
  await page.selectOption('[name="Purchase"]', { label: 'Browsed the market only' })
  await noOverflow()
  const notesFile = page.waitForEvent('download')
  await page.click('#export')
  const notes = readFileSync(await (await notesFile).path(), 'utf8')
  assert.match(notes, /Browsed the market only/)
  assert.match(notes, /Drive use\nTook over by hand/)
  assert.match(notes, /Route to S04\nWalked/)
  assert.match(notes, /delivered\s+180 ℳ/)
  assert.match(notes, /180 ℳ earned so far/)
  assert.ok(notes.includes('<b>sample</b>') && !notes.includes('OMIT') && !notes.includes('skySeed'))
  assert.equal(await page.locator('#notes b').count(), 0)
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')))
  assert.equal((await page.textContent('#notes')).trim(), notes.trim())
  assert.deepEqual(errors, [])
  console.log('Offline air post notes · payment, fitted grade, live loss, print and text export passed.')
} finally {
  await browser.close()
}
