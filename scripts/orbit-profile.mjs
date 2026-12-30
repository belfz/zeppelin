// Profile the production bundles, including compressed transfers, the device
// pixel ratio cap and real touch input. This measures a desktop browser at
// phone dimensions. It cannot characterize phone GPUs or thermal throttling.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { platform, arch, cpus } from 'node:os'
import { preview } from 'vite'
import { passageBrowser } from './passage-browser.mjs'

const desktop = process.argv.includes('--desktop')
const auto = process.argv.includes('--auto')
const name = desktop ? 'desktop' : 'viewer'
const out = 'artifacts/lounge/orbit/' + name + '/'
const { browser } = await passageBrowser()
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })
mkdirSync(out, { recursive: true })
const round = (value) => Math.round(value * 100) / 100
async function measure(width, height) {
  const shape = width > height ? 'landscape' : 'portrait'
  const viewport = { width, height }
  const page = await browser.newPage({ viewport, deviceScaleFactor: 3, hasTouch: true, isMobile: true })
  const cdp = await page.context().newCDPSession(page)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(-300))
  })
  const records = new Map()
  await cdp.send('Network.enable')
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
  cdp.on('Network.requestWillBeSent', ({ requestId, request, timestamp }) => {
    if (request.url.startsWith('http'))
      records.set(requestId, { path: new URL(request.url).pathname, start: timestamp })
  })
  cdp.on('Network.responseReceived', ({ requestId, response }) => {
    const row = records.get(requestId)
    if (row) {
      row.code = response.status
      row.encoding =
        response.headers['Content-Encoding'] || response.headers['content-encoding'] || 'identity'
    }
  })
  cdp.on('Network.loadingFinished', ({ requestId, encodedDataLength, timestamp }) => {
    const row = records.get(requestId)
    if (row) Object.assign(row, { wire: encodedDataLength, end: timestamp })
  })
  try {
    const query = auto ? '' : '?experience=' + name
    await page.goto(server.resolvedUrls.local[0] + query, { waitUntil: 'commit' })
    // Immediately accept the game download and select Sandbox when profiling
    // desktop. Include its title screen and the first visible exterior frame.
    await page.waitForFunction(
      (desktop) => {
        const choice = document.querySelector('#start-game')
        if (desktop && choice?.offsetWidth) choice.click()
        if (!document.querySelector('#loading')?.hidden) return false
        if (desktop && document.querySelector('#opening')?.offsetWidth) {
          document.querySelector('[data-title=sandbox]').click()
          return false
        }
        return desktop
          ? !!document.querySelector('[data-mode=exterior]')?.offsetWidth
          : document.body.dataset.ready === 'viewer'
      },
      desktop,
      { timeout: 60000 },
    )
    const first = await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now()))),
        ),
    )
    await page.waitForTimeout(500)
    const start = [...records.values()][0].start
    const requests = Array.from(records.values(), (r) => ({
      ...r,
      start: round(1000 * (r.start - start)),
      end: round(1000 * (r.end - start)),
    }))
    for (const row of requests) assert.ok(row.wire > 0 && row.code === 200, JSON.stringify(row))
    const bytes = requests.reduce((sum, r) => sum + r.wire, 0)
    await page.screenshot({ path: out + shape + '.jpg', quality: 90 })
    const device = await page.evaluate(() => {
      const view = document.querySelector('#view')
      const gl = view.getContext('webgl2')
      const driver = gl.getExtension('WEBGL_debug_renderer_info')
      return {
        gpu: driver ? gl.getParameter(driver.UNMASKED_RENDERER_WEBGL) : 'unavailable',
        pixelRatio: devicePixelRatio,
        buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      }
    })
    if (!desktop) {
      assert.ok(bytes < 15_000_000, 'First orbit exceeds the mobile transfer budget')
      assert.deepEqual(
        requests
          .filter((r) => /\.(?:glb|mp3|json|jpg|bin)$|\/assets\/main-/.test(r.path))
          .map((r) => r.path)
          .sort(),
        ['/alps.jpg', '/clouds.jpg', '/exterior.glb', '/moon.jpg', '/stars.json'],
      )
    }
    const drag = async () => {
      await page.evaluate(() => {
        window.stamps = []
        function frame(t) {
          stamps.push(t)
          window.sample = requestAnimationFrame(frame)
        }
        requestAnimationFrame(frame)
      })
      const gesture = (type, x) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x: width * x, y: height * 0.46, id: 0 }],
        })
      // At least one full orbit, over 12 seconds of repeated drags.
      const count = width < height ? 6 : 3
      for (let i = 0; i < count; i++) {
        await gesture('touchStart', 0.12)
        const now = performance.now(),
          duration = 12000 / count
        let f = 0
        while (f < 1) {
          f = Math.min(1, (performance.now() - now) / duration)
          await gesture('touchMove', 0.12 + 0.76 * f)
        }
        await gesture('touchEnd', 0)
      }
      const stamps = await page.evaluate(() => {
        cancelAnimationFrame(window.sample)
        return window.stamps
      })
      const elapsed = stamps.at(-1) - stamps[0]
      const intervals = stamps
        .slice(1)
        .map((t, i) => t - stamps[i])
        .sort((a, b) => a - b)
      const percentile = (q) => round(intervals[Math.ceil(intervals.length * q) - 1])
      const frames = {
        seconds: round(elapsed / 1000),
        count: intervals.length,
        fps: round((intervals.length * 1000) / elapsed),
        median: percentile(0.5),
        p95: percentile(0.95),
        p99: percentile(0.99),
        max: percentile(1),
      }
      return frames
    }
    const frames = await drag()
    const report = {
      name,
      shape,
      viewport,
      ...device,
      firstOrbitMs: round(first),
      bytes,
      frames,
      requests,
    }
    console.log(shape, bytes, 'bytes,', report.firstOrbitMs, 'ms to orbit', frames)
    if (!desktop) {
      const before = records.size
      const start = performance.now()
      await page.tap('#cutaway')
      await page.waitForSelector('#cutaway[aria-expanded=true]')
      const openMs = round(performance.now() - start)
      await page.waitForTimeout(1150)
      const extra = Array.from(records.values()).slice(before)
      assert.deepEqual(
        extra.map((r) => r.path),
        ['/cutaway.glb'],
      )
      assert.ok(extra[0].wire && extra[0].code === 200)
      report.cutaway = { bytes: extra[0].wire, openMs, frames: await drag() }
      // Freeze after the cutaway is resident. A resumed tab must accept input,
      // restore the exterior and reopen without a reload or another download.
      await cdp.send('Page.setWebLifecycleState', { state: 'frozen' })
      await page.waitForTimeout(250)
      await cdp.send('Page.setWebLifecycleState', { state: 'active' })
      await page.tap('[data-stop="2"]')
      await page.waitForSelector('[data-stop="2"][aria-pressed=true]')
      await page.tap('#cutaway')
      await page.waitForSelector('#cutaway[aria-expanded=false]')
      await page.tap('#cutaway')
      await page.waitForSelector('#cutaway[aria-expanded=true]')
      await page.tap('#cutaway')
      await page.waitForSelector('#cutaway[aria-expanded=false]')
      await page.waitForTimeout(1150)
      assert.equal(records.size, before + 1)
      console.log(shape, 'cutaway', report.cutaway, 'freeze, return and repeat passed')
    }
    assert.deepEqual(errors, [])
    return report
  } finally {
    await page.close()
  }
}
try {
  const result = { host: [platform(), arch(), cpus()[0].model], chromium: browser.version(), runs: [] }
  for (const [w, h] of [
    [390, 844],
    [844, 390],
  ])
    result.runs.push(await measure(w, h))
  writeFileSync(out + 'report.json', JSON.stringify(result, null, 2) + '\n')
} finally {
  await browser.close()
  await server.close()
}
