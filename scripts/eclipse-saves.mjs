// Jump straight to each view using an ordinary, importable voyage. The
// inspection clock changes independently of the signed dispatch and weather.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { decode, encode } from '../src/passage/snapshot.js'
import { hold } from '../src/passage/airship.js'
import { observerAt } from '../src/passage/route.js'
import { missionTime } from '../src/voyage-clock.js'
import { skyAt } from '../src/astronomy.js'
import { nav, plan, terrain } from './dispatch-fixture.mjs'

const sunset = 'docs/express/saves/express/schedule.json'
function lookout(name, source, utc, x, y, body = 'sun') {
  const { trip, cabin } = decode(readFileSync(source, 'utf8'), { nav, plan, terrain })
  const elapsed = missionTime(trip.clock)
  trip.clock.setCalendar(Date.parse(utc))
  trip.setCompression(1)
  if (!trip.port) {
    if (source === sunset) trip.ship.heading = 270
    else Object.assign(trip.ship, { s: 151000, t: -95000, altitude: 2880, heading: 175 })
    hold(trip.ship, 'heading', true)
    hold(trip.ship, 'altitude', true)
    trip.clock.setObserver(observerAt(trip.ship))
  }
  const { azimuth, elevation } = skyAt(trip.clock)[body]
  if (x != null) {
    trip.helm = false
    const rad = Math.PI / 180
    // Keep the disc above the horizontal bar of the field glasses.
    const yaw = (azimuth - trip.ship.heading - 90 - 1.2) * rad
    delete cabin.camera
    cabin.mode = 'interior'
    cabin.walk = {
      x,
      y,
      yaw,
      pitch: (elevation - 1.15) * rad,
      level: trip.port ? 'apron' : null,
      onBridge: !trip.port,
    }
  }
  const path = 'docs/sky/eclipse/' + name + '.json'
  const raw = encode(trip, cabin)
  if (process.argv.includes('--write')) writeFileSync(path, raw)
  const saved = readFileSync(path, 'utf8')
  assert.ok(raw === saved, 'Check ' + path + ' before regenerating')
  const copy = decode(saved, { nav, plan, terrain })
  assert.equal(missionTime(copy.trip.clock), elapsed)
  assert.equal(copy.trip.clock.utcMs, Date.parse(utc))
  assert.equal(copy.trip.helm, trip.helm)
  assert.deepEqual(copy.cabin.walk, cabin.walk)
  console.log(path, utc, azimuth.toFixed(2), elevation.toFixed(2))
  return copy.trip
}
lookout('01-falkenau', 'docs/night-watch/apron/saves/falkenau.json', '1999-08-11T10:35:45Z', -25, -42)
lookout('02-alpine-express', sunset, '2026-08-12T18:16:00Z', 44.2, 0)
lookout(
  '03-seeburg',
  'docs/night-watch/apron/saves/seeburg.json',
  '2019-01-21T05:12:00Z',
  85,
  44,
  'moon',
)
const flight = lookout('04-hochgrat', 'docs/scout/freight/02-free-flight.json', '1999-08-11T10:33:00Z')

// Fly through the shadow on the saved heading. The moving observer must
// enter and leave totality even if the player never opens the clock editor.
flight.setCompression(5)
const transitions = []
let total = false
for (let second = 1; second <= 90; second++) {
  flight.advance(1, (dt, voyage) => flight.step(dt, voyage, {}))
  assert.ok(!flight.paused && flight.phase === 'cruise' && !flight.impact)
  const inside = skyAt(flight.clock).sun.eclipse?.obscuration === 1
  if (inside !== total) transitions.push(second)
  total = inside
}
assert.ok(flight.ship.t > -85000)
assert.equal(transitions.length, 2)
assert.ok(Math.abs(transitions[0] - 47) <= 2 && Math.abs(transitions[1] - 75) <= 2)
