// Run after npm run build. Import each lookout through the real desktop menu.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { openGame, passageBrowser, recordCamera } from './passage-browser.mjs'
import { skyAt } from '../src/astronomy.js'

const { browser } = await passageBrowser()
const stops = [
  'stars/orion',
  'stars/sisters',
  'stars/dipper',
  'stars/cassiopeia',
  'band/cygnus',
  'band/rift',
  'band/scutum',
  'band/south',
  'band/starboard',
]

// Inspect shipping scene objects via the Three devtools event, without a
// game hook. Report one active dome, its texture and the submitted rotation.
function checkSky() {
  window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: scene }) => {
    if (!scene.isScene) return
    const previous = scene.onAfterRender
    scene.onAfterRender = function (renderer, scene, camera) {
      previous.apply(this, arguments)
      if (renderer.getRenderTarget() || !camera.isPerspectiveCamera || renderer.domElement.id !== 'view')
        return
      const domes = scene.children.flatMap((group) =>
        group.children.filter((node) => node.isMesh && node.material?.uniforms?.milkyWay),
      )
      if (domes.length !== 1) return
      const { eqToShip, milkyWay } = domes[0].material.uniforms
      const stars = domes[0].parent.children.find(
        (node) => node.isPoints && node.geometry.attributes.photometry,
      )
      const image = milkyWay.value.image
      window.starMap = {
        inline: image.src.startsWith('data:image/webp'),
        matrix: eqToShip.value.toArray(),
        width: image.width,
        height: image.height,
        points: stars.geometry.drawRange.count,
      }
    }
  })
}
let server
try {
  server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })
  for (const offline of [true, false]) {
    const target = offline ? 'file' : 'site'
    const address = offline ? pathToFileURL('dist/Aurelia.html').href : server.resolvedUrls.local[0]
    const path = 'artifacts/lounge/stargazing/' + target
    mkdirSync(path, { recursive: true })
    for (const name of stops) {
      const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
      await page.context().setOffline(offline)
      const failures = [],
        sky = []
      page.on('pageerror', (e) => failures.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error') failures.push(m.text().slice(-800))
      })
      page.on('request', (r) => {
        if (!/^https?:/.test(r.url())) return
        const url = new URL(r.url())
        if (offline || url.origin !== new URL(address).origin) failures.push(r.url())
        if (/stars|moon|alps|clouds|milky-way/.test(url.pathname)) sky.push(url.pathname)
      })
      await page.addInitScript({
        content: '(' + recordCamera.toString() + ')();(' + checkSky.toString() + ')()',
      })
      await openGame(page, address)
      await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
      await page.click('[data-title=load]')
      const source = 'docs/stargazing/' + name + '.json'
      const { cabin, state } = JSON.parse(readFileSync(source))
      await page.setInputFiles('#trip-import', source)
      await page.waitForSelector('#location')
      const expected = cabin.walk
      await page.waitForFunction(
        ({ yaw, pitch }) =>
          window.pose && Math.abs(pose.yaw - yaw) < 0.001 && Math.abs(pose.pitch - pitch) < 0.001,
        expected,
      )
      const restored = await page.evaluate(() => window.starMap)
      assert.ok(restored?.inline)
      assert.deepEqual([restored.width, restored.height], [6144, 960])
      assert.equal(restored.points, 5070)
      // Allow the live cruise to cover the first metres after loading.
      const initial = skyAt(state.clock).stars
      const error = Math.max(...initial.map((v, i) => Math.abs(v - restored.matrix[i])))
      assert.ok(error < 0.002, name + ' celestial rotation drift ' + error)
      if (['stars/sisters', 'band/rift', 'band/scutum'].includes(name)) {
        await page.keyboard.press('b')
        await page.waitForFunction(() => pose.zoom === 7)
        assert.equal(await page.evaluate(() => starMap.points), 99049)
        if (name.startsWith('band/')) {
          await page.screenshot({ path: path + '/' + name.split('/')[1] + '-7x.png' })
          await page.keyboard.press('b')
          await page.waitForFunction(() => pose.zoom === 1)
          assert.equal(await page.evaluate(() => starMap.points), 5070)
        }
      }
      await page.screenshot({ path: path + '/' + name.split('/')[1] + '.png' })
      assert.deepEqual(failures, [])
      assert.deepEqual(
        sky.sort(),
        offline ? [] : ['/alps.jpg', '/clouds.jpg', '/moon.jpg', '/stars.json'],
      )
      console.log(target, name, sky.length, 'sky requests')
      await page.close()
    }
  }
} finally {
  await server?.close()
  await browser.close()
}
