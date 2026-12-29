// Exercise production pages at normal wall-clock speed. No simulator hooks,
// manual tick injection, test route, or debug build. Observe the audio nodes
// a player would hear, including the offset of a resumed recording.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { preview } from 'vite'

const output = 'artifacts/lounge/impact-offline/'
mkdirSync(output, { recursive: true })
const browser = await chromium.launch(
  process.env.AURELIA_CHROMIUM
    ? { executablePath: process.env.AURELIA_CHROMIUM }
    : { channel: existsSync(chromium.executablePath()) ? 'chromium' : 'chrome' },
)
console.log('Impact checks', browser.version())
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })
const selection = process.argv.find((s) => s.startsWith('--only='))?.split('=')[1]
async function exercise({ id, offline = false, touch = false, reduced = false }) {
  const practice = id === 'practice',
    drift = id === 'drift',
    lake = id === 'water'
  const name =
    (offline ? 'offline' : 'served') + '-' + id + (touch ? '-touch' : '') + (reduced ? '-reduced' : '')
  const page = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    hasTouch: touch,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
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
  await page.addInitScript(
    ({ deny }) => {
      if (deny)
        Object.defineProperty(window, 'localStorage', {
          get() {
            throw new DOMException('Denied', 'SecurityError')
          },
        })
      window.cues = []
      const start = AudioBufferSourceNode.prototype.start
      const tune = AudioParam.prototype.setValueAtTime
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (!this.loop && this.buffer?.duration > 6.7 && this.buffer.duration < 8.1) {
          const cue = { duration: this.buffer.duration, offset: args[1] ?? 0 }
          cues.push(cue)
          this.addEventListener('ended', () => (cue.ended = true))
        }
        return start.apply(this, args)
      }
      AudioParam.prototype.setValueAtTime = function (...args) {
        if ([392, 277].includes(args[0])) cues.push({ horn: args[0] })
        return tune.apply(this, args)
      }
    },
    { deny: drift },
  )
  const shot = (label) => page.screenshot({ path: output + name + '-' + label + '.jpg', quality: 92 })
  const use = (sel) => (touch ? page.tap(sel) : page.click(sel))
  const action = (id) => use('[data-action=' + id + ']')
  const press = (key) => page.keyboard.press(key)
  const pause = () => (touch ? use('#halt') : press('Escape'))
  const resume = () => (touch ? action('close') : press('p'))
  const stored = () =>
    page.evaluate(() => {
      try {
        return [
          localStorage.getItem('aurelia.alpine.v1.voyage'),
          localStorage.getItem('aurelia.alpine.v1.port'),
        ]
      } catch {
        return null
      }
    })
  const wait = (selector) => page.waitForSelector(selector, { state: 'visible', timeout: 28500 })
  const risk = page.getByRole('switch', { name: 'Collision mode' })
  try {
    if (offline) await page.context().setOffline(true)
    await page.goto(offline ? pathToFileURL('dist/Aurelia.html').href : server.resolvedUrls.local[0])
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
    if (touch) await use('#sound')
    await use('#sail')
    if (practice) {
      await action('start')
      await pause()
      assert.equal(await risk.isChecked(), false)
      await risk.focus()
      await press('Space')
      assert.equal(await risk.isChecked(), true)
      await resume()
      await page.keyboard.down('ArrowDown')
    } else {
      await action('files')
      await page.setInputFiles('#trip-import', 'docs/passage/incidents/' + id + '.json')
      await wait('#route-card')
      await pause()
      assert.ok(await risk.isChecked())
      if (['ground', 'water'].includes(id)) assert.match(await risk.innerText(), /m clear/)
      if (!drift) {
        await action('files')
        await action('write')
        await wait('[data-action=read-voyage]')
        const raw = JSON.parse((await stored())[0])
        assert.ok(raw.savedAt > 0 && raw.state.crash)
        assert.equal(raw.state.compression, false)
        await action('close')
      }
      await resume()
    }
    const before = await stored()
    await wait('#orders.danger')
    if (drift) {
      await use('#route-card')
      await wait('#logbook .sailing-note.danger')
      assert.match(await page.textContent('#logbook .sailing-note.danger'), /helm/i)
    }
    await shot('warning')
    if (!reduced) {
      await wait('#incident button')
      if (practice) await page.keyboard.up('ArrowDown')
      const played = Date.now()
      await page.waitForTimeout(620)
      await shot('contact')
      if (touch) {
        assert.deepEqual(await page.evaluate(() => cues), [])
        await use('#incident button')
      } else {
        await page.waitForFunction(() => cues.some((c) => c.duration))
        const duration = lake ? 8 : 6.8
        const tones = await page.evaluate(() => cues.filter((c) => c.horn).map((c) => c.horn))
        assert.deepEqual(tones.slice(0, 2), [392, 277])
        const voice = await page.evaluate(() => cues.find((c) => c.duration))
        assert.ok(Math.abs(voice.duration - duration) < 0.06 && voice.offset < 0.55)
        if (lake) {
          await wait('[data-action=recover]')
          assert.ok(Date.now() - played > 7100)
        } else {
          await pause()
          await wait('[data-action=skip]')
          const progress = () => page.locator('#incident i').evaluate((el) => el.style.transform)
          const frozen = await progress()
          await page.waitForTimeout(430)
          assert.equal(await progress(), frozen)
          await resume()
          await page.waitForFunction(() => cues.filter((c) => c.duration).length >= 2)
          await press('m')
          await page.waitForTimeout(240)
          await press('m')
          await page.waitForFunction(() => cues.filter((c) => c.duration).length >= 3)
          const offsets = await page.evaluate(() => cues.filter((c) => c.duration).map((c) => c.offset))
          assert.ok(offsets[1] > 0.35 && offsets[2] > offsets[1])
          await press('Space')
        }
      }
    }
    await wait(practice ? '[data-action=restart]' : '[data-action=recover]')
    if (reduced) {
      assert.ok(await page.locator('#incident').isHidden())
      assert.ok(!(await page.evaluate(() => cues.some((c) => c.duration))))
    }
    await page.waitForTimeout(300)
    await shot('sheet')
    assert.deepEqual(await stored(), before)
    if (practice) {
      assert.equal(await page.locator('[data-action=last-save]').count(), 0)
      await action('restart')
      await wait('#quadrant')
      await pause()
      assert.equal(await risk.isChecked(), true)
    } else {
      assert.ok(await page.locator('[data-action=last-save]').isVisible())
      assert.match(await page.textContent('#logbook'), /No payment/)
      await press('Escape')
      if ((id === 'ground' && !reduced) || drift) {
        await action('last-save')
        await wait('#route-card')
        await pause()
        assert.equal(await risk.isChecked(), true)
        await action('collision')
        assert.equal(await risk.isChecked(), false)
        await resume()
        await page.waitForTimeout(drift ? 11000 : 8000)
        assert.ok(await page.locator('#incident').isHidden())
        assert.ok(await page.locator('#route-card').isVisible())
      } else {
        await action('recover')
        await wait('[data-action=close]')
        assert.match(await page.textContent('#logbook'), /Seeburg/i)
        assert.ok(!(await page.locator('[data-action=receipt]').count()))
        await action('close')
        await pause()
        assert.equal(await risk.isChecked(), true)
        await action('files')
        const downloaded = page.waitForEvent('download')
        await action('export')
        const { state } = JSON.parse(readFileSync(await (await downloaded).path(), 'utf8'))
        assert.equal(state.balance, 0)
        assert.equal(state.job, null)
        assert.deepEqual(state.receipts, [])
        assert.equal(state.port, 'seeburg')
      }
      assert.deepEqual(await stored(), before)
    }
    assert.deepEqual(errors, [])
    console.log(name, 'passed')
  } catch (error) {
    await shot('failure').catch(() => {})
    console.error(
      name,
      errors,
      await page.evaluate(() => [
        window.cues,
        document.querySelector('#logbook')?.innerText.slice(-320),
      ]),
    )
    throw error
  } finally {
    await page.context().close()
  }
}
try {
  for (const example of [
    { id: 'ground' },
    { id: 'ridge', touch: true },
    { id: 'water', offline: true },
    { id: 'drift', offline: true, touch: true },
    { id: 'ground', offline: true, reduced: true },
    { id: 'practice' },
  ]) {
    if (!selection || selection === example.id) await exercise(example)
  }
} finally {
  await browser.close()
  await server.close()
}
