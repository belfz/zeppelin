import { chromium } from 'playwright'
import { existsSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const out = 'artifacts/lounge/raid'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({
  channel: existsSync(chromium.executablePath()) ? 'chromium' : 'chrome',
})
try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      hasTouch: touch,
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(-300))
    })
    await page.context().setOffline(true)
    await page.addInitScript(() => {
      window.alarms = new Set()
      window.shots = 0
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.buffer.sampleRate === 24000) {
          if (this.loop && this.buffer.duration === 5) {
            window.alarms.add(this)
            this.addEventListener('ended', () => window.alarms.delete(this))
          }
          if (this.buffer.duration === 0.24 && this.playbackRate.value > 0.88) window.shots++
        }
        return start.apply(this, args)
      }
    })
    await page.goto(pathToFileURL('dist/Aurelia.html').href)
    const button = (k) => '[data-flight="' + k + '"]'
    const click = (sel) => (touch ? page.tap(sel) : page.click(sel))
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
    await click('[data-mode=interior]')
    if (!touch) await page.keyboard.press('Escape')
    await click('#help')
    await click('#attack')
    await page.waitForFunction(() => window.alarms.size === 1)
    await page.waitForSelector('#integrity')
    assert.equal(await page.locator('#integrity meter').getAttribute('max'), '100')
    if (touch) {
      await page.screenshot({ path: out + '/touch-aboard.jpg' })
      await click('#ladder')
    } else await page.keyboard.press('e')
    await page.waitForSelector('.flight-bands')
    assert.ok(await page.isHidden('#guns'))
    await page.waitForSelector('#fire', { timeout: 30000 })
    assert.ok(await page.isHidden(button('course')))
    await click(button('pause'))
    assert.ok(await page.isHidden(button('raid')))
    const health = () => page.locator('#integrity meter').evaluate((el) => el.value)
    const paused = await health()
    assert.ok(paused < 100)
    await page.waitForTimeout(600)
    assert.equal(await health(), paused)
    await click(button('resume'))
    await page.waitForSelector('#fire')
    if (touch) {
      const cdp = await page.context().newCDPSession(page)
      const points = []
      for (const id of ['#joystick', '#fire']) {
        const { x, y, width, height } = await page.locator(id).boundingBox()
        points.push({
          x: x + width * (id === '#joystick' ? 0.8 : 0.5),
          y: y + height * 0.5,
          id: points.length,
        })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points })
      }
      await page.waitForSelector('#fire.held')
      await page.waitForTimeout(680)
      await page.screenshot({ path: out + '/touch-flight.jpg', quality: 90 })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await page.waitForSelector('#fire.held', { state: 'hidden' })
    } else {
      await page.keyboard.down('d')
      await page.keyboard.down('Space')
      await page.waitForSelector('#fire.held')
      await page.waitForTimeout(650)
      await page.keyboard.up('Space')
      await page.keyboard.up('d')
    }
    assert.ok(await page.evaluate(() => window.shots >= 4))
    await click(button('pause'))
    await click(button('end'))
    await page.waitForFunction(() => !window.alarms.size)
    assert.ok(await page.isHidden('#integrity'))
    if (touch) {
      await click('#ladder')
      await page.waitForSelector(button('course'), { timeout: 30000 })
      await click(button('course'))
      await click(button('pause'))
      assert.ok(await page.isHidden(button('raid')))
      await click(button('resume'))
      await click(button('course'))
      await click(button('pause'))
      await click(button('raid'))
      await page.waitForSelector('#fire')
      await page.waitForFunction(() => window.alarms.size === 1)
    }
    assert.deepEqual(errors, [])
    console.log(touch ? 'Touch' : 'Desktop', 'offline steering, guns, siren, health, pause, abort passed')
    await page.close()
  }
} finally {
  await browser.close()
}
