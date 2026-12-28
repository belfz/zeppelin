import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

// Production controls and elapsed real time. No access to baseline objects.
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
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(-300))
    })
    await page.context().setOffline(true)
    await page.goto(pathToFileURL('dist/Aurelia.html').href)
    await page.locator('#loading').waitFor({ state: 'hidden', timeout: 45000 })
    const use = (locator) => (mobile ? locator.tap() : locator.click())
    const label = (word, timeout = 16000) =>
      page.locator('.flight-caption').filter({ hasText: word }).waitFor({ timeout })
    const button = (k) => page.locator('[data-flight="' + k + '"]')
    await use(page.locator('[data-mode=interior]'))
    if (!mobile) await page.keyboard.press('Escape')
    await use(page.locator('#location'))
    await use(page.getByRole('button', { name: 'Scout bay', exact: true }))
    const launch = page.locator('#ladder').filter({ hasText: 'Fly the Lark' })
    await launch.waitFor()
    if (mobile) await launch.tap()
    else await page.keyboard.press('e')
    await label('Opening')
    await label('Engine')
    await button('course').waitFor()
    if (mobile) {
      await button('course').tap()
      await label('Gate 1')
      await button('return').tap()
      await label('Return assist')
      await button('pause').tap()
      await button('end').tap()
    } else {
      await page.keyboard.press('Escape')
      await button('resume').waitFor()
      await page.keyboard.press('Escape')
      await page.keyboard.press('c')
      await label('Gate 2')
      await page.keyboard.press('r')
      await label('Brake', 60000)
      await button('retry').waitFor({ timeout: 8000 })
      assert.match(await page.locator('.flight-menu h2').innerText(), /too fast/i)
      await page.keyboard.press('r')
      await label('Brake')
      await page.keyboard.down('Space')
      await label('Speed matched')
      await label('Hook secured', 22000)
      await page.keyboard.up('Space')
      await label('Hoisting')
    }
    await launch.waitFor({ timeout: 18000 })
    assert.equal(await page.locator('#location span').textContent(), 'Scout bay')
    assert.deepEqual(errors, [])
    console.log(
      mobile
        ? 'Touch launch, course, return and abort passed.'
        : 'Offline launch, course, overspeed, retry, braking, recovery and return to walking passed.',
    )
    await page.close()
  }
} finally {
  await browser.close()
}
