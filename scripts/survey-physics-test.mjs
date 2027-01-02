import assert from 'node:assert/strict'
import { airway, currentLeg, pointAlong } from '../src/passage/airway.js'
import { legHint } from '../src/passage/pilotage.js'
import { fitBoreas, lockOf } from '../src/passage/drop/boreas.js'
import { approachSite, fieldBrief } from '../src/passage/drop/outposts.js'
import { brakingRange, safeSite, stationLimits } from '../src/passage/drop/station.js'
import { ports, tick } from '../src/passage/route.js'
import { beginDeployment } from '../src/passage/survey/deployment.js'
import {
  releaseProblem,
  splash,
  surveySite,
  waterContact,
  waterPosition,
} from '../src/passage/survey/physics.js'
import { sailings, wakePlan } from '../src/passage/wayside.js'
import { advance, terrain } from './dispatch-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'
import { fuelWorkshop } from './fuel-fixture.mjs'
import { atLake, inbound, surveyYard } from './survey-fixture.mjs'

assert.ok(safeSite(surveySite, terrain))
assert.ok(!safeSite({ ...surveySite, low: surveySite.water + 32 }, terrain))
assert.ok(!safeSite({ ...surveySite, s: 0, t: 0 }, terrain))
assert.ok(!safeSite(surveySite, { ...terrain, waterline: () => 1 }))
assert.ok(!safeSite(surveySite, { ...terrain, elevation: () => surveySite.water + 1 }))
for (const [s, t, x, z] of sailings) {
  for (let a = 0; a < 2 * Math.PI; a += 0.01) {
    const ds = s + x * Math.cos(a) - surveySite.s
    const dt = t + z * Math.sin(a) - surveySite.t
    assert.ok(Math.hypot(ds, dt) > wakePlan.length + surveySite.radius + 150)
  }
}

// Keep the signed path in a real valley with every turn reachable in
// both directions. A direct line back to Falkenau crosses a high ridge.
for (const port of Object.values(ports)) {
  const site = approachSite(surveySite, port.id)
  assert.match(fieldBrief(site), /39–45 m above water/)
  for (const path of [airway(port, site), airway(site, port)]) {
    assert.ok(Math.abs(site.distance - path.length) < 1e-6)
    for (let at = 0; at < path.length; at += 100) {
      const { s, t } = pointAlong(path, at)
      assert.ok(terrain.ceiling(s - 150, t - 150, s + 150, t + 150) < 1900)
    }
    for (const leg of path.legs) {
      const ship = { ...pointAlong(path, leg.at + leg.distance / 2), airspeed: 30 }
      for (const rate of [1, 20]) assert.equal(currentLeg(path, ship, rate), leg)
    }
  }
}

const early = inbound('seeburg', true, 6)
assert.match(early.order('pattern'), /shore/)
assert.equal(early.ship.setAltitude, 2050)
for (const from of Object.keys(ports)) {
  const r = inbound(from, from === 'seeburg')
  const reach = (test) => {
    for (let i = 0; i < 1000 && !test(); i++) {
      advance(r, 0.1)
      assert.equal(r.phase, 'cruise')
      assert.ok(r.heightAGL > 35)
    }
    assert.ok(test(), from + ' · ' + r.station.status)
  }
  assert.equal(r.order('pattern'), '')
  for (const distance of [8100, 4200, 1200]) {
    reach(() => r.station.range < distance)
    assert.equal(r.order('plot'), '')
  }
  reach(() => r.station.range <= brakingRange(r, r.station) + 10)
  assert.equal(r.rate, 1)
  assert.equal(r.order('slow'), '')
  reach(() => r.station.parked)
  assert.ok(r.clearance > 15)
  r.helm = false
  advance(r, 60)
  assert.equal(beginDeployment(r), '')
  advance(r, 8)
  assert.equal(r.freight[0].location, 'delivered')
  advance(r, 5)
  r.helm = true
  r.setCrash(true)
  assert.ok(r.selectPort(from))
  assert.match(legHint(r, r.fix), /G · Climb/)
  assert.equal(r.order('cruise'), '')
  assert.match(legHint(r, r.fix), /Climb/)
  assert.equal(r.order('pattern'), '')
  assert.equal(r.ship.setAltitude, 2050)
  assert.equal(r.order('plot'), '')
  reach(() => r.station.range >= 1800)
  assert.equal(r.order('plot'), '')
  reach(() => r.station.range >= stationLimits.approach)
  assert.ok(r.ship.altitude > 1900)
}

// Start at each second of a full gust cycle. A fitted gyrostat should
// keep the scout bay steady through the walk and the six-second stroke.
for (const grade of [1, 2]) {
  const yard = fuelWorkshop(0)
  for (let n = 1; n <= grade; n++) assert.equal(fitBoreas(yard, n), '')
  const saved = record(yard)
  for (let phase = 0; phase < 36; phase++) {
    const run = atLake({ run: restore(saved), phase })
    const trial = 'Boreas ' + grade + ', gust phase ' + phase
    assert.equal(run.order('boreas'), '', trial)
    run.helm = false
    advance(run, 30)
    assert.ok(lockOf(run), trial)
    assert.equal(beginDeployment(run), '', trial)
    advance(run, 8)
    assert.equal(run.freight[0].location, 'delivered', trial)
    assert.ok(!lockOf(run), trial)
  }
}

const r = atLake()
const { site } = r.job
const a = r.ship
const original = { ...a }
for (const [change, why] of [
  [{ altitude: site.high + 1 }, /Descend/],
  [{ altitude: site.low - 1 }, /Climb/],
  [{ turn: 1 }, /heading/],
  [{ climb: -0.5 }, /Level off/],
  [{ airspeed: 12 }, /drift/],
  [{ s: site.s + 90 }, /buoy circle/],
]) {
  Object.assign(a, original, change)
  assert.match(beginDeployment(r), why)
  assert.equal(r.freight[0].location, 'secured')
}
Object.assign(a, original, { climb: -1 })
advance(r, tick)
assert.equal(r.delivery.settled, 0)
Object.assign(a, original)
assert.match(releaseProblem(r), /Settling/)
advance(r, stationLimits.seconds)
assert.equal(releaseProblem(r), '')

for (const altitude of [site.low, site.high]) {
  a.altitude = altitude
  const d = splash(r)
  assert.ok(d.seconds > 0.95 && d.seconds < 1.6)
  assert.deepEqual(waterPosition(d.origin, d.velocity, 0), d.origin)
  const end = waterPosition(d.origin, d.velocity, d.seconds)
  assert.equal(end.s, d.s)
  assert.equal(end.t, d.t)
  assert.ok(Math.abs(end.altitude - 1.35 - d.altitude) < 1e-8)
}
const edge = { s: site.s + site.radius, t: site.t, altitude: site.water + 10 }
for (const speed of [-0.01, 0, 0.01]) {
  const d = waterContact(site, edge, { s: speed, t: 0, up: 0 })
  assert.equal(d.hit, speed <= 0)
}
console.log(
  'Verified Lago Verde clearances, final approaches, hover, bay drift and first water contact.',
)
