import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { passageBrowser, openGame } from './passage-browser.mjs'

// Run once against the base build with --before to record the comparison.
const before = process.argv.includes('--before')
const url =
  process.argv.find((arg) => arg.startsWith('http')) ?? pathToFileURL('dist/Aurelia.html').href
const out = 'artifacts/lounge/camera-row/' + (before ? 'before' : 'after')
mkdirSync(out, { recursive: true })
const { browser } = await passageBrowser()
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  offline: url.startsWith('file:'),
})
const errors = []
page.on('pageerror', (err) => errors.push(err.message))
const key = (k) => page.keyboard.press(k)
const locked = (yes) => page.waitForFunction((yes) => !!document.pointerLockElement === yes, yes)
async function check(mode, count, label) {
  await page.waitForSelector('nav [aria-pressed=true][data-mode=' + mode + ']')
  await page.waitForFunction((n) => document.querySelectorAll('#tips span').length === n, count)
  const { row, prompt, width } = await page.evaluate(() => {
    const rect = (node) => {
      const r = node.getBoundingClientRect()
      const style = getComputedStyle(node)
      return {
        x: r.x + parseFloat(style.paddingLeft),
        right: r.right - parseFloat(style.paddingRight),
        y: r.y,
        bottom: r.bottom,
        height: r.height,
      }
    }
    return {
      row: [...document.querySelectorAll('nav button, #tips span')].map(rect),
      prompt: rect(document.querySelector('#ladder')),
      width: innerWidth,
    }
  })
  if (!before) {
    const centres = row.map((r) => r.y + r.height / 2)
    assert.ok(Math.max(...centres) - Math.min(...centres) <= 1, 'All labels share one row')
    assert.ok(Math.abs((row[0].x + row.at(-1).right - width) / 2) <= 3, 'Centred')
    assert.ok(row[0].x > 0 && row.slice(0, 3).every((r) => r.height >= 32))
    if (prompt.height) {
      assert.ok(prompt.bottom + 5 < row[0].y)
      assert.ok(Math.abs((prompt.x + prompt.right - width) / 2) <= 1, 'Prompt centred')
    }
  }
  if (label) {
    if (!(await page.evaluate(() => !!document.pointerLockElement))) await page.mouse.move(350, 280)
    await page.waitForTimeout(430)
    await page.screenshot({ path: out + '/' + label + '.jpg', quality: 94 })
  }
}
try {
  await openGame(page, url)
  await page.click('[data-title=sandbox]', { timeout: 45000 })
  for (const full of [false, true]) {
    if (full) {
      await key('f')
      await page.waitForFunction(() => !!document.fullscreenElement)
    }
    await key('1')
    await check('exterior', 2, !full && 'exterior')
    await page.click('nav [data-mode=cutaway]')
    await check('cutaway', 2, full && 'cutaway')
    await key('3')
    await locked(true)
    await page.waitForSelector('#ladder')
    if (!before) assert.equal(await page.locator('nav :focus-visible').count(), 0)
    await check('interior', 0, full && 'scout')
    await key('Escape')
    await locked(false)
    await check('interior', 1, !full && 'cursor')
    if (full) assert.ok(await page.evaluate(() => !!document.fullscreenElement))
    await page.click('nav [data-mode=exterior]')
    await key('2')
    await check('cutaway', 2)
    await page.click('nav [data-mode=interior]')
    await locked(true)
    await key('1')
    await locked(false)
  }
  await page.reload()
  await page.click('[data-title=load]', { timeout: 45000 })
  await page.setInputFiles('#trip-import', 'docs/passage/bookmarks/01-departure.json')
  await page.waitForSelector('body.at-wheel #quadrant')
  assert.ok(await page.isHidden('footer'))
  await key('e')
  await locked(true)
  await check('interior', 2, 'bridge')
  await key('Tab')
  await check('interior', 1)
  await page.click('#location')
  await page.getByRole('button', { name: 'Airport apron', exact: true }).click()
  await locked(true)
  await page.waitForSelector('nav button:has-text("On foot")')
  await check('interior', 2, 'apron')
  await key('Tab')
  await page.keyboard.press('Tab')
  await page.focus('nav [data-mode=cutaway]')
  assert.ok(await page.locator('nav :focus-visible').count())
  await key('Enter')
  await check('cutaway', 2)
  assert.deepEqual(errors, [])
  console.log(
    out,
    '· windowed and fullscreen, click and keyboard, all hint counts, prompt, helm and apron',
  )
} finally {
  await browser.close()
}
