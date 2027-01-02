import { browseTo, freightOffice } from './mission-fixture.mjs'
import { takeoff } from './takeoff.mjs'
import { crane } from './crane-fixture.mjs'
import { unloadAtMast } from './receiving-fixture.mjs'
// Drive the same portable file as a player. Only the time supplied to
// requestAnimationFrame changes. No simulation internals or test hooks.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
const out = 'artifacts/lounge/delivery/'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({
  channel: existsSync(chromium.executablePath()) ? 'chromium' : 'chrome',
})
const mobile = process.argv.includes('--touch')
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
const use = (sel) => (mobile ? page.tap(sel, { timeout: 6000 }) : page.click(sel, { timeout: 6000 }))
const action = (name) => use('[data-action=' + name + ']')
const shot = (name) =>
  page.screenshot({ path: out + (mobile ? 'touch-' : 'offline-') + name + '.jpg', quality: 90 })
const until = async (threshold, ms = 1200) => {
  await page.evaluate(
    ({ threshold, ms }) => {
      window.sailTo = { threshold, ms }
    },
    { threshold, ms },
  )
  await page.waitForFunction(() => !window.sailTo, null, { timeout: 50000 })
}
try {
  await page.addInitScript(() => {
    let last,
      extra = 0
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (cb) =>
      raf((time) => {
        if (time !== last && window.skipMs) extra += window.skipMs
        if (time !== last && window.sailTo) {
          const { threshold, ms } = window.sailTo
          const dial = document.querySelector('.deviations b')
          const text = dial?.textContent || ''
          const range = parseFloat(text) * (text.endsWith('km') ? 1000 : 1)
          if (
            (threshold === 0 && document.querySelector('#quay')?.offsetWidth) ||
            (threshold > 0 && dial?.offsetWidth && range <= threshold)
          )
            window.sailTo = null
          else extra += ms
        }
        last = time
        cb(time + extra)
      })
  })
  await page.context().setOffline(true)
  await page.goto(pathToFileURL('dist/Aurelia.html').href)
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
  await use('#sail')
  if (mobile) await action('valdora')
  await freightOffice(page, action)
  await browseTo(page, action, mobile ? 'machinery' : 'optics')
  await shot('offer')
  await action('accept')
  await use('#ladder')
  await page.waitForTimeout(760)
  await shot('hoist')
  const hook = crane(page, mobile)
  await hook.raise()
  await shot('raised')
  await hook.travel('P03')
  await hook.lower()
  if (mobile) {
    await hook.lift('P05', true)
    await shot('unbalanced')
    assert.ok(!(await page.locator('[data-load=bridge]').isVisible()))
    await use('[data-load=close]')
    await use('#to-helm')
    await use('#quay')
    await shot('denied')
    assert.equal(await page.innerText('#route-card strong'), 'Valdora · Docked')
    assert.match(await page.locator('#orders').textContent(), /Port heavy/)
    await use('#ladder')
    await hook.travel('P05')
    await hook.raise()
    await hook.travel('S05')
    await hook.turn()
    await shot('correct')
    await hook.lower()
  }
  await page.waitForSelector('[data-load=bridge]', { timeout: 22000 })
  await use('[data-load=bridge]')
  await use('#quay')
  await shot('release')
  await use('#quay')
  await takeoff(page, { touch: mobile })
  await until(31000)
  await shot('arrive')
  await use('[data-landing=pattern]')
  // The turbine order now brings a crosswind. Replot as it falls away
  // in the lee of the airport, using the same helm control as the pilot.
  if (mobile) {
    for (const range of [1950, 1190, 640]) {
      await until(range, 230)
      await use('[data-order=plot]')
    }
  }
  await until(450, 350)
  await use('[data-landing=slow]')
  const down = '[data-axis=descend]'
  const session = await page.context().newCDPSession(page)
  if (mobile) {
    const { x, y, width, height } = await page.locator(down).boundingBox()
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: x + width / 2, y: y + height / 2 }],
    })
  } else await page.keyboard.down('ArrowDown')
  await page.waitForFunction(
    () => parseFloat(document.querySelectorAll('.deviations b')[3].textContent) < 3,
  )
  if (mobile) await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  else await page.keyboard.up('ArrowDown')
  await until(51, 550)
  await shot('capture')
  await use('[data-landing=line]')
  await until(0, 550)
  await unloadAtMast(page, { touch: mobile })
  await page.waitForSelector('[data-action=dispatch]')
  await page.waitForTimeout(650)
  await shot('paid')
  assert.match(await page.locator('#logbook').textContent(), /AL-0001/)
  if (mobile) assert.match(await page.locator('#logbook').textContent(), /AL-0001-2/)
  await action('apron')
  const location = (name) => page.locator('#location span').filter({ hasText: name }).waitFor({ timeout: 9500 })
  await location('Boarding stairs')
  await shot('disembark')
  if (mobile) {
    const b = await page.locator('#joystick').boundingBox()
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 - 36 }],
    })
  } else await page.keyboard.down('w')
  await location('Boarding platform')
  await location('Boarding ramp')
  await location('Airport apron')
  if (mobile) await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  else await page.keyboard.up('w')
  await shot('ashore')
  if (!mobile) await page.keyboard.press('Tab')
  await use('nav button[data-mode="exterior"]')
  await use('nav button[data-mode="interior"]')
  if (!mobile) await page.keyboard.press('Tab')
  await page.locator('#location span').filter({ hasText: 'Airport apron' }).waitFor()
  await use('#route-card')
  await action('receipt')
  await action('dispatch')
  await action('receipt')
  await action('close')
  await use('#halt')
  await action('viewer')
  assert.ok(await page.locator('#sail').isVisible())
  assert.deepEqual(errors, [])
  console.log(
    'Offline ' +
      (mobile ? 'touch' : 'keyboard') +
      ' · booking, departure, capture, unloading, receipt, apron, return offer and inspection.',
  )
} catch (e) {
  await shot('problem')
  console.log(errors, await page.locator('#underway').innerText())
  throw e
} finally {
  await browser.close()
}
