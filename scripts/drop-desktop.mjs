import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { passageBrowser, openGame } from './passage-browser.mjs'
import { atField, record } from './drop-fixture.mjs'
import { crane } from './crane-fixture.mjs'

// Smoke test the actual shipping bundles, with no simulation or renderer hooks.
const served = process.argv.includes('--served')
const { browser } = await passageBrowser()
const server =
  served && (await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' }))
const url = server ? server.resolvedUrls.local[0] : pathToFileURL(resolve('dist/Aurelia.html')).href
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
await page.route(/^https?:/, (route) => {
  if (served && route.request().url().startsWith(url)) return route.continue()
  errors.push(route.request().url())
  return route.abort()
})
const press = (key) => page.keyboard.press(key)
const wait = (sel) => page.waitForSelector(sel, { timeout: 16000 })
async function fly() {
  const r = atField({ phase: 8, utcMs: Date.UTC(1936, 5, 1, 13, 35) })
  await page.click('[data-title=load]')
  await page.setInputFiles('#trip-import', {
    name: 'ready.json',
    mimeType: 'application/json',
    buffer: Buffer.from(record(r)),
  })
  await wait('#route-card')
  await press('e')
  await page.waitForTimeout(180)
  if (await page.evaluate(() => !!document.pointerLockElement)) await press('Tab')
  await page.click('#location')
  await page.locator('#list button').getByText('Freight hatch', { exact: true }).click()
  await page.waitForTimeout(230)
  await press('e')
  await wait('#loading-desk[open]')
  const h = crane(page)
  await h.raise()
  await h.travel('S04')
  await h.operate()
  await wait('[data-load=operate].release:enabled')
  await h.operate()
  await wait('[data-load=skip]')
  await wait('#drop-board[data-state=won]')
  const result = await page.locator('#drop-board').innerText()
  assert.match(result, /Case 1 delivered/i)
  assert.match(result, /\+180 ℳ/)
  await wait('#loading-desk[open] [data-load=bridge]')
  await press('Escape')
  await page.waitForSelector('#loading-desk', { state: 'hidden' })
  await press('1')
  await wait('#watch-loads')
  await press('4')
  await wait('#watch-loads[aria-pressed=true]')
  await press('3')
  await wait('nav button[data-mode=interior][aria-pressed=true]')
  await page.waitForSelector('#watch-loads', { state: 'hidden', timeout: 2000 })
  assert.deepEqual(errors, [])
  console.log(served ? 'Served' : 'Offline', '· parachute flight, award, follow and return OK')
}
try {
  await openGame(page, url, false)
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
  if (process.argv.includes('--practice-files')) {
    const { playFiles } = await import('./airmail-files.mjs')
    await playFiles(page)
  } else await fly()
  assert.deepEqual(errors, [])
} catch (e) {
  console.error(
    errors,
    await page
      .locator('body')
      .innerText()
      .then((s) => s.slice(-730)),
  )
  throw e
} finally {
  await browser.close()
  if (server) await server.close()
}
