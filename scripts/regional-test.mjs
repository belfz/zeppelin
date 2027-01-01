import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { airway, chartEdge, highlands, pointAlong, saddle, sheet } from '../src/passage/airway.js'
import { chartPosition, metresPerPixel } from '../src/passage/chart.js'
import { shelfPosition } from '../src/passage/plotter.js'
import { alongside, bow, masts, yardPosition, fromYard } from '../src/passage/mooring.js'
import { chainage } from '../src/passage/profile.js'
import { observerAt, ports, vector, bearing, rangeToPort, wrap } from '../src/passage/route.js'
import { chartWatch } from '../src/passage/pilotage.js'
import { version } from '../src/save-file.js'
import { flyRoute, homeFromField, booked } from './regional-fixture.mjs'
import { advance, checks, terrain, plan } from './dispatch-fixture.mjs'
import { record, restore, tamper } from './drop-fixture.mjs'
import { regain, completeAlpine } from './tally-fixture.mjs'
import './valley-bends-test.mjs'

const near = (x, y, tol = 1e-6) => assert.ok(Math.abs(x - y) < tol, x + ' != ' + y)
const { seeburg: w, valdora: e, falkenau: n } = ports
assert.equal(rangeToPort(w, e), 300000)
assert.equal(bearing(e.s - w.s, e.t - w.t), 90)
assert.equal(n.t, -120000)
assert.equal(n.s, saddle.s)
for (const project of [chartPosition, shelfPosition]) {
  const pos = (p) => {
    const { x, y, z, angle } = project(p)
    return [x, y ?? z, angle]
  }
  const [x, y] = pos(w)
  near(y, pos(e)[1])
  assert.ok(x < pos(n)[0] && pos(n)[0] < pos(e)[0] && pos(n)[1] < y)
  for (const [heading, u, v] of [
    [0, 0, -1],
    [90, 1, 0],
    [180, 0, 1],
    [270, -1, 0],
  ]) {
    const [a, b, yaw] = pos({ ...w, heading })
    near(Math.cos(yaw), u)
    near(Math.sin(yaw), v)
    const [i, j] = pos(vector(heading, 10000))
    near(Math.sin(Math.atan2(j - b, i - a)), v)
    near(Math.cos(Math.atan2(j - b, i - a)), u)
    if (project === chartPosition) near(Math.hypot(i - a, j - b) * metresPerPixel, 10000)
  }
}
for (const p of Object.values(ports)) {
  const m = masts[p.id],
    a = { ...alongside(p.id), pitch: 0 }
  near(rangeToPort(bow(a), p), 0)
  assert.deepEqual(yardPosition(m, fromYard(m, 180, -33)), { x: 180, z: -33 })
  near(terrain.elevation(p.s, p.t), p.elevation)
}
assert.ok(masts.falkenau.latitude > masts.seeburg.latitude)
near(masts.falkenau.heading, 0)
near(masts.valdora.latitude, masts.seeburg.latitude)
assert.equal(terrain.ceiling(saddle.s - 80, saddle.t - 1100, saddle.s + 80, saddle.t + 750), 1792)
for (const p of highlands) {
  assert.ok(chartEdge(p) > 12000)
  if (p.name.endsWith('see')) assert.ok(terrain.waterline(p.s, p.t) < 0)
}
for (const [t, heading] of [
  [-sheet.north, 0],
  [-sheet.south, 180],
]) {
  const r = booked('seeburg', 'falkenau')
  assert.equal(r.leave(checks), '')
  advance(r, 11)
  const inside = t - Math.sign(t) * 80
  Object.assign(r.ship, { s: 157000, t: inside, heading, altitude: 3650, airspeed: 30, order: 30 })
  r.setCompression(r.compression)
  advance(r, 1 / 60)
  assert.ok(chartEdge(r.ship) > 0)
  assert.equal(restore(record(r)).phase, 'cruise')
  tamper(r, (state) => (state.ship.t = t + Math.sign(t)))
  advance(r, 1)
  assert.equal(r.phase, 'outside')
  assert.ok(chartEdge(r.ship) <= 0 && r.paused)
}

// Import a genuine v1 file, then exercise the old field-specific bearings
// and separated parachute headings after a paid drop.
const historic = JSON.parse(readFileSync('docs/passage/bookmarks/02-silver-pass.json'))
const legacy = restore(JSON.stringify(historic))
assert.equal(historic.version, 1)
near(legacy.ship.heading, wrap(historic.state.ship.heading - 32))
near(legacy.ship.s, historic.state.ship.s)
assert.equal(legacy.clock.utcMs, historic.state.clock.utcMs)
assert.equal(JSON.parse(record(legacy)).version, version)
historic.state.clock.observer.longitude += 0.1
assert.throws(() => restore(JSON.stringify(historic)), /observer/)
const field = regain()
const old = JSON.parse(record(field))
old.version = 1
delete old.state.trades
const { ship, job, freight, clock } = old.state
const previous = (x) => wrap(x + 32)
ship.heading = previous(ship.heading)
ship.setHeading = previous(ship.setHeading)
clock.observer = observerAt(ship, 122)
job.site.from = previous(job.site.from)
job.site.bearing = previous(job.site.bearing)
for (const f of freight) f.drop.heading = previous(f.drop.heading)
const paid = restore(JSON.stringify(old))
assert.equal(paid.delivery.paidAt, field.delivery.paidAt)
near(paid.job.site.bearing, field.job.site.bearing)
near(paid.freight[0].drop.heading, field.freight[0].drop.heading)
for (const r of [paid, completeAlpine()]) {
  const at = r.delivery.paidAt,
    balance = r.balance
  const run = homeFromField(r, { reload: true })
  const [slip] = run.receipts
  assert.equal(slip.paidAt, at)
  assert.equal(slip.destination, n.id)
  assert.equal(run.balance, balance - slip.bunker - slip.parts - slip.labour)
  assert.equal(restore(record(run, 'port')).balance, run.balance)
}

for (const from of [w, e, n])
  for (const to of [w, e, n]) {
    if (from === to) continue
    const path = airway(from, to)
    const high = from === n || to === n
    assert.equal(path.legs.length, high ? 5 : 1)
    for (let i = 0; i <= 100; i++) {
      const at = (i * path.length) / 100,
        p = pointAlong(path, at)
      near(chainage(path, p), at)
      assert.ok(chartEdge(p) > 10000)
    }
    let gap = Infinity
    const events = new Set()
    const run = flyRoute(from.id, to.id, {
      reload: true,
      visit(label, r) {
        events.add(label)
        if (label === 'saddle') gap = Math.min(gap, r.heightAGL)
        if (label === 'brake') assert.match(chartWatch(r, r.fix)[0], /Hochgrat/)
        if (label === 'catch') assert.equal(r.phase, 'hauling')
      },
    })
    if (high) assert.ok(gap >= 135 && gap < 300, from.id + ' ' + to.id + ' ' + gap)
    for (const { end } of path.legs) assert.ok(events.has(end.name))
    assert.equal(events.has('brake'), to === n)
    const [slip] = run.receipts
    assert.equal(slip.destination, to.id)
    assert.equal(slip.origin, from.id)
    assert.equal(slip.mass, 2600)
    assert.equal(slip.scenario, high ? 'foehn' : 'crosswind')
    assert.ok(Math.abs(slip.kg - slip.expected.kg) < 55)
    const docked = restore(record(run, 'port'))
    assert.equal(docked.port, to.id)
    assert.equal(docked.book('optics', plan, from.id), '')
    assert.equal(restore(record(docked)).job.destination, from.id)
  }
const retry = flyRoute('valdora', 'falkenau', { retry: true, turn: -1 })
assert.equal(retry.receipts[0].passes, 1)
assert.ok(retry.receipts[0].timings.circuit > 0)
console.log(
  'Verified six loaded crossings, northern circuit, two paid field diversions, chart limits, compass, plotter and old saves.',
)
