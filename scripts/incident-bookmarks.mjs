// Real, importable save records. No extra production route, debug mode
// or proprietary test fields. Regenerate with --write after an intentional
// flight change. Play every sample back through the normal decoder.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { observerAt } from '../src/passage/route.js'
import { encode, decode } from '../src/passage/snapshot.js'
import { advance, terrain, nav, plan } from './dispatch-fixture.mjs'
import { hazard, hazards } from './incident-fixture.mjs'

const directory = 'docs/passage/incidents/'
const write = process.argv.includes('--write')
if (write) mkdirSync(directory, { recursive: true })
const config = { terrain, nav, plan }
for (const [id, h] of Object.entries({ ...hazards, 'near-miss': hazards.water })) {
  const away = id === 'drift',
    near = id === 'near-miss'
  const base = away ? '05-lounge' : '03-final'
  const { trip: r, cabin } = decode(
    readFileSync('docs/passage/bookmarks/' + base + '.json', 'utf8'),
    config,
  )
  hazard({ r, h, rate: away ? 20 : 1 })
  r.ship.pitchRate = 0
  r.setCrash(true)
  // A retained height order makes each example playable hands off,
  // including on touch. A tap of climb cancels the unsafe order.
  if (h.descend) r.ship.setAltitude = near ? 420 : 380
  r.clock.setObserver(observerAt(r.ship))
  const path = directory + id + '.json'
  const sample = encode(r, cabin) + '\n'
  if (write) writeFileSync(path, sample)
  const raw = readFileSync(path, 'utf8')
  // Keep the historical boolean files as genuine import fixtures.
  const legacy = JSON.parse(raw)
  legacy.state.skySeed ??= 0
  if (typeof legacy.state.compression === 'boolean') {
    assert.equal(legacy.state.compression, away)
    legacy.state.compression = away ? 20 : 1
  }
  assert.deepEqual(legacy, JSON.parse(sample))
  const { trip } = decode(raw, config)
  assert.ok(trip.crash && trip.helm !== away && trip.compression === (away ? 20 : 1))
  const start = trip.realSeconds
  let closest = Infinity,
    first
  for (let i = 0; i < 180 && !trip.impact; i++) {
    advance(trip, 0.1)
    if (trip.warning) first ??= trip.realSeconds
    if (near) closest = Math.min(closest, trip.clearance)
  }
  if (near) {
    assert.ok(closest > 2.5 && closest < 2.8 && !trip.impact && !trip.warning && !trip.assisting)
    console.log(id, closest.toFixed(2) + ' m above the water')
  } else {
    assert.equal(trip.impact.kind, away ? 'ridge' : id)
    assert.ok(trip.realSeconds - first > 5)
    console.log(id, trip.impact.hit.part, (trip.realSeconds - start).toFixed(2) + ' s to impact')
  }
  const { trip: safe } = decode(raw, config)
  safe.setCrash(false)
  advance(safe, 18)
  assert.ok(safe.phase === 'cruise' && !safe.impact)
}
