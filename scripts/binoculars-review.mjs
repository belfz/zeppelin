import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { passageBrowser } from './passage-browser.mjs'

// Observe the actual submitted view. No teleportation, time overrides or
// writable game interface in either shipping build.
function record() {
  const three = (window.__THREE_DEVTOOLS__ = new EventTarget())
  window.zooms = []
  three.addEventListener('observe', ({ detail: scene }) => {
    if (!scene.isScene) return
    scene.onAfterRender = (renderer, _, camera) => {
      if (renderer.getRenderTarget() || !camera.isPerspectiveCamera || renderer.domElement.id !== 'view')
        return
      if (zooms.at(-1) !== camera.zoom) zooms.push(camera.zoom)
      window.pose = {
        pos: camera.position.toArray(),
        angles: camera.quaternion.toArray(),
        zoom: camera.zoom,
        near: camera.near,
        fov: camera.fov,
        projection: camera.projectionMatrix.elements[5],
      }
    }
  })
}
const { browser, name } = await passageBrowser()
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })
const out = 'artifacts/lounge/optics/' + name + '/'
mkdirSync(out, { recursive: true })
const guide = 'docs/passage/bookmarks/'
const viewport = { width: 1440, height: 900 }
const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-5, x + ' vs ' + y)
const angle = (a, b) =>
  2 * Math.acos(Math.min(1, Math.abs(a.angles.reduce((s, n, i) => s + n * b.angles[i], 0))))
async function pass(offline) {
  const kind = offline ? 'portable' : 'served'
  const page = await browser.newPage({ viewport })
  const errors = []
  page.setDefaultTimeout(11000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || /GL_INVALID|feedback loop/i.test(m.text()))
      errors.push(m.text().slice(-300))
  })
  page.on('request', (req) => {
    if (offline && /^http/.test(req.url())) errors.push(req.url())
  })
  if (offline) await page.context().setOffline(true)
  await page.addInitScript(record)
  const click = (sel) => page.click(sel)
  const action = (id) => click('[data-action=' + id + ']')
  const press = (key) => page.keyboard.press(key)
  const wait = (sel) => page.waitForSelector(sel)
  const hidden = (sel) => page.waitForSelector(sel, { state: 'hidden' })
  const read = () => page.evaluate(() => pose)
  const shot = async (label) => {
    await page.waitForTimeout(100)
    await page.screenshot({ path: out + kind + '-' + label + '.jpg', quality: 94 })
  }
  const load = async (file) => {
    await page.goto(offline ? pathToFileURL('dist/Aurelia.html').href : server.resolvedUrls.local[0])
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
    if (!file) return
    await click('[data-title=load]')
    await page.locator('#trip-import').setInputFiles(guide + file + '.json')
    await wait('#route-card')
    await page.waitForTimeout(250)
  }
  const zoom = async (up) => {
    await page.waitForFunction(
      (up) => window.pose?.zoom === (up ? 7 : 1) && document.querySelector('#binoculars').hidden !== up,
      up,
    )
    return read()
  }
  const toggle = async (up) => {
    await press('b')
    return zoom(up)
  }
  const still = async (up) => {
    await page.waitForTimeout(340)
    assert.equal((await read()).zoom, up ? 7 : 1)
    assert.equal(await page.isVisible('#binoculars'), up)
  }
  const repeat = async (key) => {
    for (let i = 0; i < 4; i++) await page.keyboard.down(key)
    await page.keyboard.up(key)
  }
  const move = async (x, y = 0) => {
    await page.evaluate(
      ([x, y]) =>
        document
          .querySelector('#view')
          .dispatchEvent(new MouseEvent('mousemove', { bubbles: true, movementX: x, movementY: y })),
      [x, y],
    )
    await page.waitForTimeout(65)
    return read()
  }
  const room = async (name) => {
    await click('#location')
    await page.locator('#list button').getByText(name, { exact: true }).click()
    await hidden('#list')
    await page.waitForTimeout(125)
  }
  const checkHold = () => page.getAttribute('[data-order=heading]', 'aria-pressed')
  try {
    await load('02-silver-pass')
    await wait('#to-helm')
    await click('#view')
    await move(24, -32)
    await hidden('#orders')
    await shot('window')
    const eye = await read()
    await page.evaluate(() => (window.zooms = []))
    await repeat('b')
    const raised = await zoom(true)
    assert.ok((await page.evaluate(() => zooms)).filter((z) => z > 1 && z < 7).length >= 3)
    assert.deepEqual(raised.pos, eye.pos)
    close(angle(raised, eye), 0)
    close(raised.projection / eye.projection, 7)
    assert.equal(raised.near, eye.near)
    await shot('sighting')
    const aim = await move(-46)
    close(angle(raised, aim), (46 * 0.003) / 7)
    await move(-460)
    const moved = await move(-480)
    await shot('scan')
    const normal = await toggle(false)
    close(angle(moved, normal), 0)
    close(normal.projection, eye.projection)
    assert.deepEqual(normal.pos, eye.pos)
    await wait('#to-helm')
    const looking = await read()
    const next = await move(46)
    close(angle(looking, next), 46 * 0.003)
    await toggle(true)
    await press('Tab')
    await page.waitForFunction(() => !document.pointerLockElement)
    close(angle(await read(), await move(50)), 0)
    await press('p')
    await wait('#logbook[open]')
    await zoom(false)
    await press('b')
    await still(false)
    await press('p')
    await hidden('#logbook')
    await press('t')
    await wait('#chart-fix')
    await press('b')
    await still(false)
    await press('h')
    await wait('#quadrant')
    await wait('[data-order=heading][aria-pressed]')
    const held = await checkHold()
    await repeat('h')
    assert.equal(await checkHold(), held)
    await press('1')
    await hidden('#locations')
    await press('b')
    await still(false)
    await page.keyboard.down('Shift')
    await repeat('h')
    await page.keyboard.up('Shift')
    await page.waitForFunction(
      (h) => document.querySelector('[data-order=heading]').getAttribute('aria-pressed') !== h,
      held,
    )
    await hidden('#locations')
    await press('h')
    await wait('#locations')
    assert.notEqual(await checkHold(), held)
    await click('[data-order=heading]')
    await wait('[data-order=heading][aria-pressed="' + held + '"]')
    await press('Shift+h')
    await wait('[data-order=heading]:not([aria-pressed="' + held + '"])')
    await press('j')
    await press('e')
    await wait('#to-helm')
    await press('h')
    await wait('#quadrant')
    await toggle(true)
    await press('2')
    await zoom(false)
    await press('3')
    await still(false)
    console.log(
      kind,
      'live eye, smooth zoom, gaze, sensitivity, pause, chart, heading and camera controls passed',
    )

    await load('03-final')
    await wait('#quadrant')
    await hidden('#orders')
    await click('#view')
    await move(0, -16)
    await shot('approach')
    const orders = () =>
      page.evaluate(() =>
        ['order', 'holdHeading', 'holdAltitude'].map(
          (k) => document.querySelector('[data-value=' + k + ']').textContent,
        ),
      )
    const before = await orders()
    const helm = await read()
    await toggle(true)
    await shot('mast')
    const helmLook = await move(34, -18)
    assert.ok(angle(helm, helmLook) > 0.01)
    assert.deepEqual(helmLook.pos, helm.pos)
    assert.deepEqual(await orders(), before)
    assert.equal(await page.textContent('.field-bearing b'), '123°')
    await wait('#quadrant')
    await press('Escape')
    await wait('#logbook[open]')
    await zoom(false)
    await action('files')
    await action('write')
    await action('read-voyage')
    await action('open-record')
    await wait('#quadrant')
    await still(false)
    console.log(kind, 'final, steering orders and save/load passed')

    await load('04-valdora')
    await action('apron')
    await wait('#location')
    await toggle(true)
    await shot('stairs')
    await press('Tab')
    await room('Airport apron')
    await zoom(false)
    await move(8, 41)
    await move(8, 41)
    await shot('field')
    await toggle(true)
    await shot('apron')
    await press('h')
    await wait('#quadrant')
    await zoom(false)
    await press('e')
    await wait('#to-helm')
    await press('Tab')
    await room('Freight hatch')
    await press('h')
    await wait('#quadrant')
    console.log(kind, 'stairs, apron and return to the wheel passed')

    await load()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await click('[data-title=sandbox]')
    await press('3')
    await wait('#location')
    await page.evaluate(() => (window.zooms = []))
    await toggle(true)
    await toggle(false)
    assert.ok((await page.evaluate(() => zooms)).every((n) => n === 1 || n === 7))
    for (const stop of [
      'Cargo hold',
      'Cabin 01',
      'B Deck landing',
      'Forward service',
      'Pilots’ cabin',
      'Promenade',
      'Scout bay',
    ]) {
      await press('Escape')
      await room(stop)
      await toggle(true)
      if (['Cargo hold', 'Cabin 01'].includes(stop)) await shot(stop.replace(' ', '-'))
      if (stop === 'Forward service') {
        await press('e')
        await zoom(false)
        await page.waitForTimeout(3700)
      } else if (stop === 'Scout bay') {
        await press('e')
        await zoom(false)
      } else await toggle(false)
    }
    console.log(
      kind,
      'reduced motion, hold, cabin, lower deck, ladder, bridge, promenade and scout handoff passed',
    )
    assert.deepEqual(errors, [])
  } catch (e) {
    await shot('error').catch(() => {})
    console.error(
      kind,
      errors,
      await page.evaluate(() => [window.pose, document.body.innerText.slice(0, 320)]),
    )
    throw e
  } finally {
    await page.close()
  }
}
try {
  if (!process.argv.includes('--offline')) await pass(false)
  if (!process.argv.includes('--served')) await pass(true)
} finally {
  await browser.close()
  await server.close()
}
