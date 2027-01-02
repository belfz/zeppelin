import { browseTo, freightOffice } from './mission-fixture.mjs'
import { market } from './market-fixture.mjs'
import { airmail } from './airmail-trial.mjs'
import { takeoff } from './takeoff.mjs'
import { crane } from './crane-fixture.mjs'
import { unloadAtMast } from './receiving-fixture.mjs'
// Take two live contracts in the production game. No writes to the
// simulation, debug controls or reload injection. --quick accelerates
// only long waits between inputs for repeat runs. Never use it for FPS.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { preview } from 'vite'
import { chromium } from 'playwright'
import { storageKey } from '../src/passage/storage.js'
import { validTimes } from '../src/passage/journey.js'

const bookmarks = process.argv.includes('--bookmarks')
const quick = process.argv.includes('--quick') || bookmarks
const wave = process.argv.includes('--wave')
const crash = process.argv.includes('--crash')
const served = process.argv.includes('--served')
const drop = process.argv.includes('--airdrop')
const real = drop && process.argv.includes('--real')
const home = drop && process.argv.includes('--home')
if (drop && bookmarks) throw Error('Airdrops do not create mast bookmarks.')
const trial = [
  served ? 'served' : 'portable',
  bookmarks ? 'bookmarks' : quick ? 'quick' : 'normal',
  wave ? 'miss' : 'routine',
  ...(crash ? ['crash'] : []),
  ...(drop ? ['airdrop', real ? '1x' : '20x'] : []),
  ...(home ? ['home'] : []),
].join('-')
// A frozen build can also fly both contracts at normal browser speed.
// Keep its observations beside the other capture-free scenery tests.
const scenery = process.env.SCENERY_BUILD
if (scenery) assert.ok(!quick && !served && !drop && !crash && !wave && /^[\w-]+$/.test(scenery))
const archive = scenery && 'artifacts/lounge/scenery/' + scenery + '/'
const file = (archive || 'dist/') + 'Aurelia.html'
const out = archive ? archive + 'round-trip/' : 'artifacts/lounge/trials/' + trial + '/'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({
  channel: existsSync(chromium.executablePath()) ? 'chromium' : 'chrome',
})
const server = served ? await preview({ preview: { host: '127.0.0.1', port: 0, open: false } }) : null
const address = server?.resolvedUrls.local[0] || pathToFileURL(file).href
const viewport = { width: 1440, height: 900 }
const page = await browser.newPage({ viewport, deviceScaleFactor: scenery ? 2 : 1 })
page.setDefaultTimeout(11000)
const result = {
  trial,
  viewport,
  chromium: browser.version(),
  started: new Date().toISOString(),
  offlineFile: createHash('sha256').update(readFileSync(file)).digest('hex'),
  legs: [],
  frames: [],
  errors: [],
}
page.on('pageerror', (e) => result.errors.push(e.message))
page.on('console', (e) => {
  if (e.type() === 'error' || e.text().includes('GL_INVALID')) result.errors.push(e.text().slice(-800))
})
page.on('request', (r) => {
  if (/^https?:/.test(r.url()) && !(served && r.url().startsWith(address))) result.errors.push(r.url())
})
const save = () => writeFileSync(out + 'report.json', JSON.stringify(result, null, 2))
const click = (sel) => page.click(sel)
const action = (name) => click('[data-action=' + name + ']')
const press = (k) => page.keyboard.press(k)
const slot = (name) => page.evaluate((k) => JSON.parse(localStorage.getItem(k))?.state, storageKey(name))
const shot = async (name) => {
  if (quick || name === 'error') await page.screenshot({ path: out + name + '.jpg', quality: 94 })
}
const unlock = async () => {
  if (await page.evaluate(() => !!document.pointerLockElement)) await press('Tab')
}
// For reviewers revisiting a single manoeuvre. These are ordinary exports
// from a separate run. Never interrupt the measured passages to make them.
async function bookmark(label, port = false) {
  if (!bookmarks) return
  await unlock()
  if (!port) await press('p')
  await action('files')
  const saved = page.waitForEvent('download')
  await action(port ? 'copy-port' : 'export')
  await (await saved).saveAs(out + label + '.json')
  await action('close')
  if (!port) await press('p')
}
// Observe GPU bookkeeping at flight milestones. Keep only primitives
// from the last submission so the probe cannot retain retired geometry.
function watchCanopies() {
  // Port scenery, the workshop purchase and different cameras change
  // renderer-wide totals. Track only render assets owned by the active
  // canopies, including a new deployment rebuilt from a mid-flight save.
  const seen = new WeakSet()
  const rig = { created: 0, disposed: 0, maps: 0 }
  const track = (asset) => {
    if (!asset || seen.has(asset)) return
    seen.add(asset)
    rig.created++
    if (asset.isTexture) rig.maps++
    asset.addEventListener('dispose', () => {
      rig.disposed++
    })
  }
  function count(load) {
    const sail = load.getObjectByName('Vented cargo silk')
    track(sail.material.map)
    for (const root of [sail.parent, load.getObjectByName('Cargo_parachute_rig')]) {
      root.traverse((n) => {
        if (n.isInstancedMesh) track(n)
        if (n.isMesh) {
          track(n.geometry)
          track(n.material)
        }
      })
    }
  }
  window.__THREE_DEVTOOLS__ = new EventTarget()
  window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: scene }) => {
    if (!scene.isScene) return
    scene.onAfterRender = (renderer, _, camera) => {
      if (renderer.getRenderTarget() || !camera.isPerspectiveCamera || renderer.domElement.id !== 'view')
        return
      if (!window.countCanopies) return
      const { memory, render } = renderer.info
      let canopies = 0
      scene.traverse((n) => {
        if (n.name.startsWith('Airdrop ')) {
          canopies++
          count(n)
        }
      })
      window.census = {
        canopies,
        rig: { ...rig },
        ...memory,
        draws: render.calls,
        triangles: render.triangles,
      }
      window.countCanopies = false
    }
  })
}
async function event(name) {
  if (drop) {
    await page.evaluate(() => (window.countCanopies = true))
    await page.waitForFunction(() => !window.countCanopies)
    const snapshot = await page.evaluate(() => window.census)
    result.resources ??= {}
    result.resources[name] = snapshot
  }
  const row = await page.evaluate((name) => {
    const f = window.framesForTrial
    const sorted = f.intervals.sort((a, b) => a - b)
    const p = (q) => Number((sorted[Math.ceil(q * sorted.length) - 1] || 0).toFixed(2))
    const sample = {
      name: f.name,
      n: sorted.length,
      median: p(0.5),
      p95: p(0.95),
      p99: p(0.99),
      max: p(1),
      over50: sorted.filter((v) => v > 50.01).length,
      slow: f.slow.slice(0, 12),
      ...(f.buffers && { buffers: f.buffers, over25: sorted.filter((v) => v > 25).length }),
    }
    f.name = name
    f.intervals = []
    f.slow = []
    if (f.buffers) f.buffers = {}
    return { sample, card: document.querySelector('#route-card').innerText.replaceAll('\n', ' ') }
  }, name)
  if (row.sample.name && !quick) result.frames.push(row.sample)
  console.log(new Date().toISOString().slice(11, 19), name, row.card)
  save()
}
async function skipUntil(condition, ms = 1360) {
  // Check visible readings on the same animation frames that show them.
  if (quick)
    await page.evaluate((ms) => {
      window.skipMs = ms
    }, ms)
  await page.waitForFunction(
    (condition) => {
      function metres(x) {
        const match = x?.match(/([0-9.]+)\s*(km|m)$/)
        return match ? Number(match[1]) * (match[2] === 'km' ? 1000 : 1) : Infinity
      }
      const shown = (sel) => document.querySelector(sel)?.offsetWidth > 0
      const r = document.querySelector('#route-card strong').textContent
      const b = document.querySelector('.deviations b').textContent
      const d = document.querySelector('.beacon-action span').textContent
      const ok =
        condition === 'arrival'
          ? shown('#quay') || shown('.invoice')
          : condition === 'fuse'
            ? shown('#gyro-alert')
            : condition === 'missed'
              ? d.includes('Missed')
              : condition === 'wave'
                ? shown('#quadrant') && shown('#beacon')
                : condition > 35000
                  ? metres(r) <= condition
                  : shown('#beacon') && metres(b) <= condition
      if (ok) window.skipMs = 0
      return ok
    },
    condition,
    { timeout: real ? (quick ? 240000 : 10200000) : quick ? 52000 : 390000 },
  )
}
async function stop(name) {
  await unlock()
  await click('#location')
  await page.locator('#list button').getByText(name, { exact: true }).click()
  await unlock()
  await page.waitForTimeout(300)
}
const prompt = (str) =>
  page.waitForFunction((text) => {
    const btn = document.querySelector('#ladder')
    return btn.offsetWidth > 0 && btn.innerText.includes(text)
  }, str)
async function walk() {
  await event('Ladder to cabins')
  await press('e')
  await page.keyboard.down('s')
  await prompt('Climb to forward service')
  await page.keyboard.up('s')
  await press('e')
  await page.waitForFunction(
    () => document.querySelector('#location span').textContent === 'Forward service',
  )
  await page.keyboard.down('w')
  await page.waitForFunction(() => document.querySelector('#location span').textContent === 'Cabins')
  await page.keyboard.up('w')
  await event('Passenger deck')
  await stop('Lounge')
  await shot('lounge')
  await stop('Dining room')
  await stop('Starboard window')
}
async function lift(assist) {
  const hook = crane(page)
  await hook.travel('S04')
  await hook.raise()
  const bay = assist ? await page.locator('.cargo-pad.advised').getAttribute('data-pad') : 'P03'
  await hook.travel(bay)
  if (await page.locator('[data-load=operate]').isDisabled()) await hook.turn()
  await hook.lower()
}
async function repair() {
  await skipUntil('fuse')
  await event('Bell in lounge')
  await shot('alarm')
  await press('n')
  await press('i')
  await prompt('Isolate')
  await press('e')
  await prompt('Fit spare')
  await shot('panel')
  await press('p')
  await action('files')
  await action('write')
  const s = await slot('voyage')
  assert.equal(s.gyropilot.state, 'isolated')
  assert.equal(s.freight.length, 2)
  assert.ok(s.upgrades.trim)
  assert.equal(s.balance, 62)
  assert.ok(!s.ship.holdHeading && !s.ship.holdAltitude)
  await event('Reload')
  await page.reload()
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
  await click('#sail')
  await action('files')
  await action('read-voyage')
  await prompt('Fit spare')
  await event('Recommission')
  await press('e')
  await prompt('Restore power')
  await press('e')
  await prompt('Check gyropilot')
  await press('h')
  await press('c')
  await press('j')
  for (const key of ['heading', 'altitude'])
    await page.waitForSelector('[data-order=' + key + '][aria-pressed="true"]')
}
async function approach(index) {
  await skipUntil(31300)
  await event('Radio approach')
  await press('g')
  await press('c')
  if (crash) {
    await skipUntil(14900, 540)
    await click('[data-landing=pattern]')
  }
  if (index && bookmarks) {
    await skipUntil(12000)
    await bookmark('06-crosswind')
  }
  await skipUntil(1950, 480)
  await event('Sheltered field')
  await press('c')
  if (crash) {
    await skipUntil(1500, 200)
    await click('[data-landing=pattern]')
  }
  await skipUntil(1190, 260)
  await press('c')
  await shot(index + '-approach')
  if (!index && !wave) await bookmark('03-final')
  if (wave && !index) {
    await skipUntil(55, 180)
    await press('l')
    await skipUntil('missed', 135)
    await shot('missed')
    assert.equal((await slot('port')).receipts.length, 0)
    await bookmark('07-missed')
    await press('y')
    await page.waitForSelector('#quadrant', { state: 'hidden' })
    await event('Second circuit')
    await skipUntil('wave', 790)
    await event('Second approach')
    await press('c')
    if (crash) await press('g')
  }
  if (crash) {
    // Follow the same three explicit G orders and release at High 0 m
    // as on the flight card. The last wind correction precedes descent.
    await skipUntil(640, 170)
    await press('c')
    await skipUntil(550, 80)
  } else await skipUntil(920, 220)
  await page.keyboard.down('ArrowDown')
  await page.waitForFunction(
    (threshold) => parseFloat(document.querySelectorAll('.deviations b')[3].textContent) < threshold,
    crash ? 0.5 : 3,
    { timeout: 21000 },
  )
  await page.keyboard.up('ArrowDown')
  if (!crash) {
    await skipUntil(640, 170)
    await press('c')
  }
  await skipUntil(400, 135)
  await press('z')
  await skipUntil(225, 200)
  await event('Short final')
  await shot(index + '-final')
  await skipUntil(54, 85)
  await page.waitForSelector('[data-landing=line]:enabled', { timeout: 2000 })
  await shot(index + '-take-line')
  await press('l')
  await event('Taking line')
  await page.waitForTimeout(500)
  await shot(index + '-winch')
  await skipUntil('arrival', 370)
  // Field returns and archived builds can go straight to the invoice.
  if (!drop && !(scenery && (await page.isVisible('.invoice')))) await unloadAtMast(page)
  await page.waitForSelector('.invoice')
}
async function leg(index) {
  const name = index ? 'Return current' : 'Morning glass'
  await browseTo(page, action, index ? 'machinery' : 'optics')
  await event(name)
  const start = Date.now()
  await action('accept')
  await prompt('Operate hoist')
  await press('e')
  await page.waitForSelector('#loading-desk[open]')
  await lift(index)
  if (index) await lift(true)
  await press('h')
  await page.waitForSelector('#quadrant')
  if (crash) {
    await press('p')
    if (!index) await action('collision')
    assert.ok(await page.getByRole('switch', { name: 'Collision mode' }).isChecked())
    await press('p')
  }
  if (!index && !wave) await bookmark('01-departure')
  await press('k')
  await page.waitForFunction(() => document.querySelector('#quay').textContent.includes('Undock'))
  await press('k')
  await event('Departure')
  await takeoff(page, { quick, handover: () => event('Handover') })
  await press('3')
  await event('Established in cruise')
  await skipUntil(290000)
  if (index) {
    assert.match(await page.textContent('[data-value=offset]'), /left|right/)
    await press('c')
  }
  await press('p')
  const paused = await page.textContent('#route-card')
  await page.waitForTimeout(430)
  assert.equal(await page.textContent('#route-card'), paused)
  await press('p')
  await press('m')
  await page.waitForSelector('#chart-fix')
  await shot(index + '-chart')
  await press('m')
  if (!index) {
    await unlock()
    await click('#sound')
    await page.waitForSelector('#sound[aria-label^="Unmute"]')
    await click('#help')
    await click('#field-guide details:nth-of-type(3) summary')
    await page.waitForTimeout(100)
    const frozen = await page.textContent('#route-card')
    await page.waitForTimeout(500)
    assert.equal(await page.textContent('#route-card'), frozen)
    await shot('guide')
    await click('#close')
    await click('#sound')
    await page.waitForSelector('#sound[aria-label^="Mute"]')
  }
  if (!index) {
    await walk()
    await skipUntil(222000)
    await shot('twin-lakes')
    await press('1')
    await event('Orbit')
    await skipUntil(186000)
    await press('2')
    await event('Cutaway')
    await skipUntil(171000)
    await press('3')
    await stop('Starboard window')
    await event('Pass windows')
    if (!wave) await bookmark('02-silver-pass')
    await skipUntil(149000)
    await shot('pass')
    await press('h')
  } else {
    await skipUntil(224000)
    await press('e')
    await stop('Lounge')
    await event('Lounge watch')
    if (bookmarks) {
      await skipUntil(205000)
      await bookmark('05-lounge')
    }
    await repair()
  }
  await event('Through the Alps')
  await approach(index)
  const seconds = (Date.now() - start) / 1000
  await event('Payment')
  const state = await slot('port')
  assert.equal(state.crash, crash)
  const receipt = state.receipts.at(-1)
  assert.equal(state.receipts.length, index + 1)
  assert.equal(receipt.id, index ? 'AL-0002' : 'AL-0001')
  assert.ok(validTimes(receipt.timings, Math.round(receipt.seconds * 60)))
  assert.equal(receipt.passes, !index && wave ? 1 : 0)
  assert.equal(receipt.mass, index ? 2600 : 420)
  assert.equal(state.skySeed, 7270)
  assert.equal(receipt.scenario, index ? 'crosswind' : 'calm')
  assert.equal(receipt.expected.parts, 0)
  assert.equal(receipt.parts, index ? 18 : 0)
  assert.equal(receipt.labour, 0)
  assert.equal(receipt.fuse, index ? 'powered' : 'healthy')
  assert.ok(receipt.timings.onDeck > 0)
  if (!wave && !quick) assert.ok(seconds >= 600 && seconds <= 900)
  result.legs.push({ name, wallSeconds: seconds, receipt })
  console.log(name, receipt)
  await page.waitForTimeout(660)
  await shot(index + '-receipt')
  await click('.journey summary')
  assert.match(await page.innerText('.journey'), /Undocked .* · Docked .* UTC/)
  assert.equal(await page.innerText('.journey dt:has-text("Undocking") + dd'), '0m 10s')
  await shot(index + '-log')
  save()
}

try {
  if (!served) await page.context().setOffline(true)
  if (drop) await page.addInitScript(watchCanopies)
  await page.addInitScript(({ quick, recordBuffer }) => {
    const raf = window.requestAnimationFrame.bind(window)
    if (quick) {
      let last,
        offset = 0
      window.requestAnimationFrame = (cb) =>
        raf((t) => {
          if (t !== last && window.skipMs) offset += window.skipMs
          last = t
          cb(t + offset)
        })
    }
    let previous
    const f = (window.framesForTrial = { name: null, intervals: [], slow: [] })
    if (recordBuffer) f.buffers = {}
    function sample(t) {
      if (f.name && previous && !quick) {
        const d = t - previous
        f.intervals.push(d)
        if (recordBuffer) {
          const view = document.getElementById('view')
          const size = view ? view.width + ' × ' + view.height : 'No canvas'
          f.buffers[size] = (f.buffers[size] || 0) + 1
        }
        if (d > 50.01) f.slow.push({ frame: f.intervals.length, ms: Math.round(d) })
      }
      previous = t
      raf(sample)
    }
    raf(sample)
  }, { quick, recordBuffer: Boolean(scenery) })
  await page.goto(address)
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
  await click('#sail')
  await freightOffice(page, action, drop ? 0 : 2)
  if (drop) {
    await airmail({
      page,
      result,
      quick,
      real,
      home,
      wave,
      crash,
      press,
      click,
      action,
      slot,
      shot,
      event,
      unlock,
      approach,
      prompt,
    })
  } else {
    await leg(0)
    await action('market')
    await market(page).buy('trim')
    assert.equal((await slot('port')).balance, result.legs[0].receipt.balance - 280)
    await action('close')
    await action('dispatch')
    if (!wave) await bookmark('04-valdora', true)
    if (!wave) await leg(1)
    await action(wave ? 'close' : 'dispatch')
    if (!wave) {
      await action('receipt')
      await action('close')
      assert.equal((await slot('port')).receipts.length, 2)
    }
  }
  await press('p')
  await action('viewer')
  await page.waitForSelector('#sail')
  assert.deepEqual(result.errors, [])
  result.completed = new Date().toISOString()
  console.log(trial, 'passed')
} catch (error) {
  console.error(error.message, result.errors)
  await shot('error')
  console.error(
    await page
      .locator('body')
      .innerText()
      .then((s) => s.slice(-1440)),
  )
  throw error
} finally {
  save()
  await browser.close()
  await server?.close()
}
