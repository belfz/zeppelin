// Run against the two production entry points plus a separate test edition.
// Click the real tiles. No money or ownership is written by the test.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { passageBrowser, openGame } from './passage-browser.mjs'
import { workshopLoad } from './boreas-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'
import { deliverDrums } from './express-pilot.mjs'
import { marketAccount } from './market-career-fixture.mjs'
import { expansion, testEdition } from './market-edition.mjs'
import { market } from './market-fixture.mjs'
import { crane } from './crane-fixture.mjs'
import { unloadAtMast } from './receiving-fixture.mjs'
import { browseTo } from './mission-fixture.mjs'
import { storageKey } from '../src/save-file.js'
import { releases } from '../src/passage/catalogue.js'
import { fitEquipment } from '../src/passage/fitting.js'
import { marks } from '../src/passage/readings.js'

const { browser, name } = await passageBrowser()
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })
const file = run => ({ name: 'works.json', mimeType: 'application/json', buffer: Buffer.from(record(run, 'port')) })
const seeburg = file(workshopLoad())
const valdora = 'docs/parachute/bookmarks/04-workshop.json'

async function exercise(format, url) {
  const out = 'artifacts/lounge/market/' + name + '/' + format + '/'
  mkdirSync(out, { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(15500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.stack || e.message))
  if (format === 'offline') {
    await page.context().setOffline(true)
    page.on('request', (r) => {
      if (/^http/.test(r.url())) errors.push(r.url())
    })
  }
  const press = (key) => page.keyboard.press(key)
  const wait = (selector) => page.waitForSelector(selector, { state: 'visible' })
  const click = (selector) => page.click(selector)
  const action = (id) => click('[data-action=' + id + ']')
  const shop = () => wait('#market-panel .part')
  const slot = (id = 'port') => page.evaluate((k) => localStorage.getItem(k), storageKey(id))
  const funds = async (label) => assert.equal(await page.textContent('.purse strong'), marks(label))
  const parts = page.locator('#market-panel .part')
  const part = (id) => page.locator('.market [data-item="' + id + '"]')
  const stock = id => click('[data-category=' + id + ']')
  const details = () => page.innerText('#inspection')
  const unavailable = async () => assert.equal(await page.locator('#inspection [data-action]').count(), 0)
  const { inspect, buy } = market(page)
  async function capture(label) {
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(document.querySelector('#logbook')?.getAnimations({ subtree: true }).map(a => a.finished) || [])
    })
    await page.screenshot({ path: out + label + '.png' })
    assert.deepEqual(errors, [])
    assert.ok(await page.evaluate(() => {
      const book = document.querySelector('#logbook')
      if (!book?.querySelector('.market')) return true
      const card = book.querySelector('#inspection')
      const box = card.getBoundingClientRect()
      return book.scrollWidth <= book.clientWidth && book.scrollHeight <= book.clientHeight &&
        box.top >= 0 && box.bottom <= innerHeight && box.left >= 0 && box.right <= innerWidth
    }), 'Market overflows at ' + label)
  }
  async function sell(id) {
    await inspect(id)
    const before = await positions()
    await action('sell')
    await wait('#market-panel [data-item="' + id + '"]:not([data-state=fitted]):focus')
    assert.deepEqual(await positions(), before)
    await unavailable()
  }
  async function boot() {
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
    await wait('#opening')
  }
  async function load(file) {
    const replace = !(await page.isVisible('#opening'))
    if (!replace) await page.click('[data-title=load]')
    else {
      if (!(await page.isVisible('#logbook'))) await press('p')
      await action('files')
    }
    await page.setInputFiles('#trip-import', file)
    if (replace) await action('open-record')
    await page.waitForSelector('#trip-import', { state: 'detached' })
  }
  async function backToOffice() {
    await press('Escape')
    await wait('.dispatch-title')
    assert.ok(!(await page.isVisible('.market')))
  }
  async function enter() {
    await wait('.dispatch-title')
    await press('o')
    await shop()
  }
  async function reloaded() {
    await page.reload()
    await boot()
    await click('[data-title=continue]')
    await enter()
  }
  async function finishShot() {
    if (await page.isVisible('#fitting-reveal')) await press('Escape')
    await page.waitForSelector('#fitting-reveal', { state: 'hidden' })
    await wait('#market-panel [data-state=fitted][aria-pressed=true]:focus')
  }
  const positions = () => parts.evaluateAll(els => els.map(el => [el.offsetLeft, el.offsetTop]))
  const account = marketAccount(30000, 'valdora')
  // Import actual earlier-edition receipts into a larger catalogue. Include
  // both single parents and an incompatible tune beside the new branch.
  async function expansionImports() {
    const engine = ['engine-1', 'tank-1', 'engine-2']
    for (const ids of [[], engine, ['tank-1', 'tank-2'], [...engine, 'tank-2', 'kestrel']]) {
      const earlier = marketAccount(30000, 'falkenau')
      for (const id of ids) assert.equal(fitEquipment(earlier, id), '')
      const old = await slot()
      await load(file(earlier))
      await enter()
      await funds(earlier.balance)
      assert.equal(await parts.count(), 12)
      const both = ids.includes('engine-2') && ids.includes('tank-2')
      assert.equal(await part('test-drive').count(), Number(both))
      for (const name of ['test-short', 'test-long', 'test-top']) assert.equal(await part(name).count(), 0)
      if (both) {
        assert.equal(await part('test-drive').getAttribute('data-state'), 'available')
        assert.equal(await part('albatross').getAttribute('data-state'), 'excluded')
        await part('test-drive').click()
        assert.match(await details(), /6% less time to accelerate/)
        await capture('new-join')
      }
      assert.equal(await slot(), old)
      assert.equal(await page.evaluate(() => window.installationsSeen), 0)
      await action('close')
    }
    console.log('Earlier edition · Zero, either and both parents, locked sibling, no charges or reveals.')
  }

  async function propulsion(extended) {
    await stock('propulsion')
    const start = account.balance
    const layout = await positions()
    await capture('stock')
    await buy('engine-1')
    assert.equal(await part('engine-2').count(), 0)
    await buy('tank-1')
    await inspect('engine-2')
    const needs = await page.innerText('#inspection .needs')
    assert.match(needs, /Engine Mk I/)
    assert.match(needs, /Fuel tank Mk I/)
    await capture('join')
    await buy('engine-2')
    await funds(start - 13400)
    await inspect('kestrel')
    assert.match(await details(), /20 km\/h · 192.4 km\/h top speed/)
    assert.match(await details(), /25% more fuel\/km/)
    assert.match(await details(), /1,158 → 927 km/)
    await capture('fork')
    await buy('tank-2')
    await funds(start - 16200)
    await inspect('tank-1')
    assert.match(await details(), /Fuel tank Mk II/)
    assert.match(await details(), /Engine Mk II/)
    await unavailable()
    await capture('blocked')
    await buy('kestrel')
    await inspect('albatross')
    assert.match(await details(), /Sell Kestrel/)
    await unavailable()
    assert.equal(await part('governor').count(), 0)
    assert.equal(await part('clutch').count(), 1)
    assert.deepEqual(await positions(), layout)
    await capture('kestrel')
    await buy('clutch')
    await inspect('kestrel')
    await unavailable()
    assert.match(await details(), /Quick clutch/)
    await sell('clutch')
    await sell('kestrel')
    await funds(start - 16200 - 2010)
    assert.equal(await part('clutch').count(), 0)
    assert.deepEqual(await positions(), layout)
    await capture('reopened')
    await reloaded()
    await funds(start - 16200 - 2010)
    await buy('albatross')
    await inspect('governor')
    assert.match(await details(), /12% less/)
    await capture('governor')
    await press('Escape')
    await page.setViewportSize({ width: 1024, height: 640 })
    await inspect('engine-2')
    await capture('laptop')
    if (extended) {
      async function trial(id, fit = false) {
        await part(id).click()
        if (fit) {
          await action('fit')
          await finishShot()
        }
      }
      const prior = JSON.parse(await slot()).state
      const seen = await page.evaluate(() => window.installationsSeen)
      await trial('test-drive', true)
      await inspect('tank-2')
      await unavailable()
      assert.match(await details(), /Sell Trial drive/)
      await trial('test-short', true)
      await trial('test-long')
      assert.match(await details(), /Sell Trial sprint/)
      await unavailable()
      await trial('test-top', true)
      await capture('new-tier')
      const visible = await page.evaluate(() => {
        const pane = document.querySelector('#market-panel').getBoundingClientRect()
        const box = document.querySelector('[data-item=test-top]').getBoundingClientRect()
        return box.y >= pane.y && box.bottom <= pane.bottom && box.x >= pane.x && box.right <= pane.right
      })
      assert.ok(visible)
      const expanded = JSON.parse(await slot()).state
      assert.equal(expanded.balance, prior.balance - 1020)
      assert.equal(expanded.trades.length, prior.trades.length + 3)
      assert.equal(await page.evaluate(() => window.installationsSeen), seen)
      await reloaded()
      await funds(expanded.balance)
      await trial('test-top')
      await capture('release')
      assert.equal(await page.evaluate(() => window.installationsSeen), 0)
      assert.deepEqual(JSON.parse(await slot()).state.trades, expanded.trades)
      await trial('test-long')
      assert.match(await details(), /Sell Trial sprint/)
      await unavailable()
      await trial('test-short')
      assert.match(await details(), /Sell Trial booster/)
      await unavailable()
    }
    await action('close')
    await page.setViewportSize({ width: 1440, height: 900 })
    if (!extended) {
      // The full two-reservoir ship has no spare lift on the bearings run.
      // Pricing a downgrade must allow for the actual manifest and preserve
      // the selected job when the captain comes back to the freight office.
      await browseTo(page, action, 'machinery')
      await press('o')
      await inspect('tank-2')
      const range = await page.innerText('.range-note')
      assert.match(range, /2,600 kg cargo/)
      assert.match(range, /([0-9,]+) → \1 km/)
      await capture('limited-fill')
      await action('close')
      assert.equal(await page.getAttribute('[data-action=accept]', 'data-mission'), 'machinery')
    }
    console.log(format, 'Stable layout, exact engine prices, blocked sales, fork reversal, new choice and reload.')
  }
  async function duringOrder() {
    const manual = await slot('voyage')
    await load(seeburg)
    await action('accept')
    await wait('#location')
    await press('o')
    await shop()
    await buy('trim', () => capture('active'))
    await funds(1200)
    const saved = restore(await slot())
    assert.equal(saved.job.key, 'optics')
    assert.equal(saved.job.terms.opening, 1200)
    assert.equal(saved.upgrades.trim.port, 'seeburg')
    await inspect('armour')
    assert.match(await details(), /600 ℳ short/)
    await unavailable()
    await capture('active-short')
    await press('Escape')
    await press('Escape')
    assert.equal(await page.textContent('#location span'), 'Freight hatch')
    await press('m')
    await action('market')
    await shop()
    await inspect('sight')
    await wait('#inspection [data-action=fit]')
    await press('Escape')
    await backToOffice()
    await action('close')

    // At Valdora, one drum is on P03. Keep the second drum on the
    // hook across an installation, then finish the lift and reload.
    await load('docs/express/saves/express/pickup.json')
    await wait('#route-card')
    await press('m')
    await action('hatch')
    await press('e')
    await wait('#loading-desk[open]')
    const hook = crane(page)
    await hook.raise()
    await press('o')
    await shop()
    await funds(1534)
    await buy('trim')
    await funds(1254)
    await capture('valdora-fitted')
    const here = restore(await slot())
    assert.equal(here.upgrades.trim.port, 'valdora')
    assert.equal(here.job.key, 'express')
    assert.equal(here.job.calls[0].balance, 1534)
    assert.deepEqual(here.freight.map(f => f.bay), ['P03', null])
    await press('Escape')
    await press('Escape')
    await wait('#loading-desk[open] [data-load=rotate]:enabled')
    await hook.travel('S05')
    await hook.lower()
    await capture('finished-lift')
    await click('[data-load=close]')
    await press('o')
    await shop()
    await buy('gauge')
    const complete = restore(await slot())
    assert.deepEqual(complete.freight.map(f => f.bay), ['P03', 'S05'])
    assert.equal(complete.balance, 804)
    assert.equal(await slot('voyage'), manual)
    await reloaded()
    await funds(804)
    await inspect('gauge')
    assert.match(await details(), /Fitted at Valdora/)
    await press('Escape')
    await backToOffice()
    assert.match(await page.innerText('.service-manifest'), /Falkenau/)
    await capture('onward')
    await action('close')
    // Let the game settle the last approach from the purchased checkpoint.
    const { line } = deliverDrums(complete)
    await page.setViewportSize({ width: 1280, height: 720 })
    await load({ name: 'last-line.json', mimeType: 'application/json', buffer: Buffer.from(line) })
    await wait('[data-landing=line]:enabled')
    await press('l')
    await unloadAtMast(page)
    await page.waitForSelector('.receipt-title', { timeout: 42000 })
    assert.equal(await page.innerText('.invoice .total td'), marks(1445))
    assert.match(await page.innerText('.invoice'), /Equipment bought en route\s+−730 ℳ/)
    assert.equal(restore(await slot()).balance, 1445)
    assert.equal(await slot('voyage'), manual)
    await capture('deductions')
    assert.ok(await page.locator('#logbook').evaluate(el => el.scrollHeight <= el.clientHeight))
    await action('close')
    await page.setViewportSize({ width: 1440, height: 900 })
    console.log(format, 'Direct order, suspended lift, Valdora purchases, Continue and Falkenau balance verified.')
  }
  try {
    if (format === 'future') await page.addInitScript(() => {
      window.installationsSeen = 0
      new MutationObserver(records => {
        for (const record of records) for (const el of record.addedNodes)
          if (el.id === 'fitting-reveal') window.installationsSeen++
      }).observe(document, { subtree: true, childList: true })
    })
    await openGame(page, url)
    await boot()
    if (process.argv.includes('--orders')) return await duringOrder()
    if (format === 'future') await expansionImports()
    if (format === 'future' || format === 'prototype') {
      await load(file(account))
      await enter()
      await propulsion(format === 'future')
      return
    }
    await load(seeburg)
    await wait('.dispatch-title')
    const origin = await page.innerText('.dispatch-title h2')
    await page.focus('[data-action=market]')
    await press('Enter')
    await shop()
    await funds(1480)
    assert.equal(await page.textContent('.market h2'), 'Airship Equipment Market')
    assert.equal(await page.textContent('.market .overline'), 'Seeburg')
    assert.equal(await page.locator('.market [role=tab], .market [role=tabpanel]').count(), 0)
    assert.equal(await page.getAttribute('#market-panel', 'aria-labelledby'), 'category-propulsion')
    assert.equal(await parts.count(), 8)
    for (const id of ['engine-2', 'kestrel', 'governor', 'tank-2']) assert.equal(await part(id).count(), 0)
    const hidden = page.locator('#market-panel .part[data-state=unknown]')
    assert.equal(await hidden.count(), 6)
    assert.ok(await hidden.evaluateAll(els => els.every(el => el.getAttribute('aria-label') === 'Undiscovered' &&
      !el.hasAttribute('data-item') && !el.title && !el.querySelector('title, desc') && el.textContent.trim() === '?')))
    await hidden.first().hover()
    assert.ok(!await page.isVisible('#inspection'))
    await capture('first-visit')
    // Keyboard-only inspection and deliberate purchase. Traverse a hidden
    // tile first, then reach Controls, climb to Mk II and reject a repeat.
    await wait('[data-category=propulsion]:focus')
    await press('Tab')
    await wait('[data-item=engine-1]:focus')
    await press('ArrowUp')
    await wait('.part[data-state=unknown]:focus')
    assert.ok(!await page.isVisible('#inspection'))
    await press('Shift+Tab')
    await press('ArrowDown')
    await press('ArrowDown')
    await wait('[data-category=controls]:focus')
    await press('Tab')
    await wait('[data-item=boreas-1]:focus')
    assert.match(await details(), /Station keeping · Mk I/)
    await unavailable()
    await press('Enter')
    await capture('offer')
    const controls = await positions()
    await press('Tab')
    await wait('[data-action=fit]:focus')
    await press('Enter')
    await finishShot()
    await funds(1180)
    await capture('receipt-fitted')
    assert.equal(await page.getAttribute('#market-panel', 'aria-labelledby'), 'category-controls')
    assert.deepEqual(await positions(), controls)
    await wait('#market-panel [data-item=boreas-1]:focus')
    await press('ArrowUp')
    await wait('[data-item=boreas-2]:focus')
    await press('Enter')
    await press('Tab')
    await press('Enter')
    await finishShot()
    await funds(280)
    await inspect('boreas-1')
    await unavailable()
    assert.match(await details(), /Sell Boreas Gyrostat Mk II/)
    await capture('earlier')
    await inspect('boreas-2')
    assert.match(await details(), /630 ℳ/)
    assert.match(await details(), /270 ℳ/)
    await capture('owned')
    await press('Escape')
    await shop()
    assert.ok(!await page.isVisible('#inspection'))
    await backToOffice()
    assert.equal(await page.innerText('.dispatch-title h2'), origin)
    await wait('[data-action=market]:focus')
    await reloaded()
    await inspect('boreas-2')
    assert.match(await details(), /Fitted at Seeburg/)
    // The trade confirmation beside the balance must leave the tree in place.
    await page.setViewportSize({ width: 1152, height: 864 })
    const height = () => page.locator('#market-panel').evaluate(el => el.clientHeight)
    const beforeSale = await height()
    await sell('boreas-2')
    assert.equal(await height(), beforeSale)
    await page.setViewportSize({ width: 1440, height: 900 })
    await funds(910)
    assert.equal(await part('boreas-1').getAttribute('data-state'), 'fitted')
    await inspect('camera')
    await unavailable()
    assert.match(await details(), /Survey assignments are not available yet/)
    assert.equal(await part('lens').count(), 0)
    await capture('survey')
    await buy('sight', () => capture('sight-offer'))
    await inspect('winch')
    await unavailable()
    assert.match(await details(), /Rescue work is not available yet/)
    await capture('rescue')
    await action('close')
    await load(file(account))
    await enter()
    if (releases.propulsion) await propulsion(false)
    else await action('close')
    console.log(format, 'Freight office, controls, stock, reveal and receipt after Continue verified.')
    await load('docs/scout/freight/01-workshop.json')
    await enter()
    await buy('lark', () => capture('lark-offer'))
    await funds(124)
    await capture('lark')
    await inspect('armoured-frame')
    await unavailable()
    assert.match(await details(), /out of stock/i)
    await sell('lark')
    await funds(3064)
    assert.equal(await part('light-frame').count(), 0)
    assert.equal(restore(await slot()).upgrades.lark, undefined)
    await action('close')

    await load(valdora)
    await action('receipt')
    await page.focus('.journey summary')
    await press('Enter')
    await press('o')
    await shop()
    await buy('boreas-1')
    assert.equal(restore(await slot()).balance, 222)
    assert.match(await details(), /Fitted at Valdora/)
    await inspect('trim')
    assert.match(await details(), /58 ℳ short/)
    await unavailable()
    await capture('short')
    await press('Escape')
    await press('Escape')
    await wait('.journey[open] summary:focus')
    assert.match(await page.textContent('.invoice .total'), /522 ℳ/)
    await capture('receipt')
    await action('apron')
    await wait('#location')
    await press('Tab')
    await page.click('#location')
    await page.locator('#list').getByText('Airport apron', { exact: true }).click()
    await press('Tab')
    await wait('#to-market')
    await page.click('#to-market')
    await shop()
    await action('close')
    await wait('#to-market')
    assert.equal(await page.textContent('#location span'), 'Airport apron')
    await capture('apron')
    await page.click('#view')
    const locked = () => page.evaluate(() => !!document.pointerLockElement)
    const acquired = await locked()
    await press('o')
    await shop()
    assert.ok(!(await locked()))
    await page.keyboard.down('Escape')
    await page.keyboard.down('Escape')
    assert.equal(await page.locator('#logbook').count(), 0)
    await page.keyboard.up('Escape')
    if (acquired) await page.waitForFunction(() => !!document.pointerLockElement)
    assert.match(await page.textContent('#tips'), /Tab for cursor/)
    await press('Tab')
    await press('k')
    await wait('.dispatch-title')
    assert.equal(await page.textContent('.dispatch-title strong'), '222 ℳ')
    console.log(format, 'Valdora · receipt, insufficient funds, apron and return to walking')

    await duringOrder()
    const previous = await slot()
    await load('docs/passage/bookmarks/01-departure.json')
    await wait('#quadrant')
    assert.equal(await page.innerText('#route-card strong'), 'Seeburg · Docked')
    await press('k')
    await wait('#quay:has-text("Undock")')
    await press('m')
    await wait('#logbook .waybill')
    assert.match(await page.innerText('#logbook'), /Ready to undock/)
    await press('m')
    await press('o')
    await shop()
    await inspect('trim')
    await unavailable()
    await press('Escape')
    await press('Escape')
    await press('k')
    await press('o')
    assert.ok(!(await page.isVisible('#logbook')))
    assert.ok(!(await page.isVisible('#to-market')))
    await load('docs/passage/bookmarks/02-silver-pass.json')
    await wait('#location')
    await press('o')
    assert.ok(!(await page.isVisible('#logbook')))
    await press('h')
    await wait('#quadrant')
    await press('o')
    assert.ok(!(await page.isVisible('#logbook')))
    assert.ok(!(await page.isVisible('#to-market')))
    await press('m')
    await wait('#chart-fix')
    await press('o')
    await wait('#chart-fix')
    assert.equal(await page.locator('[data-action=market]').count(), 0)
    assert.equal(await slot(), previous)
    assert.deepEqual(errors, [])
    console.log(format, 'No trading in flight. Chart and docked checkpoint unaffected.')

    // A denied write keeps a usable tab copy and the previous disk record.
    await press('m')
    await load(valdora)
    await page.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('Full', 'QuotaExceededError')
      }
    })
    await action('market')
    await inspect('trim')
    await action('fit')
    await funds(242)
    assert.doesNotMatch(await page.innerText('#fit-result'), /checkpoint saved/)
    assert.match(await page.textContent('.market .save-warning'), /this tab only/)
    await capture('tab-only')
    await press('Escape')
    await backToOffice()
    await action('files')
    await wait('[data-action=copy-session-port]')
    assert.equal(await slot(), previous)
    assert.deepEqual(errors, [])
    console.log(format, 'Denied storage · retained both the original file and an exportable tab copy')
  } catch (e) {
    await page.screenshot({ path: out + 'failure.jpg' })
    console.error(
      errors,
      await page.evaluate(() => [
        document.activeElement?.outerHTML.slice(0, 120),
        document.querySelector('#logbook h2')?.textContent,
      ]),
    )
    throw e
  } finally {
    await page.close()
  }
}

try {
  const prototype = process.argv.includes('--prototype')
  if (!process.argv.includes('--future') && !prototype) {
    if (!process.argv.includes('--offline')) await exercise('served', server.resolvedUrls.local[0])
    if (!process.argv.includes('--served')) await exercise('offline', pathToFileURL('dist/Aurelia.html').href)
  }
  if (!process.argv.includes('--offline') && !process.argv.includes('--served') && !process.argv.includes('--orders')) {
    const next = await testEdition({ flags: ['propulsion'], extra: prototype ? '' : expansion })
    try {
      await exercise(prototype ? 'prototype' : 'future', next.resolvedUrls.local[0])
    } finally {
      await next.close()
    }
  }
} finally {
  await browser.close()
  await server.close()
}
