// Both shipping entry points, with normal import, purchase and Continue
// controls. No debugging API or changes to the captain's account.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { passageBrowser, openGame } from './passage-browser.mjs'
import { workshopLoad } from './boreas-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'
import { storageKey } from '../src/save-file.js'

const { browser, name } = await passageBrowser()
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })
const seeburg = {
  name: 'works.json',
  mimeType: 'application/json',
  buffer: Buffer.from(record(workshopLoad(), 'port')),
}
const valdora = 'docs/parachute/bookmarks/04-workshop.json'

async function exercise(offline) {
  const format = offline ? 'offline' : 'served'
  const out = 'artifacts/lounge/outfitter/' + name + '/' + format + '/'
  mkdirSync(out, { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.setDefaultTimeout(10500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  if (offline) {
    await page.context().setOffline(true)
    page.on('request', (r) => {
      if (/^http/.test(r.url())) errors.push(r.url())
    })
  }
  const press = (key) => page.keyboard.press(key)
  const wait = (selector) => page.waitForSelector(selector, { state: 'visible' })
  const action = (id) => page.click('[data-action=' + id + ']')
  const shop = () => wait('.outfitter input:checked:focus')
  const result = () => page.textContent('#fit-result')
  const buy = page.locator('[data-action=fit]')
  const plate = (id) => page.locator('.plate:has([value=' + id + '])')
  const slot = (id = 'port') => page.evaluate((k) => localStorage.getItem(k), storageKey(id))
  const funds = async (label) => assert.equal(await page.textContent('.purse strong'), label + ' ℳ')
  async function capture(label) {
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
    if (await page.isVisible('.outfitter')) {
      for (const selector of ['#logbook', '.plates']) {
        assert.ok(
          await page
            .locator(selector)
            .evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight),
          label + ' overflows ' + selector,
        )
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
    assert.ok(!(await page.isVisible('.outfitter')))
  }
  try {
    await openGame(
      page,
      offline ? pathToFileURL('dist/Aurelia.html').href : server.resolvedUrls.local[0],
    )
    await boot()
    await load(seeburg)
    await wait('.dispatch-title')
    await action('list-alpine')
    const office = await page.textContent('.dispatch-title h2')
    await page.focus('[data-action=outfitter]')
    await press('Enter')
    await shop()
    await funds('1,480')
    assert.equal(await plate('boreas-2').locator('.availability').textContent(), 'Requires Mk I')
    assert.equal(await page.locator('.plate').count(), 3)
    await press('ArrowRight')
    await wait('[value=boreas-1]:focus:checked')
    assert.match(await result(), /1,180 ℳ/)
    await press('ArrowRight')
    assert.ok(await buy.isDisabled())
    assert.equal(await result(), 'Requires Mk I')
    await capture('requires')
    await press('ArrowLeft')
    await page.click('#toggle-notes')
    await capture('notes')
    await page.setViewportSize({ width: 1024, height: 640 })
    await capture('window')
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.click('#toggle-notes')
    await plate('boreas-1').click()
    await capture('before')
    assert.equal(await slot(), null)
    // The second click falls on the same button. It must not buy Mk II.
    await buy.dblclick()
    await funds('1,180')
    assert.match(await result(), /checkpoint saved/)
    assert.equal(restore(await slot()).upgrades.boreas.length, 1)
    assert.ok(await buy.isDisabled())
    await capture('after')
    await backToOffice()
    assert.equal(await page.textContent('.dispatch-title h2'), office)
    assert.equal(await page.textContent('.dispatch-title strong'), '1,180 ℳ')
    await wait('[data-action=outfitter]:focus')
    await capture('office')
    await reopen()
    assert.match(await plate('boreas-1').innerText(), /Installed · Active/)
    await press('ArrowLeft') // Trim assist is first available, wrapping to Mk II
    await wait('[value=boreas-2]:focus:checked')
    assert.match(await result(), /280 ℳ/)
    await press('Shift+Tab')
    await wait('[data-action=fit]:focus')
    await press('Tab')
    await wait('[value=boreas-2]:focus:checked')
    await press('Tab')
    await wait('[data-action=close]:focus')
    await press('Tab')
    await wait('#toggle-notes:focus')
    await press('Tab')
    await wait('[data-action=fit]:focus')
    await press('Enter')
    assert.equal(restore(await slot()).upgrades.boreas.length, 2)
    assert.match(await plate('boreas-2').innerText(), /Installed · Active/)
    assert.match(await plate('boreas-1').innerText(), /Replaced by Mk II/)
    await capture('upgraded')
    await backToOffice()
    await action('close')
    await press('h')
    await wait('#quadrant')
    await press('p')
    await wait('#logbook .hints')
    await press('o')
    assert.match(await page.textContent('#logbook'), /T Freight office · O Outfitter/)
    assert.doesNotMatch(await page.textContent('#logbook'), /T Chart/)
    await press('Escape')
    await wait('#quadrant')
    await page.click('#to-outfitter')
    await shop()
    assert.equal(await result(), 'After fitting · 0 ℳ')
    await buy.click()
    await funds('0')
    await action('close')
    await wait('#quadrant')
    assert.equal(await slot('voyage'), null)
    await reopen()
    await funds('0')
    assert.match(await plate('trim').innerText(), /Installed/)
    assert.ok(await buy.isDisabled())
    await capture('complete')
    await backToOffice()
    console.log(format, 'Seeburg · both grades, repeat click, helm, exact funds and reload')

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
    await wait('#to-outfitter')
    await page.click('#to-outfitter')
    await shop()
    await action('close')
    await wait('#to-outfitter')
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
    await capture('active')
    await press('Escape')
    assert.equal(await page.textContent('#location span'), 'Freight hatch')
    await press('t')
    await action('outfitter')
    await shop()
    assert.ok(await buy.isDisabled())
    await backToOffice()
    await action('close')
    await load('docs/passage/bookmarks/01-departure.json')
    await wait('#quadrant')
    await press('k')
    await press('o')
    await shop()
    assert.ok(await buy.isDisabled())
    await press('Escape')
    await press('k')
    await press('o')
    assert.ok(!(await page.isVisible('#logbook')))
    assert.ok(!(await page.isVisible('#to-outfitter')))
    await load('docs/passage/bookmarks/02-silver-pass.json')
    await wait('#location')
    await press('o')
    assert.ok(!(await page.isVisible('#logbook')))
    await press('h')
    await wait('#quadrant')
    await press('o')
    assert.ok(!(await page.isVisible('#logbook')))
    assert.ok(!(await page.isVisible('#to-outfitter')))
    await press('t')
    await wait('#chart-fix')
    await press('o')
    await wait('#chart-fix')
    assert.equal(await page.locator('[data-action=outfitter]').count(), 0)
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
    await action('outfitter')
    await buy.click()
    await funds('242')
    assert.doesNotMatch(await result(), /checkpoint saved/)
    assert.match(await page.textContent('.outfitter .save-warning'), /this tab only/)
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
