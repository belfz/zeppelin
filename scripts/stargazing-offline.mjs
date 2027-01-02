// Run after npm run build. Import each lookout through the real desktop menu.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { openGame, passageBrowser, recordCamera } from './passage-browser.mjs'

const { browser } = await passageBrowser()
const stops = ['stars/orion', 'stars/sisters', 'stars/dipper', 'stars/cassiopeia']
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
      await page.addInitScript(recordCamera)
      await openGame(page, address)
      await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
      await page.click('[data-title=load]')
      const source = 'docs/stargazing/' + name + '.json'
      const { cabin } = JSON.parse(readFileSync(source))
      await page.setInputFiles('#trip-import', source)
      await page.waitForSelector('#location')
      const expected = cabin.walk
      await page.waitForFunction(
        ({ yaw, pitch }) =>
          window.pose && Math.abs(pose.yaw - yaw) < 0.001 && Math.abs(pose.pitch - pitch) < 0.001,
        expected,
      )
      if (name === 'stars/sisters') {
        await page.keyboard.press('b')
        await page.waitForFunction(() => pose.zoom === 7)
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
