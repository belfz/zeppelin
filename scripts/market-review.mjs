// Both shipping entry points, with normal import, purchase and Continue
// controls. No debugging API or changes to the captain's account.
import { browseTo } from './mission-fixture.mjs'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { passageBrowser, openGame } from './passage-browser.mjs'
import { fullWorkshop } from './lark-fixture.mjs'
import { workshopLoad } from './boreas-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'
import { completeAlpine, flyToMast } from './tally-fixture.mjs'
import { settle } from '../src/passage/settlement.js'
import { storageKey } from '../src/save-file.js'

const { browser, name } = await passageBrowser()
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })
const seeburg = {
  name: 'works.json',
  mimeType: 'application/json',
  buffer: Buffer.from(record(workshopLoad(), 'port')),
}
const workshop = {
  name: 'hangar.json',
  mimeType: 'application/json',
  buffer: Buffer.from(record(fullWorkshop(), 'port')),
}
const valdora = 'docs/parachute/bookmarks/04-workshop.json'

async function exercise(offline) {
  const format = offline ? 'offline' : 'served'
  const out = 'artifacts/lounge/market/' + name + '/' + format + '/'
  mkdirSync(out, { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.setDefaultTimeout(10500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.stack || e.message))
  if (offline) {
    await page.context().setOffline(true)
    page.on('request', (r) => {
      if (/^http/.test(r.url())) errors.push(r.url())
    })
  }
  const press = (key) => page.keyboard.press(key)
  const wait = (selector) => page.waitForSelector(selector, { state: 'visible' })
  const action = (id) => page.click('[data-action=' + id + ']')
  const shop = () => wait('.market :is(input:checked, #equipped-tab):focus')
  const result = () => page.textContent('#fit-result')
  const buy = page.locator('[data-action=fit]')
  const plate = (id) => page.locator('.plate[data-item="' + id + '"]')
  const slot = (id = 'port') => page.evaluate((k) => localStorage.getItem(k), storageKey(id))
  const funds = async (label) => assert.equal(await page.textContent('.purse strong'), label + ' ℳ')
  const shelf = page.locator('.market [role=tabpanel]:visible')
  let cardWidth
  async function checkRows(expected, visibleItem) {
    const cards = await shelf.locator('.plate').evaluateAll((els) =>
      els.map((el) => ({ width: el.offsetWidth, x: el.offsetLeft, y: el.offsetTop })),
    )
    cardWidth ??= cards[0].width
    const rows = Object.values(Object.groupBy(cards, (card) => card.y))
    assert.deepEqual(
      rows.map((row) => row.length),
      expected,
    )
    for (const row of rows) {
      for (const [i, card] of row.entries()) {
        assert.equal(card.width, cardWidth, 'Card width changed with inventory or window size')
        assert.equal(card.x, rows[0][i].x, 'Partial row no longer lines up')
      }
    }
    if (visibleItem) {
      const panel = await shelf.boundingBox()
      const card = await plate(visibleItem).boundingBox()
      assert.ok(
        card.y >= panel.y && card.y + card.height <= panel.y + panel.height + 1,
        visibleItem + ' is clipped by the item panel',
      )
    }
  }
  async function checkTab(tab, market, equipped) {
    await wait('#' + tab + '-tab[aria-selected=true]')
    await wait('#' + tab + '-panel')
    assert.equal(await shelf.count(), 1)
    assert.equal(await page.locator('.market [role=tab][tabindex="0"]').count(), 1)
    for (const [name, ids] of Object.entries({ market, equipped })) {
      assert.equal(await page.textContent('#' + name + '-tab span'), String(ids.length))
      const cards = page.locator('#' + name + '-panel .plate')
      assert.deepEqual(await cards.evaluateAll((els) => els.map((el) => el.dataset.item)), ids)
    }
    assert.equal(await buy.isVisible(), tab === 'market' && market.length > 0)
    const count = tab === 'market' ? market.length : equipped.length
    if (count) {
      const expected = count === 5 && page.viewportSize().width === 1280 ? [4, 1] : [count]
      await checkRows(expected)
    }
  }
  async function capture(label, overflow = false) {
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(
        document
          .querySelector('#logbook')
          ?.getAnimations({ subtree: true })
          .map((a) => a.finished) || [],
      )
    })
    await page.screenshot({ path: out + label + '.jpg', quality: 96 })
    assert.deepEqual(errors, [])
    if (await page.isVisible('.market')) {
      for (const [region, scrolls] of [
        [page.locator('#logbook'), false],
        [shelf, overflow],
      ]) {
        const scroll = await region.evaluate((el) => ({
          x: el.scrollWidth > el.clientWidth,
          y: el.scrollHeight > el.clientHeight,
        }))
        assert.deepEqual(scroll, { x: false, y: scrolls }, label + ' ' + region)
      }
    }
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
  async function reopen() {
    await page.reload()
    await boot()
    await page.click('[data-title=continue]')
    await wait('.dispatch-title')
    await press('o')
    await shop()
  }
  async function backToOffice() {
    await press('Escape')
    await wait('.dispatch-title')
    assert.ok(!(await page.isVisible('.market')))
  }
  try {
    await openGame(
      page,
      offline ? pathToFileURL('dist/Aurelia.html').href : server.resolvedUrls.local[0],
    )
    await boot()
    await load(seeburg)
    await wait('.dispatch-title')
    await browseTo(page, action, 'alpine')
    const office = await page.textContent('.dispatch-title h2')
    await page.focus('[data-action=market]')
    await press('Enter')
    await shop()
    await funds('1,480')
    assert.equal(await plate('boreas-2').locator('.availability').textContent(), 'Requires Mk I')
    assert.equal(await page.textContent('.market h2'), 'Airship Equipment Market')
    assert.equal(await page.textContent('.market .overline'), 'Seeburg')
    const all = ['trim', 'boreas-1', 'boreas-2', 'sight', 'lark']
    await checkTab('market', all, [])
    const instructions = page.locator('.plate .benefit + .instructions')
    assert.equal(await instructions.count(), all.length)
    assert.ok(
      await instructions.evaluateAll((els) =>
        els.every((el) => {
          const css = getComputedStyle(el)
          return (
            el.getClientRects().length > 0 &&
            el.textContent.length > 25 &&
            css.fontStyle === 'italic' &&
            css.fontWeight === '400'
          )
        }),
      ),
    )
    await press('Shift+Tab')
    await wait('#market-tab:focus')
    await press('ArrowRight')
    await checkTab('equipped', all, [])
    await wait('#equipped-tab:focus')
    assert.match(await page.textContent('#equipped-panel'), /No equipment fitted/)
    await capture('empty')
    await press('Home')
    await wait('#market-tab:focus')
    await press('Tab')
    await wait('[value=trim]:focus:checked')
    await press('ArrowRight')
    await wait('[value=boreas-1]:focus:checked')
    assert.match(await result(), /1,180 ℳ/)
    await press('ArrowRight')
    assert.ok(await buy.isDisabled())
    assert.equal(await result(), 'Requires Mk I')
    await capture('requires', true)
    await page.setViewportSize({ width: 1600, height: 900 })
    await checkRows([5], 'lark')
    await capture('five')
    await page.setViewportSize({ width: 1024, height: 640 })
    await press('ArrowRight')
    await wait('[value=sight]:focus:checked')
    await checkRows([3, 2], 'sight')
    await capture('window', true)
    // Scroll away from the selection, then return to it using Tab.
    await press('Shift+Tab')
    await wait('#market-tab:focus')
    await shelf.hover()
    await page.mouse.wheel(0, -800)
    await page.waitForFunction(() => document.querySelector('#market-panel').scrollTop === 0)
    await press('Tab')
    await wait('[value=sight]:focus:checked')
    await checkRows([3, 2], 'sight')
    await press('ArrowRight')
    await wait('[value=lark]:focus:checked')
    await checkRows([3, 2], 'lark')
    await page.setViewportSize({ width: 1600, height: 900 })
    await checkRows([5], 'lark')
    await page.setViewportSize({ width: 1024, height: 640 })
    await page.waitForFunction(() => {
      const card = document
        .querySelector('.plate:has([value=lark]:focus:checked)')
        ?.getBoundingClientRect()
      const panel = document.querySelector('#market-panel').getBoundingClientRect()
      return card && card.top >= panel.top && card.bottom <= panel.bottom + 1
    })
    await checkRows([3, 2], 'lark')
    assert.equal(await result(), '2,720 ℳ short')
    assert.ok(await buy.isDisabled())
    await press('ArrowRight')
    await wait('[value=trim]:focus:checked')
    await checkRows([3, 2], 'trim')
    await page.setViewportSize({ width: 1280, height: 720 })
    await plate('boreas-1').click()
    await capture('before', true)
    assert.equal(await slot(), null)
    // Clicking twice in the same position must only charge for Mk I.
    await buy.dblclick()
    await funds('1,180')
    assert.match(await result(), /checkpoint saved/)
    assert.equal(restore(await slot()).upgrades.boreas.length, 1)
    assert.ok(await buy.isDisabled())
    const stock = ['trim', 'boreas-2', 'sight', 'lark']
    await checkTab('equipped', stock, ['boreas-1'])
    await wait('#equipped-tab:focus')
    assert.match(await plate('boreas-1').innerText(), /Fitted at Seeburg/)
    await capture('after')
    await backToOffice()
    assert.equal(await page.textContent('.dispatch-title h2'), office)
    assert.equal(await page.textContent('.dispatch-title strong'), '1,180 ℳ')
    await wait('[data-action=market]:focus')
    await capture('office')
    await reopen()
    await checkTab('market', stock, ['boreas-1'])
    await page.click('#equipped-tab')
    await checkTab('equipped', stock, ['boreas-1'])
    assert.match(await plate('boreas-1').innerText(), /Installed · Active/)
    await press('ArrowLeft')
    await wait('#market-tab:focus')
    await press('Tab')
    await press('ArrowLeft') // Wrap from Trim assist to the last plate.
    await wait('[value=lark]:focus:checked')
    assert.equal(await result(), '3,020 ℳ short')
    await press('ArrowLeft')
    await wait('[value=sight]:focus:checked')
    assert.match(await result(), /940 ℳ/)
    await press('ArrowLeft')
    await wait('[value=boreas-2]:focus:checked')
    assert.match(await result(), /280 ℳ/)
    await press('Shift+Tab')
    await wait('#market-tab:focus')
    await press('End')
    await wait('#equipped-tab:focus')
    await press('ArrowRight')
    await wait('#market-tab:focus')
    await press('Shift+Tab')
    await wait('[data-action=fit]:focus')
    await press('Tab')
    await wait('#market-tab:focus')
    await press('Tab')
    await wait('[value=boreas-2]:focus:checked')
    await press('Tab')
    await wait('[data-action=close]:focus')
    await press('Tab')
    await wait('[data-action=fit]:focus')
    await press('Enter')
    assert.equal(restore(await slot()).upgrades.boreas.length, 2)
    assert.match(await plate('boreas-2').innerText(), /Installed · Active/)
    await checkTab('equipped', ['trim', 'sight', 'lark'], ['boreas-2'])
    assert.equal(await plate('boreas-1').count(), 0)
    assert.match(await plate('boreas-2').innerText(), /Upgraded from Mk I/)
    await capture('upgraded')
    await backToOffice()
    await action('close')
    await press('h')
    await wait('#quadrant')
    await press('p')
    await wait('#logbook .hints')
    await press('o')
    assert.match(await page.textContent('#logbook'), /T Freight office · O Airship Equipment Market/)
    assert.doesNotMatch(await page.textContent('#logbook'), /T Chart/)
    await press('Escape')
    await wait('#quadrant')
    await page.click('#to-market')
    await shop()
    assert.equal(await result(), 'After fitting · 0 ℳ')
    await buy.click()
    await funds('0')
    const fitted = ['trim', 'boreas-2']
    await checkTab('equipped', ['sight', 'lark'], fitted)
    await page.click('#market-tab')
    await checkTab('market', ['sight', 'lark'], fitted)
    assert.equal(await result(), '240 ℳ short')
    assert.ok(await buy.isDisabled())
    await action('close')
    await wait('#quadrant')
    assert.equal(await slot('voyage'), null)

    // Complete one more crossing to pay for the last instrument.
    const crew = completeAlpine(restore(await slot()))
    assert.ok(!settle(flyToMast(crew), crew.job.id).error)
    crew.helm = false
    await load({
      name: 'post.json',
      mimeType: 'application/json',
      buffer: Buffer.from(record(crew, 'port')),
    })
    await wait('.dispatch-title')
    await press('o')
    await shop()
    await checkTab('market', ['sight', 'lark'], fitted)
    await page.setViewportSize({ width: 900, height: 720 })
    await buy.click()
    const balance = String(crew.balance - 240)
    await funds(balance)
    const installed = [...fitted, 'sight']
    await checkRows([2, 1], 'sight')
    await capture('fitted-last-row', true)
    await press('Tab')
    await wait('#equipped-panel:focus')
    await press('Home')
    await page.waitForFunction(() => document.querySelector('#equipped-panel').scrollTop === 0)
    await checkRows([2, 1], 'trim')
    await page.setViewportSize({ width: 1280, height: 720 })
    await checkTab('equipped', ['lark'], installed)
    await action('close')
    await reopen()
    await funds(balance)
    await checkTab('market', ['lark'], installed)
    await page.click('#equipped-tab')
    await checkTab('equipped', ['lark'], installed)
    assert.match(await plate('trim').innerText(), /Installed/)
    assert.match(await plate('sight').innerText(), /Fitted at Valdora/)
    assert.ok(await buy.isDisabled())
    await capture('complete')
    await backToOffice()
    console.log(format, 'Seeburg · both grades, repeat click, helm, exact funds and reload')

    await load(workshop)
    await wait('.dispatch-title')
    await press('o')
    await shop()
    await checkTab('market', ['lark'], installed)
    await funds('4,866')
    await capture('lark')
    assert.equal(await result(), 'After fitting · 666 ℳ')
    await buy.dblclick()
    await funds('666')
    const fleet = [...installed, 'lark']
    await checkTab('equipped', [], fleet)
    assert.equal(restore(await slot()).upgrades.lark.price, 4200)
    await page.click('#market-tab')
    await checkTab('market', [], fleet)
    assert.match(await page.textContent('#market-panel'), /All equipment fitted/)
    await capture('sold')
    await action('close')
    await reopen()
    await funds('666')
    await checkTab('equipped', [], fleet)
    assert.match(await plate('lark').innerText(), /Fitted at Seeburg/)
    await capture('fleet')
    await backToOffice()
    console.log(format, 'Lark purchase, full workshop and Continue verified')

    await load(valdora)
    await action('receipt')
    await page.focus('.journey summary')
    await press('Enter')
    await press('o')
    await shop()
    await funds('522')
    await press('ArrowRight')
    assert.match(await result(), /222 ℳ/)
    await buy.click()
    assert.equal(restore(await slot()).balance, 222)
    await checkTab('equipped', stock, ['boreas-1'])
    assert.match(await plate('boreas-1').innerText(), /Fitted at Valdora/)
    await page.click('#market-tab')
    await checkTab('market', stock, ['boreas-1'])
    await plate('trim').click()
    assert.equal(await result(), '58 ℳ short')
    assert.ok(await buy.isDisabled())
    await capture('short')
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

    await load(seeburg)
    const previous = await slot()
    await action('accept')
    await wait('#location')
    await press('o')
    await shop()
    assert.match(await result(), /active order/)
    assert.ok(await buy.isDisabled())
    await capture('active', true)
    await press('Escape')
    assert.equal(await page.textContent('#location span'), 'Freight hatch')
    await press('t')
    await action('market')
    await shop()
    assert.ok(await buy.isDisabled())
    await backToOffice()
    await action('close')
    await load('docs/passage/bookmarks/01-departure.json')
    await wait('#quadrant')
    assert.equal(await page.innerText('#route-card strong'), 'Seeburg · Docked')
    await press('k')
    await wait('#quay:has-text("Undock")')
    await press('t')
    await wait('#logbook .waybill')
    assert.match(await page.innerText('#logbook'), /Ready to undock/)
    await press('t')
    await press('o')
    await shop()
    assert.ok(await buy.isDisabled())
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
    await press('t')
    await wait('#chart-fix')
    await press('o')
    await wait('#chart-fix')
    assert.equal(await page.locator('[data-action=market]').count(), 0)
    assert.equal(await slot(), previous)
    assert.deepEqual(errors, [])
    console.log(format, 'Active orders browse only. Flight, chart and port slot unaffected.')

    // A denied write keeps a usable tab copy and the previous disk record.
    await press('t')
    await load(valdora)
    await page.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('Full', 'QuotaExceededError')
      }
    })
    await action('market')
    await buy.click()
    await funds('242')
    assert.doesNotMatch(await result(), /checkpoint saved/)
    assert.match(await page.textContent('.market .save-warning'), /this tab only/)
    await capture('tab-only')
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
  for (const offline of [false, true]) await exercise(offline)
} finally {
  await browser.close()
  await server.close()
}
