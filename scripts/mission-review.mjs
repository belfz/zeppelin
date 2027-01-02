// Exercise the shipping freight office with ordinary buttons and key presses.
// Never inspect the simulation state or inject cargo, money or a destination.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { passageBrowser, openGame } from './passage-browser.mjs'
import { browseTo } from './mission-fixture.mjs'
import { itineraryKinds, nameOf } from '../src/passage/itinerary.js'
import { quotation, missionWinds, boardKeys, officeKeys } from '../src/passage/logistics.js'
import { risk } from '../src/defence/patrol.js'
import { estimate } from '../src/passage/accounts.js'
import { marks } from '../src/passage/readings.js'
import { ports } from '../src/passage/route.js'

const { browser, name } = await passageBrowser()
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })
const kg = (n) => n.toLocaleString('en-GB') + ' kg'

async function exercise(offline, from) {
  const order = boardKeys(from)
  const format = offline ? 'offline' : 'served'
  const out = `artifacts/lounge/missions/${name}/${format}/${from}/`
  mkdirSync(out, { recursive: true })
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    reducedMotion: offline ? 'reduce' : 'no-preference',
  })
  page.setDefaultTimeout(10500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.stack || e.message))
  if (offline) {
    await page.context().setOffline(true)
    page.on('request', (r) => {
      if (/^http/.test(r.url())) errors.push(r.url())
    })
  }
  const action = (id) => page.click('[data-action=' + id + ']')
  const press = (key) => page.keyboard.press(key)
  const wait = (selector) => page.waitForSelector(selector, { state: 'visible' })
  const read = (sel) =>
    page
      .locator(sel)
      .textContent()
      .then((s) => s.replace(/\s+/g, ' ').trim())
  const capture = (label) => page.screenshot({ path: out + label + '.jpg', quality: 96 })
  const routes = new Map(),
    illustrations = new Map()
  let positions
  async function check(i, direction, shot = false) {
    const key = order[i]
    const q = quotation(key, from)
    const wind = missionWinds[key]
    const destination = q.site?.name || ports[q.destination].name
    const type = key === 'survey' ? 'Lake survey' : q.site ? 'Airdrop' : 'Freight'
    await wait(`[data-action=accept][data-mission=${key}]`)
    const desk = await page.evaluate(async () => {
      await document.fonts.ready
      const book = document.querySelector('#logbook')
      const find = (sel) => book.querySelector(sel)
      const sheet = find('.mission-sheet')
      const motion = getComputedStyle(sheet).animationName
      await Promise.all(book.getAnimations({ subtree: true }).map((a) => a.finished))
      const box = (sel) => {
        const { x, y, width, height } = find(sel).getBoundingClientRect()
        return [x, y, width, height].map(Math.round)
      }
      return {
        motion,
        positions: [
          '[data-action=previous]',
          '.leaf-counter',
          '[data-action=next]',
          '.mission-danger',
          '.take-mission',
        ].map(box),
        overflow: [book.scrollWidth - book.clientWidth, book.scrollHeight - book.clientHeight],
        stack: [...book.querySelectorAll('.back-sheet[aria-hidden=true]')].every(
          (el) =>
            getComputedStyle(el).transform !== 'none' &&
            !el.querySelector('button, a, input, [tabindex]'),
        ),
        map: find('.strip').toDataURL(),
        art: find('.mission-kind svg, .service-kinds svg').outerHTML,
        straight: getComputedStyle(sheet).transform,
      }
    })
    if (shot) await capture(key)
    assert.equal(desk.straight, 'none')
    if (direction) {
      assert.equal(desk.motion, offline ? 'none' : 'deal-freight')
      assert.equal(await page.locator('.mission-sheet.' + direction).count(), 1)
    }
    assert.deepEqual(desk.overflow, [0, 0], key + ' office overflow')
    positions ??= desk.positions
    // Services use a row of badges above Dangers. The pager and Accept stay fixed.
    desk.positions.forEach((rect, n) => {
      if (!q.route || n !== 3) assert.deepEqual(rect, positions[n], key + ' moved controls')
    })
    assert.ok(desk.stack)
    assert.equal(await page.locator('.back-sheet[aria-hidden=true]').count(), order.length - 1)
    assert.equal(await page.locator('.mission-sheet').count(), 1)
    assert.equal(await page.locator('[data-action=accept]').count(), 1)
    assert.equal(await page.locator('#logbook select, #logbook [data-action^=scene-]').count(), 0)
    const inks = await page.locator(
      '.mission-kind strong, .mission-route, .service-kinds b, .service-stops b, .ticket-coupon strong'
    ).evaluateAll(elements => elements.map(el => getComputedStyle(el).color))
    // Generic logbook emphasis is pale gold. The light paper needs dark ink instead.
    const luminance = (channels) => channels.reduce((sum, channel, i) => {
      const value = Number(channel) / 255
      const linear = value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
      return sum + linear * [0.2126, 0.7152, 0.0722][i]
    }, 0)
    const paper = luminance([0xef, 0xdc, 0xb6])
    assert.ok(inks.length >= 2)
    for (const colour of inks) {
      const foreground = luminance(colour.match(/\d+/g).slice(0, 3))
      assert.ok((paper + 0.05) / (foreground + 0.05) >= 4.5, 'Light ink on paper: ' + colour)
    }
    if (q.route) {
      assert.deepEqual(await page.locator('.service-kinds b').allTextContents(), itineraryKinds(q.route))
      assert.deepEqual(await page.locator('.service-stops b').allTextContents(), q.route.stops.map(nameOf))
      assert.equal(await page.locator('.freight-bound button').count(), 0)
      assert.ok(desk.map !== routes.get(destination + '/' + wind))
      return
    }
    assert.equal(await read('.leaf-counter'), `${i + 1} of ${order.length} · ${q.title} · ${type} to ${destination}`)
    assert.equal(await read('.dispatch-title h2'), 'Freight for ' + destination)
    assert.equal(await read('.mission-kind strong'), type)
    const crossing = [q.origin, q.destination].includes('falkenau') ? 'High saddle · ' : ''
    assert.equal(await read('.mission-danger strong'), crossing + 'Pirates ' + Math.round(100 * risk[key]) + '%')
    assert.equal(await read('#freight-title'), q.title)
    assert.equal(await read('.mission-gross'), marks(q.fee))
    assert.equal(await read('.mission-costs dd:last-child'), marks(estimate(q, wind).net))
    assert.equal(await read('.dispatch-wind strong'), wind === 'calm' ? 'Calm' : 'Crosswind · 2.4 m/s')
    assert.equal(
      await page.getAttribute('.mission-sheet .strip', 'aria-label'),
      `Route from ${ports[from].name} to ${destination}`,
    )
    // The same route has two distinct sheets for calm and crosswind.
    const forecast = destination + '/' + wind
    if (routes.has(forecast)) assert.ok(routes.get(forecast) === desk.map, 'Route changed on revisit')
    if (illustrations.has(type)) assert.ok(illustrations.get(type) === desk.art)
    routes.set(forecast, desk.map)
    illustrations.set(type, desk.art)
    const details = await read('.mission-sheet')
    for (const lot of q.lots) {
      assert.ok(details.includes(kg(lot.mass)))
      if (q.site) assert.ok(details.includes(marks(lot.fee)))
    }
    if (q.bonus) assert.ok(details.includes('+' + marks(q.bonus)))
    if (q.site) {
      const s = q.site
      for (const field of [
        s.name,
        s.grade,
        s.radius + ' m radius',
        s.water == null ? s.low + '–' + s.high + ' m ASL' : (s.low - s.water) + '–' + (s.high - s.water) + ' m',
        s.from + '°',
        s.wind + ' m/s · gusts to ' + s.gust + ' m/s',
        'Return to any airport',
      ])
        assert.ok(details.includes(field), field)
    }
  }

  try {
    await openGame(
      page,
      offline ? pathToFileURL('dist/Aurelia.html').href : server.resolvedUrls.local[0],
    )
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
    await page.click('#sail')
    await action(from)
    await page.selectOption('#practice-wind', 'crosswind')
    await action('freight')
    await wait('[data-action=next]:focus')
    await check(0, null, true)
    for (let i = 1; i <= order.length; i++) {
      if (i === 1) await press('Enter')
      else if (i % 2) await action('next')
      else await press('ArrowRight')
      await check(i % order.length, 'forward', i < order.length)
    }
    for (let i = order.length - 1; i >= 0; i--) {
      if (i % 2) await action('previous')
      else await press('ArrowLeft')
      await check(i, 'backward')
    }
    assert.equal(new Set(routes.values()).size, 6)
    assert.equal(new Set(illustrations.values()).size, 3)
    await page.focus('[data-action=accept]')
    await press('ArrowLeft')
    await wait('[data-action=previous]:focus')
    await press('Enter')
    await check(order.length - 2, 'backward')
    await page.click('details.terms summary')
    await page.focus('[data-action=market]')
    await press('Enter')
    await wait('.market')
    await press('Escape')
    await wait('[data-action=market]:focus')
    await wait('details.terms[open]')
    await page.click('details.terms summary')
    await check(order.length - 2)

    // Confirm every front sheet, inspect its live waybill, open the real
    // hoist and release the untouched order before the next one.
    for (const [index, key] of officeKeys(from).entries()) {
      const q = quotation(key, from)
      await browseTo(page, action, key)
      if (index % 2) await action('accept')
      else {
        await page.focus('[data-action=next]')
        // On macOS WebKit, Option+Tab includes buttons with the
        // default keyboard navigation setting.
        await press(name === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab')
        await wait('[data-action=accept]:focus')
        await press('Enter')
      }
      await wait('#location span')
      const survey = key === 'survey'
      assert.equal(await read('#location span'), survey ? 'Scout bay' : 'Freight hatch')
      await press('m')
      await wait('.waybill')
      assert.equal(await page.locator('.mission-sheet').count(), 0)
      const bill = await read('.waybill')
      assert.ok(bill.includes(q.title + ' · ' + kg(q.mass)))
      assert.ok(bill.includes('Est. net ' + marks(estimate(q, missionWinds[key]).net)))
      for (const [i, lot] of q.lots.entries())
        assert.ok(bill.includes(`AL-000${index + 1}-${i + 1} · ${kg(lot.mass)} · ${survey ? 'Scout bay' : 'Quay'}`))
      await action('hatch')
      if (survey) {
        await wait('#location span')
        assert.equal(await read('#location span'), 'Scout bay')
        assert.ok(await page.isHidden('#loading-desk[open]'))
      } else {
        await press('e')
        await wait('#loading-desk[open]')
        assert.equal(await read('.cargo-title strong'), q.title)
        assert.equal(
          await read('.cargo-title span'),
          `0 / ${q.lots.length} secure · ${kg(q.lots[0].mass)}`,
        )
        await page.click('[data-load=close]')
      }
      await press('p')
      await action('abandon')
      await action('recover')
      await wait('.mission-stack')
      assert.equal(await read('.dispatch-title strong'), marks(0))
    }
    assert.deepEqual(errors, [])
    console.log(
      name,
      format,
      from,
      order.length + ' sheets both directions, six forecast maps, three illustrations, market return, six waybills and both bays.',
    )
  } catch (e) {
    await capture('problem')
    console.error(name, format, from, errors, (await read('body')).slice(-250))
    throw e
  } finally {
    await page.close()
  }
}
try {
  for (const offline of [false, true])
    for (const from of Object.keys(ports)) await exercise(offline, from)
} finally {
  await browser.close()
  await server.close()
}
