// Exercise the real pause sheet on the two shipping builds. No debug hooks.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { openGame, passageBrowser } from './passage-browser.mjs'
import { preview } from 'vite'

const { browser, name: engine } = await passageBrowser()
const output = 'artifacts/lounge/flight-options/' + engine + '/'
mkdirSync(output, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })
try {
  for (const offline of process.argv.includes('--served-only') ? [false] : [false, true])
    for (const touch of [false, true]) {
      const name = (offline ? 'offline' : 'served') + (touch ? '-touch' : '-desktop')
      const page = await browser.newPage({
        viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 800 },
        hasTouch: touch,
      })
      const errors = []
      page.setDefaultTimeout(30000)
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(-800))
      })
      page.on('request', (r) => {
        if (offline && /^http/.test(r.url())) errors.push(r.url())
      })
      if (offline) await page.context().setOffline(true)
      await openGame(
        page,
        offline ? pathToFileURL('dist/Aurelia.html').href : server.resolvedUrls.local[0],
        touch,
      )
      await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
      const use = (css) => (touch ? page.tap(css) : page.click(css))
      const action = (act) => use('[data-action=' + act + ']')
      const pause = () => (touch ? use('#halt') : page.keyboard.press('Escape'))
      const resume = () => (touch ? action('close') : page.keyboard.press('p'))
      const pace = page.getByRole('radiogroup', { name: 'Time compression' })
      const selected = async (rate) => {
        await pace.waitFor()
        assert.deepEqual(
          await pace
            .getByRole('radio')
            .evaluateAll((buttons) => buttons.map((b) => [b.value, b.checked])),
          [1, 5, 10, 20].map((v) => [String(v), v === rate]),
        )
      }
      const choose = (rate) => use('input[name=pace][value="' + rate + '"]')
      const at = (label) =>
        page.waitForFunction(
          (text) => document.querySelector('#route-speed').textContent === text,
          label,
        )
      const press = (key) => page.keyboard.press(key)
      const capture = (suffix) =>
        page.screenshot({ path: output + name + '-' + suffix + '.jpg', quality: 94 })
      const risk = page.getByRole('switch', { name: 'Collision mode' })
      for (const mode of ['start', 'freight']) {
        await use('#sail')
        await action(mode)
        if (mode === 'freight') await action('close')
        await pause()
        await selected(20)
        assert.equal(await risk.isChecked(), false)
        const position = await page.textContent('#logbook .overline')
        if (!touch) {
          await pace.getByRole('radio', { name: '20×' }).focus()
          await press('ArrowLeft')
          await selected(10)
          await press('ArrowRight')
          await selected(20)
          await press('Shift+Comma')
          await selected(20) // a dialog owns these keys
        }
        await choose(1)
        await selected(1)
        assert.match(await page.innerText('#pace-detail'), /Real time/)
        await action('collision')
        assert.equal(await risk.isChecked(), true)
        assert.match(await risk.innerText(), /No rescue lift/)
        await selected(1)
        await choose(5)
        await selected(5)
        await choose(10)
        await selected(10)
        await page.waitForTimeout(330)
        assert.equal(await page.textContent('#logbook .overline'), position)
        assert.ok(await page.locator('#logbook').evaluate((b) => b.scrollWidth <= b.clientWidth))
        await capture(mode)
        await resume()
        const moored = mode === 'freight'
        await at(moored ? '1× · max 10×' : '10×')
        await pause()
        await selected(10)
        assert.equal(await risk.isChecked(), true)
        await action('collision')
        assert.equal(await risk.isChecked(), false)
        await choose(20)
        await resume()
        await at(moored ? '1× · max 20×' : '20×')
        if (!touch && !moored) {
          await press('Shift+Period')
          await at('20×')
          await page.keyboard.down('Shift')
          await page.keyboard.down('Comma')
          await at('10×')
          await page.keyboard.down('Comma')
          await page.keyboard.up('Comma')
          await page.keyboard.up('Shift')
          await page.waitForTimeout(180)
          await at('10×')
          await page.waitForSelector('#route-card.pace-change')
          await capture('at-wheel')
          await press('1')
          await press('Shift+Comma')
          await at('5×')
          await press('2')
          await press('Shift+Comma')
          await at('1×')
          await press('Shift+Comma')
          await at('1×')
          await press('3')
          await press('h')
          await page.waitForSelector('#quadrant')
          await press('e')
          await page.waitForSelector('#to-helm')
          await press('Shift+Period')
          await at('5×')
          await page.evaluate(() => {
            const send = (target, key, extra = {}) =>
              target.dispatchEvent(
                new KeyboardEvent('keydown', {
                  bubbles: true,
                  cancelable: true,
                  key,
                  code: 'IntlBackslash',
                  ...extra,
                }),
              )
            const input = document.body.appendChild(document.createElement('input'))
            send(input, '>')
            input.remove()
            for (const extra of [
              { altKey: true },
              { ctrlKey: true },
              { metaKey: true },
              { isComposing: true },
              { repeat: true },
            ])
              send(document.body, '>', extra)
            send(document.body, ',', { code: 'Comma' })
          })
          await page.waitForTimeout(100)
          await at('5×')
          for (const [key, label] of [
            ['>', '10×'],
            ['<', '5×'],
            ['>', '10×'],
            ['>', '20×'],
          ]) {
            await page.dispatchEvent('body', 'keydown', { key, code: 'IntlBackslash' })
            await at(label)
          }
          await press('t')
          await page.waitForSelector('#chart-watch')
          await press('Shift+Comma')
          await press('t')
          await page.waitForTimeout(100)
          await at('20×')
        }
        await pause()
        await selected(20)
        await action('viewer')
      }
      if (!touch) {
        const load = async (file) => {
          await use('[data-title=load]')
          await page.locator('#trip-import').setInputFiles(file)
          await page.waitForSelector('#route-card')
        }
        // Historical file with no compression field, followed by a newly
        // exported flight in the manual approach envelope.
        await load('docs/passage/bookmarks/03-final.json')
        await at('1× · max 20×')
        await press('Shift+Comma')
        await at('1× · max 10×')
        await capture('final')
        await pause()
        await selected(10)
        await action('files')
        const getting = page.waitForEvent('download')
        await action('export')
        const path = await (await getting).path()
        const raw = readFileSync(path)
        const { state } = JSON.parse(raw)
        assert.equal(state.compression, 10)
        assert.equal(state.rate, 1)
        await action('write')
        const local = JSON.parse(
          await page.evaluate(() => localStorage.getItem('aurelia.alpine.v1.voyage')),
        )
        assert.deepEqual(local.state, state)
        await action('read-voyage')
        await action('open-record')
        await page.waitForSelector('#quadrant')
        await at('1× · max 10×')
        await page.reload()
        await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
        await load({ buffer: raw, name: 'final.json', mimeType: 'application/json' })
        await at('1× · max 10×')
        await press('y')
        await page.waitForSelector('#orders:not([hidden])')
        assert.match(await page.textContent('#orders'), /Going around/)
        await press('Shift+Comma')
        await at('1× · max 5×')
        await capture('wave')
        await pause()
        await selected(5)
      }
      await page.context().close()
      assert.deepEqual(errors, [])
      console.log(name, 'voyage rates, input, collision mode and pause options passed')
    }
} finally {
  await browser.close()
  await server.close()
}
