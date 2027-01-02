// Run with --write to refresh the three portable night-watch saves.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { skyAt } from '../src/astronomy.js'
import { Circuits } from '../src/circuits.js'
import { hold } from '../src/passage/airship.js'
import { observerAt } from '../src/passage/route.js'
import { decode, encode } from '../src/passage/snapshot.js'
import { missionTime } from '../src/voyage-clock.js'
import { canStand } from '../src/walk.js'
import { nav, plan, terrain } from './dispatch-fixture.mjs'
import { clocks, views } from './night-watch-fixture.mjs'

const source = readFileSync('docs/express/saves/express/schedule.json', 'utf8')
const folder = 'docs/night-watch/saves'
const publish = process.argv.includes('--write')
if (publish) mkdirSync(folder, { recursive: true })

function watch(name, { pose, lamps = 0, heading = 90, time = clocks.moonless }) {
  const { trip, cabin } = decode(source, { nav, plan, terrain })
  const elapsed = missionTime(trip.clock)
  // Change the visible calendar as in the game's date editor. Preserve the
  // signed booking, passenger schedule, drop receipts and incident times.
  trip.clock.setCalendar(Date.parse(time))
  trip.setCompression(1)
  trip.ship.heading = heading
  assert.ok(hold(trip.ship, 'heading', true))
  trip.clock.setObserver(observerAt(trip.ship))
  if (pose) {
    const [x, y, yaw, pitch] = pose
    assert.ok(canStand(nav, x, y, true))
    trip.helm = false
    cabin.mode = 'interior'
    cabin.walk = { x, y, yaw, pitch, onBridge: true, level: null }
  }
  const lights = new Circuits(nav.electrical)
  lights.restore(cabin.lights)
  lights.setLevel('bridge', lamps)
  lights.setLevel('instruments', 0)
  cabin.lights = lights.toJSON()

  const raw = encode(trip, cabin)
  const file = folder + '/' + name + '.json'
  if (publish) writeFileSync(file, raw)
  const saved = readFileSync(file, 'utf8')
  assert.ok(raw === saved, 'Check the voyage before regenerating ' + file)
  const copy = decode(saved, { nav, plan, terrain })
  assert.equal(missionTime(copy.trip.clock), elapsed)
  assert.equal(copy.trip.rate, 1)
  assert.equal(copy.trip.ship.heading, heading)
  assert.deepEqual(copy.cabin, cabin)
  const { sun, moon } = skyAt(copy.trip.clock)
  assert.ok(sun.elevation < -18)
  assert.ok(pose ? moon.elevation < 0 : moon.elevation > 20 && moon.fraction > 0.99)
  console.log(file, time, heading + '°', 'Moon altitude', moon.elevation.toFixed(1) + '°')
}

watch('01-ladder', { pose: views.ladder })
// The room switch is at x 45.72, y 1.20, a quarter metre below eye level.
watch('02-switch', { pose: [46.1, -0.3, Math.atan2(-0.38, 1.5), -0.16], lamps: 1 })
// Hold D to turn back toward the eastbound valley course.
watch('03-moonlight', { time: clocks.september, heading: 38 })
