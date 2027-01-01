import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { passageBrowser } from './passage-browser.mjs'

// Read the submitted dome and rendered pixels in a shipping build. Only
// the Sandbox seed is pinned. The voyage must supply its own separate sky.
function observe() {
  try {
    localStorage.setItem('aurelia.sandboxSky', '700')
  } catch {
    // Some file readers deliberately provide no persistent storage.
  }
  const three = (window.__THREE_DEVTOOLS__ = new EventTarget())
  const canvas = document.createElement('canvas')
  canvas.width = 480
  canvas.height = 300
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  three.addEventListener('observe', ({ detail: scene }) => {
    if (!scene.isScene) return
    let sky, take
    scene.onAfterRender = (renderer, _, camera) => {
      if (renderer.getRenderTarget() || !camera.isPerspectiveCamera || renderer.domElement.id !== 'view')
        return
      if (!sky)
        scene.traverse((object) => {
          const uniforms = object.material?.uniforms
          if (uniforms?.aurora && uniforms?.luna && object.isMesh) sky = uniforms
        })
      if (!sky) return
      window.night = {
        power: sky.aurora.value.x,
        seconds: sky.aurora.value.y,
        shape: sky.aurora.value.z,
        shift: sky.aurora.value.w,
        lunar: sky.lunar.value,
        zoom: camera.zoom,
      }
      window.expose = () =>
        new Promise((resolve, reject) => {
          const id = setTimeout(() => reject(Error('The dome did not render')), 5000)
          take = (value) => {
            clearTimeout(id)
            resolve(value)
          }
        })
      if (!take) return
      ctx.drawImage(renderer.domElement, 0, 0, canvas.width, canvas.height)
      const image = ctx.getImageData(0, 0, canvas.width, canvas.height).data
      let green = 0,
        red = 0
      for (let i = 0; i < image.length; i += 4) {
        const r = image[i],
          g = image[i + 1],
          b = image[i + 2]
        if (g > r + 18 && g > b + 3) green++
        if (r > g + 18 && r > b + 8) red++
      }
      take({ ...window.night, green, red })
      take = null
    }
  })
}
const { browser, name } = await passageBrowser()
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })
const base = 'artifacts/lounge/aurora/' + name + '/'
mkdirSync(base, { recursive: true })
async function check(offline) {
  const kind = offline ? 'portable' : 'served'
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.setDefaultTimeout(15500)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || /GL_INVALID|feedback loop/i.test(m.text()))
      errors.push(m.text().slice(-800))
  })
  page.on('request', (r) => {
    if (offline && /^http/.test(r.url())) errors.push(r.url())
  })
  if (offline) await page.context().setOffline(true)
  await page.addInitScript(observe)
  const open = async () => {
    await page.goto(offline ? pathToFileURL('dist/Aurelia.html').href : server.resolvedUrls.local[0])
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
    await page.waitForSelector('#opening')
  }
  const click = (sel) => page.click(sel)
  const menu = (id) => click('[data-title=' + id + ']')
  const act = (id) => click('[data-action=' + id + ']')
  const press = (key) => page.keyboard.press(key)
  const wait = (sel) => page.waitForSelector(sel)
  const slider = page.getByRole('slider', { name: 'Aurora chance per night' })
  const selected = async (value) => {
    assert.equal(await slider.inputValue(), String(value))
    assert.equal(await page.textContent('#aurora-value'), value + '%')
  }
  const set = async (value) => {
    await slider.focus()
    if (value === 0 || value === 100) await press(value ? 'End' : 'Home')
    else await slider.fill(String(value))
    await selected(value)
  }
  const shots = {}
  const shot = async (label, clean = false) => {
    const hiding =
      clean && (await page.addStyleTag({ content: 'body > :not(canvas){opacity:0!important}' }))
    await page.waitForTimeout(170)
    shots[label] = await page.evaluate(() => window.expose())
    await page.screenshot({ path: base + kind + '-' + label + '.jpg', quality: 96 })
    if (hiding) await hiding.evaluate((el) => el.remove())
    assert.deepEqual(errors, [])
    return shots[label]
  }
  const sky = async (preset) => {
    await click('#clock-toggle')
    await page.selectOption('#sky-preset', preset)
    await press('Escape')
    await page.waitForSelector('#voyage', { state: 'hidden' })
  }
  try {
    await open()
    await menu('settings')
    await selected(35)
    // The title camera draws once, so there is no next frame to sample.
    await page.screenshot({ path: base + kind + '-settings.jpg', quality: 94 })
    await set(0)
    await click('#menu-back')
    await open()
    await menu('settings')
    await selected(0)
    await click('#menu-back')
    await menu('sandbox')
    await sky('1936-06-18T23:10')
    const off = await shot('dark', true)
    assert.equal(off.power, 0)
    await click('#help')
    await set(100)
    await click('#close')
    await page.waitForFunction(() => night.power > 0.2)
    await page.waitForTimeout(2100)
    const on = await shot('light', true)
    assert.ok(on.green > off.green + 1500 && on.red > off.red + 900, JSON.stringify({ on, off }))
    await press('2')
    const cut = await shot('cutaway', true)
    assert.equal(on.shape, cut.shape)
    assert.equal(on.seconds, cut.seconds)
    assert.ok(cut.green > 400)
    await press('1')
    await sky('1936-03-07T04:00')
    const moon = await shot('moon', true)
    assert.ok(moon.power > 0 && moon.lunar > 0.65)
    await sky('1936-06-01T03:27')
    assert.equal((await shot('dawn', true)).power, 0)
    await sky('1936-06-01T11:20')
    assert.equal((await shot('noon', true)).power, 0)
    await click('#to-menu')
    await menu('settings')
    await selected(100)
    await set(35)
    await click('#menu-back')
    await menu('load')
    await page.locator('#trip-import').setInputFiles('docs/aurora/northern-pass.json')
    await wait('#route-card')
    await page.waitForFunction(() => night.power > 0)
    const start = await shot('promenade')
    assert.equal(await page.textContent('#location span'), 'Promenade')
    assert.ok(start.green > 200 && start.shape !== on.shape)
    await press('b')
    await page.waitForFunction(() => night.zoom === 7)
    const view = await shot('glass')
    assert.ok(view.green > 2000)
    await page.waitForFunction(() =>
      document.querySelector('#route-card time').textContent.startsWith('00:00'),
    )
    const later = await shot('midnight')
    assert.equal(later.shape, start.shape)
    assert.ok(later.seconds > start.seconds && later.power > 0)
    await press('b')
    await press('Shift+Period')
    await page.waitForFunction(() => document.querySelector('#route-speed').textContent === '5×')
    await press('h')
    await wait('#quadrant')
    assert.equal((await shot('helm')).shape, start.shape)
    await press('1')
    await press('2')
    await press('3')
    await press('p')
    await wait('#logbook[open]')
    const paused = await page.evaluate(() => window.expose())
    await page.waitForTimeout(350)
    assert.deepEqual(await page.evaluate(() => night.seconds), paused.seconds)
    await act('files')
    await act('write')
    await act('read-voyage')
    await act('open-record')
    await wait('#quadrant')
    const restored = await page.evaluate(() => window.expose())
    assert.equal(restored.shape, start.shape)
    assert.equal(restored.shift, start.shift)
    assert.ok(restored.seconds >= paused.seconds && restored.seconds < paused.seconds + 2)
    assert.ok(restored.power > 0)
    // The reciprocal course puts sky, mast lights and instruments together.
    await open()
    await menu('load')
    await page.locator('#trip-import').setInputFiles('docs/aurora/seeburg.json')
    await wait('#beacon')
    await wait('#quadrant')
    const approach = await shot('approach')
    assert.ok(approach.power > 0 && approach.shape === start.shape)
    await press('b')
    await page.waitForFunction(() => night.zoom === 7)
    await shot('mast')
    assert.deepEqual(errors, [])
    writeFileSync(base + kind + '.json', JSON.stringify(shots, null, 2) + '\n')
    console.log(
      kind,
      'green and red pixels',
      on.green,
      on.red,
      'bridge, promenade, focus, midnight, pause, orbit, cutaway and reload passed',
    )
    return shots
  } catch (error) {
    console.log(errors, await page.evaluate(() => window.night))
    await page.screenshot({ path: base + kind + '-failure.jpg' })
    throw error
  } finally {
    await page.context().close()
  }
}
try {
  const a = await check(false)
  if (!process.argv.includes('--served-only')) {
    const b = await check(true)
    for (const id of ['light', 'moon', 'promenade', 'glass', 'helm', 'approach']) {
      assert.equal(a[id].shape, b[id].shape)
      assert.equal(a[id].shift, b[id].shift)
    }
  }
} finally {
  await browser.close()
  await server.close()
}
