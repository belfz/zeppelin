// Exercise the shipping builds with no flight replay or clock substitutions.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { storageKey } from '../src/save-file.js'
import { missionTime } from '../src/voyage-clock.js'
import { openGame, passageBrowser } from './passage-browser.mjs'

const server = await preview({
  preview: { host: '127.0.0.1', port: 0, open: false },
  logLevel: 'error',
})
const { browser, name } = await passageBrowser()
const dir = 'artifacts/lounge/calendar/' + name
mkdirSync(dir, { recursive: true })

async function exercise(offline) {
  const build = offline ? 'offline' : 'served'
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    offline,
    timezoneId: 'America/New_York',
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(12000)
  const press = (key) => page.keyboard.press(key)
  const wait = (name) => page.waitForSelector(name)
  const face = page.locator('#chronometer')
  const book = page.locator('#logbook[open]')
  const action = (k) => book.locator('[data-action=' + k + ']').click()
  const save = () =>
    page.evaluate((k) => JSON.parse(localStorage[k] || 'null'), storageKey('voyage'))
  const utc = () => page.textContent('#route-card time')
  const shot = async (label) => {
    await page.waitForTimeout(320)
    await page.screenshot({ path: dir + '/' + build + '-' + label + '.jpg', quality: 94 })
  }
  async function load(name, ready) {
    await page.click('[data-title=load]', { timeout: 45000 })
    await page.setInputFiles('#trip-import', 'docs/scout/freight/' + name + '.json')
    await wait(ready)
  }
  async function edit() {
    await action('date-time')
    await face.waitFor()
  }
  const field = (name, val) => face.locator('input[name=' + name + ']').fill(val)
  const done = async (how = 'apply') => {
    await face.locator('[data-action=' + how + ']').click()
    await face.waitFor({ state: 'hidden' })
  }
  const hour = async (h, m) => {
    await field('hour', h)
    await field('minute', m)
  }
  try {
    await openGame(
      page,
      offline ? pathToFileURL('dist/Aurelia.html').href : server.resolvedUrls.local[0],
    )
    await load('02-free-flight', 'body.at-wheel #quadrant')
    assert.match(await page.textContent('#route-speed'), /20×/)
    await shot('day')
    await press('m')
    await wait('#logbook[open] .live-chart')
    await press('t')
    await face.waitFor()
    const original = await utc()
    await field('year', '1925')
    await hour('00', '05')
    const draft = await face.locator('output').textContent()
    for (const k of ['w', '5', 'm', 't', 'p', '1']) await press(k)
    await page.waitForTimeout(250)
    assert.equal(await face.locator('output').textContent(), draft)
    assert.equal(await utc(), original)
    assert.equal(await save(), null)
    await done('cancel')
    assert.ok(await book.isVisible())
    await page.waitForFunction(
      (t) => document.querySelector('#route-card time').textContent !== t,
      original,
    )
    assert.match(await utc(), /^09:/)
    await shot('chart')
    // Go back to leap day at 23:47. The date changes by several months
    // but no signed order, crew timer or real-world stamp follows it.
    await edit()
    for (let i = 0; i < 4; i++) await face.locator('[data-step=month][data-delta="-1"]').click()
    await face.locator('[data-day="29"]').click()
    await hour('23', '46')
    await press('ArrowUp')
    await face.locator('h2').click()
    assert.match(await face.locator('output').textContent(), /29 February 1936.*23:47 UTC/)
    await shot('leap')
    await done()
    await wait('#chart-fix:has-text("23:47")')
    await press('m')
    await wait('body.at-wheel #quadrant')
    await shot('night')
    assert.match(await utc(), /^23:47/)
    const now = Date.now()
    await press('5')
    await wait('#save-toast[data-state=saved]')
    const saved = await save()
    assert.equal(saved.state.compression, 20)
    assert.ok(Math.abs(saved.savedAt - now) < 5000)
    assert.match(new Date(saved.state.clock.utcMs).toISOString(), /^1936-02-29T23:47/)
    assert.match(new Date(missionTime(saved.state.clock)).toISOString(), /^1936-06-02T09:/)
    await page.reload()
    await page.click('[data-title=continue]', { timeout: 45000 })
    await wait('body.at-wheel #quadrant')
    assert.match(await utc(), /^23:/)
    await press('1')
    await press('t')
    await face.waitFor()
    assert.ok(!(await book.isVisible()))
    assert.match(await face.locator('output').textContent(), /29 February 1936/)
    await hour('23', '59')
    await done()
    await page.waitForFunction(() =>
      document.querySelector('#route-card time').textContent.startsWith('00:00:'),
    )
    await press('t')
    await face.waitFor()
    assert.match(await face.locator('output').textContent(), /1 March 1936/)
    await hour('12', '00')
    await done()
    await shot('noon')
    assert.match(await utc(), /^12:0/)
    assert.equal(await page.getAttribute('nav [aria-pressed=true]', 'data-mode'), 'exterior')
    await press('3')
    await press('e')
    await wait('#ladder')
    if (!(await page.evaluate(() => !!document.pointerLockElement)))
      await page.click('#view', { position: { x: 720, y: 390 } })
    await page.waitForFunction(() => !!document.pointerLockElement)
    await press('t')
    await face.waitFor()
    assert.ok(!(await book.isVisible()))
    await press('Escape')
    await page.waitForFunction(() => !!document.pointerLockElement)
    await press('m')
    await wait('#logbook[open] .live-chart')
    await press('m')
    await page.waitForFunction(() => !!document.pointerLockElement)
    assert.ok(!(await page.locator('body.at-wheel').count()))
    await press('p')
    await press('t')
    await face.waitFor()
    await hour('04', '19')
    await done()
    assert.equal(await book.locator('.with-clock time').textContent(), '04:19:00 UTC')
    await press('p')
    await page.reload()
    await load('01-workshop', '.dispatch-title')
    await action('next')
    const selected = await book.locator('[data-action=accept]').getAttribute('data-mission')
    await shot('office')
    await press('t')
    await face.waitFor()
    await field('year', '1988')
    await done()
    assert.equal(await book.locator('[data-action=accept]').getAttribute('data-mission'), selected)
    await edit()
    assert.match(await face.locator('output').textContent(), /1988/)
    await done('cancel')
    await press('m')
    await wait('#to-helm')
    await press('m')
    await wait('#logbook[open] .dispatch-title')
    assert.deepEqual(errors, [])
    console.log(
      build,
      'helm, chart, 20× cancel, year, saved leap night, midnight, exterior, walk, pause and office passed',
    )
  } catch (e) {
    await shot('error')
    console.error(
      build,
      errors,
      await page.locator('dialog[open]').evaluateAll((list) => list.map((el) => el.id)),
    )
    throw e
  } finally {
    await page.close()
  }
}
try {
  await exercise(false)
  await exercise(true)
} finally {
  await browser.close()
  await server.close()
}
