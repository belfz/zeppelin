// Short inspection saves. As in alpine-launches, keep the freight order,
// equipment and voyage clock, and set only the observation fix and speed.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { canStand, stops } from '../src/walk.js'
import { larkReason } from '../src/defence/lark.js'
import { equip, hold } from '../src/passage/airship.js'
import { bearing, observerAt } from '../src/passage/route.js'
import { decode, encode } from '../src/passage/snapshot.js'
import { advance, terrain, nav, plan } from './dispatch-fixture.mjs'

const context = { terrain, nav, plan }
const day = 'docs/scout/freight/02-free-flight.json'
const night = 'docs/passage/falkenau/night-basin.json'
const folder = process.argv[2] || 'docs/passage/scenery/settlements/lookouts'
mkdirSync(folder, { recursive: true })
const [x, y, yaw, pitch] = stops['Scout bay']
for (const [id, source, s, t, altitude, ds, dt, tilt] of [
  ['01-homesteads', day, 34897, 1572, 837, 440, -830, -0.247],
  ['02-rosenfeld', day, 36907, -1287, 754, -398, 575, -0.215],
  ['03-falkenau', night, 150735, -119688, 1207, -360, -770, -0.222],
  ['04-lark', day, 35645, -667, 709, 855, -53, null],
]) {
  const launch = tilt === null
  const { trip, cabin, slot } = decode(readFileSync(source, 'utf8'), context)
  const ship = trip.ship
  Object.assign(ship, { s, t, altitude, heading: bearing(ds, dt), pitch: 0, pitchRate: 0, roll: 0 })
  equip(ship, launch ? 14 : 0)
  hold(ship, 'heading', true)
  hold(ship, 'altitude', true)
  trip.helm = false
  trip.setCompression(1)
  trip.clock.setObserver(observerAt(ship))
  cabin.mode = 'interior'
  delete cabin.camera
  cabin.walk = launch
    ? { x, y, yaw, pitch, onBridge: false, level: null }
    : { x: 41.03, y: 0.286, yaw: -Math.PI * 0.5, pitch: tilt, onBridge: true, level: null }
  const walk = cabin.walk
  assert.ok(canStand(nav, walk.x, walk.y, walk.onBridge))
  advance(trip, 1 / 60)
  const file = encode(trip, cabin, slot)
  const { trip: restored, cabin: view } = decode(file, context)
  assert.ok(!restored.helm && restored.rate === 1 && view.mode === 'interior')
  let gap = Infinity
  for (let i = 0; i < 60; i++) {
    if (launch) assert.equal(larkReason(restored), '')
    gap = Math.min(gap, restored.heightAGL)
    advance(restored, 1, { onDeck: true })
    assert.ok(!restored.paused && restored.phase === 'cruise')
  }
  assert.ok(gap >= 100)
  writeFileSync(folder + '/' + id + '.json', file + '\n')
  console.log(
    id,
    Math.round(gap),
    'm minimum clearance over 60 s',
    new Date(trip.clock.utcMs).toISOString(),
  )
}
