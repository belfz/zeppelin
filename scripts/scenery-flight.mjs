// Fly a shipping portable save using only the player's controls. The logged
// interval includes the first frame after each input. A separate pictures
// run can take screenshots without interfering with frame measurements.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { passageBrowser, recordCamera } from './passage-browser.mjs'

const tag = process.argv[2]
const out = 'artifacts/lounge/scenery/' + tag + '/'
const file = out + 'Aurelia.html'
const commit = readFileSync(out + 'commit.txt', 'utf8').trim()
const picture = Boolean(process.env.STILLS)
const { browser } = await passageBrowser()
const results = []
mkdirSync(out + 'voyage', { recursive: true })
const viewport = { width: 1440, height: 900 }

async function fly(rate) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2, offline: true })
  const problems = []
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) problems.push(req.url())
  })
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || /GL_INVALID|feedback loop/i.test(m.text()))
      problems.push(m.text().slice(-800))
  })
  await page.addInitScript(recordCamera)
  const press = (k) => page.keyboard.press(k)
  const wait = (s) => page.waitForSelector(s, { timeout: 8500 })
  const state = (fn) => page.waitForFunction(fn, null, { timeout: 5500 })
  const label = rate + 'x-'
  const run = { rate, legs: [] }
  const measure = async (id, event, frames = 96) => {
    await page.evaluate(() => {
      const times = [],
        sizes = new Set(),
        power = []
      window.travel = { times, sizes, power }
      const view = document.querySelector('#view')
      const sample = (t) => {
        times.push(t)
        sizes.add(view.width + 'x' + view.height)
        power.push(window.pose?.zoom)
        window.travel.handle = requestAnimationFrame(sample)
      }
      return new Promise((resolve) =>
        requestAnimationFrame((t) => {
          sample(t)
          resolve()
        }),
      )
    })
    await event()
    await page.waitForFunction((n) => window.travel.times.length >= n, frames)
    const data = await page.evaluate(() => {
      const { times, sizes, power, handle } = travel
      cancelAnimationFrame(handle)
      const intervals = times
        .slice(1)
        .map((t, i) => t - times[i])
        .sort((a, b) => a - b)
      const ms = [0.5, 0.95, 0.99, 1].map(
        (q) => +intervals[Math.ceil(q * intervals.length) - 1].toFixed(2),
      )
      return {
        frames: intervals.length,
        ms,
        over50: intervals.filter((n) => n > 50.01).length,
        sizes: [...sizes],
        zoom: [Math.min(...power), Math.max(...power)],
        pace: document.querySelector('#route-speed').textContent,
      }
    })
    run.legs.push({ id, ...data })
    console.log(label + id, data.ms, data.over50, data.sizes, data.pace)
    if (picture) await page.screenshot({ path: out + 'voyage/' + label + id + '.jpg', quality: 94 })
    assert.deepEqual(data.sizes, ['2880x1800'])
    return data
  }
  try {
    await page.goto(pathToFileURL(file).href)
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
    await page.click('[data-title=load]')
    await page.setInputFiles('#trip-import', 'docs/passage/bookmarks/02-silver-pass.json')
    await wait('#to-helm')
    await page.evaluate(() => {
      const control = document.querySelector('#render-scale')
      control.value = 'native'
      control.dispatchEvent(new Event('change'))
    })
    for (let i = 0; i < 3; i++) await press(rate === 1 ? 'Shift+Comma' : 'Shift+Period')
    await page.waitForFunction(
      (n) => document.querySelector('#route-speed').textContent.split(' · ')[0] === n + '×',
      rate,
      { timeout: 4500 },
    )
    await page.click('#view')
    const seen = await measure(
      'ridge',
      async () => {
        await press('b')
        await state(() => pose.zoom === 7)
        await page.evaluate(async () => {
          const view = document.querySelector('#view')
          for (let i = 0; i < 90; i++) {
            view.dispatchEvent(
              new MouseEvent('mousemove', {
                bubbles: true,
                movementX: -11,
                movementY: i < 45 ? -3 : 3,
              }),
            )
            await new Promise(requestAnimationFrame)
          }
        })
      },
      120,
    )
    assert.deepEqual(seen.zoom, [1, 7])
    await measure('bridge', async () => {
      await press('b')
      await state(() => pose.zoom === 1)
      await press('h')
      await wait('#quadrant')
    })
    await measure('exterior', async () => {
      await press('1')
      await state(() => document.querySelector('#locations').hidden)
    })
    await measure('cutaway', async () => {
      await press('2')
      await state(() => !document.querySelector('#pins').hidden)
    })
    await measure('return', async () => {
      await press('3')
      await wait('#locations')
      if (await page.isVisible('#quadrant')) await press('e')
      await press('Tab')
      await state(() => !document.pointerLockElement)
    })
    await page.click('#location')
    await page.locator('#list button').getByText('Cargo hold', { exact: true }).click()
    await page.waitForFunction(
      () => document.querySelector('#location span').textContent === 'Cargo hold',
    )
    await measure(
      'walkway',
      async () => {
        await page.keyboard.down('s')
        await state(
          () => document.querySelector('#location span').textContent === 'Service walkway',
        )
        await page.keyboard.up('s')
      },
      114,
    )
    assert.equal(await page.textContent('#location span'), 'Service walkway')
    assert.deepEqual(problems, [])
    results.push(run)
  } finally {
    if (problems.length) console.error(problems.slice(-2))
    await page.close()
  }
}
try {
  for (const rate of [1, 20]) await fly(rate)
  if (!picture)
    writeFileSync(
      out + 'voyage/' + (process.env.RUN || 'silver') + '.json',
      JSON.stringify({ commit, version: browser.version(), viewport, results }, null, 2) + '\n',
    )
} finally {
  await browser.close()
}
