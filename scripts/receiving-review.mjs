// Run after npm run build. Use public controls in production and with
// networking disabled in the standalone file. Start at the receiving mast.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { storageKey } from '../src/save-file.js'
import { marks } from '../src/passage/readings.js'
import { ticketTotal, ticketsAtMast } from '../src/passage/passengers.js'
import { crane } from './crane-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'
import { openGame, passageBrowser } from './passage-browser.mjs'
import { lowerOne, openYard } from './receiving-fixture.mjs'
import { secured, shortFinal } from './receiving-run.mjs'

const { browser, name } = await passageBrowser()
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })

async function review(key, offline) {
  const format = offline ? 'offline' : 'hosted'
  const out = `artifacts/lounge/receiving346/${name}/${format}/${key}`
  mkdirSync(out, { recursive: true })
  const errors = []
  const viewport = offline ? { width: 1280, height: 720 } : { width: 1600, height: 1000 }
  const page = await browser.newPage({ viewport, offline, reducedMotion: 'reduce' })
  page.on('pageerror', (e) => errors.push(e.stack))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(-800))
  })
  if (offline)
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url())
    })
  page.setDefaultTimeout(14000)
  const wait = (selector, timeout) => page.waitForSelector(selector, { timeout })
  const read = (selector) => page.locator(selector).innerText()
  const press = (k) => page.keyboard.press(k)
  const shot = async (label) => {
    await page.evaluate(async () => {
      await document.fonts.ready
      const animations = document.querySelector('#logbook')?.getAnimations({ subtree: true }) || []
      await Promise.allSettled(
        animations.filter((a) => a.effect.getTiming().iterations === 1).map((a) => a.finished),
      )
    })
    await page.screenshot({ path: out + '/' + label + '.png' })
    assert.deepEqual(errors, [])
    console.log(format, key, label)
  }
  const saved = async (slot) => {
    const raw = await page.evaluate((k) => localStorage.getItem(k), storageKey(slot))
    assert.ok(raw)
    return restore(raw)
  }
  const chart = async (label) => {
    await press('m')
    await wait('#logbook[open] .service-manifest')
    const text = await read('.service-manifest')
    await shot(label)
    await press('m')
    await page.waitForSelector('#logbook', { state: 'hidden' })
    return text
  }
  const hook = crane(page)
  try {
    const inbound = key === 'post' || key === 'express'
    const run = inbound ? shortFinal(key) : secured(key)
    await openGame(
      page,
      offline ? pathToFileURL('dist/Aurelia.html').href : server.resolvedUrls.local[0],
    )
    await page.click('[data-title=load]', { timeout: 50000 })
    await page.setInputFiles('#trip-import', {
      name: key + '.json',
      mimeType: 'application/json',
      buffer: Buffer.from(record(run)),
    })
    await page.waitForSelector('#trip-import', { state: 'detached', timeout: 40000 })
    if (inbound) {
      await wait('[data-landing=line]:enabled')
      await press('l')
    }
    await wait('#quay:has-text("Unload")', 45000)
    assert.equal(await page.locator('.invoice').count(), 0)
    await shot('secured')
    if (key === 'express') {
      const expected = secured(key)
      const fare = ticketTotal(ticketsAtMast(expected.job))
      assert.ok(fare > 0)
      assert.ok((await read('#orders')).includes(marks(fare)))
      assert.ok((await read('#route-card')).includes(marks(run.balance + fare)))
      const sheet = await chart('fares')
      assert.ok(sheet.includes(marks(fare)) && sheet.includes(marks(run.balance)))
    }
    await openYard(page)
    await shot('desk')
    if (key === 'post') {
      assert.equal(await page.locator('.due').count(), 2)
      const weight = await read('.weight strong')
      await hook.raise()
      await hook.travel('S04')
      await wait('[data-pad=S04].ok')
      await shot('over-hatch')
      await hook.operate()
      await wait('[role=status] strong:has-text("Releasing the sling")')
      await shot('platform')
      await wait('[data-load=operate]:visible')
      assert.notEqual(await read('.weight strong'), weight)
      assert.equal(await page.locator('.due').count(), 1)
      await shot('one-left')
      if (offline) {
        await press('p')
        await page.click('[data-load=files]')
        await page.click('[data-action=write]')
        await wait('[data-action=read-voyage]')
      } else {
        await press('Escape')
        await wait('#ladder:has-text("Unload")')
        await press('5')
        await wait('#save-toast[data-state=saved]')
      }
      const partial = await saved('voyage')
      assert.deepEqual(
        partial.freight.map((f) => f.location),
        ['delivered', 'secured'],
      )
      assert.equal(partial.trim.payload, 460)
      assert.equal(partial.balance, run.balance)
      assert.equal(partial.receipts.length, 0)
      await page.reload()
      await page.click('[data-title=continue]', { timeout: 45000 })
      await wait('#ladder:has-text("Unload")', 45000)
      const sheet = await chart('resumed')
      assert.match(sheet, /Received/)
      assert.match(sheet, /460 kg aboard/)
      assert.match(sheet, /S05/)
      await press('e')
      await wait('[data-pad=S05].active.due')
      assert.equal(await page.locator('[data-pad=P03].stored').count(), 0)
    } else if (key === 'relay') {
      assert.equal(await page.locator('.due').count(), 1)
      await hook.travel('S05')
      await wait('[data-pad=S05].wrong')
      assert.ok(await page.isDisabled('[data-load=operate]'))
      await shot('through')
      await hook.travel('P03')
      // A paused or cancelled descent, even with the skid below the
      // deck, must not trigger the exchange or drop the original item.
      await hook.raise()
      await hook.travel('S04')
      await hook.operate()
      await wait('[role=status] strong:has-text("Retracting the hook")')
      await press('Escape')
      await page.waitForSelector('#loading-desk', { state: 'hidden' })
      await wait('#ladder:has-text("Unload")')
      await press('e')
      await wait('[data-pad=P03].due.active')
    } else if (key === 'drums') {
      assert.equal(await lowerOne(page), 1)
      await shot('second-drum')
    }
    assert.equal(await lowerOne(page), 0)
    if (key === 'relay' || key === 'express') {
      await wait('#logbook[open] .service-manifest')
      assert.equal(await page.locator('.invoice').count(), 0)
      const manifest = await read('.service-manifest')
      assert.match(manifest, key === 'relay' ? /Dairy churns/ : /Copper cable drum/)
      await shot('exchange')
      if (key === 'relay') {
        assert.match(manifest, /S05/)
        await page.click('[data-action=hatch]')
        await wait('#ladder:has-text("Operate hoist")')
        await press('e')
        await wait('[data-pad=S04].source')
        await hook.lift('P03')
        await wait('[data-pad=P03].stored')
        await wait('[data-pad=S05].stored')
        await shot('dairy')
        await press('Escape')
        await press('5')
        await wait('#save-toast[data-state=saved]')
        const next = await saved('voyage')
        assert.deepEqual(
          next.freight.map((f) => [f.form, f.bay]),
          [
            ['instruments', 'S05'],
            ['dairy', 'P03'],
          ],
        )
        assert.equal(next.job.calls.length, 1)
      }
    } else {
      await wait('.receipt-title')
      const result = await saved('port')
      assert.equal(result.receipts.length, 1)
      assert.equal(result.receipts[0].id, run.job.id)
      assert.equal(result.job, null)
      assert.equal(result.freight.length, 0)
      assert.equal(await read('.invoice .total td'), marks(result.balance))
      await shot('receipt')
      assert.ok(await page.locator('#logbook').evaluate((el) => el.scrollHeight <= el.clientHeight + 1))
    }
    assert.deepEqual(errors, [])
  } catch (e) {
    await page.screenshot({ path: out + '/failure.png' })
    console.error(format, key, errors, (await read('body')).slice(-700))
    throw e
  } finally {
    await page.close()
  }
}

try {
  const cases = ['post', 'relay', 'express', 'drums']
  const selected = cases.filter((key) => process.argv.includes(key))
  for (const offline of [false, true])
    for (const key of selected.length ? selected : cases) await review(key, offline)
} finally {
  await browser.close()
  await server.close()
}
