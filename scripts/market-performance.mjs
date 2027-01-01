// Run after a production build. A baseline is an untouched older dist folder.
// node scripts/market-performance.mjs --baseline <dir> --json artifacts/lounge/market.json
// Each sample starts in a fresh browser context with the same public v2 port save.
// All timings are in the page, excluding Playwright actionability and polling delays.
// Opening and sale timings run from captured input through a visible frame
// and one more RAF. waitMs ends at the first RAF with a playing tour. Gap
// percentiles use nearest rank between playing frames, excluding this wait.
// Count resource bodies separately from the top-level HTML. Embedded bytes
// are included in Aurelia.html whether or not its payloads have been decoded.
import assert from 'node:assert/strict'
import { mkdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { preview } from 'vite'
import { openGame, passageBrowser } from './passage-browser.mjs'

const { values } = parseArgs({
  options: {
    baseline: { type: 'string' },
    dist: { type: 'string', default: 'dist' },
    mode: { type: 'string', default: 'both' },
    cycles: { type: 'string', default: '3' },
    json: { type: 'string' },
    webkit: { type: 'boolean' },
    firefox: { type: 'boolean' },
  },
})
const cycles = Number(values.cycles)
assert.ok(
  Number.isInteger(cycles) && cycles >= 1 && cycles <= 7,
  'The workshop save can afford 1 to 7 tank cycles at the current tariff',
)
assert.ok(['both', 'offline', 'hosted'].includes(values.mode), 'Use --mode hosted, offline or both')
const save = 'docs/scout/freight/01-workshop.json'
const viewport = { width: 1440, height: 900 }
const opens = 7

// The Three observer reads the production scene and renderer without changing
// their render callbacks. No debug game API or modified save is required.
function observe() {
  const events = (window.__THREE_DEVTOOLS__ = new EventTarget())
  const scenes = []
  let renderer, ship
  events.addEventListener('observe', ({ detail }) => {
    if (detail.isWebGLRenderer) renderer = detail
    if (detail.isScene) scenes.push(new WeakRef(detail))
  })
  const ms = (value) => Math.round(value * 10) / 10
  const probe = (window.marketProbe = { open: [], purchases: [], sales: [] })
  performance.setResourceTimingBufferSize(2048)
  probe.assets = () => {
    const resources = performance.getEntriesByType('resource').filter((e) => /^https?:/.test(e.name))
    return {
      bytes: resources.reduce((s, e) => s + e.encodedBodySize, 0),
      requests: resources.length,
      models: resources.filter((e) => e.name.endsWith('.glb')).map((e) => new URL(e.name).pathname),
      embedded: ['equipment', 'propulsion'].filter((id) => document.getElementById(id + '-gzip')),
      // Bucket by initiation time. A late audio or scenery response from
      // the office must not be costed to the first visit to the market.
      ...(probe.opened && {
        sinceOpen: resources
          .filter((e) => e.startTime >= probe.opened)
          .map((e) => ({
            path: new URL(e.name).pathname,
            bytes: e.encodedBodySize,
            durationMs: ms(e.duration),
            trade: e.startTime >= probe.bought,
          })),
      }),
    }
  }
  probe.sample = () => {
    for (const scene of scenes) {
      ship ??= scene.deref()?.getObjectByName('Helm_airspeed_needle')?.parent
      if (ship) break
    }
    const tanks = ship.children.filter((o) => o.userData.fitting === 'tank-1')
    const { textures, geometries } = renderer.info.memory
    return {
      tanks: tanks.map((t) => t.uuid),
      textures,
      geometries,
      programs: renderer.info.programs.length,
    }
  }
  requestAnimationFrame(function ready() {
    if (!document.querySelector('#loading')?.hidden) return requestAnimationFrame(ready)
    probe.readyMs = ms(performance.now())
    probe.startup = probe.assets()
  })

  // Observe the first frame with the destination visible, then wait one
  // more RAF for a paint opportunity. Capture input before the game handles it.
  function afterPaint(start, selector, results) {
    requestAnimationFrame(function visible() {
      if (!document.querySelector(selector)?.getClientRects().length) return requestAnimationFrame(visible)
      requestAnimationFrame(() => results.push(ms(performance.now() - start)))
    })
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.code === 'KeyO' && !e.repeat) {
        const start = performance.now()
        probe.opened ??= start
        afterPaint(start, '.market', probe.open)
      }
    },
    true,
  )
  window.addEventListener(
    'click',
    (e) => {
      const action = e.target.closest('[data-action]')?.dataset.action
      if (action === 'sell') {
        // The panel persists. Time the first paint of the newly unowned tank.
        const sold = '#market-panel [data-item="tank-1"]:is([data-state=available], [data-state=short])'
        afterPaint(performance.now(), sold, probe.sales)
      }
      if (action !== 'fit') return
      const start = performance.now()
      probe.bought ??= start
      const gaps = []
      let first, previous, waitMs
      requestAnimationFrame(function frame(time) {
        if (document.getElementById('fitting-reveal')?.classList.contains('playing')) {
          if (first === undefined) {
            first = time
            waitMs = ms(performance.now() - start)
          } else gaps.push(time - previous)
          previous = time
        } else if (first !== undefined) {
          gaps.sort((a, b) => a - b)
          probe.purchases.push({
            waitMs,
            tourMs: ms(time - first),
            frames: gaps.length + 1,
            p95GapMs: ms(gaps[Math.ceil(0.95 * gaps.length) - 1]),
            maxGapMs: ms(gaps.at(-1)),
          })
          return
        }
        requestAnimationFrame(frame)
      })
    },
    true,
  )
}

async function trade(page, i) {
  // Mk I is visible, available in the legacy workshop and triggers the
  // optional propulsion model. Its receipt remains pinned through the tour.
  await page.click('#market-panel [data-item="tank-1"]')
  await page.click('#inspection [data-action=fit]')
  await page.waitForFunction((i) => marketProbe.purchases.length > i, i)
  await page.waitForSelector('#market-panel [data-item="tank-1"][data-state=fitted][aria-pressed=true]')
  const purchase = await page.evaluate((i) => marketProbe.purchases[i], i)
  assert.ok(purchase.frames > 2 && purchase.tourMs > 3500, 'Missing full installation reveal')
  const fitted = await page.evaluate(() => marketProbe.sample())
  assert.equal(fitted.tanks.length, 1, 'Expected a single Mk I assembly')
  await page.click('#inspection [data-action=sell]')
  await page.waitForFunction((i) => marketProbe.sales.length > i, i)
  assert.match(await page.textContent('#fit-result'), /returned/)
  const after = await page.evaluate(() => marketProbe.sample())
  assert.deepEqual(after.tanks, [], 'Sold assembly left aboard')
  const { textures, geometries, programs } = after
  const saleMs = await page.evaluate((i) => marketProbe.sales[i], i)
  return { id: fitted.tanks[0], ...purchase, saleMs, afterSale: { textures, geometries, programs } }
}

async function measure(browser, build, dir, mode) {
  const offline = mode === 'offline'
  const server =
    !offline &&
    (await preview({
      build: { outDir: resolve(dir) },
      preview: {
        host: '127.0.0.1',
        port: 0,
        open: false,
        // Allow the local distribution and embedded content only. Routing
        // requests through Playwright would turn off the HTTP cache.
        headers: {
          'Content-Security-Policy': "default-src 'self' data: blob: 'unsafe-inline' 'wasm-unsafe-eval'",
        },
      },
      logLevel: 'error',
    }))
  const document = join(dir, offline ? 'Aurelia.html' : 'index.html')
  const url = offline ? pathToFileURL(document).href : server.resolvedUrls.local[0]
  const origin = new URL(url).origin
  const page = await browser.newPage({ viewport, offline, reducedMotion: 'no-preference' })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('request', (req) => {
    const target = req.url()
    if (
      (/^https?:/.test(target) && (offline || new URL(target).origin !== origin)) ||
      (offline && target.startsWith('file:') && target !== url)
    )
      errors.push('Unexpected request ' + target)
  })
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push('HTTP ' + response.status() + ' ' + response.url())
  })
  page.setDefaultTimeout(20000)
  try {
    await page.addInitScript(observe)
    await openGame(page, url)
    await page.waitForFunction(() => window.marketProbe?.readyMs, undefined, { timeout: 60000 })
    const result = await page.evaluate(() => ({
      readyMs: marketProbe.readyMs,
      startup: marketProbe.startup,
    }))
    await page.click('[data-title=load]')
    await page.setInputFiles('#trip-import', save)
    await page.waitForSelector('.dispatch-title')
    for (let i = 0; i < opens; i++) {
      await page.keyboard.press('o')
      await page.waitForFunction((i) => marketProbe.open.length > i, i)
      if (i + 1 === opens) break
      await page.keyboard.press('Escape')
      if (await page.isVisible('.market')) await page.keyboard.press('Escape')
      await page.waitForSelector('.dispatch-title')
    }
    const market = await page.evaluate(() => marketProbe.assets())
    const [firstMs, ...repeatMs] = await page.evaluate(() => marketProbe.open)
    const sorted = repeatMs.slice().sort((a, b) => a - b)
    const middle = (sorted.length - 1) / 2
    const medianMs = (sorted[Math.floor(middle)] + sorted[Math.ceil(middle)]) / 2
    const sample = {
      build,
      mode,
      documentBytes: statSync(document).size,
      ...result,
      opening: { firstMs, repeatMs, medianMs: +medianMs.toFixed(1) },
    }
    const ids = new Set()
    if (build === 'current') {
      assert.ok(
        !market.models.includes('/propulsion.glb') && !market.models.includes('/equipment.glb'),
        'Optional fitting model requested before a purchase',
      )
      if (offline) assert.deepEqual(market.embedded, ['equipment', 'propulsion'])
      sample.cycles = []
      for (let i = 0; i < cycles; i++) {
        const { id, ...metrics } = await trade(page, i)
        ids.add(id)
        sample.cycles.push(metrics)
      }
      assert.equal(ids.size, 1, 'Reconstructed the tank on resale')
      assert.equal(await page.evaluate(() => marketProbe.purchases.length), cycles)
    }
    const final = await page.evaluate(() => marketProbe.assets())
    const bodyBytes = (entries) => entries.reduce((sum, e) => sum + e.bytes, 0)
    const marketAssets = final.sinceOpen.filter((e) => !e.trade)
    sample.officeBytes = final.bytes - result.startup.bytes - bodyBytes(final.sinceOpen)
    sample.marketBytes = bodyBytes(marketAssets)
    sample.marketResources = marketAssets.map((e) => e.path)
    if (build === 'current') {
      const purchased = final.sinceOpen
        .filter((e) => e.trade)
        .map(({ path, bytes, durationMs }) => ({ path, bytes, durationMs }))
      const optional = final.models.filter((m) => m === '/propulsion.glb' || m === '/equipment.glb')
      assert.deepEqual(optional, offline ? [] : ['/propulsion.glb'])
      if (offline) assert.deepEqual(final.embedded, ['equipment'])
      sample.trades = {
        newResourceBytes: bodyBytes(purchased),
        resources: purchased,
        embeddedLeft: final.embedded,
        distinctTankRoots: ids.size,
      }
    }
    assert.deepEqual(errors, [])
    return sample
  } finally {
    await page.close()
    if (server) await server.close()
  }
}

const { browser, name } = await passageBrowser()
try {
  const result = {
    at: new Date().toISOString(),
    browser: name + ' ' + browser.version(),
    save,
    viewport,
    results: [],
  }
  for (const mode of values.mode === 'both' ? ['hosted', 'offline'] : [values.mode]) {
    if (values.baseline) result.results.push(await measure(browser, 'baseline', values.baseline, mode))
    result.results.push(await measure(browser, 'current', values.dist, mode))
  }
  const json = JSON.stringify(result, null, 2)
  console.log(json)
  if (values.json) {
    mkdirSync(dirname(values.json), { recursive: true })
    writeFileSync(values.json, json + '\n')
  }
} finally {
  await browser.close()
}
