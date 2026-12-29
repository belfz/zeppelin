// The hosted runtime must be selected before any large transfer or renderer creation.
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { passageBrowser } from './passage-browser.mjs'
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })
const { browser, name } = await passageBrowser()
const desktop = { viewport: { width: 520, height: 810 } }
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: name !== 'firefox' }
const tablet = {
  ...phone,
  viewport: { width: 1024, height: 810 },
  userAgent:
    'Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Safari/605.1.15',
}
const base = server.resolvedUrls.local[0]
async function exercise({ device, query = '', mode, deny = false, hybrid = false, choice }) {
  const page = await browser.newPage(device)
  const paths = [],
    errors = []
  page.setDefaultTimeout(45000)
  page.on('request', (req) => {
    if (req.url().startsWith('http')) paths.push(new URL(req.url()).pathname)
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(-300))
  })
  await page.addInitScript(
    ({ deny, hybrid }) => {
      if (deny)
        Object.defineProperty(window, 'sessionStorage', {
          get() {
            throw Error('denied')
          },
        })
      if (hybrid) {
        // Match a touchscreen laptop with a trackpad. Even with the
        // same trackpad signals, an iPad should wait for consent.
        Object.defineProperty(navigator, 'platform', { get: () => 'Win32' })
        Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 10 })
        const media = window.matchMedia.bind(window)
        window.matchMedia = (q) => (q === '(any-pointer: fine)' ? { matches: true } : media(q))
      }
      const canvases = new Set()
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
        if (kind === 'webgl2') canvases.add(this)
        return get.call(this, kind, ...args)
      }
      window.rendererCount = () => canvases.size
    },
    { deny, hybrid },
  )
  const heavy = (paths) =>
    paths.filter((path) => /\.(?:glb|mp3|jpg|webp|json|bin)$|\/assets\/(?:start|main)-/.test(path))
  try {
    await page.goto(base + query)
    if (choice) {
      await page.waitForSelector('#choose-experience')
      assert.match(await page.textContent('#choose-experience'), /keyboard and mouse/)
      assert.deepEqual(heavy(paths), [])
      assert.equal(await page.evaluate(() => window.rendererCount()), 0)
      await page.click('#start-' + choice)
    }
    const viewer = mode === 'viewer'
    await page.waitForSelector(viewer ? '[data-ready=viewer] #view' : '#opening')
    await page.waitForSelector('#loading', { state: 'hidden' })
    assert.equal(await page.evaluate(() => document.body.dataset.experience), mode)
    const w = page.viewportSize()
    await page.setViewportSize({ width: w.height, height: w.width })
    await page.evaluate(() => dispatchEvent(new Event('fullscreenchange')))
    await page.waitForTimeout(300)
    assert.equal(await page.evaluate(() => document.body.dataset.experience), mode)
    assert.equal(paths.filter((p) => p === '/aurelia.glb').length, viewer ? 0 : 1)
    assert.equal(await page.evaluate(() => window.rendererCount()), 1)
    const other = viewer ? 'main' : 'start'
    assert.ok(!paths.some((p) => p.startsWith('/assets/' + other + '-')), paths.join(','))
    if (viewer) {
      assert.deepEqual(paths.filter((p) => /\.(?:glb|json|jpg|mp3|bin)$/.test(p)).sort(), [
        '/alps.jpg',
        '/clouds.jpg',
        '/exterior.glb',
        '/moon.jpg',
        '/stars.json',
      ])
    } else if (choice) {
      await page.click('#sail')
      await page.click('[data-action=start]')
      await page.waitForSelector('#quadrant')
      await page.setViewportSize(w)
      await page.keyboard.press('p')
      await page.click('[data-action=viewer]')
      await page.waitForSelector('#opening')
      assert.equal(await page.evaluate(() => window.rendererCount()), 1)
    }
    assert.deepEqual(errors, [])
    console.log(
      w.width,
      w.height,
      query || 'default',
      hybrid ? 'hybrid' : '',
      deny ? 'no session storage' : '',
      mode,
    )
  } finally {
    await page.close()
  }
}
try {
  await exercise({ device: desktop, mode: 'desktop' })
  await exercise({ device: phone, mode: 'viewer' })
  await exercise({
    device: {
      ...phone,
      userAgent: 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/135 Mobile Safari/537.36',
    },
    mode: 'viewer',
    hybrid: true,
  })
  await exercise({ device: tablet, mode: 'viewer', hybrid: true })
  await exercise({ device: phone, mode: 'desktop', hybrid: true })
  await exercise({
    device: tablet,
    query: '?experience=desktop',
    mode: 'desktop',
    choice: 'game',
    deny: true,
  })
  await exercise({ device: desktop, query: '?experience=viewer', mode: 'viewer' })
  await exercise({
    device: phone,
    query: '?experience=choose',
    mode: 'viewer',
    choice: 'viewer',
    deny: true,
  })
} finally {
  await browser.close()
  await server.close()
}
