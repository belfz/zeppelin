// Capture the real apron and exterior cameras, with a reproducible orbit.
// Pass --record for every 30 Hz frame, otherwise sample five frames per shot.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { watch, captureLoop, destination } from './night-watch-fixture.mjs'

const record = process.argv.includes('--record')
const dir = join(destination, record ? 'summer' : 'proofs')
mkdirSync(dir, { recursive: true })
const start = Date.parse('1936-07-21T22:00:00Z')
const ease = (t) => 0.5 - 0.5 * Math.cos(Math.min(1, Math.max(0, t)) * Math.PI)
let total = 0

async function take(page, seconds, pose, glasses = false) {
  const count = record ? seconds * 30 : 5
  for (let i = 0; i < count; i++) {
    const settings = pose(i / (count - 1))
    const path = join(dir, String(total++).padStart(4, '0') + '.png')
    if (glasses) {
      // Include the actual optical mask and the normal raise/lower animation.
      if (i === (record ? 39 : 1) || i === (record ? count - 43 : 4)) await page.keyboard.press('b')
      const zoom = await page.evaluate((v) => summerFrame(v), {
        ...settings,
        fieldFrames: record ? 1 : 12,
      })
      if (i === Math.floor(count / 2) && zoom !== 7) throw Error('Field glasses did not open')
      if (i === count - 1 && zoom !== 1) throw Error('Field glasses did not close')
      await page.screenshot({ path })
    } else {
      const data = await page.evaluate((values) => summerFrame(values), settings)
      writeFileSync(path, Buffer.from(data, 'base64'))
    }
  }
  console.log(total, 'frames in', dir)
}

async function prepare(page, exterior) {
  if (exterior) {
    await page.keyboard.press('1')
    await page.waitForSelector('[data-mode=exterior][aria-pressed=true]')
  }
  await page.evaluate((exterior) => {
    const { camera, controls, renderer, passage, aurora, ship, T, walk } = lounge
    renderer.setAnimationLoop(null)
    let stamp = performance.now()
    const { trip } = passage,
      { clock, steps } = trip
    const cloud = ship.parent.getObjectByName('Valley mist and cumulus')
    const rad = Math.PI / 180
    controls.enableDamping = false
    // Keep an absolute sightline in the heading shot, without the hull-following
    // perspective adjustment moving the stars across the screen.
    if (exterior) lounge.beginRender = () => camera.clearViewOffset()
    window.summerFrame = ({ az, el, heading, utc, seconds, auroraOn, distance, lift, fieldFrames }) => {
      Object.assign(trip.ship, { heading, setHeading: heading, pitch: 0, roll: 0 })
      trip.steps = steps + Math.round(seconds * 60)
      clock.setObserver({ latitude: 47.65, longitude: 9.48, altitude: 1500, heading })
      clock.setCalendar(utc)
      aurora.chance = auroraOn ? 100 : 0
      aurora.seed = null
      cloud.visible = !!auroraOn
      const rel = (az - heading) * rad,
        y = el * rad
      const forward = new T.Vector3(
        -Math.cos(y) * Math.cos(rel),
        Math.sin(y),
        -Math.cos(y) * Math.sin(rel),
      )
      if (exterior) {
        const up = new T.Vector3(Math.sin(y) * Math.cos(rel), Math.cos(y), Math.sin(y) * Math.sin(rel))
        controls.target.copy(up).multiplyScalar(lift)
        camera.position.copy(controls.target).addScaledVector(forward, -distance)
        controls.update()
      } else {
        Object.assign(walk, { x: -28, y: -40, yaw: rel - Math.PI / 2, pitch: y })
      }
      for (let i = 0; i < (fieldFrames ?? 1); i++) frameCallback((stamp += 1000 / 30))
      if (
        Math.abs(lounge.sky.heading - heading) > 0.01 ||
        forward.angleTo(camera.getWorldDirection(new T.Vector3())) > 1e-5 ||
        clock.utcMs !== utc
      )
        throw Error('Review camera or UTC drifted')
      return fieldFrames ? camera.zoom : renderer.domElement.toDataURL('image/png').split(',')[1]
    }
  }, exterior)
}

await watch(
  async (page) => {
    await prepare(page, false)
    await page.addStyleTag({ content: 'body > :not(canvas,#binoculars) { opacity:0!important }' })
    await take(
      page,
      10,
      (t) => ({
        az: 101 - 13 * ease((t - 0.18) / 0.62),
        el: 67.2,
        heading: 95,
        seconds: t * 10,
        utc: start,
      }),
      true,
    )
    await take(page, 10, (t) => ({
      az: 177,
      el: 32,
      heading: 95,
      seconds: t * 10,
      utc: start + Math.round(10800000 * ease((t - 0.05) / 0.9)),
    }))
  },
  { setup: captureLoop, onFoot: true, save: 'docs/night-watch/rollout/saves/apron.json' },
)

await watch(
  async (page) => {
    await prepare(page, true)
    await take(page, 10, (t) => ({
      az: 177,
      el: 32,
      heading: 112 - 108 * ease((t - 0.05) / 0.9),
      distance: 316,
      lift: 41,
      seconds: t * 10,
      utc: start,
    }))
    await take(page, 9, (t) => {
      const f = ease(t)
      return {
        az: 83 - 67 * f,
        el: 51 - 39 * f,
        heading: 111,
        distance: 365 - 87 * f,
        lift: 31 + 2 * f,
        seconds: 10 + t * 9,
        utc: start + Math.round(9000 * t),
        auroraOn: true,
      }
    })
  },
  { save: 'docs/scout/freight/02-free-flight.json', setup: captureLoop },
)
