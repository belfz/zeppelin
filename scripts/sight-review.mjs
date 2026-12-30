// Production inputs and validated save files only. Observe the submitted
// cameras through Three's devtools event, including zero draws while hidden.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { openGame, passageBrowser } from './passage-browser.mjs'
import { crane } from './crane-fixture.mjs'
import { approach, carrier, final, night } from './sight-fixture.mjs'
import { consignment, record, restore } from './drop-fixture.mjs'
import { sendCase } from './tally-fixture.mjs'
import { advance } from './dispatch-fixture.mjs'
import { storageKey } from '../src/save-file.js'

function observe() {
  const events = (window.__THREE_DEVTOOLS__ = new EventTarget())
  const log = (window.sight = { draws: 0 })
  events.addEventListener('observe', ({ detail: r }) => {
    if (!r.isWebGLRenderer || r.domElement.id !== 'view') return
    const render = r.render
    r.render = function (scene, cam) {
      const { calls, triangles } = r.info.render
      const result = render.call(this, scene, cam)
      if (cam.name === 'S04 · vertical') {
        log.draws++
        log.lens = cam.quaternion.toArray()
        log.field = {
          calls: r.info.render.calls - calls,
          triangles: r.info.render.triangles - triangles,
        }
      }
      if (cam.isPerspectiveCamera && !r.getRenderTarget()) {
        log.pose = cam.position.toArray()
        log.turn = cam.quaternion.toArray()
        log.fitted = () => !!scene.getObjectByName('Helm_S04_drop_sight')
        log.clutch = () => {
          const lever = scene.getObjectByName('Boreas lever')
          const ball = lever.localToWorld(cam.position.clone().set(0, 0, 0.125)).project(cam)
          return [(innerWidth * (1 + ball.x)) / 2, (innerHeight * (1 - ball.y)) / 2]
        }
      }
      return result
    }
  })
}

const { browser, name } = await passageBrowser()
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })
const viewport = { width: 1440, height: 900 }
const profile = process.argv.includes('--profile')
async function run(offline) {
  const label = offline ? 'offline' : 'served'
  const out = `artifacts/lounge/sight/${name}/${label}/`
  mkdirSync(out, { recursive: true })
  const page = await browser.newPage({
    viewport: profile ? { width: 1280, height: 720 } : viewport,
    offline,
  })
  const errors = []
  page.setDefaultTimeout(15000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || /GL_INVALID|WebGL: INVALID/.test(m.text()))
      errors.push(m.text().slice(-800))
  })
  if (offline)
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url())
    })
  if (!profile) await page.addInitScript(observe)
  const press = (k) => page.keyboard.press(k)
  const action = (id) => page.click('[data-action=' + id + ']')
  const wait = (id) => page.waitForSelector(id)
  const boot = () => page.waitForSelector('#opening', { timeout: 60000 })
  const shot = async (label) => {
    await page.waitForFunction(() => {
      const msg = document.querySelector('#orders')
      return !msg || msg.hidden || !msg.textContent.includes('Voyage resumed')
    })
    await page.screenshot({ path: out + label + '.jpg', quality: 96 })
    assert.deepEqual(errors, [])
  }
  async function load(r) {
    const replace = !(await page.isVisible('#opening'))
    if (replace) {
      await page.click('#halt')
      await action('files')
    } else await page.click('[data-title=load]')
    await page.setInputFiles('#trip-import', {
      name: 's04.json',
      mimeType: 'application/json',
      buffer: Buffer.from(record(r)),
    })
    if (replace) await action('open-record')
    await page.waitForSelector('#trip-import', { state: 'detached' })
    await wait('#quadrant')
  }
  async function check(visible, fitted = true) {
    const sample = await page.evaluate(async () => {
      await new Promise(requestAnimationFrame)
      const n = sight.draws
      for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame)
      const glass = document.querySelector('#drop-sight')
      const a = glass.getBoundingClientRect()
      const overlap = []
      if (a.width) {
        for (const node of document.querySelectorAll(
          '#drop-inbound,#quadrant,#route-card,#gyro-alert,#cargo-duty,.tools',
        )) {
          const b = node.getBoundingClientRect()
          if (
            b.width &&
            b.bottom > a.top - 10 &&
            b.top < a.bottom + 10 &&
            b.left < a.right + 10 &&
            b.right > a.left - 10
          )
            overlap.push(node.id || node.className)
        }
      }
      return { draws: sight.draws - n, visible: !!a.width, fitted: sight.fitted(), overlap }
    })
    assert.deepEqual(sample, { draws: visible ? 5 : 0, visible, fitted, overlap: [] })
  }

  try {
    await openGame(
      page,
      offline ? pathToFileURL('dist/Aurelia.html').href : server.resolvedUrls.local[0],
    )
    await boot()
    if (profile) {
      // ABBA at the same field and heading. No camera hooks during timing.
      const samples = []
      for (const sight of [false, true, true, false]) {
        await load(approach({ key: 'ridge', ds: -18, dt: 5, grade: 1, sight }))
        assert.equal(await page.isVisible('#drop-sight'), sight)
        const times = await page.evaluate(async () => {
          const next = () => new Promise(requestAnimationFrame)
          for (let i = 0; i < 65; i++) await next()
          const canvas = document.querySelector('#view')
          const gl = canvas.getContext('webgl2')
          const gpu = gl.getParameter(
            gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
          )
          const start = await next(),
            frames = []
          let last = start
          while (last - start < 4000) {
            const now = await next()
            frames.push(now - last)
            last = now
          }
          frames.sort((a, b) => a - b)
          const p = (q) => +frames[Math.ceil(q * frames.length) - 1].toFixed(2)
          return {
            width: canvas.width,
            height: canvas.height,
            gpu,
            frames: frames.length,
            mean: +((last - start) / frames.length).toFixed(2),
            p50: p(0.5),
            p95: p(0.95),
          }
        })
        samples.push({ sight, ...times })
        console.log(label, sight, times.frames, times.mean, times.p50, times.p95)
      }
      assert.deepEqual(errors, [])
      writeFileSync(
        out + 'timing.json',
        JSON.stringify({ name, version: browser.version(), samples }, null, 2),
      )
      return
    }

    const yard = carrier({ sight: false })
    yard.helm = true
    await load(yard)
    await check(false, false)
    await shot('before')
    const pos = await page.evaluate(() => sight.pose)
    await press('o')
    await page.check('[name=instrument][value=sight]')
    assert.match(await page.textContent('#fit-result'), /1,240 ℳ/)
    await page.waitForFunction(
      () => !document.querySelector('.market').getAnimations({ subtree: true }).length,
    )
    await shot('market')
    await action('fit')
    await wait('#equipped-panel [data-item=sight]')
    await press('Escape')
    await check(false)
    assert.deepEqual(await page.evaluate(() => sight.pose), pos)
    await shot('after')
    await page.reload()
    await boot()
    await page.click('[data-title=continue]')
    await wait('.dispatch-title')
    await action('close')
    await press('h')
    await wait('#quadrant')
    await check(false)

    // Walk from the helm to the ladder, climb out and back, approach
    // the instrument on foot and take the wheel without a quick jump.
    await press('e')
    await page.keyboard.down('s')
    await wait('#ladder:has-text("Climb to forward service")')
    await page.keyboard.up('s')
    await press('e')
    await wait('#ladder:has-text("Descend to pilots")')
    await press('e')
    await wait('#ladder:has-text("Climb to forward service")')
    await page.keyboard.down('w')
    await page.waitForFunction(() => sight.pose[0] + 125 < 41.85)
    await page.keyboard.up('w')
    await page.keyboard.down('ArrowDown')
    await page.waitForFunction(() => sight.turn[0] < -0.16)
    await page.keyboard.up('ArrowDown')
    await shot('foot')
    await press('e')
    await wait('#quadrant')
    await check(false)
    await load(consignment({ carrier: carrier(), key: 'optics' }))
    await check(false)
    console.log(label, 'buy, reload, ladder, helm and mast order')

    for (const sight of [false, true]) {
      await load(final('valley', { lead: 165, sight }))
      await check(sight, sight)
      await shot(sight ? 'valley' : 'without')
    }
    await press('p')
    await check(false)
    await action('files')
    await action('write')
    await wait('[data-action=read-voyage]')
    const data = await page.evaluate((key) => localStorage.getItem(key), storageKey('voyage'))
    assert.ok(restore(data).upgrades.sight)
    await page.reload()
    await boot()
    await page.click('[data-title=continue]')
    await wait('#drop-sight')
    await check(true)
    const bridge = await page.evaluate(() => [sight.turn, sight.lens])
    await page.click('#view', { position: { x: 710, y: 408 } })
    await page.waitForTimeout(120)
    await page.evaluate(() => {
      const canvas = document.querySelector('#view')
      for (let i = 0; i < 5; i++)
        canvas.dispatchEvent(
          new MouseEvent('mousemove', { bubbles: true, movementX: 44, movementY: -10 }),
        )
    })
    await check(true)
    const glance = await page.evaluate(() => [sight.turn, sight.lens])
    assert.ok(bridge[0].some((v, i) => Math.abs(v - glance[0][i]) > 0.1))
    assert.ok(bridge[1].every((v, i) => Math.abs(v - glance[1][i]) < 1e-5))
    await press('b')
    await wait('#binoculars')
    await check(false)
    await press('b')
    await wait('#drop-sight')
    await check(true)
    await press('Tab')
    await press('1')
    await check(true)
    const start = await page.evaluate(() => [sight.turn, sight.lens])
    await page.mouse.move(820, 354)
    await page.mouse.down()
    await page.mouse.move(567, 454, { steps: 10 })
    await page.mouse.up()
    // WebKit can deliver the entire drag between two animation frames.
    await check(true)
    const finish = await page.evaluate(() => [sight.turn, sight.lens])
    assert.notDeepEqual(start[0], finish[0])
    // The pilot's heading hold continues to settle during a drag.
    assert.ok(start[1].every((v, i) => Math.abs(v - finish[1][i]) < 1e-5))
    await shot('orbit')
    await press('t')
    await action('target')
    await press('t')
    await check(false)
    await press('t')
    await action('target')
    await press('t')
    await check(true)
    await press('3')
    await press('e')
    await check(false)
    console.log(label, 'approach, save, orbit, return and re-entry')

    // Release a case with the real hoist. Neither the crane plot nor
    // either canopy camera should be sharing the screen with the glass.
    if (await page.evaluate(() => !!document.pointerLockElement)) await press('Tab')
    await page.click('#location')
    await page.locator('#list button').getByText('Freight hatch', { exact: true }).click()
    await wait('#ladder:visible')
    await press('e')
    await wait('#loading-desk[open]')
    await check(false)
    const hook = crane(page)
    await hook.raise()
    await hook.travel('S04')
    await hook.operate()
    await page.waitForSelector('[data-load=operate].release:enabled', { timeout: 26000 })
    await hook.operate()
    await wait('[data-load=skip]')
    await check(false)
    await wait('#drop-board[data-state=won]')
    await press('Escape')
    await page.waitForSelector('#loading-desk', { state: 'hidden' })
    await press('1')
    await wait('#watch-loads')
    await press('4')
    await wait('#watch-loads[aria-pressed=true]')
    await check(false)
    await press('4')
    await press('h')
    await check(true)
    console.log(label, 'crane, canopy, tracking camera and retaking the helm')

    await load(final('alpine', { grade: 1, lead: 26 }))
    await press('1')
    await check(true)
    await shot('alpine')
    const before = await page.evaluate(() => sight.lens)
    await page.keyboard.down('a')
    await page.waitForTimeout(720)
    await page.keyboard.up('a')
    await press('z')
    await check(true)
    assert.notDeepEqual(await page.evaluate(() => sight.lens), before)
    await load(night())
    await check(true)
    const reverse = await page.evaluate(() => sight.lens)
    assert.ok(Math.abs(reverse.reduce((sum, v, i) => sum + v * before[i], 0)) < 0.001)
    await shot('night')
    await page.setViewportSize({ width: 1024, height: 640 })
    await load(final('ridge', { distance: 1040 }))
    await check(false)
    await wait('#drop-sight')
    await check(true)
    assert.ok(await page.isVisible('#drop-sight .rim'))
    await shot('far')
    await page.setViewportSize(viewport)
    console.log(label, 'wide field pass', await page.evaluate(() => sight.field))
    await load(final('ridge', { grade: 2 }))
    await check(true)
    await shot('ridge')
    console.log(label, 'close field pass', await page.evaluate(() => sight.field))
    await press('1')
    await shot('exterior')
    await press('3')
    await check(true)
    const handle = await page.evaluate(() => sight.clutch())
    await page.mouse.click(...handle)
    await wait('#drop-inbound [data-field=boreas][aria-pressed=true]')
    await check(true)
    assert.equal(await page.evaluate(() => !!document.pointerLockElement), false)
    const partial = approach({ phase: 0 })
    for (const i of [2, 1, 0]) {
      advance(partial, i === 2 ? 20 : 28.78)
      if (!i) partial.ship.altitude = partial.ship.setAltitude = partial.job.site.high - 0.1
      sendCase(partial, i)
      partial.helm = true
      await load(partial)
      await check(i > 0)
    }
    assert.ok(partial.delivery.paidAt)
    assert.equal(partial.freight[0].location, 'lost')
    assert.deepEqual(errors, [])
    console.log(label, 'three fields, turning, partial cases and final loss')
  } catch (error) {
    console.log(errors)
    await page.screenshot({ path: out + 'failure.jpg' })
    throw error
  } finally {
    await page.close()
  }
}
try {
  if (!process.argv.includes('--offline')) await run(false)
  if (!process.argv.includes('--served')) await run(true)
} finally {
  await browser.close()
  await server.close()
}
