// Fly each lookout as a real freight job. Use the same keys as a
// captain, including the gyropilot, telegraph and time compression.
// No changes to the ship position, route, schedule, or voyage clock.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { advance, prepared, nav, terrain } from './dispatch-fixture.mjs'
import { boardingStep } from '../src/boarding.js'
import { FreightRun } from '../src/passage/freight.js'
import { canStand } from '../src/walk.js'
import { flyDeparture } from './departure-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'
import { angle, bearing } from '../src/passage/route.js'
import { crossings, sailings } from '../src/passage/wayside.js'

const base = process.env.LOOKOUTS || 'docs/passage/scenery/traffic/lookouts'
mkdirSync(base, { recursive: true })

function travel(hour, s, t, height, hdg) {
  const run = prepared({ scenario: 'quiet', skySeed: 1936, utcMs: Date.UTC(1936, 5, 1, hour) })
  flyDeparture(run)
  const a = run.ship
  const to = () => Math.hypot(s - a.s, t - a.t)
  const face = () => bearing(s - a.s, t - a.t)
  const move = (sec, keys = {}) => {
    advance(run, sec, keys)
    assert.ok(!run.paused && run.phase === 'cruise' && run.realSeconds < 1200, [
      run.paused,
      run.phase,
      run.realSeconds,
    ])
  }
  // At cruise and 20×, order stop while there is still room to coast.
  while (to() > 4900) {
    const miss = angle(face() - a.heading) - a.turn / 1.75
    move(0.1, Math.abs(miss) > 0.21 ? { steer: Math.sign(miss) } : {})
  }
  run.order('stop')
  move(25)
  function turn(target) {
    if (a.holdHeading) run.order('heading')
    for (let i = 0; i < 800; i++) {
      const delta = angle(target - a.heading)
      if (Math.abs(delta) < 0.11 && Math.abs(a.turn) < 0.012) break
      const err = delta - a.turn / 1.75
      move(0.1, Math.abs(err) > 0.105 ? { steer: Math.sign(err) } : {})
    }
    run.order('heading')
    assert.ok(Math.abs(angle(target - a.heading)) < 0.136)
  }
  if (to() > 180) {
    turn(face())
    while (to() > 241) move(0.1, a.order < 6 ? { throttle: 1 } : {})
    run.order('stop')
    move(20)
  }
  turn(hdg)
  // Descend onto the line of sight with a finer correction at 1×.
  for (const speed of [20, 1]) {
    run.setCompression(speed)
    for (let j = 0; j < 800; j++) {
      const error = (height - a.altitude) / run.rate - a.climb / 1.45
      if (Math.abs(error) < 0.48) break
      move(0.1, { lift: Math.sign(error) })
    }
    move(5)
  }
  if (!a.holdAltitude) run.order('altitude')
  return run
}

function save(where, run, wait) {
  if (wait < 0) throw Error('Wait ' + wait)
  run.setCompression(20)
  advance(run, wait / 20)
  run.setCompression(1)
  run.helm = false
  const view = JSON.parse(record(run))
  view.cabin.mode = 'interior'
  view.cabin.walk = {
    x: 41.03,
    y: 0.286,
    yaw: -Math.PI * 0.5,
    pitch: where === 'packet' ? -0.106 : -0.083,
    onBridge: true,
    level: null,
  }
  assert.ok(canStand(nav, view.cabin.walk.x, view.cabin.walk.y, true))
  const raw = JSON.stringify(view)
  const flight = restore(raw)
  const a = flight.ship
  assert.ok(flight.clearance > 60)
  assert.ok(
    !flight.helm && a.holdHeading && a.holdAltitude && flight.rate === 1 && a.airspeed < 0.01,
  )
  writeFileSync(base + '/' + where + '.json', raw + '\n')
  console.log(
    where,
    flight.elapsed,
    [a.s, a.t, a.altitude, a.heading, flight.clearance].map((n) => Math.round(n * 10) / 10),
    new Date(flight.clock.utcMs).toISOString(),
  )
}
for (const [i, title, hour, dir] of [
  [0, 'arches', 7, -1],
  [1, 'trusses', 16, 1],
]) {
  const [s, t, k, h, left, right] = crossings[i]
  const norm = Math.hypot(k, 1)
  const side = (dir * 579) / norm
  const run = travel(hour, s + side, t - k * side, h + 62, bearing(-dir, k * dir))
  const speed = 13 + i * 1.52
  const cycle = ((right - left) * norm + 482) / speed
  const crossing = (-left * norm + 81 - 137 * i) / speed
  const wait = (crossing - 6.1 - run.elapsed) % cycle
  save(title, run, wait < 0 ? wait + cycle : wait)
}
{
  const [s, t, a, b, h] = sailings[0]
  const run = travel(6, s + a + 791, t, h + 93, 270)
  const cycle = (Math.PI * 2 * a) / 10.4
  const wait = (cycle - (1.79 * a) / 10.4 - 5.3 - run.elapsed) % cycle
  save('packet', run, wait < 0 ? wait + cycle : wait)
}

// Places a captain can walk to without leaving the public apron.
// Inspect the working office and the freight yard with the actual 7× view.
const moored = { access: { ...nav.access, moored: true, field: true } }
for (const [id, hour, minute, x, y, yaw, pitch] of [
  ['boarding', 4, 30, 93, -5.2, Math.PI, -0.62],
  ['lorry', 7, 30, 15, 41, Math.atan2(27, 33.14), -0.019],
  ['customs', 19, 10, 6.9, 44, Math.atan2(-8.51, 28), 0.018],
]) {
  const keeper = new FreightRun(
    { from: 'seeburg', scenario: 'quiet', utcMs: Date.UTC(1936, 5, 1, hour, minute), skySeed: 221 },
    terrain,
  )
  const data = JSON.parse(record(keeper))
  data.cabin.mode = 'interior'
  data.cabin.walk = {
    level: id === 'boarding' ? 'boarding' : 'apron',
    x,
    y,
    yaw,
    pitch,
    onBridge: false,
  }
  assert.equal(boardingStep(moored, data.cabin.walk.level, x, y, canStand), data.cabin.walk.level)
  const raw = JSON.stringify(data)
  const restored = restore(raw)
  assert.ok(restored.port === 'seeburg' && !restored.sealed && !restored.helm)
  writeFileSync(base + '/' + id + '.json', raw + '\n')
  console.log(id, restored.port, new Date(restored.clock.utcMs).toISOString())
}
