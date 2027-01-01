// Run from the project root. --root=... can point to an archived edition.
// Keep the observed route, camera, UTC and game settings identical between editions.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build, preview } from 'vite'
import { passageBrowser } from './passage-browser.mjs'

export const option = (name, fallback) =>
  process.argv.find((arg) => arg.startsWith('--' + name + '='))?.split('=')[1] ?? fallback
export const destination = resolve('artifacts/lounge/night-watch', option('label', 'after'))
export const clocks = {
  moonless: '1936-06-19T23:15:00Z',
  moon: '1936-06-05T00:00:00Z',
  september: '1936-09-01T20:30:00Z',
  dusk: '1936-06-01T19:45:00Z',
  day: '1936-06-01T11:20:00Z',
}
export const views = {
  ladder: [46.9, -0.06, -Math.PI / 2, -0.22],
  wheel: [41.37, 0.34, -Math.PI / 2, -0.32],
  course: [41.37, 0.34, -Math.PI / 2, -0.16],
  chart: [44.8, 0.36, 0.12, -0.64],
  controls: [44.52, -0.24, -1.42, -0.35],
  aisle: [46.5, 0.15, -1.78, -0.57],
  aft: [41.4, 0.38, 1.51, -0.18],
  switches: [45.03, 0.15, 0.02, -0.22],
  floor: [46.1, -0.53, -1.1, -0.91],
  glass: [43.5, -0.05, -0.05, 0.08],
  sweep: [46.79, 0.04, -1.62, -0.43],
}

// Keep the game loop intact but advance it explicitly for route replays.
// Install before navigation so no frame of the real walk gets dropped.
export async function captureLoop(page) {
  await page.addInitScript(() => {
    window.__THREE_DEVTOOLS__ = new EventTarget()
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: renderer }) => {
      if (!renderer.isWebGLRenderer || renderer.domElement.id !== 'view') return
      const set = renderer.setAnimationLoop.bind(renderer)
      renderer.setAnimationLoop = (callback) => {
        if (callback) window.frameCallback = callback
        set(callback)
      }
    })
  })
}

export async function watch(inspect, options = {}) {
  const root = resolve(option('root', '.'))
  mkdirSync(destination, { recursive: true })
  const outDir = mkdtempSync(join(tmpdir(), 'aurelia-night-'))
  const config = { root, mode: 'baseline', build: { outDir, emptyOutDir: true }, logLevel: 'error' }
  let browser, server
  try {
    await build(config)
    server = await preview({ ...config, preview: { host: '127.0.0.1', port: 0, open: false } })
    ;({ browser } = await passageBrowser())
    const width = Number(option('width', 1600))
    const page = await browser.newPage({ viewport: { width, height: Math.round((width * 9) / 16) } })
    const errors = []
    page.setDefaultTimeout(30000)
    page.on('pageerror', (err) => {
      errors.push(err.message)
      console.error(err.message)
    })
    page.on('console', (m) => {
      if (m.type() === 'error' || m.text().includes('GL_INVALID')) {
        errors.push(m.text())
        console.error(m.text().slice(-1900))
      }
    })
    await options.setup?.(page)
    await page.goto(server.resolvedUrls.local[0])
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
    await page.evaluate(() => {
      const scale = document.querySelector('#render-scale')
      scale.value = 'native'
      scale.dispatchEvent(new Event('change'))
      lounge.lighting.update({ automatic: true })
      // Freeze the shared clock before import. Waiting for the first HUD
      // frame can otherwise let a 20× save fly a few metres in one edition.
      const prototype = Object.getPrototypeOf(lounge.voyage)
      const nextFrame = prototype.frameDelta
      lounge.restoreClock = () => {
        prototype.frameDelta = nextFrame
      }
      prototype.frameDelta = () => 0
      lounge.passage.enter('load')
    })
    await page.setInputFiles('#trip-import', options.save ?? 'docs/express/saves/express/schedule.json')
    if (options.onFoot) {
      await page.waitForFunction(() => lounge.passage.trip?.port && lounge.walk.active)
    } else await page.waitForSelector('body.at-wheel #quadrant', { timeout: 45000 })
    await page.evaluate(
      ({ clocks, views }) => {
        const L = window.lounge
        const trip = L.passage.trip
        trip.setCompression(1)
        trip.clock.frameDelta = () => 0
        L.restoreClock()
        L.aurora.chance = 0
        L.endRender = (sky) => {
          L.sky = sky
        }
        window.framesOfGame = async (n = 1) => {
          while (n-- > 0) await new Promise(requestAnimationFrame)
        }
        window.stageWatch = async ({
          time = 'moonless',
          view = 'ladder',
          heading = 90,
          bridge = 0,
          instruments = 0,
          mode = 'adaptive',
          adapt = 24,
          offset = 0,
        }) => {
          const { walk, lighting, eyes } = L
          const { circuits } = lighting
          const [x, y, yaw, pitch] = Array.isArray(view) ? view : views[view]
          Object.assign(walk, { x, y, yaw, pitch })
          trip.clock.setCalendar(Date.parse(clocks[time] ?? time))
          trip.ship.heading = trip.ship.setHeading = heading
          trip.clock.setObserver({ ...trip.clock.observer, heading })
          circuits.setLevel('bridge', bridge)
          circuits.setLevel('instruments', instruments)
          for (const [id, value] of [
            ['adaptation', mode],
            ['exposure', offset],
          ]) {
            const field = document.querySelector('#' + id)
            field.value = value
            field.dispatchEvent(new Event(id === 'exposure' ? 'input' : 'change'))
          }
          await framesOfGame(3)
          if (eyes) {
            eyes.bridgeEV = 0
            // Advance the actual eye response without waiting at each camera stop.
            for (let n = 0; n < Math.round(adapt * 60); n++)
              eyes.bridgeGain(true, L.sky, circuits, 1 / 60)
          }
          L.switches.update(1)
          await framesOfGame(3)
          const { sun, moon } = L.sky
          return {
            x,
            y,
            yaw,
            pitch,
            observer: { ...trip.clock.observer },
            utc: trip.clock.utcMs,
            heading: L.sky.heading,
            sun: sun.elevation,
            moon: moon.elevation,
            azimuth: moon.azimuth,
            fraction: moon.fraction,
            gain: lighting.bridgeGain?.value,
            exposure: L.renderer.toneMappingExposure,
          }
        }
      },
      { clocks, views },
    )
    if (!options.onFoot) {
      await page.keyboard.press('e')
      await page.waitForFunction(
        () => lounge.walk.active && lounge.walk.onBridge && !lounge.passage.trip.helm,
      )
    }
    await page.evaluate(() => document.fonts.ready)
    await inspect(page, errors)
    assert.deepEqual(errors, [])
  } finally {
    await browser?.close()
    await server?.close()
    rmSync(outDir, { recursive: true })
  }
}
