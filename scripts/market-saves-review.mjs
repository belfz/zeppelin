// Check the actual pre-market exports, including files outside the bookmark
// folders. Transfer two independent accounts between the shipping games.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { format, storageKey, version } from '../src/save-file.js'
import { catalogue, receipt } from '../src/passage/catalogue.js'
import { quote } from '../src/passage/fitting.js'
import { decode, encode } from '../src/passage/snapshot.js'
import { nav, plan, terrain } from './dispatch-fixture.mjs'
import { market } from './market-fixture.mjs'
import { openGame, passageBrowser } from './passage-browser.mjs'

const config = { nav, plan, terrain }
const office = 'passage/bookmarks/04-valdora.json'
const airborne = 'scout/freight/02-free-flight.json'
const rawFiles = new Map()
const upgraded = new Map()
const counts = {
  v1: 0, v2: 0, port: 0, cruise: 0, signed: 0, grades: 0, lark: 0, invoices: 0, payments: 0,
}

function account({ state }) {
  const { port, balance, receipts, upgrades, trades, job } = state
  return { port, balance, receipts, upgrades, trades, order: job?.id, terms: job?.terms }
}

function migrate(raw) {
  const { trip, cabin, slot, savedAt } = decode(raw, config)
  return encode(trip, cabin, slot, savedAt)
}

for (const path of readdirSync('docs', { recursive: true }).sort()) {
  if (!path.endsWith('.json')) continue
  const raw = readFileSync('docs/' + path, 'utf8')
  if (!raw.includes(format)) continue
  const file = JSON.parse(raw)
  if (file.format !== format || file.version > 2) continue
  try {
    const saved = migrate(raw)
    const current = JSON.parse(saved)
    assert.equal(current.version, version)
    assert.equal(current.slot, file.slot)
    assert.equal(current.savedAt, file.savedAt)
    assert.equal(migrate(saved), saved, 'A second restore rewrote the upgraded file')
    const { state: s } = file
    // Older files have no sale history. Each payment must produce one
    // original-price entry, including every superseded grade.
    const { trades } = current.state
    assert.deepEqual(account(current), { ...account(file), trades })
    const paid = Object.values(s.upgrades).flat().filter(Boolean)
    assert.equal(trades.length, paid.length)
    assert.equal(new Set(trades.map(t => t.id)).size, paid.length)
    for (const [i, trade] of trades.entries()) {
      const { id, ...entry } = trade
      const payment = receipt(s.upgrades, id)
      assert.ok(payment, id)
      assert.deepEqual(entry, { version: 1, sequence: i + 1, action: 'buy', refund: 0, ...payment })
    }
    counts['v' + file.version]++
    if (file.slot === 'port') counts.port++
    if (s.phase === 'cruise') counts.cruise++
    if (s.job?.terms) counts.signed++
    if (s.upgrades.boreas) counts.grades++
    if (s.upgrades.lark) counts.lark++
    counts.invoices += s.receipts.length
    counts.payments += paid.length
    rawFiles.set(path, raw)
    upgraded.set(path, saved)
  } catch (error) {
    throw new Error(path + ' failed migration', { cause: error })
  }
}
assert.ok(counts.v1 >= 23 && counts.v2 >= 41)
assert.ok(counts.port && counts.cruise && counts.signed && counts.grades && counts.lark)
console.log('Checked historical Freight exports', counts)

// No storage injection or private game API. Imports must open only the
// passage on screen. Obtain fresh exports via the actual download controls.
async function desk(browser, address, use) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const offline = address.startsWith('file:')
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  if (offline) {
    await context.setOffline(true)
    page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()) })
  }
  page.setDefaultTimeout(15000)
  const action = id => page.click('#logbook [data-action="' + id + '"]')
  const slot = id => page.evaluate(key => localStorage.getItem(key), storageKey(id))
  async function load(raw, replace = false) {
    if (!replace) await page.click('[data-title=load]')
    await page.setInputFiles('#trip-import', {
      name: 'Aurelia.json', mimeType: 'application/json', buffer: Buffer.from(raw),
    })
    if (replace) await action('open-record')
    await page.waitForSelector(JSON.parse(raw).slot === 'port' ? '.dispatch-title' : '#quadrant')
    assert.equal(await page.locator('#fitting-reveal').count(), 0)
  }
  async function download(id) {
    const next = page.waitForEvent('download')
    await action(id)
    return readFileSync(await (await next).path(), 'utf8')
  }
  try {
    await openGame(page, address)
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
    await page.waitForSelector('#opening')
    await use({ page, action, slot, load, download })
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
}

const { browser } = await passageBrowser()
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })
let port, voyage
try {
  await desk(browser, server.resolvedUrls.local[0], async ({ page, action, slot, load, download }) => {
    const { inspect, buy } = market(page)
    await load(rawFiles.get(office))
    await page.keyboard.press('o')
    await inspect('trim')
    await action('sell')
    await page.waitForSelector('#market-panel [data-item=trim][data-state=short]')
    assert.match(await page.textContent('#fit-result'), /196 ℳ returned/)
    const sold = await slot('port')
    const yard = JSON.parse(upgraded.get(office)).state
    const { trades: history, balance } = JSON.parse(sold).state
    assert.equal(balance, 258)
    assert.deepEqual(history[0], yard.trades[0])
    assert.deepEqual(history.map(t => [t.id, t.action, t.price, t.refund, t.balance]), [
      ['trim', 'buy', 280, 0, 62],
      ['trim', 'sell', 280, 196, 258],
    ])
    await action('close')
    await action('files')
    await load(rawFiles.get(airborne), true)
    await page.keyboard.press('p')
    await action('files')
    await action('write')
    voyage = await download('copy-voyage')
    assert.equal(await slot('voyage'), voyage)
    assert.equal(await slot('port'), sold)
    assert.deepEqual(account(JSON.parse(voyage)), account(JSON.parse(upgraded.get(airborne))))

    await action('read-port')
    await action('open-record')
    await page.waitForSelector('.dispatch-title')
    await page.keyboard.press('o')
    await buy('sight')
    await action('close')
    await action('files')
    port = await download('copy-port')
    assert.equal(await slot('port'), port)
    assert.equal(await slot('voyage'), voyage)
    const { state } = JSON.parse(port)
    assert.equal(state.balance, 18)
    assert.deepEqual(state.receipts, yard.receipts)
    assert.deepEqual(state.trades.slice(0, 2), history)
    assert.equal(state.trades[2].id, 'sight')
    assert.equal(state.upgrades.trim, null)
    assert.equal(state.upgrades.sight.price, 240)
  })

  const portable = pathToFileURL('dist/Aurelia.html').href
  await desk(browser, portable, async ({ page, action, slot, load, download }) => {
    for (const raw of [port, voyage]) {
      await load(raw, raw === voyage)
      if (raw === voyage) await page.keyboard.press('p')
      await action('files')
      const exported = await download('export')
      assert.deepEqual(account(JSON.parse(exported)), account(JSON.parse(raw)))
      assert.equal(await slot('port'), null)
      assert.equal(await slot('voyage'), null)
    }
  })
  console.log('Hosted → offline · Independent port sale and signed Lark voyage verified')
} finally {
  await server.close()
  await browser.close()
}

// Change only the live shelves in this Node process. Historic tariffs
// and the downloaded files remain untouched throughout the second pass.
const original = catalogue.map(({ name, price }) => ({ name, price }))
try {
  catalogue.reverse()
  for (const item of catalogue) {
    item.name = 'Revised ' + item.name
    if (item.price) item.price += 137
  }
  for (const [path, raw] of rawFiles) assert.equal(migrate(raw), upgraded.get(path), path)
  for (const raw of [port, voyage]) assert.equal(migrate(raw), raw)
  assert.equal(quote(decode(port, config).trip, 'sight', 'sell').refund, 168)
  console.log('Renaming, repricing and reversing the shelves preserved all upgraded exports and refunds')
} finally {
  catalogue.reverse().forEach((item, i) => Object.assign(item, original[i]))
}
