import { checkHeldOrder, openGame, recordCamera } from './passage-browser.mjs'
import { checkWalkReturn } from './walk-return.mjs'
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
    window.clicks = 0
    window.relays = []
    window.footfalls = []
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) window.loops++
      else if (args[2] === 0.4) window.footfalls.push(args[1])
      else if (this.buffer?.duration < 0.1) window.clicks++
      else if (this.buffer?.duration < 1) window.relays.push(this.buffer.duration)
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
  await page.addInitScript(recordCamera)
  await page.goto(url)
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 }).catch((e) => {
    throw new Error(errors.join('\n') || e.message)
  })
  await page.click('[data-title=sandbox]')
  const tips = (viewer) => viewer.locator('#tips span').allTextContents()
  const location = page.locator('#location span')
  assert.deepEqual(await tips(page), ['Drag to orbit', 'Scroll to zoom'])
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
    await page.waitForFunction((name) => document.querySelector('#location span').textContent === name, name)
  }
  assert.equal(
    await page.locator('footer').evaluate((el) => getComputedStyle(el, '::before').backgroundImage),
    'none',
  )
  await page.keyboard.press('t')
  await page.waitForSelector('#chronometer[open]')
  assert.ok(await page.isHidden('#voyage'))
  await page.keyboard.press('Escape')
  await page.click('#clock-toggle')
  await page.waitForFunction(() => document.querySelector('#sun-alt').textContent.endsWith('°'))
  assert.match(await page.textContent('#moon-phase'), /^87\.\d% · Waxing$/)
  await page.click('#pause')
  await page.click('#voyage [data-action=date-time]')
  for (let i = 0; i < 4; i++) await page.click('#chronometer [data-step=month][data-delta="-1"]')
  await page.click('#chronometer [data-day="29"]')
  await page.fill('#chronometer [name=hour]', '23')
  await page.fill('#chronometer [name=minute]', '59')
  await page.click('#chronometer [data-action=apply]')
  await page.click('#scenario summary')
  await page.fill('[name=longitude]', '-179')
  await page.fill('[name=heading]', '270')
  await page.fill('[name=pitch]', '4')
  await page.fill('[name=roll]', '-12')
  await page.click('#scenario button')
  assert.equal(await page.textContent('#utc'), '1936-02-29 23:59:00 UTC')
  await page.keyboard.press('Escape')
  await page.keyboard.press('2')
  await page.click('#clock-toggle')
  assert.equal(await page.inputValue('[name=longitude]'), '-179')
  assert.equal(await page.inputValue('[name=heading]'), '270')
  assert.equal(await page.inputValue('[name=pitch]'), '4')
  assert.equal(await page.inputValue('[name=roll]'), '-12')
  assert.equal(await page.textContent('#utc'), '1936-02-29 23:59:00 UTC')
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
  assert.deepEqual(await tips(page), ['Drag to orbit', 'Scroll to zoom'])
  assert.equal(await page.evaluate(() => window.loops), 0)
  await page.locator('.pin').filter({ hasText: 'Cargo hold' }).click()
  assert.equal(await location.textContent(), 'Cargo hold')
  await locked()
  await soundState('playing')
  // Keep the hold audible and the mouse captured in the clean view.
  await page.keyboard.press('F2')
  await page.waitForSelector('footer', { state: 'hidden' })
  await locked()
  await soundState('playing')
  // Sandbox has no route chart. M must leave both sound and the camera alone.
  await page.keyboard.press('m')
  await locked()
  assert.equal(await page.getAttribute('#sound', 'title'), 'Mute interior sound')
  await soundState('playing')
  await page.keyboard.press('F2')
  await page.waitForSelector('footer')
  await locked()
  await freeCursor()
  await page.click('#sound')
  await soundState('suspended')
  await page.keyboard.press('m')
  assert.equal(await page.getAttribute('#sound', 'title'), 'Unmute interior sound')
  await page.click('#sound')
  await soundState('playing')
  await page.keyboard.press('1')
  await page.waitForFunction(() => !document.pointerLockElement)
  await soundState('suspended')
  await page.keyboard.press('3')
  await locked()
  await soundState('playing')
  assert.equal(await location.textContent(), 'Cargo hold')
  await go('Scout bay')
  await locked()
  assert.equal(await location.textContent(), 'Scout bay')
  assert.deepEqual(await tips(page), [])
  const prompt = page.locator('#ladder')
  assert.deepEqual(await page.evaluate(() => window.footfalls), [], 'Station changes must be silent')
  // The boarding prompt is available only while grounded. Holding Space
  // through landing must not bounce or launch the scout.
  await prompt.waitFor()
  await page.keyboard.down('Space')
  await prompt.waitFor({ state: 'hidden', timeout: 1500 })
  await page.keyboard.press('e')
  await prompt.waitFor({ timeout: 2500 })
  await page.keyboard.down('Space')
  await page.waitForTimeout(120)
  assert.ok(await prompt.isVisible())
  const landings = await page.evaluate(() => window.footfalls)
  assert.equal(landings.length, 1)
  assert.ok(landings[0] >= 4.8 && landings[0] < 7.2, 'The scout bay has a metal deck')
  await page.keyboard.up('Space')
  await page.keyboard.press('Space')
  await prompt.waitFor({ state: 'hidden', timeout: 1500 })
  await page.keyboard.press('2')
  await page.waitForFunction(() => !document.pointerLockElement)
  await page.keyboard.press('Shift+Digit3')
  await locked()
  await prompt.waitFor()
  assert.equal(await location.textContent(), 'Scout bay')
  await go('Cargo hold')
  const expectAction = async (text) => {
    await prompt.waitFor({ state: 'visible', timeout: 5000 })
    await page.waitForFunction((t) => document.querySelector('#ladder span').textContent === t, text, {
      timeout: 5000,
    })
  }
  await expectAction('Turn off · Hold & gallery')
  await page.keyboard.down('e')
  await page.keyboard.down('e')
  await page.keyboard.up('e')
  await expectAction('Turn on · Hold & gallery')
  assert.equal(await page.evaluate(() => window.clicks), 1)
  // Two distinct relay recordings, one audible cue per transverse station.
  await page.waitForFunction(() => window.relays.length === 15)
  await page.keyboard.press('e')
  await expectAction('Turn off · Hold & gallery')
  await page.waitForFunction(() => window.relays.length === 30)
  const relays = await page.evaluate(() => window.relays)
  assert.ok(relays.slice(0, 15).every((duration) => duration < 0.6))
  assert.ok(relays.slice(15).every((duration) => duration > 0.6))
  await freeCursor()
  await page.click('#sound')
  await soundState('suspended')
  await page.keyboard.press('e')
  await expectAction('Turn on · Hold & gallery')
  await page.waitForTimeout(600)
  await page.keyboard.press('e')
  await expectAction('Turn off · Hold & gallery')
  await page.waitForTimeout(1000)
  assert.equal(await page.evaluate(() => window.clicks), 2)
  assert.equal(await page.evaluate(() => window.relays.length), 30)
  await page.click('#sound')
  await soundState('playing')
  await go('Lounge')
  await locked()
  await expectAction('Turn off · Lounge')
  await page.keyboard.press('e')
  await expectAction('Turn on · Lounge')
  await page.keyboard.press('t')
  await page.waitForSelector('#chronometer[open]')
  await page.keyboard.press('e')
  await page.keyboard.press('Escape')
  await locked()
  await expectAction('Turn on · Lounge')
  await go('Cabins')
  await locked()
  // The cabin aisle is static. Its central pixels should only change when looking.
  const view = async () => {
    // Let the renderer consume the last coalesced pointer event before capture.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    return page.screenshot({ clip: { x: 460, y: 300, width: 360, height: 200 } })
  }
  const before = await view()
  await page.mouse.move(690, 480, { steps: 4 })
  const after = await view()
  assert.ok(!before.equals(after), 'Moving the mouse should turn the camera without a button down')
  await freeCursor()
  assert.deepEqual(await tips(page), ['Click to look'])
  const released = await view()
  await page.mouse.move(320, 260)
  assert.ok(released.equals(await view()), 'Moving the released cursor should leave the camera still')
  await page.mouse.click(320, 260)
  await locked()
  assert.deepEqual(await tips(page), [])
  assert.ok(await page.locator('#tips').isHidden())
  await go('Cabins')
  await page.keyboard.down('Shift')
  await page.keyboard.down('s')
  await page.waitForFunction(() => document.querySelector('#location span').textContent === 'Forward service')
  await page.waitForSelector('#ladder', { state: 'visible' })
  await page.keyboard.up('s')
  await page.keyboard.up('Shift')
  await page.keyboard.press('e')
  await page.waitForFunction(() => document.querySelector('#location span').textContent === 'Pilots’ cabin')
  const steps = await page.evaluate(() => window.footfalls.slice(1))
  assert.ok(steps[0] < 2.4, 'The cabin aisle is carpeted')
  assert.ok(steps.slice(-6, -1).every((time) => time >= 4.8 && time < 7.2), 'Metal ladder')
  assert.ok(steps.at(-1) >= 2.4 && steps.at(-1) < 4.8, 'Timber floor in the control car')
  // Start on the actual landing. A valid standing point behind the ladder
  // would pass an isolated pose test but be impossible to reach on foot.
  await expectAction('Climb to forward service')
  await page.keyboard.down('ArrowRight')
  await expectAction('Turn off · Pilots’ cabin')
  await page.keyboard.up('ArrowRight')
  await page.keyboard.press('e')
  await expectAction('Turn on · Pilots’ cabin')
  assert.equal(await location.textContent(), 'Pilots’ cabin')
  await page.keyboard.press('e')
  await expectAction('Turn off · Pilots’ cabin')
  await page.keyboard.down('ArrowLeft')
  await expectAction('Climb to forward service')
  await page.keyboard.up('ArrowLeft')
  await freeCursor()
  await page.click('#ladder')
  await page.waitForFunction(() => document.querySelector('#location span').textContent === 'Forward service')
  await go('Pilots’ cabin')
  assert.ok(await page.locator('#ladder').isHidden())
  await page.keyboard.press('1')
  await page.keyboard.press('3')
  assert.equal(await location.textContent(), 'Pilots’ cabin')
  await go('Promenade')
  await page.keyboard.press('r')
  await page.waitForFunction(() => document.querySelector('#location span').textContent === 'Scout bay')
  // The same switch keeps its state after crossing the ship and using the ladder.
  await go('Lounge')
  await locked()
  await expectAction('Turn on · Lounge')
  await freeCursor()
  await prompt.click()
  await expectAction('Turn off · Lounge')
  await go('Cabin 01')
  await locked()
  await page.keyboard.press('1')
  await page.keyboard.press('2')
  await page.waitForFunction(() => !document.pointerLockElement)
  await page.keyboard.press('Shift+Digit3')
  await locked()
  assert.equal(await location.textContent(), 'Cabin 01')
  await go('Seating bay')
  await locked()
  assert.ok(await prompt.isHidden())
  for (const name of ['Dining room', 'Cabin 01', 'Saloon stairs', 'B Deck landing', 'Freight hatch', 'Aft gallery', 'Cargo hold']) await go(name)
  await freeCursor()
  assert.equal(await page.evaluate(() => window.loops), 2)
  assert.ok(await page.evaluate(() => window.creaks > 0))
  await page.click('#sound')
  await soundState('suspended')
  await page.click('#help')
  assert.ok(await page.locator('#guide').isVisible())
  await page.selectOption('#berth', 'moored')
  assert.equal(await page.textContent('#berth option:checked'), 'Docked preview')
  assert.match(await page.textContent('#guide'), /While docked, press O/)
  await page.locator('#hoist').press('Home')
  await page.selectOption('#berth', 'flight')
  assert.equal(await page.inputValue('#berth'), 'moored')
  await page.locator('#hoist').press('End')
  await page.selectOption('#berth', 'flight')
  assert.equal(await page.inputValue('#berth'), 'flight')
  for (const quality of ['economy', 'native', 'auto']) {
    await page.selectOption('#render-scale', quality)
    await page.evaluate(() => new Promise(requestAnimationFrame))
    assert.equal(await page.inputValue('#render-scale'), quality)
  }
  for (const mode of ['fixed', 'reduced', 'adaptive']) {
    await page.selectOption('#adaptation', mode)
    assert.equal(await page.inputValue('#adaptation'), mode)
  }
  await page.locator('#exposure').press('Home')
  assert.equal(await page.locator('#exposure-value').textContent(), '-0.5 EV')
  await page.locator('#exposure').press('End')
  assert.equal(await page.locator('#exposure-value').textContent(), '0.5 EV')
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
  assert.equal(await page.locator('#light-toggle, #lighting, #fixture').count(), 0)
  await page.click('button[data-mode=cutaway]')
  assert.ok(await prompt.isHidden())
  await soundState('suspended')
  await page.click('button[data-mode=exterior]')
  const box = await page.locator('nav').boundingBox()
  assert.ok(box.x >= 0 && box.x + box.width <= 390)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.click('#to-menu')
  await page.click('[data-title=sandbox]')
  await page.click('[data-mode=interior]')
  await locked()
  assert.equal(await location.textContent(), 'Scout bay')
  await freeCursor()
  await checkWalkReturn(page, false)
  await page.click('#to-menu')
  await page.click('[data-title=load]')
  await page.setInputFiles('#trip-import', 'docs/passage/bookmarks/02-silver-pass.json')
  await page.waitForSelector('#to-helm')
  await checkWalkReturn(page, true)
  await page.keyboard.press('h')
  await page.waitForSelector('#quadrant')
  const sound = await page.getAttribute('#sound', 'aria-label')
  await page.keyboard.down('m')
  await page.keyboard.down('m')
  await page.keyboard.up('m')
  await page.waitForSelector('#logbook[open] .live-chart')
  assert.equal(await page.getAttribute('#sound', 'aria-label'), sound)
  await page.keyboard.press('m')
  await page.waitForSelector('#logbook', { state: 'detached' })
  await page.keyboard.press('t')
  await page.waitForSelector('#chronometer[open]')
  assert.equal(await page.locator('#logbook[open]').count(), 0)
  await page.keyboard.press('Escape')
  await page.waitForSelector('body.at-wheel #quadrant')
  assert.equal(await page.getAttribute('#sound', 'aria-label'), sound)
  await page.keyboard.press('x')
  await page.waitForFunction(() => document.querySelector('[data-value=order]').textContent === '0.0 km/h')
  await checkHeldOrder(page, 'w', () => page.keyboard.press('1'))
  await checkHeldOrder(page, 's', () => page.click('[data-order=camera]'))
  assert.ok(await page.locator('#quadrant').isVisible())
  assert.equal(await location.textContent(), 'Pilots’ cabin')
  await page.close()
  // Touch uses the same contextual button without requiring a hardware keyboard.
  const touch = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  if (url.startsWith('file:')) {
    await touch.context().setOffline(true)
    // Older engines with gzip streams still need the atob path.
    await touch.addInitScript(() => { delete Uint8Array.fromBase64 })
  }
  await openGame(touch, url, true)
  await touch.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
  await touch.tap('[data-title=sandbox]')
  await touch.tap('[data-mode=interior]')
  assert.deepEqual(await tips(touch), ['Joystick to walk', 'Drag to look'])
  const cdp = await touch.context().newCDPSession(touch)
  const finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', {
    type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
  })
  const jumpButton = touch.getByRole('button', { name: 'Jump', exact: true })
  await jumpButton.waitFor()
  await touch.tap('#location')
  await jumpButton.waitFor({ state: 'hidden' })
  await touch.locator('#list button').filter({ hasText: 'Cabins' }).tap()
  await jumpButton.waitFor()
  const stick = await touch.locator('#joystick').boundingBox()
  const jump = await jumpButton.boundingBox()
  assert.ok(jump.width >= 44 && jump.x + jump.width <= 390 && jump.x > stick.x + stick.width)
  const thumb = { id: 1, x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 + 38 }
  const tap = { id: 2, x: jump.x + jump.width / 2, y: jump.y + jump.height / 2 }
  const fingers = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  await fingers('touchStart', thumb)
  await fingers('touchStart', thumb, tap)
  await touch.waitForSelector('#jump:disabled', { timeout: 1500 })
  await fingers('touchEnd', tap)
  await touch.waitForSelector('#jump:enabled', { timeout: 2000 })
  await touch.waitForFunction(() => document.querySelector('#location span').textContent === 'Forward service',
    null, { timeout: 5000 })
  await finger('touchEnd')
  for (const [name, title] of [
    ['Lounge', 'Lounge'],
    ['Galley', 'Galley'],
    ['Cargo hold', 'Hold & gallery'],
  ]) {
    await touch.tap('#location')
    await touch.locator('#list button').filter({ hasText: name }).tap()
    await touch.waitForSelector('#ladder', { state: 'visible', timeout: 5000 })
    await touch.tap('#ladder')
    await touch.waitForFunction(
      (t) => document.querySelector('#ladder span').textContent === 'Turn on · ' + t,
      title,
      { timeout: 5000 },
    )
  }
  await touch.tap('#location')
  await touch.locator('#list button').filter({ hasText: 'Bathrooms' }).tap()
  for (const action of ['Close', 'Open']) {
    await touch.waitForFunction(
      (word) => !document.querySelector('#ladder').hidden &&
        document.querySelector('#ladder span').textContent === word + ' · WC 05',
      action, { timeout: 5000 },
    )
    await touch.tap('#ladder')
  }
  await touch.tap('#location')
  await touch.locator('#list button').filter({ hasText: 'Cabin 01' }).tap()
  const cabinAction = (verb) => touch.waitForFunction(
    (word) => !document.querySelector('#ladder').hidden &&
      document.querySelector('#ladder span').textContent === word + ' · Cabin 01',
    verb, { timeout: 8000 },
  )
  // Three horizontal swipes turn from the berths back toward the door.
  for (let swipe = 0; swipe < 3; swipe++) {
    await finger('touchStart', 60, 368)
    for (let i = 1; i <= 8; i++) await finger('touchMove', 60 + i * 33, 368)
    await finger('touchEnd')
  }
  await cabinAction('Close and latch')
  await touch.tap('#ladder')
  await cabinAction('Unlatch and open')
  await touch.tap('#ladder')
  await cabinAction('Close and latch')
  await touch.tap('#help')
  await touch.selectOption('#adaptation','reduced')
  assert.equal(await touch.inputValue('#adaptation'),'reduced')
  await touch.tap('#close')
  await touch.close()
  assert.deepEqual(errors, [])
  console.log(
    'Audio passed: real output, two loops, frame cues, speaker button, map and time shortcuts, volume, camera fades.',
  )
  console.log(
    'Browser passed: orbit, zoom, reset, cutaway jump, mouse look, cursor release and recapture, scout bay entry, walking into service, ladder down and up, pilots’ cabin, room menu, grouped wall switches, touch, mute, help, narrow layout.',
  )
} finally {
  await browser.close()
}
