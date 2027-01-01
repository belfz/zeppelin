// Ready-to-launch test copies of the existing quiet freight flight.
// Change the observation fix and speed only. Keep the earned Lark,
// destination, clock, cargo, receipts and remaining fuel intact.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { stops } from '../src/walk.js'
import { larkReason } from '../src/defence/lark.js'
import { limits } from '../src/passage/airship.js'
import { observerAt } from '../src/passage/route.js'
import { decode, encode } from '../src/passage/snapshot.js'
import { advance, terrain, nav, plan } from './dispatch-fixture.mjs'

const source = readFileSync('docs/scout/freight/02-free-flight.json', 'utf8')
const box = { terrain, nav, plan }
const dir = process.argv[2] || 'docs/passage/scenery/alps/launches'
mkdirSync(dir, { recursive: true })
const [x, y, yaw, pitch] = stops['Scout bay']
for (const [id, s, t, heading, altitude] of [
  ['01-silver-pass', 149440, 2450, 91, 2440],
  ['02-canopy', 14420, -815, 90, 651],
  ['03-railway', 35020, 2460, 72.4, 642],
  ['04-rocky-shore', 298080, -11454, 110.5, 949],
]) {
  const { trip, cabin, slot } = decode(source, box)
  Object.assign(trip.ship, {
    s,
    t,
    heading,
    altitude,
    setHeading: heading,
    setAltitude: altitude,
    order: 14,
    airspeed: 14,
    rpm: 14 / limits.ahead,
    pitch: 0,
    pitchRate: 0,
    turn: 0,
    climb: 0,
    roll: 0,
  })
  trip.setCompression(1)
  trip.helm = false
  trip.clock.setObserver(observerAt(trip.ship))
  Object.assign(cabin, {
    mode: 'interior',
    walk: { x, y, yaw, pitch, onBridge: false, level: null },
  })
  advance(trip, 1 / 60)
  const text = encode(trip, cabin, slot)
  const { trip: restored, cabin: aboard } = decode(text, box)
  assert.equal(aboard.mode, 'interior')
  assert.equal(restored.rate, 1)
  assert.equal(larkReason(restored), '')
  const heights = [restored.heightAGL]
  for (let i = 0; i < 60; i++) {
    advance(restored, 1)
    assert.equal(larkReason(restored), '')
    heights.push(restored.heightAGL)
  }
  console.log(
    id,
    Math.round(heights[0]),
    Math.round(Math.min(...heights)),
    Math.round(Math.max(...heights)),
    'm AGL',
  )
  writeFileSync(dir + '/' + id + '.json', text + '\n')
}
