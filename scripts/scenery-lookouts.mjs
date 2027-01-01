// Reopen exported flights using the shipping game and only player controls.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { passageBrowser, recordCamera } from './passage-browser.mjs'

const root = 'artifacts/lounge/scenery/'
const tag = process.argv[2] || 'traffic'
const address = pathToFileURL(root + tag + '/Aurelia.html').href
const { browser, name: engine } = await passageBrowser()
const noWorker = process.env.NO_WORKER === '1'
const out =
  root +
  tag +
  '/lookouts' +
  (engine === 'chromium' ? '' : '-' + engine) +
  (noWorker ? '-sync' : '') +
  '/'
mkdirSync(out, { recursive: true })
async function inspect(name) {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 1600, height: 950 },
    deviceScaleFactor: 1,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (s) => {
    if (s.type() === 'error') errors.push(s.text().slice(-300))
  })
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push(req.url())
  })
  const shot = (id) => page.screenshot({ path: out + name + id + '.jpg', quality: 94 })
  const wait = (fn) => page.waitForFunction(fn, null, { timeout: 5000 })
  try {
    if (noWorker)
      await page.addInitScript(() => {
        window.Worker = class {
          constructor() {
            window.workerDenied = true
            throw new DOMException('Worker blocked for this offline check', 'SecurityError')
          }
        }
      })
    await page.addInitScript(recordCamera)
    await page.goto(address, { timeout: 60000 })
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
    await page.click('[data-title=load]')
    await page.setInputFiles(
      '#trip-import',
      (process.env.LOOKOUTS || 'docs/passage/scenery/traffic/lookouts') + '/' + name + '.json',
    )
    await page.waitForSelector('#to-helm', { timeout: 10000 })
    if (noWorker) assert.equal(await page.evaluate(() => window.workerDenied), true)
    if (name === '02-silver-pass') {
      await wait(() => document.querySelector('#route-speed').textContent === '20×')
      for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+Comma')
    }
    await wait(() => document.querySelector('#route-speed').textContent.startsWith('1×'))
    await page.waitForTimeout(380)
    await shot(name === 'boarding' ? '-stairs' : '-wheel')
    await page.click('#view')
    if (name === 'boarding') {
      await page.keyboard.down('w')
      await page.waitForFunction(() => pose.pos[2] > 10, null, { timeout: 6500 })
      await shot('-landing')
      await page.waitForFunction(() => pose.pos[2] > 17, null, { timeout: 6500 })
      await page.keyboard.up('w')
      await shot('-apron')
      await page.keyboard.down('s')
      await page.waitForFunction(() => pose.pos[2] < 5.7, null, { timeout: 9000 })
      await page.keyboard.up('s')
      await shot('-back')
      assert.deepEqual(errors, [])
      console.log(tag, name, 'walked from the ship to the apron and back')
      return
    }
    await page.keyboard.press('b')
    await wait(() => pose.zoom === 7)
    await page.waitForTimeout(700)
    await shot('')
    const onFoot = name === 'lorry' || name === 'customs'
    if (onFoot) {
      await page.keyboard.down('a')
      await page.waitForTimeout(364)
      await page.keyboard.up('a')
    } else await page.waitForTimeout(name === 'arches' ? 5840 : 3500)
    await shot('-crossing')
    await page.keyboard.press('b')
    await wait(() => pose.zoom === 1)
    await page.keyboard.press('1')
    await page.waitForTimeout(560)
    await shot('-horizon')
    if (name === '02-silver-pass') {
      for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+Period')
      await wait(() => document.querySelector('#route-speed').textContent === '20×')
      await page.keyboard.press('2')
      await page.waitForSelector('nav [aria-pressed=true][data-mode=cutaway]')
      await page.waitForTimeout(500)
      await shot('-cutaway')
    }
    await page.keyboard.press('3')
    await page.waitForSelector('#to-helm', { timeout: 3500 })
    await page.keyboard.press('h')
    await page.waitForSelector('#quadrant', { timeout: 4500 })
    if (name === '02-silver-pass') {
      await page.waitForTimeout(500)
      await shot('-helm')
    }
    assert.deepEqual(errors, [])
    console.log(tag, name, 'verified lookout file and 7× optics, then orbit and helm')
  } catch (error) {
    await shot('-problem')
    console.error(errors, (await page.locator('body').innerText()).slice(-400))
    throw error
  } finally {
    await page.close()
  }
}
try {
  const names = process.argv.slice(3).filter((arg) => !arg.startsWith('--'))
  for (const name of names.length
    ? names
    : ['arches', 'packet', 'trusses', 'boarding', 'lorry', 'customs'])
    await inspect(name)
} finally {
  await browser.close()
}
