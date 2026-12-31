// Inspect the actual animation uniforms in the portable file. Observe only.
// These frames are for correctness, collected separately from the benchmark.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { passageBrowser, recordCamera } from './passage-browser.mjs'
import { sailings, crossings } from '../src/passage/wayside.js'

const tag = process.argv[2] || 'traffic'
const folder = 'artifacts/lounge/scenery/' + tag + '/'
const commit = readFileSync(folder + 'commit.txt', 'utf8').trim()
const address = pathToFileURL(folder + 'Aurelia.html').href
const { browser } = await passageBrowser()

function observer() {
  const gl = WebGL2RenderingContext.prototype
  const get = gl.getUniformLocation,
    send = gl.uniform1f,
    vector = gl.uniform3f
  const locations = new WeakMap()
  const motion = (window.transmission = { draws: 0 })
  const fleet = new WeakSet(),
    active = new WeakMap()
  const use = gl.useProgram,
    draw = gl.drawElementsInstanced
  gl.useProgram = function (program) {
    active.set(this, program)
    return use.apply(this, arguments)
  }
  gl.drawElementsInstanced = function (mode, count, type, offset, instances) {
    if (count && instances && fleet.has(active.get(this))) motion.draws++
    return draw.apply(this, arguments)
  }
  gl.getUniformLocation = function (program, key) {
    const location = get.call(this, program, key)
    if (location && ['advance', 'paddle', 'age', 'orbit'].includes(key))
      locations.set(location, key)
    if (location && key === 'advance') fleet.add(program)
    return location
  }
  gl.uniform3f = function (location, x, y, z) {
    if (locations.get(location) === 'orbit' && x > 0) motion.orbit = z
    return vector.apply(this, arguments)
  }
  gl.uniform1f = function (location, value) {
    const key = locations.get(location)
    if (key) motion[key] = value
    return send.apply(this, arguments)
  }
}

async function sample(page, length = 66) {
  return page.evaluate(async (count) => {
    const frames = []
    for (let i = 0; i < count; i++) {
      const time = await new Promise(requestAnimationFrame)
      frames.push({ time, ...window.transmission })
    }
    return frames
  }, length)
}

async function watch(name) {
  const page = await browser.newPage({ offline: true, viewport: { width: 1440, height: 900 } })
  const issues = []
  page.on('pageerror', (e) => issues.push(e.message))
  page.on('console', (message) => {
    if (message.type() === 'error') issues.push(message.text().slice(-300))
  })
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) issues.push(req.url())
  })
  const press = (key) => page.keyboard.press(key)
  const file = 'docs/passage/scenery/traffic/lookouts/' + name + '.json'
  const { state: save } = JSON.parse(readFileSync(file, 'utf8'))
  try {
    await page.addInitScript(recordCamera)
    await page.addInitScript(observer)
    await page.goto(address, { timeout: 60000 })
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
    await page.click('[data-title=load]')
    await page.setInputFiles('#trip-import', file)
    await page.waitForSelector('#to-helm', { timeout: 10000 })
    const timerAvailable = await page.evaluate(
      () =>
        !!document
          .querySelector('#view')
          .getContext('webgl2')
          .getExtension('EXT_disjoint_timer_query_webgl2'),
    )
    await page.click('#view')
    await press('b')
    await page.waitForFunction(() => window.pose.zoom === 7, null, { timeout: 5500 })
    const slow = await sample(page, name === 'arches' ? 134 : 66)
    await press('Escape')
    await page.waitForSelector('#logbook[open]', { timeout: 5000 })
    const paused = await sample(page, 38)
    assert.equal(new Set(paused.map(({ time, draws, ...rest }) => JSON.stringify(rest))).size, 1)
    await press('Escape')
    await page.waitForSelector('#logbook[open]', { state: 'hidden', timeout: 5000 })
    const again = await sample(page)
    for (let i = 0; i < 3; i++) await press('Shift+Period')
    await page.waitForFunction(
      () => document.querySelector('#route-speed').textContent.startsWith('20×'),
      null,
      { timeout: 5000 },
    )
    const fast = await sample(page)
    for (let i = 0; i < 3; i++) await press('Shift+Comma')
    await page.waitForFunction(
      () => document.querySelector('#route-speed').textContent.startsWith('1×'),
      null,
      { timeout: 5000 },
    )
    const settled = await sample(page)
    assert.deepEqual(issues, [])
    const index = name === 'arches' ? 0 : 1
    const speed = 13 + index * 1.52
    const [, , k, , left, right] = crossings[index]
    // The crossing has 36 m of covered track at each end and a 410 m return.
    const cycle = (right - left) * Math.hypot(k, 1) + 2 * 36 + 410
    const [, , x, z] = sailings[0]
    const boat = name === 'packet'
    const distance = (elapsed) => (elapsed * speed + 137 * index) % cycle
    const angle = (value) => Math.atan2(Math.sin(value), Math.cos(value))
    // Match the timetable even if the engine hasn't entered the field of
    // view yet. The plume is always submitted. The train can be culled.
    const delta = (to, from) => ((to - from + 12.00000001) % 12) - 0.00000001
    const secondsAfterImport = delta(slow[0].age, save.elapsed % 12)
    assert.ok(secondsAfterImport >= -0.001 && secondsAfterImport < 2, String(secondsAfterImport))
    let elapsedTime = save.elapsed + secondsAfterImport
    let previous = slow[0]
    const result = {
      name,
      timerAvailable,
      secondsAfterImport,
      first: slow[0],
      paused: paused[0],
      stillFrames: paused.length,
      checks: [],
    }
    for (const [phase, rate, frames] of [
      ['normal', 1, slow],
      ['resumed', 1, again],
      ['fast', 20, fast],
      ['settled', 1, settled],
    ]) {
      let elapsed = 0,
        metres = 0,
        worst = 0,
        hidden = 0,
        registration = 0
      elapsedTime += delta(frames[0].age, previous.age)
      previous = frames.at(-1)
      let visible = false
      for (let i = 1; i < frames.length; i++) {
        const a = frames[i - 1],
          b = frames[i]
        // The exhaust cycle gives an independent clock with a 12 s wrap.
        const dt = delta(b.age, a.age)
        assert.ok(dt >= -0.001 && dt < 1.6)
        elapsedTime += dt
        elapsed += dt
        if (b.draws === a.draws) {
          hidden++
          visible = false
          continue
        }
        // Test absolute placement at every appearance. WebGL can retain
        // the last uniform while its owner is entirely outside the lens.
        const offset = boat
          ? x * Math.abs(angle(b.orbit - ((elapsedTime * 10.4) / x + 1.79)))
          : Math.abs(b.advance - distance(elapsedTime))
        registration = Math.max(registration, offset)
        assert.ok(offset < 0.0001, JSON.stringify({ name, phase, i, offset, elapsedTime, b }))
        if (!visible) {
          visible = true
          continue
        }
        const moved = boat ? 3.65 * angle(a.paddle - b.paddle) : b.advance - a.advance
        const at = boat ? a.orbit + (dt * 5.2) / x : 0
        const expected = boat
          ? 10.4 * dt * Math.hypot(Math.sin(at), (z / x) * Math.cos(at))
          : speed * dt
        assert.ok(moved >= -0.001, JSON.stringify({ name, phase, i, a, b, dt, moved }))
        worst = Math.max(worst, Math.abs(moved - expected))
        metres += moved
      }
      const real = (frames.at(-1).time - frames[0].time) * 0.001
      const ratio = elapsed / real
      result.checks.push({
        phase,
        rate,
        ratio,
        metres,
        worst,
        hidden,
        registration,
        frames: frames.length,
      })
      console.log(
        name,
        phase,
        ratio.toFixed(3),
        metres.toFixed(3),
        worst.toFixed(5),
        hidden,
        'culled',
      )
      assert.ok(
        frames.length - hidden > 10,
        'Not enough visible frames for ' + name + ' / ' + phase,
      )
      assert.ok(Math.abs(ratio / rate - 1) < 0.09, name + ' did not hold ' + rate + '×')
      // The ellipse is integrated in 512 chords, so the distance per
      // frame can differ from its analytic midpoint by a few millimetres.
      assert.ok(worst < (boat ? 0.03 : 0.0001))
    }
    return result
  } catch (e) {
    console.error(
      name,
      issues,
      await page.evaluate(() => [
        window.transmission,
        document.querySelector('#route-speed')?.textContent,
        document.querySelector('#logbook')?.open,
      ]),
    )
    throw e
  } finally {
    await page.close()
  }
}
try {
  const trials = []
  for (const name of ['arches', 'packet', 'trusses']) trials.push(await watch(name))
  writeFileSync(
    folder + 'transmission.json',
    JSON.stringify({ commit, browser: browser.version(), trials }, null, 2) + '\n',
  )
} finally {
  await browser.close()
}
