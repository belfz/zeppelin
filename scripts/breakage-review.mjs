// Run against the two production outputs after npm run build.
// All voyages enter through the captain's import desk. No game state writes.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { passageBrowser, openGame, recordCamera } from './passage-browser.mjs'
import { crane } from './crane-fixture.mjs'
import { unloadAtMast } from './receiving-fixture.mjs'
import { storageKey } from '../src/save-file.js'
import { strikes, workTicks } from '../src/passage/breakage.js'
import './breakage-bookmarks.mjs'

const root = 'artifacts/lounge/repair/'
const { browser, name } = await passageBrowser()
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })
const film = process.argv.includes('--record')
const viewport = { width: 1440, height: 864 }
const selected = process.argv.slice(2).filter((s) => !s.startsWith('--'))
const cases = selected.length ? selected : ['helm', 'manual', 'walking', 'chart', 'short', 'two-down', 'fuse']
function listen() {
  // Observe the actual decoded cues. A muted player must hear none.
  const start = AudioBufferSourceNode.prototype.start
  window.takes = []
  AudioBufferSourceNode.prototype.start = function (...args) {
    if (!this.loop && Math.abs(this.buffer?.duration - 5.2) < 0.08 && args.length === 3) {
      window.takes.push([args[1], args[2], this.playbackRate.value])
    }
    return start.apply(this, args)
  }
}

async function exercise(offline, file) {
  const format = offline ? 'file' : 'served'
  const out = root + name + '/' + format + '/'
  mkdirSync(out, { recursive: true })
  const video = film && file === 'helm'
  const page = await browser.newPage({
    viewport,
    offline,
    recordVideo: video ? { dir: out, size: viewport } : undefined,
  })
  page.setDefaultTimeout(23000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.stack))
  page.on('console', (m) => {
    if (m.type() === 'error' || /GL_INVALID|GLTFLoader|feedback loop/i.test(m.text()))
      errors.push(m.text().slice(-360))
  })
  page.on('request', (req) => {
    if (offline && /^https?:/.test(req.url())) errors.push(req.url())
  })
  await page.addInitScript(recordCamera)
  await page.addInitScript(listen)
  if (file === 'walking') await page.addInitScript(() => localStorage.setItem('aurelia.muted', 'true'))
  const wait = (s) => page.waitForSelector(s)
  const key = (k) => page.keyboard.press(k)
  const click = (k) => page.click('[data-action="' + k + '"]')
  const read = (s) => page.locator(s).textContent()
  const delay = (ms) => page.waitForTimeout(ms)
  const pose = () => page.evaluate(() => window.pose.pos)
  const clock = () => read('#route-card time')
  const work = () => page.locator('#repair-meter progress').evaluate((e) => e.value)
  const prompt = async (text) => {
    await page.locator('#ladder').filter({ hasText: text }).waitFor()
  }
  const task = async (text) => page.locator('#cargo-duty').filter({ hasText: text }).waitFor()
  const shot = async (label) => {
    await page.screenshot({ path: out + label + '.jpg', quality: 94 })
    console.log(name, format, file, label)
  }
  const act = async (k) => {
    await key(k)
    await delay(100)
  }
  const go = async () => {
    await key('Tab')
    await page.click('#cargo-duty')
    await delay(240)
  }
  async function visitHatch() {
    if (await page.evaluate(() => !!document.pointerLockElement)) await key('Tab')
    await page.click('#location')
    await page.locator('#list button').getByText('Freight hatch', { exact: true }).click()
    await prompt('Parachute crane')
    await act('e')
    await wait('#loading-desk[open]')
  }
  const hold = async (n) => {
    await page.keyboard.down('e')
    await page.waitForFunction((n) => document.querySelector('#repair-meter progress').value >= n, n, {
      timeout: 8500,
    })
  }
  async function saveAndReload(stage) {
    await act('p')
    await click('files')
    await click('write')
    await wait('[data-action^=read-]')
    const data = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), storageKey('voyage'))
    assert.equal(data.state.breakage.stage, stage)
    assert.match(await read('#logbook'), stage === 'patched' ? /Crate repaired/ : /Repair [0-9]+%/)
    assert.equal(data.state.receipts.length, 0)
    await page.locator('[data-action^=read-]').first().click()
    await click('open-record')
    await page.waitForSelector('#logbook', { state: 'hidden' })
    await delay(550)
    assert.ok(!(await page.isVisible('.crate-alarm')))
    return data.state.breakage
  }
  const start = async () => {
    const initial = await pose()
    if (file === 'manual') {
      await page.click('#help')
      await wait('#break-crate:enabled')
      const paused = await clock()
      // Wait for Help to suspend Web Audio before asking it to play the crash.
      await delay(700)
      await shot('help')
      await page.click('#break-crate')
      await wait('.crate-alarm')
      assert.equal(await page.isVisible('#guide'), false)
      assert.equal(await clock(), paused)
    }
    await wait('.crate-alarm')
    const frozen = await clock()
    assert.match(
      await read('.crate-alarm'),
      /You hear a crash in the cargo bay. You’d better go check it out./,
    )
    await delay(560)
    await shot(file + '-alert')
    await delay(1600)
    assert.equal(await clock(), frozen)
    assert.deepEqual(await pose(), initial)
    await key('Enter')
    await task('Inspect crate')
    await delay(450)
    assert.deepEqual(await pose(), initial)
    assert.notEqual(await clock(), frozen)
    assert.equal(await page.isVisible('#quadrant'), file !== 'walking')
  }
  const repaired = async () => {
    await page.keyboard.down('e')
    await page.waitForSelector('#cargo-duty', { state: 'hidden', timeout: 8500 })
    await page.keyboard.up('e')
    await delay(250)
  }
  try {
    await openGame(
      page,
      offline ? pathToFileURL('dist/Aurelia.html').href : server.resolvedUrls.local[0],
    )
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
    await page.click('[data-title=load]')
    await page.setInputFiles('#trip-import', root + (file === 'chart' ? 'helm' : file) + '.json')
    await wait('#route-card')
    await delay(620)
    if (file === 'fuse') {
      const both = async () => {
        await wait('#gyro-alert')
        await wait('#cargo-duty')
        const top = await page.locator('#gyro-alert').boundingBox()
        const bottom = await page.locator('#cargo-duty').boundingBox()
        assert.ok(top.y + top.height < bottom.y)
      }
      await both()
      await shot('two-faults')
      await go()
      await prompt('Inspect broken')
      await both()
      await act('n')
      await act('e')
      await task('Collect tools')
      await shot('silenced')
    } else if (file === 'chart') {
      const earlier = await pose()
      await key('m')
      await wait('.live-chart')
      await wait('.crate-alarm')
      const frozen = await clock()
      await delay(550)
      assert.equal(await clock(), frozen)
      await key('Escape')
      await wait('.live-chart')
      assert.match(await read('.chart-key'), /Inspect the broken crate at S05/)
      await delay(600)
      assert.notEqual(await clock(), frozen)
      await key('m')
      await task('Inspect crate')
      assert.deepEqual(await pose(), earlier)
      assert.equal(await page.isVisible('#quadrant'), true)
      assert.equal((await page.evaluate(() => window.takes)).length, 1)
      console.log('Resumed the interrupted chart, then returned to the helm')
    } else if (file === 'helm' || file === 'manual') {
      await start()
      await go()
      await prompt('Inspect broken')
      await shot('spill')
      await key('e')
      await prompt('Tools needed')
      await page.keyboard.down('e')
      await delay(500)
      await page.keyboard.up('e')
      assert.equal(await work(), 0)
      await go()
      await prompt('Take repair tools')
      await delay(3700)
      await shot('rack')
      await act('e')
      await task('Tools aboard')
      await go()
      await prompt('Hold to repair')
      const flight = await clock()
      await hold(116)
      await shot('hammer')
      await page.keyboard.up('e')
      await delay(220)
      await shot('interrupted')
      const n = await work()
      assert.ok(n >= 116 && n < workTicks)
      await delay(350)
      assert.equal(await work(), n)
      const loaded = await saveAndReload('tools')
      assert.equal(!!loaded.manual, file === 'manual')
      assert.equal(loaded.work, n)
      assert.equal(await work(), n)
      await prompt('Hold to repair')
      await repaired()
      assert.notEqual(await clock(), flight)
      await shot('patched')
      const done = await saveAndReload('patched')
      assert.ok(!(await page.isVisible('#cargo-duty')))
      assert.equal(done.id, loaded.id)
      assert.equal(done.work, workTicks)
      await shot('reloaded')
      const cues = await page.evaluate(() => window.takes)
      assert.deepEqual(
        cues.map((c) => c[0]),
        [0, 2, ...strikes.map((_, i) => 3.2 + (i % 4) * 0.5)],
      )
      assert.ok(cues.at(-1)[2] > 1)
      await page.click('#help')
      await wait('#break-crate:disabled')
      assert.match(await read('#crate-hint'), /Already repaired/)
      console.log(cues.length, 'recorded cues and no duplicates')
    } else if (file === 'walking') {
      await start()
      const move = async (k, predicate) => {
        await page.keyboard.down(k)
        try {
          await page.waitForFunction(predicate, null, { timeout: 16000 })
        } finally {
          await page.keyboard.up(k)
        }
        await delay(80)
      }
      await move('w', () => window.pose.pos[0] > 5.24)
      await move('ArrowLeft', () => window.pose.yaw < 0.03)
      await move('w', () => window.pose.pos[2] < -1.11)
      await prompt('Inspect broken')
      await act('e')
      await move('s', () => window.pose.pos[2] > -0.08)
      // A and D let the captain keep the tool wall in view along the aisle.
      await move('d', () => window.pose.pos[0] > 26.81)
      await prompt('Take repair tools')
      await shot('walked')
      await act('e')
      await task('Tools aboard')
      await move('a', () => window.pose.pos[0] < 5.64)
      await move('w', () => window.pose.pos[2] < -1.12)
      await prompt('Hold to repair')
      await hold(46)
      await move('s', () => window.pose.pos[2] > 0.12)
      const halted = await work()
      await delay(450)
      assert.equal(await work(), halted)
      await page.keyboard.up('e')
      await move('w', () => window.pose.pos[2] < -1.1)
      await prompt('Hold to repair')
      await hold(halted + 12)
      await key('p')
      await wait('#logbook')
      const frozen = await work()
      await delay(350)
      assert.equal(await work(), frozen)
      await key('Escape')
      await delay(500)
      await page.keyboard.up('e')
      assert.equal(await work(), frozen)
      await repaired()
      assert.deepEqual(await page.evaluate(() => window.takes), [])
      console.log('Walked S05 – locker – S05 with muted crash and interrupted work')
    } else if (file === 'short') {
      await wait('[data-landing=line]:enabled')
      await key('l')
      await task('Payment held')
      await delay(3300)
      assert.ok(!(await page.isVisible('.receipt-title')))
      await shot('withheld')
      await go()
      await prompt('Inspect broken')
      await shot('optics')
      await act('e')
      await go()
      await prompt('Take repair tools')
      await act('e')
      await go()
      await prompt('Hold to repair')
      await saveAndReload('tools')
      await repaired()
      await shot('repair-in-port')
      await unloadAtMast(page)
      await wait('.receipt-title')
      await delay(750)
      await shot('delivered')
      const checkpoint = await page.evaluate(
        (k) => JSON.parse(localStorage.getItem(k)),
        storageKey('port'),
      )
      assert.equal(checkpoint.state.receipts.length, 1)
      assert.equal(checkpoint.state.receipts[0].fee, 480)
      assert.equal(checkpoint.state.balance, checkpoint.state.receipts[0].balance)
      assert.equal(checkpoint.state.freight.length, 0)
      assert.equal(checkpoint.state.port, 'valdora')
    } else if (file === 'two-down') {
      await prompt('Inspect broken')
      await delay(2000)
      assert.equal(await read('#location span'), 'Cargo hold')
      await shot('supplies')
      await key('m')
      await wait('.live-chart')
      assert.match(await read('.drop-tally'), /P06 · Broken/)
      await key('m')
      await visitHatch()
      await wait('[data-load=operate]:disabled')
      await act('e')
      const warning = await read('#loading-desk [role=status]')
      assert.match(warning, /Repair the broken crate at P06/)
      assert.equal(warning.match(/Repair/g).length, 1)
      assert.match(warning, /Esc to leave S04/)
      await wait('[data-pad=P06].active.wrong:not(.ok)')
      assert.ok(!(await page.isVisible('[data-load=rotate]')))
      await shot('blocked')
      await key('Escape')
      await page.waitForSelector('#loading-desk', { state: 'hidden' })
      await task('Inspect crate')
      await go()
      await prompt('Inspect broken')
      await act('e')
      await go()
      await prompt('Take repair tools')
      await act('e')
      await go()
      await prompt('Hold to repair')
      await repaired()
      const state = await saveAndReload('patched')
      assert.equal(state.id, 'AL-0001-3')
      const data = await page.evaluate(
        (k) => JSON.parse(localStorage.getItem(k)).state,
        storageKey('voyage'),
      )
      assert.deepEqual(
        data.freight.map((f) => f.location),
        ['delivered', 'delivered', 'secured'],
      )
      assert.equal(data.balance, 0)
      await visitHatch()
      await wait('[data-pad=P06].active.ok:not(.wrong)')
      const h = crane(page)
      await h.raise()
      await h.travel('S04')
      await h.operate()
      await wait('[data-load=operate].release:enabled')
      await h.operate()
      await wait('[data-load=skip]')
      await wait('.field-slip')
      assert.match(await read('.field-slip'), /660 ℳ credited/)
      assert.equal(await page.locator('#drop-account [data-port]').count(), 3)
      await shot('field-paid')
    } else {
      await delay(2500)
      await shot(file)
    }
    assert.deepEqual(errors, [])
  } catch (e) {
    console.error(
      errors,
      (await page.locator('body').innerText()).slice(-530),
      await page.evaluate(() => window.pose),
    )
    await shot('error-' + file)
    throw e
  } finally {
    const recording = page.video()
    await page.close()
    if (recording) {
      await recording.saveAs(out + 'work.webm')
      await recording.delete()
    }
  }
}

try {
  for (const offline of [false, true]) {
    if (process.argv.includes(offline ? '--served' : '--offline')) continue
    for (const file of cases) await exercise(offline, file)
  }
} finally {
  await browser.close()
  await server.close()
}
