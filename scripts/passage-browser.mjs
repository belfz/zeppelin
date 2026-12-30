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
