import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { existsSync } from 'node:fs'

const browser = await chromium.launch({
  channel: existsSync(chromium.executablePath()) ? 'chromium' : 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const errors = []
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200))
  })
  const url = process.argv[2] || pathToFileURL('dist/Aurelia.html').href
  if (url.startsWith('file:')) await page.context().setOffline(true)
  await page.goto(url)
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 }).catch((e) => {
    throw new Error(errors.join('\n') || e.message)
  })
  const location = page.locator('#location span')
  const locked = () =>
    page.waitForFunction(() => document.pointerLockElement === document.querySelector('#view'))
  const freeCursor = async () => {
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.pointerLockElement)
  }
  const go = async (name) => {
    await freeCursor()
    await page.click('#location')
    await page.locator('#list button').filter({ hasText: name }).click()
    await page.waitForFunction(
      (name) => document.querySelector('#location span').textContent === name,
      name,
    )
  }
  await page.mouse.move(710, 405)
  await page.mouse.down()
  await page.mouse.move(558, 370, { steps: 10 })
  await page.mouse.up()
  await page.mouse.wheel(0, -340)
  await page.click('#reset')
  await page.click('button[data-mode=cutaway]')
  await page.locator('.pin').filter({ hasText: 'Cargo hold' }).click()
  assert.equal(await location.textContent(), 'Cargo hold')
  await locked()
  await page.keyboard.press('1')
  await page.waitForFunction(() => !document.pointerLockElement)
  await page.keyboard.press('3')
  await locked()
  assert.equal(await location.textContent(), 'Cargo hold')
  await go('Cabins')
  await locked()
  // The cabin aisle is static. Its central pixels should only change when looking.
  const view = () => page.screenshot({ clip: { x: 460, y: 300, width: 360, height: 200 } })
  const before = await view()
  await page.mouse.move(690, 480, { steps: 4 })
  const after = await view()
  assert.ok(!before.equals(after), 'Moving the mouse should turn the camera without a button down')
  await freeCursor()
  await page.mouse.move(320, 260)
  assert.ok(after.equals(await view()), 'Moving the released cursor should leave the camera still')
  await page.mouse.click(320, 260)
  await locked()
  await go('Cabins')
  await page.keyboard.down('Shift')
  await page.keyboard.down('s')
  await page.waitForFunction(
    () => document.querySelector('#location span').textContent === 'Forward service',
  )
  await page.waitForSelector('#ladder', { state: 'visible' })
  await page.keyboard.up('s')
  await page.keyboard.up('Shift')
  await page.keyboard.press('e')
  await page.waitForFunction(() => document.querySelector('#location span').textContent === 'Pilots’ cabin')
  await freeCursor()
  await page.click('#ladder')
  await page.waitForFunction(
    () => document.querySelector('#location span').textContent === 'Forward service',
  )
  await go('Pilots’ cabin')
  assert.ok(await page.locator('#ladder').isHidden())
  await page.keyboard.press('1')
  await page.keyboard.press('3')
  assert.equal(await location.textContent(), 'Pilots’ cabin')
  await page.keyboard.press('r')
  await page.waitForFunction(() => document.querySelector('#location span').textContent === 'Promenade')
  for (const name of ['Lounge', 'Seating bay', 'Dining room', 'Aft gallery', 'Cargo hold']) await go(name)
  await freeCursor()
  await page.click('#help')
  assert.ok(await page.locator('dialog').isVisible())
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.click('button[data-mode=exterior]')
  const box = await page.locator('nav').boundingBox()
  assert.ok(box.x >= 0 && box.x + box.width <= 390)
  assert.deepEqual(errors, [])
  console.log(
    'Browser passed: orbit, zoom, reset, cutaway jump, mouse look, cursor release and recapture, retained location, walking into service, ladder down and up, pilots’ cabin, room menu, help, narrow layout.',
  )
} finally {
  await browser.close()
}
