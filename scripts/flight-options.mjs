// Exercise the real pause sheet on the two shipping builds. No debug hooks.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { openGame, passageBrowser } from './passage-browser.mjs'
import { preview } from 'vite'

const { browser, name: engine } = await passageBrowser()
const output = 'artifacts/lounge/flight-options/' + engine + '/'
mkdirSync(output, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })
try {
  for (const offline of [false, true])
    for (const touch of [false, true]) {
      const name = (offline ? 'offline' : 'served') + (touch ? '-touch' : '-desktop')
      const page = await browser.newPage({
        viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 800 },
        hasTouch: touch,
      })
      const errors = []
      page.setDefaultTimeout(7500)
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(-800))
      })
      page.on('request', (r) => {
        if (offline && /^http/.test(r.url())) errors.push(r.url())
      })
      if (offline) await page.context().setOffline(true)
      await openGame(page, offline ? pathToFileURL('dist/Aurelia.html').href : server.resolvedUrls.local[0], touch)
      await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
      const use = (css) => (touch ? page.tap(css) : page.click(css))
      const action = (act) => use('[data-action=' + act + ']')
      const pause = () => (touch ? use('#halt') : page.keyboard.press('Escape'))
      const resume = () => (touch ? action('close') : page.keyboard.press('p'))
      const pace = page.getByRole('switch', { name: 'Time compression' })
      const risk = page.getByRole('switch', { name: 'Collision mode' })
      for (const mode of ['start', 'freight']) {
        await use('#sail')
        await action(mode)
        if (mode === 'freight') await action('close')
        await pause()
        await pace.waitFor()
        assert.equal(await pace.isChecked(), true)
        assert.equal(await risk.isChecked(), false)
        const position = await page.textContent('#logbook .overline')
        if (!touch) {
          await pace.focus()
          await page.keyboard.press('Space')
          assert.equal(await pace.isChecked(), false)
          await page.keyboard.press('Enter')
          assert.equal(await pace.isChecked(), true)
        }
        await action('compression')
        assert.equal(await pace.isChecked(), false)
        assert.match(await pace.innerText(), /Real time/)
        await action('collision')
        assert.equal(await risk.isChecked(), true)
        assert.match(await risk.innerText(), /No rescue lift/)
        assert.equal(await pace.isChecked(), false)
        await page.waitForTimeout(330)
        assert.equal(await page.textContent('#logbook .overline'), position)
        assert.ok(await page.locator('#logbook').evaluate((b) => b.scrollWidth <= b.clientWidth))
        await page.screenshot({ path: output + name + '-' + mode + '.jpg', quality: 90 })
        await resume()
        await page.waitForFunction(() =>
          document.querySelector('#route-card').textContent.includes('1×'),
        )
        await pause()
        await pace.waitFor()
        assert.equal(await pace.isChecked(), false)
        await action('compression')
        assert.equal(await risk.isChecked(), true)
        await action('collision')
        assert.equal(await risk.isChecked(), false)
        assert.equal(await pace.isChecked(), true)
        await resume()
        await page.waitForFunction(
          (x) => document.querySelector('#route-card').textContent.includes(x),
          mode === 'start' ? '20×' : '1×',
        )
        await pause()
        await action('viewer')
      }
      await page.context().close()
      assert.deepEqual(errors, [])
      console.log(name, 'practice and moored pause options passed')
    }
} finally {
  await browser.close()
  await server.close()
}
