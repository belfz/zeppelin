// Sample the same walk, voyage and geometry in the bridge build and in the
// current game. Use --root=... for an archive and --publish for review JPEGs.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { watch, option, clocks } from './night-watch-fixture.mjs'

export async function setupRooms(page) {
  await page.addStyleTag({ content: 'body > :not(canvas) {visibility:hidden!important}' })
  await page.evaluate((clocks) => {
    const { walk, passage, lighting, eyes, doors, renderer, switches } = lounge
    const { trip } = passage
    const { circuits } = lighting
    const initialDoors = doors.snapshot()
    const initialLevels = circuits.toJSON()
    const field = (name, value, event = 'change') => {
      const input = document.getElementById(name)
      input.value = value
      input.dispatchEvent(new Event(event))
    }
    window.visitRoom = async ({
      pose,
      time = 'moonless',
      heading = 90,
      lamps = {},
      master = true,
      shutters = {},
      mode = 'adaptive',
      offset = 0,
      adapt = 24,
      orbit = null,
    }) => {
      if (!walk.active) document.querySelector('nav [data-mode="interior"]').click()
      const [x, y, yaw, pitch, level = null] = pose
      const onBridge = level === 'bridge'
      Object.assign(walk, { x, y, yaw, pitch, level: onBridge ? null : level, onBridge, bob: 0 })
      trip.clock.setCalendar(Date.parse(clocks[time] ?? time))
      trip.ship.heading = trip.ship.setHeading = heading
      trip.clock.setObserver({ ...trip.clock.observer, heading })
      doors.restore(
        initialDoors.map((d) => {
          const phase = shutters[d.number] ?? d.phase
          return { ...d, phase, goal: phase }
        }),
      )
      circuits.restore(initialLevels)
      for (const [id, value] of Object.entries(lamps)) circuits.setLevel(id, value)
      circuits.setMaster(master)
      field('adaptation', mode)
      field('exposure', offset, 'input')
      switches.update(1)
      await framesOfGame(4)
      // Advance the same metering function at a known frame rate. The
      // original build used the slow response on the bridge alone.
      eyes.bridgeEV = 0
      if (eyes.watchGain)
        for (let n = 0; n < Math.round(adapt * 60); n++)
          eyes.watchGain(walk, lounge.sky, circuits, 1 / 60)
      await framesOfGame(3)
      if (orbit) {
        document.querySelector('nav [data-mode="exterior"]').click()
        await framesOfGame(3)
        lounge.controls.target.set(...orbit[0])
        lounge.camera.position.set(...orbit[1])
        lounge.controls.update()
        await framesOfGame(4)
      }
      const { sun, moon } = lounge.sky
      return {
        pose: [walk.x, walk.y, walk.yaw, walk.pitch, walk.onBridge ? 'bridge' : walk.level],
        utc: trip.clock.utcMs,
        observer: trip.clock.observer,
        sun: sun.elevation,
        moon: moon.elevation,
        degrees: moon.azimuth,
        lamps,
        master,
        shutters,
        mode,
        offset,
        ...(orbit ? { orbit } : {}),
        exposure: renderer.toneMappingExposure,
      }
    }
    // Read the same small rectangle in the WebGL canvas on each visit.
    window.readRoom = (areas) =>
      new Promise((resolve) => {
        const end = lounge.endRender
        lounge.endRender = (sky) => {
          lounge.endRender = end
          end(sky)
          const canvas = renderer.domElement
          const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
          const w = (ctx.canvas.width = canvas.width),
            h = (ctx.canvas.height = canvas.height)
          ctx.drawImage(canvas, 0, 0)
          const sample = ([x, y, width, height]) => {
            const { data } = ctx.getImageData(
              Math.round(w * x),
              Math.round(h * y),
              Math.round(w * width),
              Math.round(h * height),
            )
            let luma = 0
            for (let i = 0; i < data.length; i += 4)
              luma += data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722
            return +((luma * 4) / data.length).toFixed(2)
          }
          resolve(
            Object.fromEntries(
              Object.entries({ frame: [0, 0, 1, 1], ...areas }).map(([name, rect]) => [
                name,
                sample(rect),
              ]),
            ),
          )
        }
      })
  }, clocks)
}

export async function inspectRooms(area, scenes, { save, check, setup, exercise, probes = {} } = {}) {
  const reference = option('root', '')
  const label = option('label', reference ? 'before' : 'after')
  const folder = join('artifacts/lounge/rollout', area, label)
  const publish = process.argv.includes('--publish')
  const docs = join('docs/night-watch', area, label)
  const compare = option('compare', '')
  const old = compare
    ? JSON.parse(readFileSync(join('artifacts/lounge/rollout', area, compare, 'conditions.json')))
    : null
  mkdirSync(folder, { recursive: true })
  if (publish) mkdirSync(docs, { recursive: true })
  const keys = option('shots', Object.keys(scenes).join(',')).split(',')
  const result = {}
  for (const key of keys) assert.ok(scenes[key], key)
  const groups = Map.groupBy(keys, (key) => scenes[key].save ?? save)
  for (const [path, views] of groups)
    await watch(
      async (page, errors) => {
        await setupRooms(page)
        await setup?.(page, path)
        for (const key of views) {
          const { publish: include, save: source, ...scene } = scenes[key]
          const reading = await page.evaluate((opts) => visitRoom(opts), scene)
          const { exposure, ...state } = reading
          if (source) state.save = source
          if (old) assert.deepEqual(state, old[key].state, key + ' must be matched')
          await page.waitForTimeout(170)
          await page.evaluate(() => framesOfGame(2))
          assert.deepEqual(errors, [])
          const light = await page.evaluate((rects) => readRoom(rects), probes[key] ?? {})
          result[key] = { state, exposure, light }
          console.log(key, JSON.stringify(light))
          await page.screenshot({ path: join(folder, key + '.png') })
          if (publish && include) await page.screenshot({ path: join(docs, key + '.jpg'), quality: 93 })
        }
        if (!reference && exercise) await exercise(page, errors, path)
      },
      { save: path },
    )
  writeFileSync(join(folder, 'conditions.json'), JSON.stringify(result, null, 2))
  if (!reference && keys.length === Object.keys(scenes).length) check?.(result, old)
}
