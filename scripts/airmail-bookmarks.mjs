import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { record, restore, consignment } from './drop-fixture.mjs'
import { flyDeparture } from './departure-fixture.mjs'
import { advance } from './dispatch-fixture.mjs'
import { tick } from '../src/passage/route.js'
import { fitBoreas } from '../src/passage/drop/boreas.js'
import { earned } from '../src/passage/drop/release.js'
import { inbound, measure, levelOff, release, returnFlight } from './field-pilot.mjs'

// Ordinary, validated save files. No system time, player data, authored
// outcomes or changes to the ship. The account pays for both refits.
const path = 'docs/parachute/bookmarks'
mkdirSync(path, { recursive: true })
function bookmark(name, r) {
  const data = record(r, r.port ? 'port' : 'voyage')
  const check = restore(data)
  assert.equal(check.steps, r.steps)
  assert.equal(check.balance, r.balance)
  if (r.delivery) {
    assert.equal(earned(check), earned(r))
    // Let two copies coast through several gusts. Reload just one at
    // irregular tick boundaries, including after any loss of the lock.
    let resumed = restore(data)
    for (let k = 0; k < 96; k++) {
      const dt = (79 + ((43 * k) % 85)) * tick
      advance(check, dt)
      advance(resumed, dt)
      const snapshot = record(resumed)
      assert.equal(record(check), snapshot, name + ' drifted on reload ' + k)
      resumed = restore(snapshot)
      assert.deepEqual(resumed.ship, check.ship)
      assert.deepEqual(resumed.delivery, check.delivery)
    }
  }
  writeFileSync(path + '/' + name + '.json', data + '\n')
  console.log(name, r.port ?? r.job.site.name, r.balance, r.delivery ? earned(r) : '')
}
const final = consignment()
flyDeparture(final)
for (let i = 0; i < 14000 && final.fix.range > 7900; i++) advance(final, 0.1)
assert.ok(final.fix.range < 8000)
bookmark('01-approach', final)

let carrier
for (const [grade, key] of ['valley', 'alpine', 'ridge'].entries()) {
  const r = inbound({ key, carrier, reaction: key === 'ridge' ? 1.85 : 1.1 })
  assert.ok(r.station.parked)
  if (!grade) bookmark('02-parked', r)
  if (grade === 2) bookmark('06-ridge-hand', r)
  if (grade) {
    const held = restore(record(r))
    assert.equal(held.order('boreas'), '')
    bookmark(grade === 1 ? '05-alpine' : '07-ridge-held', held)
  }
  const { metrics } = measure(r, { grade })
  assert.equal(metrics.delivered, 3)
  console.log(
    key,
    metrics.net,
    metrics.away,
    metrics.closures.map((c) => c.release),
  )
  r.helm = false
  if (!grade) bookmark('04-workshop', r)
  if (grade < 2) assert.equal(fitBoreas(r, grade + 1), '')
  carrier = restore(record(r))
}

// Practise rejecting a release and recovering while earlier fees stand.
const high = inbound()
release(high, 0, { walk: 37 })
levelOff(high, 1598.2)
bookmark('03-mind-the-ceiling', high)

const gust = inbound({ lead: 314 })
release(gust, 0, { walk: 37 })
release(gust, 1, { delay: 7 })
assert.equal(gust.freight[1].drop.failure.limit, 'radius')
gust.helm = true
bookmark('08-recover', gust)
assert.equal(gust.order('cruise'), '')
assert.equal(gust.order('plot'), '')
for (let i = 0; gust.station.range > 175 && i < 300; i++) advance(gust, 0.1)
assert.equal(gust.order('slow'), '')
advance(gust, 20)
release(gust, 2, { walk: 37 })
assert.equal(earned(gust), 440)
returnFlight(gust, 61)
bookmark('09-collect', gust)
