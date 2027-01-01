// One frame of input at the counter followed by a normal Continue in
// each shipping entry point. The market runs on the live passage clock.
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { storageKey } from '../src/save-file.js'
import { openGame, passageBrowser } from './passage-browser.mjs'
import { restore } from './drop-fixture.mjs'

const { browser, name } = await passageBrowser()
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })

async function trade(offline) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.setDefaultTimeout(12000)
  page.on('pageerror', (e) => errors.push(e.message))
  if (offline) {
    await page.context().setOffline(true)
    page.on('request', (r) => {
      if (/^http/.test(r.url())) errors.push(r.url())
    })
  }
  const boot = () => page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
  const current = async () => restore(await page.evaluate(k => localStorage.getItem(k), storageKey('port')))
  const shop = async () => {
    await page.waitForSelector('.dispatch-title')
    await page.keyboard.press('o')
    await page.waitForSelector('.market')
  }
  try {
    await openGame(page, offline ? pathToFileURL('dist/Aurelia.html').href : server.resolvedUrls.local[0])
    await boot()
    await page.click('[data-title=load]')
    await page.setInputFiles('#trip-import', 'docs/parachute/bookmarks/04-workshop.json')
    await shop()
    await page.evaluate(() => {
      const click = (selector) => document.querySelector(selector).click()
      function buy() {
        click('[data-category=controls]')
        click('#market-panel [data-item=trim]')
        const button = document.querySelector('[data-action=fit]')
        button.click()
        button.click()
      }
      buy()
      click('[data-action=sell]')
      buy()
    })
    const saved = await current()
    assert.equal(saved.balance, 522 - 84 - 280)
    assert.deepEqual(saved.trades.map(t => t.action), ['buy', 'sell', 'buy'])
    assert.equal(new Set(saved.trades.map(t => t.utc)).size, 1)
    await page.reload()
    await boot()
    await page.click('[data-title=continue]')
    await shop()
    await page.click('.market [data-category=controls]')
    await page.waitForSelector('#market-panel [data-item=trim][data-state=fitted]')
    assert.deepEqual((await current()).trades, saved.trades)
    assert.deepEqual(errors, [])
    console.log(name, offline ? 'offline' : 'hosted', 'same-tick trade and Continue verified.')
  } finally {
    await page.close()
  }
}
try {
  for (const offline of [false, true]) await trade(offline)
} finally {
  await server.close()
  await browser.close()
}
