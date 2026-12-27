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
  // Tap the real output in the test page only. A working speaker icon alone cannot
  // tell us whether the portable build contains decodable audio.
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect
    const start = AudioBufferSourceNode.prototype.start
    window.loops = 0
    window.creaks = 0
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) window.loops++
      else window.creaks++
      return start.apply(this, args)
    }
    AudioNode.prototype.connect = function (target, ...args) {
      if (target instanceof AudioDestinationNode) {
        const meter = this.context.createAnalyser()
        connect.call(this, meter)
        const samples = new Float32Array(meter.fftSize)
        window.soundState = () => {
          if (meter.context.state !== 'running') return meter.context.state
          meter.getFloatTimeDomainData(samples)
          return samples.some((v) => Math.abs(v) > 0.001) ? 'playing' : 'quiet'
        }
      }
      return connect.call(this, target, ...args)
    }
  })
  const soundState = (state) => page.waitForFunction((s) => window.soundState?.() === s, state)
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
  await page.keyboard.press('t')
  await page.waitForFunction(() => document.querySelector('#sun-alt').textContent.endsWith('°'))
  assert.match(await page.textContent('#moon-phase'), /^87\.\d% · Waxing$/)
  await page.click('#pause')
  await page.fill('#instant', '1936-02-29T23:59:58')
  await page.click('#scenario summary')
  await page.fill('[name=longitude]', '-179')
  await page.fill('[name=heading]', '270')
  await page.fill('[name=pitch]', '4')
  await page.fill('[name=roll]', '-12')
  await page.click('#scenario button')
  assert.equal(await page.textContent('#utc'), '1936-02-29 23:59:58 UTC')
  await page.keyboard.press('Escape')
  await page.keyboard.press('2')
  await page.click('#clock-toggle')
  assert.equal(await page.inputValue('[name=longitude]'), '-179')
  assert.equal(await page.inputValue('[name=heading]'), '270')
  assert.equal(await page.inputValue('[name=pitch]'), '4')
  assert.equal(await page.inputValue('[name=roll]'), '-12')
  assert.equal(await page.textContent('#utc'), '1936-02-29 23:59:58 UTC')
  await page.selectOption('#rate', '60')
  await page.click('#pause')
  await page.waitForFunction(() => document.querySelector('#utc').dateTime.startsWith('1936-03-01'))
  await page.click('#departure')
  assert.equal(await page.inputValue('#rate'), '1')
  assert.equal(await page.inputValue('[name=heading]'), '240')
  await page.keyboard.press('Escape')
  await page.keyboard.press('1')
  await page.mouse.move(710, 405)
  await page.mouse.down()
  await page.mouse.move(558, 370, { steps: 10 })
  await page.mouse.up()
  await page.mouse.wheel(0, -340)
  await page.click('#reset')
  await page.click('button[data-mode=cutaway]')
  assert.equal(await page.evaluate(() => window.loops), 0)
  await page.locator('.pin').filter({ hasText: 'Cargo hold' }).click()
  assert.equal(await location.textContent(), 'Cargo hold')
  await locked()
  await soundState('playing')
  await page.keyboard.press('m')
  await soundState('suspended')
  await page.keyboard.press('m')
  await soundState('playing')
  await page.keyboard.press('1')
  await page.waitForFunction(() => !document.pointerLockElement)
  await soundState('suspended')
  await page.keyboard.press('3')
  await locked()
  await soundState('playing')
  assert.equal(await location.textContent(), 'Cargo hold')
  await go('Cabins')
  await locked()
  await page.keyboard.press('l')
  await page.selectOption('#circuit', 'sconces')
  await page.locator('#level').press('Home')
  await page.click('#lamp-switch')
  await page.click('#supply')
  await page.click('#save-lights')
  await page.click('#supply')
  await page.click('#lamp-switch')
  await page.click('#restore-lights')
  assert.equal(await page.textContent('#supply'), 'Off')
  await page.keyboard.press('Escape')
  await page.click('#view')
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
  await go('Lounge')
  await go('Seating bay')
  await locked()
  await page.keyboard.press('l')
  await page.waitForFunction(() => !document.pointerLockElement)
  await page.waitForSelector('#lighting')
  // Sample below the panel, away from the sky, propellers and HUD.
  const bay = () => page.evaluate(async () => {
    // The bridge and lounge probes are staggered by 120 ms. Compare settled images.
    await new Promise(resolve => setTimeout(resolve, 290))
    await new Promise(requestAnimationFrame)
    const canvas = document.createElement('canvas')
    canvas.width = 86
    canvas.height = 22
    const ctx = canvas.getContext('2d')
    ctx.drawImage(document.querySelector('#view'), 210, 380, 860, 220, 0, 0, 86, 22)
    return Array.from(ctx.getImageData(0, 0, 86, 22).data)
  })
  // Recapturing the room can round a reflected colour by one 8-bit level.
  const difference = (a, b) => a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length
  assert.ok(await page.isChecked('#follow-sky'))
  // Restore survived the ladder, helm jump, exterior and return to the lounge.
  assert.equal(await page.textContent('#supply'), 'Off')
  assert.equal(await page.textContent('#lamp-switch'), 'Off')
  await page.click('#supply')
  assert.equal(await page.inputValue('#level'), '10')
  await page.locator('#level').press('End')
  await page.click('#lamp-switch')
  await page.selectOption('#circuit', 'emergency')
  assert.ok(await page.locator('#dimmer').isHidden())
  await page.selectOption('#circuit', 'sconces')
  await page.click('#study')
  const original = await bay()
  await page.click('#stern')
  assert.ok(!(await page.isChecked('#follow-sky')))
  const reversed = await bay()
  assert.ok(difference(original, reversed) > 2, 'Moving the sun must change the window shadows')
  await page.locator('#daylight').press('Home')
  const lamplight = await bay()
  assert.ok(difference(reversed, lamplight) > 2, 'Daylight should reach the seating bay')
  assert.equal(await page.locator('#lamps').inputValue(), '75')
  await page.locator('#lamps').press('Home')
  assert.ok(difference(lamplight, await bay()) > 2, 'Lamp output should change independently')
  await page.click('#light-reset')
  assert.ok(await page.isChecked('#follow-sky'))
  assert.ok(difference(original, await bay()) < 0.1, 'Reset should restore the initial lighting')
  await page.click('#live')
  assert.equal(await page.textContent('#supply'), 'On')
  await page.keyboard.press('Escape')
  assert.ok(await page.locator('#lighting').isHidden())
  for (const name of ['Dining room', 'Aft gallery', 'Cargo hold']) await go(name)
  await freeCursor()
  assert.equal(await page.evaluate(() => window.loops), 2)
  assert.ok(await page.evaluate(() => window.creaks > 0))
  await page.click('#sound')
  await soundState('suspended')
  await page.click('#help')
  assert.ok(await page.locator('dialog').isVisible())
  const clock = page.locator('#voyage-time')
  await page.waitForFunction(() => document.querySelector('#voyage-time').dateTime)
  const initialTime = await clock.getAttribute('datetime')
  assert.match(await clock.textContent(), /^1936-06-01 \d\d:\d\d:\d\d UTC$/)
  await page.waitForFunction(
    (start) => Date.parse(document.querySelector('#voyage-time').dateTime) > Date.parse(start),
    initialTime,
  )
  await page.locator('#volume').press('ArrowRight')
  await page.locator('#volume').press('End')
  await soundState('playing')
  assert.equal(await page.locator('#volume-control output').textContent(), '100%')
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.click('#light-toggle')
  const panel = await page.locator('#lighting').boundingBox()
  assert.ok(panel.x >= 0 && panel.x + panel.width <= 390)
  await page.click('button[data-mode=cutaway]')
  assert.ok(await page.locator('#lighting').isHidden())
  await soundState('suspended')
  await page.click('button[data-mode=exterior]')
  const box = await page.locator('nav').boundingBox()
  assert.ok(box.x >= 0 && box.x + box.width <= 390)
  // Open the panel immediately, even before an asynchronous pointer lock completes.
  await page.keyboard.press('3')
  await page.keyboard.press('l')
  await page.selectOption('#circuit', 'sconces')
  await page.click('#lamp-switch')
  assert.equal(await page.textContent('#lamp-status'), 'Lamp off')
  assert.deepEqual(errors, [])
  console.log('Audio passed: real output, two loops, frame cues, keyboard and button mute, volume, camera fades.')
  console.log(
    'Browser passed: orbit, zoom, reset, cutaway jump, mouse look, cursor release and recapture, retained location, walking into service, ladder down and up, pilots’ cabin, room menu, circuits, saved dimmers, deck lighting, help, narrow layout.',
  )
} finally {
  await browser.close()
}
