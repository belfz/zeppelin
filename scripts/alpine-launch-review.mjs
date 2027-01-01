// Test the exported fixes in the standalone viewer with networking
// disabled and no scriptable game interface. Only E and a mouse orbit.
import assert from 'node:assert/strict'
import { mkdirSync, readdirSync } from 'node:fs'
import { basename, dirname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { passageBrowser, recordCamera } from './passage-browser.mjs'

const input = process.argv[2] || 'docs/passage/scenery/alps/launches'
const single = input.endsWith('.json')
const source = single ? dirname(input) : input
const file = pathToFileURL(process.argv[3] || 'dist/Aurelia.html')
const { browser, name } = await passageBrowser()
const dir = 'artifacts/lounge/launches/' + name
mkdirSync(dir, { recursive: true })

async function fly(save) {
  const page = await browser.newPage({ offline: true, viewport: { width: 1600, height: 950 } })
  const errors = []
  page.setDefaultTimeout(22000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push(req.url())
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error' || /GL_INVALID|WebGL: INVALID/.test(msg.text()))
      errors.push(msg.text().slice(-800))
  })
  const shot = (label) =>
    page.screenshot({ path: dir + '/' + save.slice(0, -5) + '-' + label + '.jpg', quality: 94 })
  try {
    await page.addInitScript(recordCamera)
    await page.goto(file.href, { timeout: 60000 })
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
    await page.click('[data-title=load]')
    await page.setInputFiles('#trip-import', source + '/' + save)
    await page.waitForSelector('#ladder:has-text("Launch the Lark")')
    await page.keyboard.press('e')
    await page.waitForSelector('body.flying #sortie [data-instrument=horizon]')
    await page.waitForTimeout(780)
    await shot('chase')
    const stamp = await page.evaluate(() => pose.angles)
    await page.mouse.move(840, 450)
    await page.mouse.down()
    await page.mouse.move(1200, 265, { steps: 10 })
    await page.mouse.up()
    await page.waitForSelector('#sortie .flight-camera:not([hidden]):has-text("Chase")')
    await shot('turn')
    assert.notDeepEqual(await page.evaluate(() => pose.angles), stamp)
    await page.keyboard.press('v')
    await page.waitForSelector('#sortie .flight-camera:has-text("Chase")', { state: 'hidden' })
    if (single) {
      await page.waitForTimeout(10200)
      await page.waitForSelector('body.flying #sortie [data-instrument=horizon]')
      await shot('village')
    }
    assert.deepEqual(errors, [])
    console.log(save, 'offline launch, release, orbit and return to chase verified')
  } catch (error) {
    console.log(save, errors, (await page.locator('body').innerText()).slice(-400))
    await shot('error')
    throw error
  } finally {
    await page.close()
  }
}
try {
  if (single) await fly(basename(input))
  else {
    const saves = readdirSync(source)
      .filter((name) => name.endsWith('.json'))
      .sort()
    assert.equal(saves.length, 4)
    for (const name of saves) await fly(name)
  }
} finally {
  await browser.close()
}
