// Run after npm run build and node scripts/regional-bookmarks.mjs.
// Read only the dials and buttons. --record flies a continuous approach
// from before the saddle and retains the uncut video and shot log.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { passageBrowser, openGame } from './passage-browser.mjs'
import { browseTo } from './mission-fixture.mjs'
import { unloadAtMast } from './receiving-fixture.mjs'

const root = 'artifacts/lounge/region/'
const { browser, name } = await passageBrowser()
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })
const record = process.argv.includes('--record')
const viewport = { width: 1440, height: 864 }
const cases = process.argv.includes('--flight')
  ? ['flight']
  : ['office', 'inland', 'night-basin', 'flight']
async function exercise(offline, label) {
  const out = root + name + '/' + (offline ? 'file' : 'served') + '/'
  mkdirSync(out, { recursive: true })
  const film = record && label === 'flight'
  const page = await browser.newPage({
    viewport,
    offline,
    recordVideo: film ? { dir: out, size: viewport } : undefined,
  })
  page.setDefaultTimeout(35000)
  const errors = [],
    log = {}
  const note = (event) => {
    log[event] = Date.now()
    console.log(event, log[event])
  }
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(-460))
  })
  page.on('request', (req) => {
    if (offline && /^https?:/.test(req.url())) errors.push(req.url())
  })
  const read = (selector) => page.locator(selector).textContent()
  const wait = (selector) => page.waitForSelector(selector, { state: 'visible' })
  const click = (key) => page.click('[data-action=' + key + ']')
  const key = (k) => page.keyboard.press(k)
  const shot = async (label) => {
    note(label)
    await page.screenshot({ path: out + label + '.jpg', quality: 94 })
  }
  const range = (metres) =>
    page.waitForFunction(
      (value) => {
        const dial = document.querySelector('.deviations b').textContent
        return parseFloat(dial) * (dial.endsWith('km') ? 1000 : 1) <= value
      },
      metres,
      { timeout: 105000 },
    )
  try {
    await openGame(
      page,
      offline ? pathToFileURL('dist/Aurelia.html').href : server.resolvedUrls.local[0],
    )
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
    await page.click('[data-title=load]')
    const file = label === 'flight' ? (film ? 'beacons' : 'capture') : label
    await page.setInputFiles('#trip-import', root + file + '.json')
    if (label === 'office') {
      await wait('.mission-stack')
      assert.match(await read('#logbook .overline'), /Falkenau/)
      await click('market')
      await wait('.market')
      await key('Escape')
      await click('bound-valdora')
      await browseTo(page, click, 'trunks')
      await page.waitForTimeout(600)
      assert.match(await read('.dispatch-title h2'), /Valdora/)
      assert.match(await read('.dispatch-wind strong'), /Crosswind/)
      assert.match(await read('.mission-route'), /Bergtor/)
      assert.match(await read('.mission-sheet'), /090°/)
      await shot('office')
      await click('bound-seeburg')
      assert.match(await read('.mission-sheet'), /270°/)
      await click('apron')
      await wait('#route-card')
      await page.keyboard.down('w')
      await page.waitForTimeout(2200)
      await page.keyboard.up('w')
      await shot('apron')
    } else {
      await wait('#route-card')
      if (label === 'inland') {
        await key('m')
        await wait('#chart-watch:has-text("Birchau")')
        await page.waitForTimeout(470)
        await shot('chart')
        await key('c')
        if (await page.isVisible('#chart-fix')) await click('close')
      } else if (label === 'night-basin') {
        await key('c')
        await page.waitForTimeout(3300)
        await shot('lanterns')
      } else {
        await wait('#beacon')
        if (film) {
          await range(9900)
          await shot('towers')
          await range(8200)
          await shot('ridge')
          await wait('[data-landing=pattern]')
          assert.match(await read('[data-landing=pattern]'), /1090/)
          await key('g')
          note('down')
          await range(3600)
          await shot('basin')
          await range(2200)
          await key('c')
          await wait('[data-landing=pattern]')
          await key('g')
          await key('3')
          note('bridge')
          await range(1200)
          await key('c')
          await range(1050)
          await shot('windows')
          await range(640)
          await key('c')
          await range(549)
          await page.keyboard.down('ArrowDown')
          await page.waitForFunction(
            () => parseFloat(document.querySelectorAll('.deviations b')[3].textContent) <= 0,
          )
          await page.keyboard.up('ArrowDown')
          await range(400)
          await key('z')
          await shot('final')
          await range(154)
          await shot('line')
        }
        await wait('[data-landing=line]:enabled')
        if (film) await range(55)
        await key('l')
        note('lock')
        await unloadAtMast(page)
        await wait('.receipt-title')
        assert.match(await read('.receipt-title'), /Delivery complete/)
        assert.match(await read('.slip'), /Falkenau/)
        await page.waitForTimeout(1400)
        await shot('receipt')
        if (!film) {
          await click('dispatch')
          await wait('.mission-stack')
          await click('bound-valdora')
          await browseTo(page, click, 'trunks')
          await click('accept')
          await wait('#route-card')
          await key('m')
          await wait('.waybill')
          assert.match(await read('.waybill'), /Hotel luggage/)
          await page.waitForTimeout(470)
          await shot('waybill')
        }
      }
    }
    assert.deepEqual(errors, [])
    console.log('Checked', label, offline ? 'offline' : 'served')
  } catch (e) {
    console.error(errors, (await page.locator('body').innerText()).slice(-700))
    await shot('problem')
    throw e
  } finally {
    const video = page.video()
    note('end')
    await page.close()
    if (video) {
      await video.saveAs(out + 'final.webm')
      await video.delete()
      writeFileSync(out + 'recording.json', JSON.stringify(log, null, 2) + '\n')
    }
  }
}
try {
  for (const offline of [false, true]) {
    if (
      (offline && process.argv.includes('--served')) ||
      (!offline && process.argv.includes('--offline'))
    )
      continue
    for (const c of cases) await exercise(offline, c)
  }
} finally {
  await browser.close()
  await server.close()
}
