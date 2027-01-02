// Run express-trial first. All arrivals below use its real short-final saves.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { openGame, passageBrowser } from './passage-browser.mjs'
import { crane } from './crane-fixture.mjs'
import { unloadAtMast } from './receiving-fixture.mjs'
import { browseTo } from './mission-fixture.mjs'
import { itineraryKinds, nameOf, services } from '../src/passage/itinerary.js'
import { marks } from '../src/passage/readings.js'

const { browser, name } = await passageBrowser()
const service = process.argv[2] || 'relay'
const key = { late: 'express', layover: 'lakes' }[service] || service
const route = services[key]
const compact = process.argv.includes('--720')
const path = (step) => 'artifacts/lounge/express-trial/' + service + '/' + step + '.json'
const state = (step) => JSON.parse(readFileSync(path(step))).state

async function inspect(url, offline) {
  const format = offline ? 'offline' : 'hosted'
  const out =
    'artifacts/lounge/service-review/' + name + '/' + service + '/' + format + (compact ? '-720/' : '/')
  mkdirSync(out, { recursive: true })
  const errors = []
  const viewport = compact ? { width: 1280, height: 720 } : { width: 1440, height: 900 }
  const page = await browser.newPage({ viewport, offline, reducedMotion: 'reduce' })
  page.on('pageerror', (e) => {
    errors.push(e.stack)
    console.error(e.message)
  })
  if (offline)
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url())
    })
  page.setDefaultTimeout(10500)
  const press = (key) => page.keyboard.press(key)
  const wait = (selector) => page.waitForSelector(selector)
  const action = (id) => page.click('[data-action=' + id + ']')
  const read = async (sel) => (await page.locator(sel).innerText()).replace(/\s+/g, ' ')
  async function load(id) {
    await openGame(page, url)
    await page.click('[data-title=load]', { timeout: 50000 })
    await page.setInputFiles('#trip-import', path(id))
    await page.waitForSelector('#trip-import', { state: 'detached', timeout: 40000 })
    await wait(
      state(id).helm
        ? '#quadrant'
        : state(id).phase === 'berth' && !state(id).job
          ? '.dispatch-title'
          : '#route-card',
    )
    console.log(format, 'loaded', id)
  }
  async function shot(id) {
    await page.evaluate(async () => {
      await document.fonts.ready
      const animations = document.querySelector('#logbook')?.getAnimations({ subtree: true }) || []
      await Promise.allSettled(
        animations.filter((a) => a.effect.getTiming().iterations === 1).map((a) => a.finished),
      )
    })
    await page.screenshot({ path: out + id + '.jpg', quality: 95 })
    assert.deepEqual(errors, [])
    if (await page.isVisible('#logbook')) {
      const room = await page
        .locator('#logbook')
        .evaluate((b) => [b.scrollWidth - b.clientWidth, b.scrollHeight - b.clientHeight])
      assert.deepEqual(room, [0, 0], id + ' overflow')
    }
  }
  async function manifest(next, count) {
    await wait('.service-manifest')
    assert.match(await read('.service-stops [aria-current] b'), new RegExp(nameOf(route.stops[next])))
    assert.equal(await page.locator('.service-manifest tr').count(), count)
    assert.equal(await page.locator('[data-action^=port-], [data-action=target]').count(), 0)
  }
  async function line(id, target) {
    await load(id)
    await wait('[data-landing=line]:enabled')
    await press('l')
    await unloadAtMast(page)
    await page.waitForSelector(target, { timeout: 42000 })
  }
  async function checkClock() {
    await load('schedule')
    await wait('#schedule')
    const prediction = JSON.parse(readFileSync(path('summary'))).prediction
    const check = async (id) => {
      await page.waitForSelector('#orders', { state: 'hidden', timeout: 16000 })
      await page.waitForTimeout(300)
      const observed = await read('#schedule')
      console.log(format, id, observed)
      assert.equal(observed, prediction)
      const collisions = await page.evaluate(() => {
        const card = document.querySelector('#route-card').getBoundingClientRect()
        return [
          '#to-helm',
          '#to-market',
          '#watch-loads',
          '#gyro-alert',
          '#cargo-duty',
          '#integrity',
          '#location',
          '#quadrant',
        ].filter((selector) => {
          const rect = document.querySelector(selector)?.getBoundingClientRect()
          return (
            rect?.width &&
            rect.right > card.left &&
            rect.left < card.right &&
            rect.bottom > card.top &&
            rect.top < card.bottom
          )
        })
      })
      assert.deepEqual(collisions, [])
      await shot(id)
    }
    await press('3')
    await wait('#quadrant')
    await check('bridge')
    await press('1')
    await page.waitForSelector('nav [data-mode=exterior][aria-pressed=true]', { state: 'attached' })
    await check('outside')
    await press('3')
    await press('e')
    await wait('#to-helm')
    await check('walking')
  }
  async function checkDetour() {
    // The pilot intentionally lost the second case. Inspect that exact
    // slip instead of dropping the missing case from a new position.
    for (const [step, next, count] of [
      ['outbound', 1, 3],
      ['dropped', 2, 1],
      ['brunnsee', 2, 1],
    ]) {
      await load(step)
      await press('m')
      await manifest(next, count)
      if (next === 2) {
        assert.match(await read('.service-manifest'), /1 of 2 delivered/)
        assert.ok((await read('.service-manifest')).includes(marks(state(step).balance)))
      }
      await shot(step)
    }
    await checkClock()
    await line('line', '.service-manifest')
    await manifest(3, 2)
    const [party] = state('exchange').job.calls[0].fares
    assert.ok(party.adjustment < 0)
    assert.ok((await read('.call-net')).includes(marks(party.net)))
    assert.equal(await read('.dispatch-title strong'), marks(state('exchange').balance))
    await shot('exchange')
    await load('pickup')
    assert.equal(await page.isVisible('#schedule'), false)
    await press('m')
    await manifest(3, 2)
    await shot('pickup')
    await line('last-line', '.receipt-title')
    assert.equal(await read('.invoice .total td'), marks(state('receipt').balance))
    assert.ok((await read('.invoice')).includes(marks(party.adjustment)))
    await shot('receipt')
    console.log(format, 'partial payout, detour, late arrival, pickup and settlement verified')
  }
  try {
    if (process.argv.includes('--schedule')) return await checkClock()
    if (service === 'late') return await checkDetour()
    await openGame(page, url)
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
    await page.click('#sail')
    await action(route.stops[0].port)
    await action('freight')
    await browseTo(page, action, key)
    assert.deepEqual(await page.locator('.service-kinds b').allTextContents(), itineraryKinds(route))
    await shot('card')
    await action('accept')
    await wait('#location span')
    if (route.passengers.length) {
      await wait('#schedule')
      assert.equal(await read('#schedule'), 'Schedule starts at cast-off')
    } else assert.equal(await page.isVisible('#schedule'), false)
    await press('m')
    await manifest(1, state('loaded').freight.length)
    await shot('booking')
    await action('hatch')
    await press('e')
    await wait('#loading-desk[open]')
    await shot('crane')
    if (key === 'express') {
      const hook = crane(page)
      for (const { bay } of state('loaded').freight) await hook.lift(bay, bay === 'P05')
      await page.waitForTimeout(500)
      await shot('laden')
    }
    await page.click('[data-load=close]')
    await load('outbound')
    await press('m')
    await manifest(1, state('loaded').freight.length)
    await shot('chart')
    if (route.stops[1].site) {
      await load('one-down')
      await press('e')
      await wait('#location')
      if (await page.evaluate(() => !!document.pointerLockElement)) await press('Tab')
      await page.click('#location')
      await page.locator('#list button').getByText('Freight hatch', { exact: true }).click()
      await page.waitForTimeout(300)
      await press('e')
      await wait('#loading-desk[open]')
      const h = crane(page)
      await h.travel(state('one-down').freight.find((f) => !f.rig).bay)
      await page
        .locator('#loading-desk [role=status]')
        .filter({ hasText: 'aboard for Valdora' })
        .waitFor()
      await shot('through')
      await h.travel(state('one-down').freight.find((f) => f.rig && !f.drop).bay)
      await h.raise()
      await h.travel('S04')
      await h.operate()
      // Let the real three-second hold recover after a gust.
      await page.waitForSelector('[data-load=operate].release:enabled', { timeout: 50000 })
      await h.operate()
      await wait('.field-slip')
      assert.equal(await page.locator('#drop-account [data-port]').count(), 0)
      assert.match(await read('#drop-account'), /Next stop · Valdora/i)
      await shot('payout')
      await load('dropped')
      await press('m')
      await manifest(2, 1)
      assert.ok((await read('.service-manifest')).includes(marks(state('dropped').balance)))
      await shot('onward')
    }
    if (route.passengers.length) await checkClock()
    const exchange = route.stops.length - 1 !== state('loaded').job.end
    if (exchange) {
      await line('line', '.service-manifest')
      const turn = state('exchange')
      await manifest(turn.job.at + 1, turn.freight.length)
      assert.equal(await read('.dispatch-title strong'), marks(turn.balance))
      await shot('exchange')
      await action('hatch')
      await press('e')
      await wait('#loading-desk[open]')
      await shot('pickup')
      await page.click('[data-load=close]')
      await load('exchange')
      assert.equal(
        await page.isVisible('#schedule'),
        route.passengers.some((g) => g.to > turn.job.at),
      )
      await press('m')
      await manifest(turn.job.at + 1, turn.freight.length)
      assert.equal(await read('.dispatch-title strong'), marks(turn.balance))
      if (key === 'express') {
        await load('pickup')
        await press('m')
        await manifest(3, 2)
        const beds = await page.locator('.service-manifest tr td:first-of-type').allTextContents()
        assert.deepEqual(beds, ['P03', 'Quay'])
        assert.equal(await read('.dispatch-title strong'), marks(turn.balance))
        await action('hatch')
        await press('e')
        await wait('#loading-desk[open]')
        await crane(page).lift('S05')
        await page.waitForTimeout(500)
        await shot('drums')
        await page.click('[data-load=close]')
      }
    }
    await line(exchange ? 'last-line' : 'line', '.receipt-title')
    const end = state('receipt')
    assert.equal(await read('.invoice .total td'), marks(end.balance))
    await shot('receipt')
    await action('dispatch')
    await wait('.mission-stack')
    assert.equal(await page.isVisible('#schedule'), false)
    assert.equal(await read('.dispatch-title strong'), marks(end.balance))
    await shot('local')
    await action('accept')
    await wait('#location span')
    await press('m')
    await wait('.waybill')
    assert.equal(await page.isVisible('#schedule'), false)
    console.log(
      service,
      format,
      'office, waybill, hook, live chart, arrivals, payments, return office verified',
    )
  } catch (e) {
    await page.screenshot({ path: out + 'issue.jpg' })
    console.error((await read('body')).slice(-380))
    throw e
  } finally {
    await page.close()
  }
}
try {
  if (!process.argv.includes('--offline')) {
    const server = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
    try {
      await inspect(server.resolvedUrls.local[0], false)
    } finally {
      await server.close()
    }
  }
  if (!process.argv.includes('--hosted')) await inspect(pathToFileURL('dist/Aurelia.html').href, true)
} finally {
  await browser.close()
}
