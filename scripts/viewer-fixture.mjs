import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { preview } from 'vite'
import { passageBrowser } from './passage-browser.mjs'

// A test-only Three.js observer records the submitted camera and allocations.
// It never adds an interface to the shipped app or wraps the input handlers.
function instrument() {
  const events = (window.__THREE_DEVTOOLS__ = new EventTarget())
  let frames = 0
  events.addEventListener('observe', ({ detail: scene }) => {
    if (!scene.isScene) return
    scene.onAfterRender = (renderer, _, camera) => {
      if (renderer.getRenderTarget() || !camera.isPerspectiveCamera) return
      frames++
      window.screenPoint = (x, y, z) => {
        const p = camera.position.clone().set(x, y, z).project(camera)
        return [((p.x + 1) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2]
      }
      window.readView = () => {
        const angles = [],
          tail = [],
          sectors = [],
          panels = []
        scene.traverseVisible((n) => {
          if (n.userData.rotor) angles.push(n.rotation.x)
          if (n.userData.tailSurface) tail.push(n.rotation.y + n.rotation.z)
          if (n.userData.sector && n.material.emissiveIntensity > 0) sectors.push(n.name)
          if (n.userData.panel) panels.push(n.name)
        })
        return {
          frames,
          angles,
          tail,
          panels,
          sectors,
          position: camera.position.toArray(),
          anglesOfView: camera.quaternion.toArray(),
          zoom: camera.zoom,
          memory: { ...renderer.info.memory, shaders: renderer.info.programs.length },
        }
      }
    }
  })
}

export const portrait = { width: 390, height: 844 },
  landscape = { width: 844, height: 390 }
export async function inspectViewer(callback) {
  const { browser, name } = await passageBrowser()
  const server = await preview({
    preview: { host: '127.0.0.1', port: 0, open: false },
    logLevel: 'error',
  })
  const base = server.resolvedUrls.local[0] + '?experience=viewer'
  const out = 'artifacts/lounge/viewer/' + name + '/'
  mkdirSync(out, { recursive: true })
  const open = async (viewport = portrait, options = {}) => {
    const page = await browser.newPage({
      viewport,
      deviceScaleFactor: 2,
      hasTouch: true,
      isMobile: name !== 'firefox',
      ...options,
    })
    page.setDefaultTimeout(15000)
    const paths = [],
      errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('request', (r) => {
      if (r.url().startsWith('http')) paths.push(new URL(r.url()).pathname)
    })
    page.on('console', (m) => {
      if (m.type() === 'error' || /GL_INVALID|GLTFLoader|feedback loop/i.test(m.text()))
        errors.push(m.text().slice(-440))
    })
    await page.addInitScript(instrument)
    const ready = async () => {
      await page.waitForSelector('[data-ready=viewer] #view')
      await page.waitForFunction(() => window.readView && readView().frames >= 3)
    }
    const view = () => page.evaluate(() => readView())
    const shot = async (label) => {
      await page.waitForTimeout(300)
      await page.screenshot({ path: out + label + '.jpg', quality: 92 })
    }
    const cdp = name.includes('chromium') ? await page.context().newCDPSession(page) : null
    const swipe = async (start, end, steps = 15) => {
      const send = (type, t = 0) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints:
            type === 'touchEnd'
              ? []
              : start.map(([x, y], i) => ({
                  x: x + (end[i][0] - x) * t,
                  y: y + (end[i][1] - y) * t,
                  id: i + 1,
                })),
        })
      await send('touchStart')
      for (let i = 1; i <= steps; i++) await send('touchMove', i / steps)
      await send('touchEnd')
    }
    const finish = async () => {
      assert.deepEqual(errors, [])
      assert.deepEqual(
        paths.filter((p) => /aurelia\.glb|deck\.json|\.mp3$|\.bin$|\/assets\/main-/.test(p)),
        [],
      )
      await page.close()
    }
    return { page, paths, errors, ready, view, shot, cdp, swipe, finish }
  }
  try {
    await callback({ open, base, out, name, browser })
  } finally {
    await browser.close()
    await server.close()
  }
}

export function samePose(a, b) {
  const pose = (x) => [...x.position, ...x.anglesOfView, x.zoom].map((n) => Number(n.toFixed(5)))
  assert.deepEqual(pose(a), pose(b))
}
