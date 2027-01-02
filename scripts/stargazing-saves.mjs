// Regenerate with --write. Preserve the signed voyage, pier and weather seed.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { decode, encode } from '../src/passage/snapshot.js'
import { missionTime } from '../src/voyage-clock.js'
import { nightOf, nightPattern, defaultChance } from '../src/aurora.js'
import { nav, plan, terrain } from './dispatch-fixture.mjs'
import { Circuits } from '../src/circuits.js'

const apron = readFileSync('docs/night-watch/rollout/saves/apron.json', 'utf8')
const cruise = readFileSync('docs/scout/freight/02-free-flight.json', 'utf8')
const watches = JSON.parse(readFileSync('docs/stargazing/reference/xephem.json')).watches
const rad = Math.PI / 180
function lookout(name, index, x, y, az, el, source = apron) {
  const { trip, cabin } = decode(source, { nav, plan, terrain })
  const elapsed = missionTime(trip.clock)
  trip.clock.setCalendar(Date.parse(watches[index][0]))
  if (!trip.port) {
    trip.helm = false
    trip.setCompression(1)
    cabin.mode = 'interior'
    cabin.walk = { level: null, onBridge: false }
    const lights = new Circuits(nav.electrical)
    lights.restore(cabin.lights)
    lights.setLevel('dining', 0)
    cabin.lights = lights.toJSON()
  }
  const a = (az - trip.ship.heading - 90) * rad
  Object.assign(cabin.walk, { x, y, yaw: Math.atan2(Math.sin(a), Math.cos(a)), pitch: el * rad })
  const path = 'docs/stargazing/' + name + '.json'
  const raw = encode(trip, cabin)
  if (process.argv.includes('--write')) writeFileSync(path, raw)
  const saved = readFileSync(path, 'utf8')
  assert.ok(raw === saved, 'Check ' + path + ' before regenerating')
  const copy = decode(saved, { nav, plan, terrain })
  assert.equal(missionTime(copy.trip.clock), elapsed)
  assert.equal(copy.trip.clock.utcMs, Date.parse(watches[index][0]))
  assert.ok(nightPattern(copy.trip.skySeed, nightOf(copy.trip.clock)).draw * 100 >= defaultChance)
  assert.deepEqual(copy.cabin.walk, cabin.walk)
  console.log(path, watches[index][0], az, el)
}
lookout('stars/dipper', 1, -34, 44, 39.65, 33)
lookout('stars/cassiopeia', 1, 31, 43, 314.18, 38)
lookout('stars/orion', 1, 85, -34, 180.36, 31)
lookout('stars/sisters', 1, 85, -34, 232.93, 56.15)
lookout('band/cygnus', 0, 85, -34, 100, 54)
lookout('band/rift', 0, 85, -34, 96.95, 67.23)
lookout('band/scutum', 0, 85, -34, 177.38, 36.06)
lookout('band/south', 0, 85, -34, 177, 32)
lookout('band/starboard', 0, 76.72, 12.045, 178, 3, cruise)
