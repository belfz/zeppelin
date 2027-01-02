// Walk from the dock to station 172. --record saves every real render for
// the uncut film, with timestamps for the game's own sound effects.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { watch, captureLoop, option } from './night-watch-fixture.mjs'
import { nightWalkSave, installNightWalk } from './night-walk-route.mjs'

const fps = 30
const record = process.argv.includes('--record')
const folder = join('artifacts/lounge/rollout/footage', option('take', 'walk'))
mkdirSync(folder, { recursive: true })
const save = nightWalkSave()
if (process.argv.includes('--publish')) {
  mkdirSync('docs/night-watch/rollout/saves', { recursive: true })
  writeFileSync('docs/night-watch/rollout/saves/apron.json', save)
}

await watch(
  async (page) => {
    await page.evaluate((fps) => {
      const {
        renderer,
        passage: { trip },
        lighting,
        ambience,
        walk,
        eyes,
      } = lounge
      renderer.setAnimationLoop(null)
      const adaptive = document.querySelector('#adaptation')
      adaptive.value = 'adaptive'
      adaptive.dispatchEvent(new Event('change'))
      const dt = 1000 / fps
      let now = performance.now() + 20
      Object.defineProperty(performance, 'now', { value: () => now, configurable: true })
      window.render = () => frameCallback((now += dt))
      for (let i = 0; i < 8; i++) render()
      if (eyes.mode !== 'adaptive' || !lighting.settings.automatic || walk.level !== 'apron')
        throw Error('Missing start conditions')
      // Save the actual simulation cues, including individual rungs. The
      // renderer can take longer or shorter than one real second per second.
      window.cues = []
      ambience.footfall = (_, speed, kind) => cues.push({ speed, kind: kind ?? 'walk' })
      ambience.relay = (station, _, on) => cues.push({ station, on })
      ambience.click = ({ x, z }, _, on) => cues.push({ click: { x, z }, on })
      trip.clock.frameDelta = () => dt
    }, fps)
    const { frames, events } = await page.evaluate(installNightWalk, { fps })
    writeFileSync(join(folder, 'chapters.json'), JSON.stringify(events, null, 2))
    const history = []
    let last
    const batch = record ? 6 : 45
    for (let i = 0; i < frames; i += batch) {
      const chunk = await page.evaluate(
        ({ i, stop, record }) => {
          const {
            renderer,
            camera,
            walk,
            lighting,
            passage: { trip },
          } = lounge
          const result = []
          for (let f = i; f < stop; f++) {
            if (!nightWalk.step()) throw Error('Walk ended at ' + f)
            render()
            const frame = {
              section: nightWalk.section,
              x: walk.x,
              y: walk.y,
              yaw: walk.yaw,
              onBridge: walk.onBridge,
              location: walk.level,
              lights: lighting.circuits.litRows,
              alarm: lighting.circuits.tripped,
              camera: camera.position.toArray(),
              gain: lighting.watchLight.value.z,
              exposure: renderer.toneMappingExposure,
              utc: trip.clock.utcMs,
              cues: cues.splice(0),
            }
            const jpeg = record ? renderer.domElement.toDataURL('image/jpeg', 0.965).split(',')[1] : null
            result.push({ frame, jpeg })
          }
          return result
        },
        { i, stop: Math.min(frames, i + batch), record },
      )
      for (const { frame, jpeg } of chunk) {
        if (jpeg)
          writeFileSync(
            join(folder, String(history.length).padStart(4, '0') + '.jpg'),
            Buffer.from(jpeg, 'base64'),
          )
        if (frame.section !== last) {
          console.log(history.length, frame.section, frame.gain.toFixed(2))
          last = frame.section
        }
        history.push(frame)
      }
    }
    writeFileSync(join(folder, 'frames.json'), JSON.stringify(history))
    assert.equal(await page.evaluate(() => nightWalk.step()), false)
    assert.equal(history.length, frames)
    const lastFrame = history.at(-1)
    assert.equal(lastFrame.section, 'Aft gallery')
    assert.ok(Math.abs(lastFrame.x - 172) < 0.01)
    assert.ok(!history.some((s) => s.alarm))
    assert.equal(events.filter((x) => x.action).length, 9)
    const cues = history.flatMap((f) => f.cues)
    assert.equal(cues.filter((c) => c.station).length, 30)
    const total = (lastFrame.utc - history[0].utc) / 1000
    assert.ok(Math.abs(total - (frames - 1) / fps) < 0.05)
    const changes = history.slice(1).map((f, i) => {
      const earlier = history[i]
      const gain = Math.abs(Math.log2(f.gain / earlier.gain))
      const global = Math.abs(Math.log2(f.exposure / earlier.exposure))
      const move = Math.hypot(...f.camera.map((v, k) => v - earlier.camera[k]))
      return { gain, global, move }
    })
    const max = (key) => Math.max(...changes.map((c) => c[key]))
    console.log({
      frames,
      seconds: total + 1 / fps,
      cues: cues.length,
      metres: changes.reduce((m, c) => m + c.move, 0),
      maxStep: max('move'),
      maxGainEV: max('gain'),
      maxGlobalEV: max('global'),
    })
    assert.ok(max('move') < 0.2 && max('gain') < 0.1 && max('global') < 0.02)
  },
  {
    save: { name: 'apron.json', mimeType: 'application/json', buffer: Buffer.from(save) },
    onFoot: true,
    setup: captureLoop,
  },
)
