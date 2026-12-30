import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { inspectionPoints } from '../src/inspection-points.js'
import { inspectViewer, portrait, landscape, samePose } from './viewer-fixture.mjs'

const load = '/cutaway.glb'
const visible = '[aria-expanded=true]#cutaway'
const stop = (i) => '[data-stop="' + i + '"]'
const hidden = { state: 'hidden' }
const settled = (page) =>
  page.evaluate(async () => {
    for (let f = 0; f < 3; f++) await new Promise(requestAnimationFrame)
  })

function skin(view, open) {
  const { panels, position } = view
  if (open) {
    const far = position[2] >= 0 ? 'Starboard' : 'Port'
    assert.equal(panels.length, 3)
    assert.ok(
      panels.every((p) => p.endsWith(far)),
      panels.join(', '),
    )
    assert.ok(panels.some((p) => p.includes('Lining')))
  } else {
    assert.equal(panels.length, 4)
    for (const suffix of ['Port', 'Starboard'])
      assert.equal(panels.filter((p) => p.endsWith(suffix)).length, 2)
  }
}

async function framePoint(page, index) {
  const { name, station, height } = inspectionPoints[index]
  assert.equal(await page.textContent('#tour-caption strong'), name)
  assert.equal(await page.getAttribute(stop(index), 'aria-pressed'), 'true')
  const problems = await page.evaluate(
    ([x, y]) => {
      const [px, py] = screenPoint(x, y, 0)
      const result = []
      if (
        px < innerWidth * 0.22 ||
        px > innerWidth * 0.78 ||
        py < innerHeight * 0.2 ||
        py > innerHeight * 0.8
      )
        result.push('off centre')
      for (const node of document.querySelectorAll('#viewer button, #tour-caption')) {
        const r = node.getBoundingClientRect()
        if (!r.width) continue
        if (
          r.width < 44 ||
          r.height < 44 ||
          r.left < -0.1 ||
          r.right > innerWidth + 0.1 ||
          r.top < 0 ||
          r.bottom > innerHeight + 0.1
        )
          result.push('bounds ' + node.innerText)
        if (px >= r.left && px <= r.right && py >= r.top && py <= r.bottom)
          result.push('covered by ' + node.innerText)
      }
      return result
    },
    [station - 125, height],
  )
  assert.deepEqual(problems, [], name + ' ' + JSON.stringify(page.viewportSize()) + ' ' + problems)
}

// CDP wire bytes include response headers. A new context and disabled
// browser cache prevent a stray desktop model or a repeat fetch hiding.
function collect(cdp) {
  let phase = 'exterior',
    first
  const rows = new Map()
  cdp.on('Network.requestWillBeSent', ({ requestId, request, timestamp }) => {
    if (!request.url.startsWith('http')) return
    first ??= timestamp
    rows.set(requestId, {
      phase,
      path: new URL(request.url).pathname,
      startMs: Math.round((timestamp - first) * 1000),
    })
  })
  cdp.on('Network.loadingFinished', ({ requestId, timestamp, encodedDataLength }) => {
    const item = rows.get(requestId)
    if (item)
      Object.assign(item, { endMs: Math.round((timestamp - first) * 1000), bytes: encodedDataLength })
  })
  return { next: (p) => (phase = p), requests: () => [...rows.values()] }
}

await inspectViewer(async ({ open, base, out }) => {
  const { page, paths, ready, view, shot, cdp, finish } = await open(portrait, {
    reducedMotion: 'reduce',
    deviceScaleFactor: 3,
  })
  const wire = cdp && collect(cdp)
  if (cdp) {
    await cdp.send('Network.enable')
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
  }
  await page.goto(base)
  await ready()
  await page.waitForTimeout(300)
  assert.ok(!paths.includes(load))
  const before = await view()
  skin(before, false)
  const memory = async () => {
    const r = { ...(await view()).memory }
    if (cdp) {
      await cdp.send('HeapProfiler.collectGarbage')
      r.heapBytes = (await cdp.send('Runtime.getHeapUsage')).usedSize
    }
    return r
  }
  const report = { device: portrait, exterior: await memory(), pairs: [] }
  wire?.next('cutaway')
  await page.tap('#cutaway')
  await page.waitForSelector(visible)
  await settled(page)
  skin(await view(), true)
  await shot('tour-open')
  report.open = await memory()
  assert.equal(paths.filter((p) => p === load).length, 1)
  wire?.next('revisit')
  for (const [name, size] of Object.entries({
    portrait,
    landscape,
    small: { width: 320, height: 568 },
    narrow: { width: 568, height: 320 },
    tablet: { width: 1024, height: 810 },
  })) {
    await page.setViewportSize(size)
    await settled(page)
    for (let i = 0; i < 4; i++) {
      await page.tap(stop(i))
      await settled(page)
      await framePoint(page, i)
      if (['portrait', 'landscape'].includes(name)) await shot(name + '-' + i)
    }
  }
  await page.setViewportSize(portrait)
  await page.keyboard.press('Escape')
  await settled(page)
  samePose(before, await view())
  assert.equal(await page.evaluate(() => document.activeElement.id), 'cutaway')
  // Approach from the stern and open the opposite side.
  for (let i = 0; i < 13; i++) await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('=')
  await settled(page)
  const outside = await view()
  assert.ok(outside.position[2] < 0)
  await page.keyboard.press('c')
  await settled(page)
  assert.equal(await page.evaluate(() => document.activeElement.dataset.stop), '0')
  await shot('starboard')
  skin(await view(), true)
  assert.ok((await view()).position[2] < 0)
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press(String(i + 1))
    await settled(page)
    skin(await view(), true)
    await framePoint(page, i)
    await shot('starboard-' + i)
  }
  await page.keyboard.press('r')
  for (let i = 0; i < 15; i++) await page.keyboard.press('ArrowLeft')
  await settled(page)
  assert.ok((await view()).position[2] > 0)
  skin(await view(), true)
  await page.keyboard.press('c')
  await settled(page)
  samePose(outside, await view())
  for (let i = 0; i < 10; i++) {
    await page.tap('#cutaway')
    await page.tap(stop(i % 4))
    await settled(page)
    skin(await view(), true)
    const active = await memory()
    await page.tap('#cutaway')
    await settled(page)
    const closed = await view()
    skin(closed, false)
    samePose(outside, closed)
    report.pairs.push({ open: active, closed: await memory() })
  }
  assert.equal(paths.filter((p) => p === load).length, 1)
  for (const key of ['geometries', 'textures', 'shaders']) {
    assert.equal(new Set(report.pairs.flatMap((p) => [p.open[key], p.closed[key]])).size, 1, key)
  }
  if (wire) {
    report.requests = wire.requests()
    assert.ok(report.requests.every((r) => r.bytes > 0))
    assert.deepEqual(
      report.requests.filter((x) => x.phase !== 'exterior').map((x) => x.path),
      [load],
    )
    report.firstBytes = report.requests
      .filter((x) => x.phase === 'exterior')
      .reduce((n, r) => n + r.bytes, 0)
    assert.ok(report.firstBytes < 15000000)
    report.extraBytes = report.requests.find((x) => x.path === load).bytes
    writeFileSync(out + 'tour.json', JSON.stringify(report, null, 2) + '\n')
  }
  console.log('Both sides, guided cameras and ten round trips passed')
  if (wire) console.log('Transfers', report.firstBytes, report.extraBytes)
  console.log('Memory', report.exterior, report.open, report.pairs.at(-1))
  await finish()

  const failed = await open()
  let release
  const delayed = new Promise((r) => (release = r))
  let attempts = 0
  await failed.page.route('**/cutaway.glb', async (route) => {
    switch (++attempts) {
      case 1:
        await delayed
        return route.continue()
      case 2:
        return route.fulfill({ status: 503, body: 'Unavailable' })
      default:
        return route.continue()
    }
  })
  await failed.page.goto(base)
  await failed.ready()
  await failed.page.tap('#cutaway')
  await failed.page.waitForSelector('#viewer.opening')
  skin(await failed.view(), false)
  const a = await failed.view()
  await failed.page.keyboard.press('ArrowLeft')
  await settled(failed.page)
  assert.notDeepEqual((await failed.view()).position, a.position)
  await failed.page.tap('#cutaway')
  release()
  await failed.page.waitForSelector('#viewer.opening', hidden)
  await failed.page.waitForTimeout(300)
  skin(await failed.view(), false)
  await failed.page.tap('#cutaway')
  await failed.page.getByText('Retry cutaway').waitFor()
  skin(await failed.view(), false)
  await failed.shot('tour-retry')
  failed.errors.length = 0
  await failed.page.tap('#cutaway')
  await failed.page.waitForSelector(visible)
  await failed.page.waitForTimeout(1000)
  skin(await failed.view(), true)
  await failed.page.tap(stop(0))
  await failed.page.waitForTimeout(280)
  if (failed.cdp) {
    const bounds = await failed.page.locator(stop(2)).boundingBox()
    await failed.swipe([[132, 442]], [[bounds.x + 20, bounds.y + 20]])
  } else {
    await failed.page.mouse.move(132, 442)
    await failed.page.mouse.down()
    await failed.page.mouse.move(220, 685, { steps: 10 })
    await failed.page.mouse.up()
  }
  await failed.page.waitForTimeout(1100)
  assert.equal(await failed.page.locator('#tour-stops [aria-pressed=true]').count(), 0)
  const held = await failed.view()
  assert.ok(held.position[0] > -90)
  await failed.page.tap(stop(1))
  await failed.page.waitForTimeout(460)
  await failed.page.tap(stop(2))
  await failed.page.waitForTimeout(1350)
  await framePoint(failed.page, 2)
  await failed.finish()
  console.log('Cancel, retry, interruption, end-of-drag and rapid stop changes passed')
})
