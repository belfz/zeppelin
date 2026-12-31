// Short turn from a shipped save using only the controls on screen.
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { passageBrowser, openGame } from './passage-browser.mjs'

const { browser } = await passageBrowser()
try {
  const page = await browser.newPage({ viewport: { width: 1512, height: 900 }, offline: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push(req.url())
  })
  await openGame(page, pathToFileURL('dist/Aurelia.html').href)
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
  await page.click('[data-title=load]')
  await page.setInputFiles('#trip-import', 'docs/passage/bends/timing.json')
  await page.waitForSelector('#quadrant')
  await page.keyboard.press('t')
  await page.waitForSelector('#chart-watch:has-text("Felsbogen · ~")')
  const distance = () => page.locator('#chart-fix strong').first().textContent().then(parseFloat)
  const before = await distance()
  console.log(await page.locator('#chart-watch b').textContent(), before)
  await page.waitForSelector('.chart-line:has-text("Ried")', { timeout: 45000 })
  const after = await distance()
  assert.ok(after < before - 4)
  console.log(await page.locator('#chart-watch b').textContent(), after)
  await page.keyboard.press('c')
  if (await page.isVisible('#chart-fix')) await page.keyboard.press('t')
  await page.waitForSelector('#quadrant')
  await page.waitForTimeout(3400)
  await page.keyboard.press('t')
  await page.waitForSelector('.chart-line:has-text("Ried")')
  const heading = parseFloat(await page.locator('#chart-fix strong').nth(2).textContent())
  assert.ok(heading > 178 && heading < 210)
  console.log('Turning for Ried at', heading, 'degrees')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
