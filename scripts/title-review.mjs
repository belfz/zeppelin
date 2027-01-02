// Run against the two production entries. Drive the actual menus, including
// mixed-age saves, an unavailable Storage API and another tab changing a slot.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { passageBrowser } from './passage-browser.mjs'
import { storageKey } from '../src/passage/storage.js'

const { browser, name } = await passageBrowser()
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })
const folder = 'artifacts/lounge/title/' + name + '/'
mkdirSync(folder, { recursive: true })
const voyage = storageKey('voyage'),
  port = storageKey('port')
const fixture = (file) => JSON.parse(readFileSync('docs/passage/bookmarks/' + file + '.json', 'utf8'))
const manual = fixture('01-departure'),
  paid = fixture('04-valdora')
const dated = (record, savedAt) => JSON.stringify({ ...record, savedAt })
const earlier = Date.UTC(2026, 11, 12, 14),
  later = earlier + 600000
const fresh = ['New Game', 'Load Game', 'Sandbox Mode', 'Settings', 'Help', 'About']
async function exercise(offline) {
  const format = offline ? 'offline' : 'served'
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(9500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text().slice(-300))
  })
  if (offline) {
    await page.context().setOffline(true)
    page.on('request', (r) => {
      if (/^http/.test(r.url())) errors.push(r.url())
    })
  }
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (target, ...args) {
      if (target === this.context.destination) window.audioState = () => this.context.state
      return connect.call(this, target, ...args)
    }
  })
  const press = (key) => page.keyboard.press(key)
  const click = (selector) => page.click(selector)
  const action = (id) => click('[data-action=' + id + ']')
  const menu = (id) => click('[data-title=' + id + ']')
  const wait = (selector) => page.waitForSelector(selector, { state: 'visible' })
  const boot = async () => {
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
    await wait('#opening')
  }
  const shot = async (label) => {
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(150)
    await page.screenshot({ path: folder + format + '-' + label + '.jpg', quality: 92 })
    assert.deepEqual(errors, [])
  }
  const focus = (id) => wait('[data-title=' + id + ']:focus')
  const check = async (id = 'new', available = id === 'continue') => {
    await focus(id)
    assert.equal(
      await page.locator('#main-name + .title-route:visible').innerText(),
      'AIRSHIP SIMULATOR',
    )
    assert.deepEqual(
      await page.locator('#options button:visible').allTextContents(),
      available ? ['Continue', ...fresh] : fresh,
    )
    assert.equal(
      await page
        .locator('header:visible, footer:visible, #underway:visible, #ladder:visible, #voyage:visible')
        .count(),
      0,
    )
    assert.equal(await page.locator('#options .selected:visible').count(), 1)
  }
  const put = async (v, p) =>
    page.evaluate(
      ({ v, p, voyage, port }) => {
        for (const [key, value] of [
          [voyage, v],
          [port, p],
        ]) {
          if (value == null) localStorage.removeItem(key)
          else localStorage.setItem(key, value)
        }
      },
      { v, p, voyage, port },
    )
  const slots = () => page.evaluate((keys) => keys.map((k) => localStorage.getItem(k)), [voyage, port])
  const pause = async () => {
    await press('p')
    await wait('[data-action=viewer]')
  }
  const quit = async (job = false) => {
    await pause()
    await action('viewer')
    if (job) await action('discard')
    await wait('#opening')
  }
  const swap = async (v, p) => {
    await menu('sandbox')
    await put(v, p)
    await click('#to-menu')
  }
  const resumeManual = async () => {
    await wait('body.at-wheel #quadrant')
    assert.equal(await page.locator('#logbook').count(), 0)
    assert.equal(await page.textContent('#location span'), 'Pilots’ cabin')
  }
  try {
    await page.goto(offline ? pathToFileURL('dist/Aurelia.html').href : server.resolvedUrls.local[0])
    await boot()
    await check()
    await press('ArrowUp')
    await focus('about')
    await press('Enter')
    await wait('#about-story')
    await press('Escape')
    await focus('about')
    await press('ArrowDown')
    await check()
    await shot('new')
    await press('Enter')
    await wait('[data-action=freight]')
    await action('files')
    await press('Escape')
    await wait('[data-action=files]:focus')
    await press('Escape')
    await check()
    await press('ArrowDown')
    await press('Enter')
    await wait('[data-action=import]')
    assert.match(await page.textContent('#logbook .overline'), /Alpine Express.*Captain’s log/)
    assert.match(await page.textContent('#logbook'), /No saved passages/)
    await press('Escape')
    await check('load')
    await menu('settings')
    await page.selectOption('#render-scale', 'economy')
    await click('#audio-pref')
    await press('t')
    await press('3')
    await shot('settings')
    await press('Escape')
    await focus('settings')
    await menu('help')
    await wait('#menu-guide')
    await press('Escape')
    await focus('help')
    // Returning from detail pages should recheck records from another tab.
    await menu('settings')
    await put(dated(manual, earlier), null)
    await click('#menu-back')
    await check('settings', true)
    await menu('about')
    await put(null, null)
    await press('Escape')
    await check('about')
    await menu('sandbox')
    assert.equal(await page.getAttribute('#sound', 'aria-label'), 'Unmute interior sound')
    assert.equal(await page.inputValue('#render-scale'), 'economy')
    await click('#sound')
    await click('#clock-toggle')
    await wait('#voyage')
    await page.selectOption('#sky-preset', '1936-06-01T20:20')
    assert.match(await page.textContent('#utc'), /20:20/)
    await press('Escape')
    await press('3')
    await wait('#location')
    await press('Escape')
    await click('#to-menu')
    await check()
    await page.waitForFunction(() => window.audioState?.() === 'suspended')
    assert.deepEqual(await slots(), [null, null])
    await menu('new')
    await action('start')
    await resumeManual()
    await press('m')
    await wait('#chart-watch')
    await press('m')
    await quit()
    await check()
    await swap('bad', dated({ ...paid, version: 422 }, later))
    await check()
    await menu('load')
    assert.equal(await page.locator('.save-record').count(), 2)
    assert.match(await page.textContent('#logbook'), /Unreadable/)
    await action('close')
    await swap(dated(manual, earlier), null)
    await check('continue')
    await put(null, dated(paid, later))
    await press('Enter')
    await check('load')
    assert.match(await page.textContent('#menu-status'), /no longer available/)
    await menu('load')
    await action('close')
    await check('load', true)
    const cases = [
      [dated(manual, earlier), dated(paid, later), true],
      [dated(manual, later), dated(paid, earlier), false],
      [dated(manual, later), dated(paid, later), false],
      [dated(manual), dated(paid), false],
      [dated(manual), dated(paid, earlier), true],
      [dated(manual, earlier), dated({ ...paid, state: {} }, later), false],
      [null, dated(paid, earlier), true],
    ]
    for (const [i, [v, p, office]] of cases.entries()) {
      await swap(v, p)
      await check('continue')
      if (!i) {
        await page.setViewportSize({ width: 840, height: 600 })
        await press('ArrowDown')
        await press('ArrowUp')
        await shot('continue')
        await page.setViewportSize({ width: 1440, height: 900 })
        await menu('load')
        await shot('slots')
        assert.equal(await page.locator('time.save-time').count(), 2)
        await action('read-voyage')
        await resumeManual()
        await quit(true)
        await check('continue')
      }
      if (i % 2) await menu('continue')
      else await press('Enter')
      if (office) {
        await wait('.dispatch-title')
        assert.match(await page.textContent('.dispatch-title strong'), /62/)
        assert.match(await page.textContent('#logbook .overline'), /Valdora/)
        if (!i) {
          await action('receipt')
          await wait('.receipt-title')
          assert.match(await page.textContent('#logbook .overline'), /Freight office.*Valdora/)
          assert.match(await page.textContent('#logbook .waybill strong'), /Survey optics/)
        }
        await action('close')
      } else await resumeManual()
      await quit(!office)
      assert.deepEqual(await slots(), [v, p])
    }
    await menu('load')
    await page.locator('#trip-import').setInputFiles('docs/passage/bookmarks/01-departure.json')
    await resumeManual()
    await quit(true)
    await swap(null, null)
    await menu('new')
    await action('freight')
    await action('accept')
    await wait('#location')
    await click('#view')
    const locked = () => page.evaluate(() => !!document.pointerLockElement)
    const hadLock = await locked()
    await press('Escape')
    await action('files')
    await action('write')
    assert.match(await page.textContent('#file-result'), /Voyage saved locally/)
    await press('Escape')
    assert.equal(await page.textContent('#logbook h2'), 'Passage paused')
    // A held Escape can release a newly acquired pointer lock and pause again.
    await page.keyboard.down('Escape')
    await page.keyboard.down('Escape')
    assert.equal(await page.locator('#logbook').count(), 0)
    assert.equal(await locked(), false, 'mouse captured while Escape is still down')
    await page.keyboard.up('Escape')
    if (hadLock) await page.waitForFunction(() => !!document.pointerLockElement)
    assert.match(await page.textContent('#tips'), /Tab for cursor/)
    await press('Tab')
    assert.equal(await page.locator('#logbook').count(), 0)
    await pause()
    await action('viewer')
    await press('Escape')
    await action('close')
    assert.equal(await page.textContent('#location span'), 'Freight hatch')
    await pause()
    await action('viewer')
    await action('write-exit')
    await check('continue')
    const originals = await slots()
    assert.ok(originals.every(Boolean))
    for (const reload of [false, true]) {
      if (reload) {
        await page.reload()
        await boot()
        assert.equal(await page.inputValue('#render-scale'), 'economy')
      }
      await check('continue')
      await press('Enter')
      await wait('#location')
      assert.equal(await page.textContent('#location span'), 'Freight hatch')
      await pause()
      await action('files')
      const when = new Date(JSON.parse(originals[0]).state.clock.utcMs).toISOString()
      assert.ok((await page.textContent('.save-record.live')).includes(when.slice(11, 16)))
      await action('close')
      await action('viewer')
      await action('discard')
      assert.deepEqual(await slots(), originals)
    }
    await page.evaluate(() =>
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw Error('denied')
        },
      }),
    )
    await menu('new')
    await action('freight')
    await action('accept')
    await pause()
    await action('files')
    await action('write')
    await action('close')
    await action('viewer')
    await action('discard')
    await check('continue')
    await menu('continue')
    await wait('#location')
    assert.equal(await page.textContent('#location span'), 'Freight hatch')
    await quit(true)
    await page.waitForFunction(() => window.audioState?.() === 'suspended')
    assert.deepEqual(errors, [])
    console.log(
      format,
      '· title, focus, settings, clocks, stale and mixed slots, payment, JSON, cancel, save and exit, reload, tab-only resume and quiet returns',
    )
  } catch (e) {
    await page.screenshot({ path: folder + format + '-failure.jpg' })
    console.error(
      errors,
      await page.evaluate(() => [
        document.activeElement?.outerHTML.slice(0, 200),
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
