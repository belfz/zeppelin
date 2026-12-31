import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { build } from 'vite'
import { passageBrowser } from './passage-browser.mjs'

// Exercise the real control over a live, updating modal. No flight, clock
// overrides, server or dist files are needed to test the calendar itself.
const [{ output }] = await build({
  configFile: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'instrument-styles',
      transform(source, id) {
        if (id.endsWith('/src/chronometer.js'))
          return "import './style.css'; import './passage/passage.css';" + source
      },
    },
  ],
  build: {
    write: false,
    lib: { entry: 'src/chronometer.js', formats: ['iife'], name: 'Dial' },
  },
})
const { browser, name } = await passageBrowser()
const folder = 'artifacts/lounge/chronometer/' + name
mkdirSync(folder, { recursive: true })
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    timezoneId: 'Pacific/Auckland',
    offline: true,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(5000)
  const backdrop = readFileSync('docs/passage/quicksave.jpg').toString('base64')
  await page.setContent(`<!doctype html><meta charset="utf-8">
    <style>${output.find((f) => f.fileName.endsWith('.css')).source}
      body { background: url(data:image/jpeg;base64,${backdrop}) center/cover fixed }
      #chart, #chart::backdrop { opacity: 0 }
    </style>
    <dialog id="chart"><button autofocus>Date &amp; time</button><time></time></dialog>
    <script>${output.find((f) => f.type === 'chunk').code}</script>`)
  await page.evaluate(() => {
    const chart = document.querySelector('#chart')
    chart.showModal()
    const clock = chart.querySelector('time')
    const start = performance.now()
    setInterval(() => {
      clock.textContent = Math.floor((performance.now() - start) * 20)
    }, 50)
    window.dial = Dial.chronometer()
    window.leaks = []
    for (const type of ['keydown', 'pointerdown', 'wheel', 'click'])
      window.addEventListener(type, (e) => leaks.push(e.type))
    window.responses = []
    const record = (value) => responses.push([value, dial.active, document.activeElement.tagName])
    window.show = (iso) =>
      dial.open(
        Date.parse(iso),
        (utc) => record(new Date(utc).toISOString()),
        () => record('cancel'),
      )
  })
  const face = page.locator('#chronometer')
  const open = (iso) => page.evaluate((date) => show(date), iso)
  const key = (key) => page.keyboard.press(key)
  const step = (field, n) => face.locator(`[data-step="${field}"][data-delta="${n}"]`).click()
  const input = (field) => face.locator(`input[name="${field}"]`)
  const enter = async (field, value) => {
    await input(field).click()
    await page.keyboard.type(value)
  }
  const read = () => face.locator('output').textContent()
  const action = (name) => face.locator(`[data-action=${name}]`).click()
  const result = async (expected) => {
    assert.deepEqual(await page.evaluate(() => responses.splice(0)), [[expected, false, 'BUTTON']])
    assert.ok(await page.isVisible('#chart[open]'))
    assert.ok(!(await face.isVisible()))
  }

  await open('1936-06-01T12:15:56.105Z')
  assert.equal(await face.locator('input:not([type=text])').count(), 0)
  assert.match(await read(), /1 June 1936.*12:15 UTC/)
  for (const k of ['w', 'ArrowUp', 'e', 't', '5']) await key(k)
  for (let i = 0; i < 4; i++) await step('month', -1)
  await face.locator('[data-day="29"]').click()
  await enter('hour', '23')
  await key('Tab')
  await page.keyboard.type('47')
  await face.locator('h2').click()
  const before = await page.textContent('#chart time')
  await open('2099-12-31T23:59:00Z')
  await page.waitForFunction((t) => document.querySelector('#chart time').textContent !== t, before)
  await face.evaluate((d) => Promise.all(d.getAnimations({ subtree: true }).map((a) => a.finished)))
  assert.match(await read(), /Sat 29 February 1936.*23:47 UTC/)
  await page.screenshot({ path: folder + '/leap-day.jpg', quality: 95 })
  await action('apply')
  await result('1936-02-29T23:47:00.000Z')

  await open('1999-12-31T23:59:59Z')
  await step('minute', 1)
  assert.match(await read(), /1 January 2000.*00:00 UTC/)
  await step('minute', -1)
  assert.match(await read(), /31 December 1999.*23:59 UTC/)
  await input('minute').focus()
  await key('ArrowUp')
  await key('Enter')
  await result('2000-01-01T00:00:00.000Z')

  await open('2000-01-31T12:03:00Z')
  await step('month', 1)
  assert.match(await read(), /29 February 2000/)
  await enter('year', '1900')
  assert.match(await read(), /28 February 1900/)
  assert.equal(await face.locator('[data-day="29"]').count(), 0)
  await face.locator('[data-day="28"]').focus()
  await key('ArrowRight')
  assert.match(await read(), /1 March 1900/)
  await key('PageDown')
  await key('Shift+PageUp')
  assert.match(await read(), /1 April 1899/)
  await key('Escape')
  await result('cancel')

  await open('1936-03-31T15:40:00Z')
  for (const [part, invalid, valid] of [
    ['year', '1699', '2200'],
    ['hour', '24', '0'],
    ['minute', '60', '9'],
  ]) {
    await enter(part, invalid)
    await action('apply')
    assert.equal(await input(part).getAttribute('aria-invalid'), 'true')
    await enter(part, valid)
  }
  await key('Enter')
  await result('2200-03-31T00:09:00.000Z')
  await open('1700-01-01T00:00:00Z')
  await step('minute', -1)
  await step('month', -1)
  assert.match(await read(), /1 January 1700.*00:00 UTC/)
  await action('cancel')
  await result('cancel')

  await open('2201-01-01T00:01:00Z')
  assert.equal(await input('year').inputValue(), '2201')
  await action('apply')
  assert.equal(await input('year').getAttribute('aria-invalid'), 'true')
  await enter('year', '1936')
  await key('Enter')
  await result('1936-01-01T00:01:00.000Z')

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1024, height: 600 })
  await open('2200-12-31T23:59:00Z')
  await step('hour', 1)
  assert.match(await read(), /31 December 2200.*23:59 UTC/)
  await input('minute').hover()
  await page.mouse.wheel(0, 100)
  await face.locator('output').filter({ hasText: '23:58 UTC' }).waitFor()
  assert.ok(
    await face.evaluate(
      (d) =>
        d.scrollHeight === d.clientHeight &&
        d.scrollWidth === d.clientWidth &&
        !d.getAnimations({ subtree: true }).length,
    ),
  )
  await page.evaluate(() => {
    dial.close()
    dial.close()
  })
  await result('cancel')
  assert.deepEqual(await page.evaluate(() => leaks), [])
  assert.deepEqual(errors, [])
  console.log(
    'Verified UTC editing, leap centuries, midnight carry, cancel, validation and modal input isolation.',
  )
} finally {
  await browser.close()
}
