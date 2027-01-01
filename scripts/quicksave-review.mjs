// Use the shipping entries and browser APIs. No debug camera or clock overrides.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { airKmh } from '../src/passage/readings.js'
import { storageKey } from '../src/save-file.js'
import { checkHeldOrder, openGame, passageBrowser } from './passage-browser.mjs'

const { browser, name } = await passageBrowser()
const server = await preview({
  preview: { host: '127.0.0.1', port: 0, open: false },
  logLevel: 'error',
})
const out = 'artifacts/lounge/quicksave-checks/' + name + '/'
mkdirSync(out, { recursive: true })
const checkpoint = readFileSync('docs/scout/freight/01-workshop.json', 'utf8')
const voyage = storageKey('voyage')
const port = storageKey('port')

async function exercise(offline) {
  const format = offline ? 'offline' : 'served'
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, offline })
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const press = (key) => page.keyboard.press(key)
  const shot = (label) =>
    page.screenshot({ path: out + format + '-' + label + '.jpg', quality: 92 })
  const wait = (selector) => page.waitForSelector(selector)
  const slots = () =>
    page.evaluate(([v, p]) => [JSON.parse(localStorage[v]), localStorage[p]], [voyage, port])
  const fullscreen = async () => {
    await press('f')
    await page.waitForFunction(() => !!document.fullscreenElement)
  }
  const resume = async () => {
    await page.reload()
    await page.click('[data-title=continue]', { timeout: 45000 })
  }
  const toast = async (state, text) => {
    const selector = '#save-toast[role=status][data-state=' + state + ']'
    await wait(selector)
    assert.match(await page.textContent(selector), text)
    await page.waitForFunction(() => {
      const label = document.querySelector('#save-toast span')
      return label && getComputedStyle(label).opacity === '1'
    })
    assert.ok(await page.evaluate(() => !!document.fullscreenElement))
    assert.ok(!(await page.isVisible('#logbook')))
  }

  try {
    // Identical writes within one frame can produce identical JSON.
    await page.addInitScript((key) => {
      const set = Storage.prototype.setItem
      window.voyageWrites = 0
      Storage.prototype.setItem = function (k, value) {
        if (k === key) {
          window.voyageWrites++
          if (window.quotaFull) throw new DOMException('Full', 'QuotaExceededError')
        }
        return set.call(this, k, value)
      }
    }, voyage)
    await openGame(
      page,
      offline ? pathToFileURL('dist/Aurelia.html').href : server.resolvedUrls.local[0],
    )
    await page.click('[data-title=load]', { timeout: 45000 })
    await page.evaluate(([key, raw]) => localStorage.setItem(key, raw), [port, checkpoint])
    await page.setInputFiles('#trip-import', 'docs/scout/freight/02-free-flight.json')
    await wait('body.at-wheel #quadrant')
    await fullscreen()
    await checkHeldOrder(page, 's', async () => {
      await press('1')
      await page.keyboard.down('5')
      await page.keyboard.down('5')
      await page.keyboard.up('5')
      await toast('saved', /Voyage saved/i)
    })
    await shot('helm')
    const [helm, currentPort] = await slots()
    assert.equal(currentPort, checkpoint)
    assert.equal(helm.cabin.mode, 'helm')
    assert.equal(helm.cabin.camera, 'exterior')
    assert.ok(Number.isInteger(helm.savedAt))
    assert.ok(helm.state.ship.order < 30)
    assert.equal(await page.evaluate(() => window.voyageWrites), 1)

    await resume()
    await wait('body.at-wheel #quadrant')
    assert.equal(await page.getAttribute('nav [aria-pressed=true]', 'data-mode'), 'exterior')
    const order = await page.textContent('#quadrant [data-value=order]')
    assert.equal(order, airKmh(helm.state.ship.order) + ' km/h')
    await fullscreen()

    // Neither the pause menu nor a climb may overwrite that save.
    await press('p')
    await wait('#logbook[open]')
    await press('5')
    await press('p')
    await press('3')
    await press('e')
    await page.waitForFunction(() => !!document.pointerLockElement)
    await page.keyboard.down('s')
    await wait('#ladder:has-text("Climb to forward service")')
    await page.keyboard.up('s')
    await press('e')
    await press('5')
    await toast('error', /ladder/i)
    assert.equal(await page.evaluate(() => window.voyageWrites), 0)
    assert.deepEqual(await slots(), [helm, checkpoint])

    await wait('#location:has-text("Forward service")')
    await press('5')
    await toast('saved', /Voyage saved/i)
    await shot('walk')
    await page.waitForSelector('#save-toast', { state: 'hidden' })
    assert.equal(await page.evaluate(() => document.pointerLockElement?.id), 'view')
    const [walk] = await slots()
    assert.equal(walk.cabin.mode, 'interior')
    assert.ok(walk.state.ship.s > helm.state.ship.s)
    await resume()
    await wait('#location:has-text("Forward service")')

    // A quota failure leaves both durable slots intact and a usable tab copy.
    await fullscreen()
    await press('h')
    await wait('body.at-wheel #quadrant')
    await page.evaluate(() => {
      window.quotaFull = true
    })
    await press('5')
    await toast('session', /tab/i)
    await press('e')
    await press('p')
    await page.click('[data-action=files]')
    assert.ok((await page.textContent('.save-record.live')).includes(walk.state.balance + ' ℳ'))
    await page.click('[data-action=read-session-voyage]')
    await page.click('[data-action=open-record]')
    await wait('body.at-wheel #quadrant')
    assert.deepEqual(await slots(), [walk, checkpoint])
    assert.deepEqual(errors, [])
    console.log(
      format,
      '· fullscreen quicksave, held order, mouse lock, ladder, reload and tab recovery',
    )
  } catch (error) {
    await shot('failure')
    console.error(errors)
    throw error
  } finally {
    await page.close()
  }
}
try {
  for (const offline of [false, true]) await exercise(offline)
} finally {
  await browser.close()
  await server.close()
}
