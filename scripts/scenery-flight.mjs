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
// Match the pixels delivered to the bridge, with a working inline
// printer and with a file viewer that rejects worker construction.
async function printChart(blocked) {
  const page = await browser.newPage({ offline: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push(req.url())
  })
  await page.addInitScript((disabled) => {
    window.finished = false
    window.sheets = []
    window.posts = []
    const RealWorker = Worker
    window.Worker = class Printer extends RealWorker {
      constructor(...args) {
        if (disabled) throw Error('This viewer cannot use workers')
        super(...args)
        this.addEventListener('message', (e) => {
          const pixels = e.data?.pixels || e.data
          if (pixels?.length === 1080 * 756 * 4) window.finished = true
          if (e.data?.surface) window.expanded = e.data.surface
        })
      }
    }
    const original = CanvasRenderingContext2D.prototype.putImageData
    CanvasRenderingContext2D.prototype.putImageData = function (image, ...rest) {
      if (image.width === 1080 && image.height === 756) window.paper = image.data
      return original.call(this, image, ...rest)
    }
    const text = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (label, ...rest) {
      if (this.canvas.width === 1344 && this.canvas.height === 629 && String(label).includes('→'))
        window.sheets.push(label)
      return text.call(this, label, ...rest)
    }
    const upload = WebGL2RenderingContext.prototype.texSubImage2D
    WebGL2RenderingContext.prototype.texSubImage2D = function (...args) {
      if (args[4] === 3072 && args[5] === 2112 && args[7] === this.HALF_FLOAT)
        window.posts.push(args[8])
      return upload.apply(this, args)
    }
  }, blocked)
  try {
    await page.goto(pathToFileURL(file).href)
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
    await page.click('[data-title=load]')
    await page.waitForSelector('#trip-import', { state: 'attached' })
    await page.waitForFunction(() => !!window.paper, null, { timeout: 10000 })
    assert.equal(await page.evaluate(() => window.finished), !blocked)
    if (process.env.PRINT_PROOF === 'legacy') {
      assert.deepEqual(errors, [])
      return page.evaluate(async () =>
        Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', window.paper))),
      )
    }
    assert.deepEqual(await page.evaluate(() => window.sheets), [])
    if (!blocked) await page.waitForFunction(() => !!window.expanded, null, { timeout: 5000 })
    await page.setInputFiles('#trip-import', 'docs/passage/falkenau/beacons.json')
    await page.waitForFunction(() => window.sheets.length && window.posts.length, null, {
      timeout: 10000,
    })
    const { ink, posts, worker, uploads, labels } = await page.evaluate(async () => {
      const digest = async (data) =>
        Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)))
      return {
        ink: await digest(window.paper),
        posts: await digest(window.posts[0]),
        worker: window.expanded && (await digest(window.expanded)),
        uploads: window.posts.length,
        labels: window.sheets,
      }
    })
    assert.equal(uploads, 1)
    assert.deepEqual(labels, ['Seeburg  →  Falkenau'])
    if (!blocked) assert.deepEqual(worker, posts)
    assert.deepEqual(errors, [])
    return { ink, posts }
  } finally {
    await page.close()
  }
}

try {
  if (process.env.PRINT_PROOF) {
    const working = await printChart(false)
    assert.deepEqual(working, await printChart(true))
    console.log('Matched offline chart data with workers enabled and blocked.')
  } else for (const rate of [1, 20]) await fly(rate)
  if (!picture && !process.env.PRINT_PROOF)
    writeFileSync(
      out + 'voyage/' + (process.env.RUN || 'silver') + '.json',
      JSON.stringify({ commit, version: browser.version(), viewport, results }, null, 2) + '\n',
    )
} finally {
  await browser.close()
}
