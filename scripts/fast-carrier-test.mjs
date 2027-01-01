import assert from 'node:assert/strict'
import { Sortie, cruiseSpeed, topSpeed } from '../src/sortie.js'
import { larkReason } from '../src/defence/lark.js'
import { sheet } from '../src/passage/airway.js'
import { driveFor } from '../src/passage/drive.js'
import { route, tick } from '../src/passage/route.js'
import { advance, nav } from './dispatch-fixture.mjs'
import { driveLeg, driveWorkshop } from './drive-fixture.mjs'
import { install } from './defence-fixture.mjs'
import { marketAccount } from './market-career-fixture.mjs'

const mk2 = ['engine-1', 'tank-1', 'engine-2']
const kestrel = [...mk2, 'kestrel']
const fast = 192.4 / 3.6

function leg(parts, speed, scenario = 'wind') {
  const carrier = driveWorkshop('lark', ...parts)
  return driveLeg(carrier, { scenario, rate: 20, speed: speed ?? driveFor(carrier).ahead })
}

function launch(run) {
  const f = new Sortie(nav)
  assert.ok(run.launchLark(f), larkReason(run))
  assert.equal(run.rate, 1)
  while (f.phase === 'launch' && !run.sortieOutcome && f.elapsed < 10) {
    const before = f.astern
    advance(run, tick)
    assert.ok(f.astern <= before, 'Released back into the hook')
    if (f.speed) assert.ok(f.speed <= topSpeed && f.speed >= run.ship.airspeed)
  }
  assert.equal(f.phase, 'flying')
  assert.ok(f.astern < -10 && f.position.y <= f.home.y - 9)
  assert.ok(f.closure > 10)
  return f
}

// Use only the amber cue to decide when to brake. Neither the carrier
// nor the scout is repositioned between leaving the bar and catching it.
function recover(run, { manual = false, changeOrder } = {}) {
  const { sortie: f, ship } = run
  const start = f.elapsed
  if (!manual) {
    f.command('return')
    if (f.distance > 1250) assert.equal(f.guide, 'home')
  }
  while (!f.caption.startsWith('Brake') && !run.sortieOutcome && f.elapsed - start < 180) {
    if (manual) assert.equal(f.guide, '')
    advance(run, tick, { lark: { boost: manual } })
  }
  assert.equal(f.caption, 'Brake · Aim for ' + Math.round(ship.airspeed * 3.6 + 18) + ' km/h')
  assert.ok(f.linedUp && f.astern > 60 && f.astern < 78 && f.closure > 16)
  const cue = f.elapsed
  if (changeOrder) ship.order = changeOrder
  while (f.phase === 'flying' && !run.sortieOutcome && f.elapsed - cue < 25) {
    if (manual) assert.equal(f.guide, '')
    advance(run, tick, { lark: { brake: true } })
    assert.ok(Math.abs(f.brakeSpeed - ship.airspeed - 5) < 0.01)
  }
  assert.equal(f.phase, 'recover', f.caption)
  assert.ok(f.matched && Math.abs(f.closure - 5) < 1.6)
  if (changeOrder) assert.ok(Math.abs(ship.airspeed - changeOrder) < 1)
  advance(run, 9)
  assert.equal(run.sortieOutcome, 'aboard')
  run.clearLark()
  assert.equal(run.rate, 20)
}

for (const [parts, kmh] of [
  [[], 122.4],
  [['engine-1'], 147.4],
  [mk2, 172.4],
  [[...mk2, 'albatross'], 162.4],
  [kestrel, 192.4],
]) {
  const run = leg(parts)
  assert.equal(run.wind.t, 2.4)
  const f = launch(run)
  advance(run, 2)
  recover(run)
  assert.equal(run.ship.airspeed, kmh / 3.6)
  assert.equal(f.phase, 'parked')
}

// A fast deck overtakes the scout after the launch dive. Let it pass,
// boost from astern by hand, then hold S with the stick centred.
{
  const run = leg(kestrel)
  const f = launch(run)
  advance(run, 30)
  assert.ok(Math.abs(f.speed - cruiseSpeed) < 0.01)
  assert.ok(f.astern > 150 && f.closure < 0)
  assert.match(f.caption, /^Boost/)
  advance(run, 0.25, { lark: { brake: true } })
  assert.ok(f.speed < cruiseSpeed)
  assert.match(f.caption, /^Boost/)
  recover(run, { manual: true })
}

// Asking for help just after being overtaken starts a straight final.
// The scout is already inside the brake cue's range but still too slow.
{
  const run = leg(kestrel)
  const f = launch(run)
  advance(run, 14)
  assert.ok(f.astern > 45 && f.astern < 78 && f.closure < 0)
  assert.match(f.caption, /^Boost/)
  f.command('return')
  assert.equal(f.guide, 'in')
  while (f.closure < 1 && f.elapsed < 26) {
    assert.match(f.caption, /^Return assist/)
    advance(run, tick)
  }
  assert.match(f.caption, /Hold brake/)
  advance(run, 25, { lark: { brake: true } })
  assert.equal(run.sortieOutcome, 'aboard')
}

// Also close a long gap on R alone, without holding W or finding a
// stationary point in the chart. The same crosswind carries both craft.
{
  const run = leg(kestrel)
  const f = launch(run)
  advance(run, 205)
  assert.ok(f.distance > 1250 && f.closure < 0)
  recover(run)
}

// A standing order can still be taking effect during launch. Change it
// again on final to exercise both directions of the matching governor.
for (const [initial, ordered] of [[route.cruise, fast], [fast, route.cruise]]) {
  const run = leg([...kestrel, 'clutch'], initial, 'quiet')
  run.ship.order = ordered
  run.ship.setHeading += 60
  run.ship.setAltitude += 100
  launch(run)
  recover(run, { changeOrder: initial })
}

// Test pilots can fly a prototype, even though neither frame can be
// bought over the public counter. Both must still catch the fastest ship.
for (const frame of ['light-frame', 'armoured-frame']) {
  for (const manual of [true, false]) {
    const yard = install(marketAccount(), 'lark', ...kestrel, 'clutch', frame)
    const run = driveLeg(yard, { speed: fast, rate: 20, scenario: 'wind' })
    const plane = launch(run)
    assert.equal(plane.turnRadius, frame === 'light-frame' ? 0.8 : 1.1)
    advance(run, manual ? 30 : 2)
    recover(run, { manual })
    assert.equal(plane.turnRadius, 1)
  }
}

// The old half-kilometre forecast ended too soon at full Kestrel speed.
{
  const run = leg(kestrel, fast, 'quiet')
  run.ship.s = sheet.east - 560
  assert.match(larkReason(run), /chart edge/)
  run.ship.heading = run.ship.setHeading = 270
  assert.equal(larkReason(run), '')
}

const sandbox = new Sortie(nav)
assert.ok(sandbox.launch())
sandbox.update(12)
assert.equal(sandbox.speed, 167 / 3.6)
assert.equal(sandbox.brakeSpeed, 126 / 3.6)
console.log('Verified Lark launch, assisted and manual recovery, changing orders and fast chart exit.')
