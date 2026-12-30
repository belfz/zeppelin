import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { encode, decode } from '../src/passage/snapshot.js'
import { observerAt } from '../src/passage/route.js'
import { storageKey } from '../src/save-file.js'
import { service } from '../src/passage/gyropilot.js'
import { advance, plan, nav, terrain } from './dispatch-fixture.mjs'
import { inspectViewer, portrait, landscape } from './viewer-fixture.mjs'

const config = { plan, nav, terrain }
const read = (name) => readFileSync('docs/passage/bookmarks/' + name + '.json', 'utf8')
const fixture = decode(read('05-lounge'), config)
const { trip } = fixture
advance(trip, 23, { onDeck: true })
assert.equal(service(trip, 'isolate'), '')
advance(trip, 0.9, { onDeck: true })
assert.equal(service(trip, 'replace'), '')
advance(trip, 0.38, { onDeck: true })
assert.equal(trip.gyropilot.action.key, 'replace')
const day = Date.UTC(2026, 11, 30, 14, 55, 33)
const saves = {
  voyage: encode(trip, fixture.cabin, 'voyage', day),
  port: JSON.stringify({ ...JSON.parse(read('04-valdora')), savedAt: day - 2430000 }, null, 2) + '\n',
}
const slots = Object.keys(saves)
const local = slots.map(storageKey)
function state(base, initial = saves) {
  return {
    cookies: [],
    origins: [
      {
        origin: new URL(base).origin,
        localStorage: slots
          .filter((slot) => initial[slot] !== undefined)
          .map((slot) => ({ name: storageKey(slot), value: initial[slot] })),
      },
    ],
  }
}
async function inspect(page, initial = saves) {
  const values = await page.evaluate((keys) => keys.map((k) => localStorage.getItem(k)), local)
  assert.deepEqual(
    values,
    slots.map((k) => initial[k] ?? null),
  )
  assert.deepEqual(await page.evaluate(() => window.attempts), [])
}
async function observe(page) {
  await page.addInitScript(() => {
    window.attempts = []
    for (const k of ['setItem', 'removeItem', 'clear']) {
      const original = Storage.prototype[k]
      Storage.prototype[k] = function (...args) {
        if (this === localStorage) attempts.push([k, args[0]])
        return original.apply(this, args)
      }
    }
  })
}
async function download(page, action) {
  const ticket = page.waitForEvent('download')
  await action()
  const file = await ticket
  const raw = readFileSync(await file.path(), 'utf8')
  return { raw, name: file.suggestedFilename() }
}

async function mobile(open, base) {
  const { page, ready, shot, paths, finish } = await open(portrait, {
    storageState: state(base),
    timezoneId: 'Europe/Warsaw',
    locale: 'en-GB',
  })
  await observe(page)
  await page.goto(base)
  await ready()
  await inspect(page)
  await shot('transfer-entry')
  await page.tap('#cutaway')
  await page.waitForSelector('#tour-stops')
  await page.tap('[data-stop="2"]')
  await page.waitForTimeout(1200)
  await inspect(page)
  await page.reload()
  await ready()
  await inspect(page)
  await page.tap('#viewer-saves')
  await shot('transfer')
  const files = {}
  for (const slot of slots) {
    const saved = JSON.parse(saves[slot])
    const button = '[data-export="' + slot + '"]'
    const stamp = page.locator('section:has(' + button + ') time')
    assert.equal(await stamp.getAttribute('datetime'), new Date(saved.savedAt).toISOString())
    const formatted = await page.evaluate(
      (ms) =>
        new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' }).format(ms),
      saved.savedAt,
    )
    assert.ok((await stamp.textContent()).includes(formatted))
    const { raw, name } = await download(page, () => page.tap(button))
    assert.equal(raw, saves[slot])
    assert.equal(
      name,
      'Aurelia-' + (saved.state.job?.id || saved.state.port) + '-' + saved.state.steps + '.json',
    )
    files[slot] = raw
    await inspect(page)
  }
  await page.setViewportSize(landscape)
  await shot('transfer-wide')
  // Simulate cancellation at the download boundary.
  await page.evaluate(() => {
    document.body.addEventListener(
      'click',
      function block(e) {
        if (e.target.matches('a[download]')) {
          e.preventDefault()
          window.cancelled = true
          document.body.removeEventListener('click', block, true)
        }
      },
      true,
    )
  })
  await page.tap('[data-export=voyage]')
  assert.equal(await page.evaluate(() => window.cancelled), true)
  await page.tap('#transfer form button')
  await inspect(page)
  await page.reload()
  await ready()
  await inspect(page)
  assert.deepEqual(
    paths.filter((p) => p.endsWith('.glb')),
    ['/exterior.glb', '/cutaway.glb', '/exterior.glb', '/exterior.glb'],
  )
  await finish()
  console.log(
    'Both slots exported byte for byte, local time, cancellation, reload and zero storage writes',
  )
  return files
}

async function edgeCases(open, base) {
  const old = read('04-valdora')
  const chooser = base.replace('viewer', 'choose')
  const bad = { voyage: '{"truncated":', port: old }
  const { page, shot, finish, paths } = await open(portrait, { storageState: state(base, bad) })
  await observe(page)
  await page.goto(chooser)
  await page.tap('#take-saves')
  await shot('transfer-old')
  assert.match(await page.textContent('#transfer'), /Unreadable/)
  assert.match(await page.textContent('#transfer'), /Save time unavailable/)
  assert.equal(await page.locator('[data-export=voyage]').count(), 0)
  assert.equal((await download(page, () => page.tap('[data-export=port]'))).raw, old)
  await inspect(page, bad)
  // A different tab overwrites a readable slot while the dialog is open.
  await page.evaluate(([k, value]) => localStorage.setItem(k, value), [local[1], saves.port])
  await page.tap('[data-export=port]')
  assert.match(await page.textContent('#transfer [role=status]'), /changed/)
  assert.equal((await download(page, () => page.tap('[data-export=port]'))).raw, saves.port)
  assert.ok(!paths.some((p) => /\.(?:glb|json|jpg|mp3|bin)$/.test(p)))
  await finish()
  const denied = await open()
  await denied.page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw Error('Storage disabled')
      },
    })
  })
  await denied.page.goto(base)
  await denied.ready()
  assert.equal(await denied.page.isVisible('#viewer-saves'), false)
  await denied.page.tap('#viewer-info')
  await denied.page.tap('#local-files')
  assert.match(await denied.page.textContent('#transfer'), /blocked/)
  await denied.page.keyboard.press('Escape')
  await denied.page.keyboard.press('Escape')
  await denied.finish()
  const empty = await open()
  await empty.page.goto(base)
  await empty.ready()
  assert.equal(await empty.page.isVisible('#viewer-saves'), false)
  await empty.page.tap('#viewer-info')
  await empty.page.tap('#local-files')
  assert.match(await empty.page.textContent('#transfer'), /No save/)
  await empty.finish()
  console.log('Chooser before WebGL, legacy, missing, stale, damaged and denied slots passed')
}

async function tabletChoice(open, base) {
  const { page, ready, paths, shot, errors } = await open(
    { width: 1024, height: 810 },
    {
      storageState: state(base),
      userAgent:
        'Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Safari/605.1.15',
    },
  )
  page.setDefaultTimeout(45000)
  const choose = async () => {
    await page.tap('#viewer-info')
    await page.tap('#game-options')
    await page.waitForSelector('#start-game')
    assert.match(await page.textContent('#choose-experience'), /keyboard and mouse/)
  }
  await page.goto(base)
  await ready()
  await choose()
  await shot('transfer-tablet')
  assert.ok(!paths.includes('/aurelia.glb'))
  await page.tap('#start-game')
  await page.waitForSelector('#loading', { state: 'hidden' })
  await page.tap('[data-title=model]')
  await ready()
  assert.equal(await page.evaluate(() => sessionStorage.getItem('aurelia.experience')), 'viewer')
  await page.goto(base.split('?')[0])
  await ready()
  assert.equal(paths.filter((p) => p === '/aurelia.glb').length, 1)
  await choose()
  await page.tap('#start-game')
  await page.waitForSelector('#loading', { state: 'hidden' })
  // Force a quota failure after the full game has started. The model
  // switch should leave this temporary voyage in its original tab.
  await page.evaluate((key) => {
    const put = Storage.prototype.setItem
    Storage.prototype.setItem = function (k, v) {
      if (k === key) throw new DOMException('Quota', 'QuotaExceededError')
      return put.call(this, k, v)
    }
  }, local[0])
  const action = (id) => page.click('[data-action=' + id + ']')
  await page.click('[data-title=continue]')
  await page.waitForSelector('#route-card')
  await page.keyboard.press('p')
  await action('files')
  await action('write')
  await page.waitForSelector('[data-action=copy-session-voyage]')
  await action('close')
  await action('viewer')
  await action('discard')
  const opened = page.context().waitForEvent('page')
  await page.tap('[data-title=model]')
  const other = await opened
  await other.waitForSelector('[data-ready=viewer] #view')
  await other.close()
  assert.match(await page.textContent('#menu-status'), /temporary save/)
  await page.click('[data-title=load]')
  await page.waitForSelector('[data-action=copy-session-voyage]')
  assert.deepEqual(
    await page.evaluate((keys) => keys.map((k) => localStorage.getItem(k)), local),
    slots.map((k) => saves[k]),
  )
  assert.deepEqual(errors, [])
  await page.close()
  console.log('Tablet opt-in, return preference and temporary voyage retained in original tab')
}

async function desktop(browser, base, files, offline) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(45000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  if (offline) {
    await page.context().setOffline(true)
    page.on('request', (req) => {
      if (/^https?:/.test(req.url())) errors.push(req.url())
    })
  }
  // Let the real app continue rendering but hold simulation timestamps
  // steady across imports. Compare state before a repair has time to finish.
  await page.addInitScript(() => {
    const request = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (callback) => request((t) => callback(window.still ?? t))
  })
  const click = (name) => page.click('[data-action="' + name + '"]')
  try {
    await page.goto(offline ? pathToFileURL('dist/Aurelia.html').href : base.split('?')[0])
    for (const slot of slots) {
      if (slot === 'port') await page.reload()
      await page.waitForSelector('#loading', { state: 'hidden' })
      await page.click('[data-title=load]')
      await page.waitForSelector('[data-action=import]')
      await page.evaluate(() => {
        window.still = performance.now()
      })
      const input = page.locator('#trip-import')
      const file = (raw) =>
        input.setInputFiles({
          name: slot + '.json',
          mimeType: 'application/json',
          buffer: Buffer.from(raw),
        })
      const expected = JSON.parse(files[slot]).state
      // The chooser exports v1 verbatim. Only a full import rotates the Valdora berth.
      if (slot === 'port') {
        assert.equal(JSON.parse(files[slot]).version, 1)
        assert.equal(expected.ship.heading, 122)
        expected.ship.heading = expected.ship.setHeading = 90
        expected.clock.observer = observerAt(expected.ship)
      }
      const tampered = JSON.parse(files[slot])
      tampered.state.balance += 1000
      await file(JSON.stringify(tampered))
      await page.waitForFunction(() =>
        document.querySelector('#file-result')?.textContent.includes('No changes made'),
      )
      await file(files[slot])
      if (slot === 'voyage') {
        await page.waitForSelector('#route-card')
        await page.keyboard.press('p')
      } else await page.waitForSelector('[data-action=files]')
      await click('files')
      const again = await download(page, () => click('export'))
      const actual = JSON.parse(again.raw).state
      for (const field of [
        'clock',
        'steps',
        'ship',
        'gyropilot',
        'job',
        'freight',
        'upgrades',
        'balance',
        'receipts',
        'fuel',
        'phase',
        'port',
      ]) {
        assert.deepEqual(actual[field], expected[field], field + ' changed in ' + slot)
      }
      assert.equal(actual.receipts.length, 1)
      assert.equal(actual.upgrades.trim.price, 280)
      assert.equal(actual.balance, 62)
      if (slot === 'voyage') assert.equal(actual.gyropilot.action.key, 'replace')
      assert.deepEqual(await page.evaluate((keys) => keys.map((k) => localStorage.getItem(k)), local), [
        null,
        null,
      ])
    }
    assert.deepEqual(errors, [])
    console.log(
      offline ? 'Offline HTML' : 'Clean served game',
      'rejected tampering and reproduced both files with one receipt and one purchase',
    )
  } finally {
    await page.close()
  }
}

await inspectViewer(async ({ open, base, browser }) => {
  const files = await mobile(open, base)
  await edgeCases(open, base)
  if (!process.argv.includes('--viewer-only')) {
    await tabletChoice(open, base)
    await desktop(browser, base, files, false)
    await desktop(browser, base, files, true)
  }
})
