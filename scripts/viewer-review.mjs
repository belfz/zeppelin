import assert from 'node:assert/strict'
import { build } from 'vite'
import { inspectViewer, portrait, landscape, samePose } from './viewer-fixture.mjs'

async function boundary() {
  const { output } = await build({ logLevel: 'error', build: { write: false, copyPublicDir: false } })
  const chunks = output.filter((x) => x.type === 'chunk')
  const files = new Set()
  function dependencies(chunk) {
    if (files.has(chunk.fileName)) return
    files.add(chunk.fileName)
    for (const id of Object.keys(chunk.modules)) {
      if (!id.includes('/src/') || id.includes('/node_modules/')) continue
      const local = id.split('/src/').pop()
      assert.match(
        local,
        /^(viewer\/|entry\.|experience\.|airframe-|voyage-clock\.|astronomy\.|natural-light\.|exposure\.|propellers\.|sky\.|daylight\.|save-file\.|inspection-points\.|render-scale\.|position-lights\.|linen\.)/,
        local,
      )
    }
    for (const path of chunk.imports) dependencies(chunks.find((c) => c.fileName === path))
  }
  dependencies(chunks.find((c) => c.isEntry))
  dependencies(chunks.find((c) => c.facadeModuleId?.endsWith('/src/viewer/start.js')))
  console.log('Static imports', ...files)
  return files
}

const permitted = await boundary()
await inspectViewer(async ({ open, base }) => {
  const { page, paths, ready, view, shot, cdp, swipe, finish } = await open()
  await page.goto(base)
  await ready()
  const origin = await view()
  assert.equal(origin.angles.length, 4)
  assert.equal(origin.tail.length, 4)
  assert.equal(origin.sectors.length, 0)
  assert.equal(await page.locator('#viewer dialog').count(), 1)
  await shot('dawn')
  const after = await view()
  assert.notDeepEqual(origin.angles, after.angles)
  assert.notDeepEqual(origin.tail, after.tail)
  if (cdp) {
    await swipe([[96, 418]], [[247, 433]])
    assert.notDeepEqual((await view()).position, origin.position)
    await shot('drag')
    await swipe(
      [
        [160, 415],
        [230, 415],
      ],
      [
        [65, 415],
        [325, 415],
      ],
    )
    const close = await view()
    assert.ok(Math.hypot(...close.position) < Math.hypot(...origin.position) * 0.65)
    await shot('pinch')
  }
  await page.tap('#reset-view')
  await page.waitForTimeout(100)
  samePose(origin, await view())
  await page.tap('#show-time')
  await shot('dial')
  for (const [preset, minutes] of [
    ['noon', 720],
    ['dusk', 1155],
    ['night', 1335],
  ]) {
    await page.tap('[data-time="' + minutes + '"]')
    await shot(preset)
    const night = await view()
    if (preset === 'night') assert.ok(night.sectors.length > 0)
    if (preset === 'noon') assert.equal(night.sectors.length, 0)
  }
  await page.keyboard.press('Escape')
  await page.setViewportSize(landscape)
  await shot('night-wide')
  await page.keyboard.press('t')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'viewer-time')
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowRight')
  assert.match(await page.textContent('#time-readout'), /00:01/)
  await page.keyboard.press('Escape')
  await page.keyboard.press('ArrowRight')
  const wide = await view()
  await page.keyboard.press('=')
  await page.waitForTimeout(70)
  assert.ok(Math.hypot(...(await view()).position) < Math.hypot(...wide.position))
  await page.keyboard.press('r')
  await page.tap('#viewer-info')
  await page.waitForSelector('#viewer-guide[open]')
  await page.keyboard.press('Escape')
  await page.waitForSelector('#viewer-guide[open]', { state: 'hidden' })
  await page.tap('#show-time')
  await page.tap('[data-time="720"]')
  await shot('wide-dial')
  await page.tap('#show-time')
  await shot('noon-wide')
  for (const path of paths.filter((p) => p.endsWith('.js')))
    assert.ok(permitted.has(path.slice(1)), path)
  assert.deepEqual(
    paths.filter((p) => p.endsWith('.glb')),
    ['/exterior.glb'],
  )
  await page.setViewportSize(portrait)
  await page.waitForTimeout(100)
  samePose(origin, await view())
  // A synthetic visibility transition lets us distinguish stopping drawing
  // from the browser simply withholding requestAnimationFrame in background.
  const hidden = await page.evaluate(async () => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    const frames = readView().frames
    for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame)
    const difference = readView().frames - frames
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
    return { frames, difference }
  })
  assert.equal(hidden.difference, 0)
  await page.waitForFunction((frames) => readView().frames > frames + 3, hidden.frames)
  console.log('Rig, keyboard, touch, time, rotation, visibility and production request boundary passed')
  await finish()

  const failed = await open(portrait, { reducedMotion: 'reduce' })
  await failed.page.route(
    '**/exterior.glb',
    (route) => route.fulfill({ status: 503, body: 'Unavailable' }),
    { times: 1 },
  )
  await failed.page.goto(base)
  await failed.page.waitForSelector('#loading button')
  assert.equal(failed.paths.includes('/cutaway.glb'), false)
  failed.errors.length = 0
  await failed.page.tap('#loading button')
  await failed.ready()
  assert.equal(failed.paths.filter((p) => p === '/exterior.glb').length, 2)
  const still = await failed.view()
  await failed.page.waitForTimeout(150)
  assert.deepEqual((await failed.view()).angles, still.angles)
  assert.deepEqual((await failed.view()).tail, still.tail)
  await failed.page.tap('#viewer-info')
  await failed.page.check('#moving')
  await failed.page.waitForFunction(() => readView().angles[0] !== 0)
  await failed.finish()
  console.log('503 retry and motion preference passed')

  if (cdp && !process.argv.includes('--fast')) {
    const slow = await open()
    await slow.cdp.send('Network.enable')
    await slow.cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
    await slow.cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 120,
      downloadThroughput: 800000,
      uploadThroughput: 240000,
    })
    await slow.page.goto(base, { waitUntil: 'commit' })
    await slow.page.waitForFunction(() => document.querySelector('progress')?.value > 0.1)
    await slow.shot('loading')
    await slow.ready()
    console.log(
      '6.4 Mbit/s, 120 ms simulated latency, ready in',
      Math.round(await slow.page.evaluate(() => performance.now())),
      'ms',
    )
    await slow.finish()
  }
})
