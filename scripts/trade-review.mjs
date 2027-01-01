// Real input and Continue on both shipping entry points. A market visit
// holds the passage clock still, even across a sale and immediate repurchase.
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
  const buy = async () => {
    await page.click('[data-item=trim]')
    await page.dblclick('[data-action=fit]')
    await page.waitForSelector('#equipped-panel [data-item=trim]')
  }
  try {
    await openGame(page, offline ? pathToFileURL('dist/Aurelia.html').href : server.resolvedUrls.local[0])
    await boot()
    await page.click('[data-title=load]')
    await page.setInputFiles('#trip-import', 'docs/parachute/bookmarks/04-workshop.json')
    await shop()
    await buy()
    await page.click('[data-item=trim] summary')
    await page.click('[data-action=sell]')
    assert.equal((await current()).balance, 522 - 84)
    await buy()
    const saved = await current()
    assert.equal(saved.balance, 522 - 84 - 280)
    assert.deepEqual(saved.trades.map(t => t.action), ['buy', 'sell', 'buy'])
    assert.equal(new Set(saved.trades.map(t => t.utc)).size, 1)
    await page.reload()
    await boot()
    await page.click('[data-title=continue]')
    await shop()
    await page.click('#equipped-tab')
    await page.waitForSelector('#equipped-panel [data-item=trim]')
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
