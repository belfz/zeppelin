import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium, firefox, webkit } from 'playwright'

// Keep the same launch options and separate captures for every run of
// the portable save, pause menu and collision exercises.
export async function passageBrowser() {
  const engine = process.argv.includes('--webkit')
    ? webkit
    : process.argv.includes('--firefox')
      ? firefox
      : chromium
  const custom = engine === chromium && process.env.AURELIA_CHROMIUM
  const options =
    engine !== chromium
      ? {}
      : custom
        ? { executablePath: custom }
        : { channel: existsSync(chromium.executablePath()) ? 'chromium' : 'chrome' }
  const browser = await engine.launch(options)
  const name = custom ? 'other-chromium' : engine.name()
  console.log(name, browser.version())
  return { browser, name }
}

// Exercise the existing touch controls as an explicit full game download.
// Keep served desktop tests on the default route and the offline file unchanged.
export async function openGame(page, address, touch) {
  const url = new URL(address)
  const optIn = touch && url.protocol !== 'file:'
  if (optIn) url.searchParams.set('experience', 'desktop')
  await page.goto(url.href)
  if (optIn) {
    await page.waitForSelector('#start-game:visible, #opening:visible', { timeout: 45000 })
    if (await page.isVisible('#start-game')) await page.tap('#start-game')
  }
}

// Read the telegraph itself. Airspeed can keep changing after a lost key.
export async function checkHeldOrder(page, key, switchCamera) {
  const selector = '#quadrant [data-value=order]'
  const order = async () => parseInt(await page.textContent(selector), 10)
  const view = () => page.getAttribute('nav [aria-pressed=true]', 'data-mode')
  const moving = (from) =>
    page.waitForFunction(
      ({ selector, from, sign }) =>
        sign * (parseInt(document.querySelector(selector).textContent, 10) - from) >= 3,
      { selector, from, sign: key === 'w' ? 1 : -1 },
      { timeout: 3000 },
    )
  const start = await order()
  const initial = await view()
  await page.keyboard.down(key)
  try {
    await moving(start)
    await switchCamera()
    assert.equal(await view(), initial === 'exterior' ? 'interior' : 'exterior')
    await moving(await order())
  } finally {
    await page.keyboard.up(key)
  }
  const released = await order()
  // Give the simulation time to advance with no key held, even on a slow GPU.
  const clock = await page.textContent('#route-card time')
  await page.waitForTimeout(300)
  await page.waitForFunction((t) => document.querySelector('#route-card time').textContent !== t, clock)
  assert.equal(await order(), released, 'Engine order changed after keyup in the other view')
}

// Observe the actual submitted view. No teleportation, time overrides or
// writable game interface in either shipping build.
export function recordCamera() {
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
        yaw: -camera.rotation.y,
        pitch: camera.rotation.x,
        zoom: camera.zoom,
        near: camera.near,
        fov: camera.fov,
        projection: camera.projectionMatrix.elements[5],
      }
    }
  })
}
