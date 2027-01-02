// Use the last few seconds of the Falkenau approach. Keep the saved heading,
// sky and helm input identical in the archive and in the current build.
// node scripts/apron-approach.mjs --root=artifacts/lounge/rollout/baseline --label=before --width=1600
// node scripts/apron-approach.mjs --label=after --width=1600 --compare=before
// Add --publish to both commands for review JPEGs, or --hud to keep controls.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { option, watch } from './night-watch-fixture.mjs'

const label = option('label', option('root') ? 'before' : 'after')
const folder = join('artifacts/lounge/rollout/apron', label)
const docs = join('docs/night-watch/apron', label)
const save = 'docs/night-watch/apron/saves/approach-falkenau.json'
const { state: start } = JSON.parse(readFileSync(save))
const publish = process.argv.includes('--publish')
const compare = option('compare', '')
const reference = compare && JSON.parse(readFileSync(join(folder, '..', compare, 'approach.json')))
const shots = {}
mkdirSync(folder, { recursive: true })
if (publish) mkdirSync(docs, { recursive: true })

await watch(
  async (page, errors) => {
    // The shared importer leaves the wheel for interior comparisons.
    await page.keyboard.press('h')
    await page.waitForSelector('body.at-wheel #quadrant')
    if (!process.argv.includes('--hud'))
      await page.addStyleTag({ content: 'body > :not(canvas) {visibility:hidden!important}' })

    let elapsed = 0
    async function advance(ticks) {
      elapsed += ticks
      await page.evaluate(async (ticks) => {
        const { trip } = lounge.passage
        // Feed the normal frame loop once. Further renders can settle the
        // camera and reflections without advancing the simulation.
        trip.clock.frameDelta = () => {
          trip.clock.frameDelta = () => 0
          return (ticks * 1000) / 60
        }
        await framesOfGame(8)
      }, ticks)
    }
    async function capture(name, phase) {
      const state = await page.evaluate(() => {
        const {
          camera,
          sky,
          walk,
          passage: { trip },
        } = lounge
        return {
          steps: trip.steps,
          utc: trip.clock.utcMs,
          port: trip.port,
          to: trip.to,
          phase: trip.phase,
          wheel: trip.helm && walk.active && walk.onBridge,
          range: trip.approach.range,
          until: trip.line?.until ?? 0,
          observer: trip.clock.observer,
          moon: sky.moon.elevation,
          camera: [...camera.position, ...camera.quaternion].map((x) => +x.toFixed(5)),
        }
      })
      assert.deepEqual(errors, [])
      assert.equal(state.to, 'falkenau')
      assert.equal(state.phase, phase)
      assert.equal(state.steps, start.steps + elapsed)
      assert.equal(state.utc, start.clock.utcMs + Math.round((elapsed * 1000) / 60))
      assert.ok(state.moon > 20)
      if (reference) assert.deepEqual(state, reference[name], 'Match ' + name)
      shots[name] = state
      console.log(name, state.phase, new Date(state.utc).toISOString(), state.range.toFixed(2) + ' m')
      await page.screenshot({ path: join(folder, name + '.png') })
      if (publish) await page.screenshot({ path: join(docs, name + '.jpg'), quality: 93 })
      return state
    }

    await advance(120)
    const approach = await capture('approach-wheel', 'cruise')
    assert.ok(approach.wheel && approach.range > 40 && approach.range < 50)
    await page.keyboard.press('l')
    const winchTicks = 240
    await advance(winchTicks)
    const winch = await capture('approach-winch', 'hauling')
    assert.ok(!winch.wheel && winch.range < approach.range)
    // Render the last tick of the moving dolly before the winch releases
    // the camera. Jumping directly to secured would freeze an earlier angle.
    await advance(Math.ceil(winch.until * 60) - winchTicks - 1)
    await advance(13)
    const secured = await capture('approach-secured', 'secured')
    assert.notDeepEqual(secured.camera, winch.camera)
    assert.equal(secured.port, 'falkenau')
    assert.ok(secured.range < 0.01)
  },
  { save },
)
writeFileSync(join(folder, 'approach.json'), JSON.stringify(shots, null, 2))
