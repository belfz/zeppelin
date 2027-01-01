import { browseTo } from './mission-fixture.mjs'
import { market } from './market-fixture.mjs'
import { climb } from './departure-fixture.mjs'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import { storageKey } from '../src/passage/storage.js'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
await review('saves', async (page, out, errors) => {
  const { depart, receive, load, action, press, advance, shot, click, use, lift } = await captain(
    page,
    out,
    errors,
  )
  const record = async (slot) =>
    page.evaluate((k) => JSON.parse(localStorage.getItem(k)), storageKey(slot))
  async function reopen(desk = true) {
    await page.reload()
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
    await press('1')
    await click('#sail')
    if (desk) await action('files')
  }
  async function file(raw) {
    await page
      .locator('#trip-import')
      .setInputFiles({ name: 'voyage.json', mimeType: 'application/json', buffer: Buffer.from(raw) })
  }
  try {
    await depart('quiet')
    await receive()
    assert.equal((await record('port')).state.balance, 342)
    await action('market')
    await market(page).buy('trim')
    assert.equal((await record('port')).state.balance, 62)
    await action('close')
    await action('dispatch')
    await browseTo(page, action, 'machinery')
    await action('accept')
    await use()
    await lift('P03')
    await load('close')
    await press('p')
    await action('files')
    await action('write')
    await shot('partial')
    const partial = await record('voyage')
    assert.equal(partial.state.freight[1].bay, null)
    await reopen()
    await action('read-voyage')
    await use()
    await lift('S05')
    await load('bridge')
    await press('k')
    await press('k')
    await press('p')
    await action('files')
    await shot('casting')
    assert.equal(await page.locator('[data-action=write]').count(), 0)
    await action('close')
    await press('p')
    await climb(page)
    await advance(175)
    await press('i')
    await use()
    await page.waitForFunction(() => lounge.passage.trip.gyropilot.state === 'isolated')
    await page.evaluate(() => lounge.lighting.circuits.toggle('lounge'))
    await use()
    await page.waitForTimeout(375)
    await press('p')
    await action('files')
    await action('write')
    await shot('saved')
    assert.equal(await page.textContent('.save-record:has([data-action=read-port]) strong'), 'Valdora · Docked')
    const v = await record('voyage')
    assert.equal(v.state.gyropilot.action.key, 'replace')
    assert.ok(v.cabin.lights.off.includes('lounge'))
    const next = page.waitForEvent('download')
    await action('copy-voyage')
    const raw = readFileSync(await (await next).path(), 'utf8')
    assert.deepEqual(JSON.parse(raw), v)
    assert.ok(Number.isInteger(v.savedAt))
    assert.equal(
      await page.locator('.save-record time').first().getAttribute('datetime'),
      new Date(v.savedAt).toISOString(),
    )
    await file('{"version":')
    await page.waitForFunction(() =>
      document.querySelector('#file-result')?.textContent.includes('Unreadable'),
    )
    await file(JSON.stringify({ ...v, version: 999 }))
    await page.waitForFunction(() =>
      document.querySelector('#file-result')?.textContent.includes('Unsupported'),
    )
    await shot('unsupported')
    assert.deepEqual(await record('voyage'), v)
    await reopen(false)
    await shot('continue')
    assert.ok(
      await page
        .locator('.bookmarks button')
        .evaluateAll(
          (nodes) =>
            nodes.length === 2 &&
            nodes.every(
              (n) =>
                n.scrollWidth <= n.clientWidth &&
                n.lastElementChild.getBoundingClientRect().top >=
                  n.firstElementChild.getBoundingClientRect().bottom,
            ),
        ),
    )
    assert.match(await page.textContent('[data-action=continue-voyage]'), /Turbine bearings/)
    assert.equal(
      await page.locator('[data-action=continue-voyage] time').getAttribute('datetime'),
      new Date(v.savedAt).toISOString(),
    )
    assert.match(await page.textContent('[data-action=continue-port]'), /Valdora · 62 ℳ\s*Docked/)
    await action('continue-voyage')
    await shot('replacement')
    const view = await page.evaluate(() => {
      const { trip: r } = lounge.passage
      return [
        lounge.walk.x,
        lounge.lighting.circuits.level('lounge'),
        r.serial,
        r.balance,
        !!r.upgrades.trim,
        r.steps,
        lounge.walk.nav.furniture.filter((f) => f.orderId).length,
        lounge.ship.children.filter((f) => f.userData.orderId).length,
      ]
    })
    assert.ok(view[5] > v.state.steps && view[5] < v.state.steps + 115)
    assert.deepEqual(view.slice(0, 5), [56, 0, 2, 62, true])
    assert.deepEqual(view.slice(-2), [2, 2])
    await page.waitForFunction(() => lounge.passage.trip.gyropilot.state === 'replaced')
    await use()
    await page.waitForFunction(() => lounge.passage.trip.gyropilot.state === 'powered')
    await press('h')
    await press('c')
    await press('j')
    await advance(23)
    assert.equal(await page.evaluate(() => lounge.passage.trip.gyropilot.used), 1)
    await press('p')
    await action('files')
    await file(raw)
    await shot('confirm')
    await action('open-record')
    await page.waitForFunction(() => lounge.passage.trip.gyropilot.action?.key === 'replace')
    for (let n = 0; n < 2; n++) {
      await press('p')
      await action('files')
      await action('read-port')
      await action('open-record')
      await page.waitForSelector('[data-action=accept]')
      assert.deepEqual(
        await page.evaluate(() => {
          const r = lounge.passage.trip
          return [
            r.balance,
            r.receipts.length,
            r.job,
            r.port,
            lounge.walk.nav.furniture.filter((f) => f.orderId).length,
            !!r.upgrades.trim,
            r.gyropilot.spares,
            lounge.walk.nav.access.moored,
          ]
        }),
        [62, 1, null, 'valdora', 0, true, 1, true],
      )
      await action('close')
    }
    await press('p')
    await action('viewer')
    assert.equal(await page.evaluate(() => lounge.lighting.circuits.level('lounge')), 1)
    await click('#sail')
    await action('continue-port')
    await page.waitForSelector('[data-action=accept]')
    assert.equal(await page.evaluate(() => lounge.passage.trip.balance), 62)
    await action('close')
    await press('p')
    await action('viewer')
    // The same instant is on two different dates in these time zones.
    // Simulate an old v1 port and a dated manual slot in the same profile.
    const savedAt = Date.UTC(2026, 11, 29, 23, 45, 37)
    await page.evaluate(
      ({ port, voyage, savedAt }) => {
        const old = JSON.parse(localStorage.getItem(port))
        delete old.savedAt
        localStorage.setItem(port, JSON.stringify(old))
        const newer = JSON.parse(localStorage.getItem(voyage))
        newer.savedAt = savedAt
        localStorage.setItem(voyage, JSON.stringify(newer))
      },
      { port: storageKey('port'), voyage: storageKey('voyage'), savedAt },
    )
    const cdp = await page.context().newCDPSession(page)
    const times = []
    for (const timezoneId of ['Europe/Warsaw', 'America/Los_Angeles']) {
      await cdp.send('Emulation.setTimezoneOverride', { timezoneId })
      await reopen(false)
      const when = await page.textContent('[data-action=continue-voyage] time')
      const local = await page.evaluate(
        (t) =>
          new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' }).format(t),
        savedAt,
      )
      assert.ok(when.includes(local))
      times.push(when)
      assert.match(await page.textContent('[data-action=continue-port]'), /Save time unavailable/)
      await action('files')
      assert.equal(await page.textContent('.save-record time'), when)
      assert.equal((await record('voyage')).savedAt, savedAt)
    }
    assert.notEqual(times[0], times[1])
    console.log('Same exported instant', times)
    await page.evaluate((k) => localStorage.setItem(k, '{'), storageKey('voyage'))
    await reopen()
    await shot('corrupt')
    await action('read-port')
    await page.waitForSelector('[data-action=accept]')
    assert.equal(await page.evaluate(() => lounge.passage.trip.balance), 62)
    assert.deepEqual(errors, [])
  } catch (e) {
    console.log(
      errors,
      await page
        .locator('body')
        .innerText()
        .then((s) => s.slice(-880)),
    )
    await shot('problem')
    throw e
  }
})
