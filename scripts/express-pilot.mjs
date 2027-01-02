import assert from 'node:assert/strict'
import { arrivals } from '../src/boarding.js'
import { dayMs, missionTime } from '../src/voyage-clock.js'
import { payDrops } from '../src/passage/drop/tally.js'
import { FreightRun } from '../src/passage/freight.js'
import { Handling } from '../src/passage/handling.js'
import { services } from '../src/passage/itinerary.js'
import { passengerCount } from '../src/passage/passengers.js'
import { angle } from '../src/passage/route.js'
import { settle } from '../src/passage/settlement.js'
import { advance, checks, nav, plan, terrain, unloadDue } from './dispatch-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'
import { flyDeparture } from './departure-fixture.mjs'
import { approachField, levelOff, matchWind, release, returnFlight, travelHook } from './field-pilot.mjs'
import { arrive } from './regional-fixture.mjs'
import { flyToMast } from './tally-fixture.mjs'

// Operate the quay crane in real time, including the turn to fit P05.
// A retained skid stays on its old bed throughout the exchange.
function load(r, limit = Infinity) {
  const [x, y] = arrivals['Freight hatch']
  const access = { ...nav.access, lashed: true, moored: true, stop: 5 }
  const h = new Handling(plan, access, r, { x, y })
  const step = (seconds) => {
    advance(r, seconds, { onDeck: true })
    h.advance(seconds, h.dx, h.dy)
  }
  while (h.waiting && limit-- > 0) {
    const item = h.waiting
    const pads = ['P03', 'S05', item.rig ? 'P06' : 'P05']
    const bay = pads.find((id) => !r.freight.some((f) => f.bay === id))
    assert.ok(bay)
    if (!h.atHatch) travelHook(h, 'S04', step)
    assert.equal(h.operate(), '')
    step(4.2)
    assert.equal(h.stage, 'raised')
    travelHook(h, bay, step)
    if (bay === 'P05') {
      h.rotate()
      step(0.5)
    }
    assert.equal(h.operate(), '')
    step(2)
    assert.equal(r.freight.find((f) => f.id === item.id).bay, bay)
  }
  if (!h.waiting) assert.ok(r.trim.safe)
}

function sail(r) {
  r.helm = r.sealed = true
  assert.equal(r.leave(checks), '')
  assert.equal(r.pirateDue, null)
  assert.equal(r.breakage, null)
  flyDeparture(r)
}

// Resume a loaded Valdora exchange with its actual equipment and account.
// Keep the last approach for repeating the settlement in the browser.
export function deliverDrums(docked) {
  const ship = restore(record(docked, 'port'))
  sail(ship)
  let line
  const run = arrive(ship, {
    reload: true,
    visit(event, live) {
      if (event === 'line') line = record(live)
    },
  })
  assert.ok(line)
  return { run, line }
}

// Take the passengers south over Brunnsee. Follow the compass, coast
// through the last few degrees, then ask for the usual course to Valdora.
function sightseeing(r, visit) {
  const a = r.ship
  function until(done, keys = {}) {
    for (let i = 0; i < 2500 && !done(); i++) {
      assert.equal(r.phase, 'cruise')
      advance(r, 0.1, keys)
    }
    assert.ok(done(), 'Missed the sightseeing turn')
  }
  function turn(heading, steer) {
    until(() => Math.abs(angle(heading - a.heading - a.turn / 1.75)) < 0.4, { steer })
    until(() => Math.abs(a.turn) < 0.1)
    assert.equal(r.order('heading'), '')
  }
  levelOff(r, 3450)
  until(() => a.s > 98000)
  turn(180, 1)
  until(() => a.t > 49000)
  visit('brunnsee')
  turn(0, -1)
  until(() => a.t < 8000)
  assert.equal(r.order('plot'), '')
  advance(r, 29)
  assert.equal(r.order('plot'), '')
}

// No position changes or synthetic manifests. A quiet sky seed separates
// the captain's voluntary detour from faults, breakages and pirate raids.
export function flyService(
  key,
  { detour = false, miss = false, calendar = false, retry = false, reload = false, layover = 0 } = {},
) {
  const from = services[key]?.stops[0].port ?? 'seeburg'
  let r = new FreightRun({ from, skySeed: 13824, crash: true }, terrain)
  const epoch = missionTime(r.clock)
  const saves = {}
  const landings = []
  function visit(label, live = r) {
    // The voyage clock integrates the effective rate, including slow
    // approaches. No chart correction, reload or calendar edit may skip it.
    const elapsedMs = missionTime(live.clock) - epoch
    assert.ok(Math.abs(elapsedMs - live.elapsed * 1000) < 0.51)
    assert.ok(live.elapsed <= live.realSeconds * live.compression + 1e-5)
    const raw = record(live, label === 'receipt' ? 'port' : 'voyage')
    const restored = restore(raw)
    assert.equal(restored.balance, live.balance)
    assert.deepEqual(restored.trim, live.trim)
    assert.deepEqual(restored.freight, live.freight)
    assert.deepEqual(restored.job, live.job)
    saves[label] = raw
    return restored
  }
  function checkpoint(label) {
    const restored = visit(label)
    if (reload) r = restored
  }
  assert.equal(r.book(key, plan), '')
  const { id } = r.job
  load(r)
  visit('loaded')
  sail(r)
  visit('outbound')
  if (r.dropTarget) {
    matchWind(approachField(r))
    assert.ok(r.station.parked)
    visit('parked')
    const through = structuredClone(r.freight.filter((f) => !f.rig))
    const count = r.freight.length - through.length
    const firstMiss = miss === 'all' ? 0 : miss ? 1 : count
    for (let i = 0; i < count; i++) {
      // Hover just under the upper limit to lose a case to the
      // buoyancy jump during inflation. No verdict is injected.
      const lose = miss === 'all' || i === firstMiss
      if (i === firstMiss) levelOff(r, r.job.site.high - 1.25)
      release(r, i, { walk: i ? 4 : 37 })
      assert.equal(r.freight[i].location, lose ? 'lost' : 'delivered')
      r.helm = true
      if (miss === true && lose && i + 1 < count) {
        assert.equal(r.order('pattern'), '')
        advance(r, 12)
      }
      if (!i) checkpoint('one-down')
    }
    assert.deepEqual(
      r.freight.filter((f) => !f.rig),
      through,
    )
    assert.ok(r.delivery.paidAt != null && !r.dropTarget)
    checkpoint('dropped')
    assert.equal(payDrops(r), false)
    if (calendar) {
      const before = missionTime(r.clock)
      r.clock.setCalendar(r.clock.utcMs - 21 * dayMs)
      assert.equal(missionTime(r.clock), before)
    }
    returnFlight(r, 220000)
    if (detour) sightseeing(r, visit)
    checkpoint('schedule')
  }

  for (let leg = 0; leg < 2; leg++) {
    const cash = r.balance
    const passes = r.passes
    const retryHere = retry && leg === 0
    const label = leg ? 'final' : 'approach'
    r = arrive(r, {
      retry: retryHere,
      reload,
      stopBeforeSettlement: true,
      visit(event, live) {
        if (event === 'correct' && !saves[label]) visit(label, live)
        if (event === 'line') visit(leg ? 'last-line' : 'line', live)
        if (event === 'miss') assert.equal(live.balance, cash)
      },
    })
    assert.equal(r.phase, 'secured')
    assert.ok(Math.abs(missionTime(r.clock) - r.job.captured) <= 100)
    if (retryHere) assert.equal(r.passes, 1)
    landings.push({
      from: r.from,
      port: r.port,
      ...(r.job.route ? { at: r.job.at, end: r.job.end } : {}),
      departed: r.job.departed,
      captured: r.job.captured,
      aboard: passengerCount(r.job),
      atCapture: r.balance,
      fuel: r.fuel,
      passes: r.passes - passes,
    })
    advance(r, 2.5)
    unloadDue(r)
    const { error } = settle(r, id)
    assert.ok(!error, error)
    const balance = r.balance
    settle(r, id)
    assert.equal(r.balance, balance)
    r.helm = false
    if (!r.job) break
    assert.equal(r.job.id, id)
    checkpoint('exchange')
    if (layover) {
      advance(r, layover * 60, { onDeck: true })
      checkpoint('delay')
    }
    const retained = structuredClone(r.freight.filter((f) => f.bay))
    if (r.freight.filter((f) => !f.bay).length > 1) {
      load(r, 1)
      checkpoint('pickup')
    }
    load(r)
    for (const f of retained)
      assert.deepEqual(
        r.freight.find((item) => item.id === f.id),
        f,
      )
    checkpoint('onward')
    sail(r)
    visit('inbound')
    if (key === 'lakes') {
      // Halfway down the direct Seeburg–Valdora airway the timer should
      // still include the approach and cargo exchange at Seeburg.
      flyToMast(r, r.approach.along / 2)
      checkpoint('schedule')
    }
  }
  assert.equal(r.phase, 'berth')
  assert.equal(r.job, null)
  assert.equal(r.receipts.length, 1)
  assert.equal(r.freight.length, 0)
  checkpoint('receipt')
  return { run: r, saves, landings }
}
