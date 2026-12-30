import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
const out = 'artifacts/lounge/passage/'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({
  channel: existsSync(chromium.executablePath()) ? 'chromium' : 'chrome',
})
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      hasTouch: mobile,
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text().slice(-800))
    })
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url())
    })
    await page.addInitScript(() => {
      window.beds = []
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.loop) beds.push(this)
        return start.apply(this, args)
      }
    })
    await page.context().setOffline(true)
    await page.goto(pathToFileURL('dist/Aurelia.html').href)
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
    const use = (sel) => (mobile ? page.tap(sel, { timeout: 5000 }) : page.click(sel, { timeout: 5000 }))
    const shot = (name) =>
      page.screenshot({ path: out + (mobile ? 'touch-' : 'desktop-') + name + '.jpg', quality: 90 })
    const read = (field) => page.locator('[data-value=' + field + ']').textContent()
    await use('#sail')
    await page.selectOption('#practice-wind', 'crosswind')
    if (mobile) await use('[data-action=valdora]')
    await shot('menu')
    await use('[data-action=start]')
    await page.waitForFunction(() => window.beds.length === 2, null, { timeout: 5500 })
    const press = (key) => page.keyboard.press(key)
    const frozen = async () => {
      await page.waitForSelector('#logbook[open]', { timeout: 3000 })
      assert.equal(await page.textContent('#logbook h2'), 'Passage paused')
      const start = await page.textContent('#route-card')
      await page.waitForTimeout(390)
      assert.equal(await page.textContent('#route-card'), start)
    }
    if (!mobile) {
      await page.keyboard.down('Escape')
      await page.keyboard.down('Escape')
      await page.keyboard.up('Escape')
      await frozen()
      await press('Escape')
      assert.equal(await page.locator('#logbook').count(), 0)
      await press('t')
      await press('Escape')
      assert.equal(await page.locator('#logbook').count(), 0)
      await use('#location')
      await press('Escape')
      assert.ok(await page.locator('#list').isHidden())
      assert.equal(await page.locator('#logbook').count(), 0)
    }
    const rev = () => page.evaluate(() => beds[0].playbackRate.value)
    const rpm = await rev()
    const before = await read('heading')
    async function checkCruise() {
      const agl = Number(await read('agl'))
      assert.ok(agl > 0 && agl < 2050)
      assert.equal(await read('altitude'), '2050')
      assert.equal(await read('holdAltitude'), 'Hold 2050 m ASL')
      assert.equal(await read('climb'), '0.0 m/s')
    }
    await checkCruise()
    await shot('helm')
    assert.equal(before, mobile ? '270.0°' : '090.0°')
    const change = () => use('[data-order=camera]')
    await change()
    await page.waitForSelector('nav [data-mode=exterior][aria-pressed=true]', { state: 'attached' })
    await checkCruise()
    await shot('outside')
    assert.ok(await page.locator('#quadrant').isVisible())
    assert.ok(await page.locator('#joystick').isHidden())
    if (!mobile) {
      await page.mouse.move(530, 360)
      await page.mouse.down()
      await page.mouse.move(700, 400, { steps: 9 })
      await page.mouse.up()
      await press('Escape')
      await frozen()
      await press('Escape')
    }
    if (mobile) {
      const touch = await page.context().newCDPSession(page)
      const point = async (key) => {
        const { x, y, width, height } = await page.locator('[data-axis=' + key + ']').boundingBox()
        return { x: x + width / 2, y: y + height / 2 }
      }
      const touchPoints = await Promise.all(['port', 'rise', 'astern'].map(point))
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints })
      await page.waitForTimeout(900)
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    } else {
      for (const key of ['a', 's', 'ArrowUp']) await page.keyboard.down(key)
      await page.waitForTimeout(900)
      await page.evaluate(() => window.dispatchEvent(new Event('blur')))
      for (const key of ['a', 's', 'ArrowUp']) await page.keyboard.up(key)
    }
    await page.waitForTimeout(660)
    assert.ok(parseFloat(await read('heading')) < parseFloat(before))
    assert.ok(Number(await read('altitude')) > 2050)
    assert.equal(await read('holdAltitude'), 'Hold ASL')
    assert.ok(Number(await read('airspeed')) < 108)
    assert.ok((await rev()) < rpm)
    await use('[data-order=cruise]')
    await use('[data-order=plot]')
    await use('[data-order=altitude]')
    const velocity = await read('order')
    await page.waitForTimeout(300)
    assert.equal(await read('order'), velocity)
    if (mobile) await change()
    else {
      // The throttle release can arrive after a camera switch.
      await page.keyboard.down('s')
      await press('3')
      await page.waitForTimeout(50)
      const afterSwitch = await read('order')
      await page.waitForTimeout(300)
      assert.equal(await read('order'), afterSwitch)
      await page.keyboard.up('s')
    }
    assert.ok(await page.locator('#quadrant').isVisible())
    assert.ok(await page.locator('#location').isVisible())
    assert.equal(await page.textContent('#location span'), 'Pilots’ cabin')
    if (!mobile) {
      for (const key of ['1', '2', '3', '1', '3']) {
        await press(key)
        assert.ok(await page.locator('#quadrant').isVisible())
      }
    }
    await use('#sound')
    await use('#route-card')
    await shot('fix')
    await use('[data-action=close]')
    await use('[data-order=leave]')
    if (!mobile) {
      const locked = () =>
        page.waitForFunction(() => !!document.pointerLockElement, null, { timeout: 3500 })
      const free = () =>
        page.waitForFunction(() => !document.pointerLockElement, null, { timeout: 3500 })
      await locked()
      await press('Escape')
      await frozen()
      await free()
      await use('[data-action=close]')
      await locked()
      await press('Tab')
      await free()
      assert.equal(await page.locator('#logbook').count(), 0)
      await page.mouse.click(590, 370)
      await locked()
      // Some platforms deliver only the loss of lock, with no Escape key event.
      await page.evaluate(() => document.exitPointerLock())
      await frozen()
      await press('p')
      await press('Tab')
      await free()
    }
    await use('#location')
    const lounge = page.locator('#list button').getByText('Lounge', { exact: true })
    if (mobile) await lounge.tap()
    else await lounge.click()
    if (!mobile) await page.keyboard.press('Tab')
    await shot('lounge')
    await use('#to-helm')
    assert.equal(await page.locator('#location span').textContent(), 'Pilots’ cabin')
    if (mobile) {
      await page.setViewportSize({ width: 844, height: 390 })
      await shot('landscape')
    }
    await use('#halt')
    await use('[data-action=viewer]')
    await use('[data-title=sandbox]')
    await use('#clock-toggle')
    assert.ok(await page.locator('#voyage').isVisible())
    assert.deepEqual(errors, [])
    console.log(
      mobile ? 'Touch' : 'Keyboard',
      '· no network, signed controls, active engine loop, mute, chart, lounge and helm return.',
    )
    await page.close()
  }
} finally {
  await browser.close()
}
