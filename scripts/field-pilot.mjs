import assert from 'node:assert/strict'
import { nav, plan, advance } from './dispatch-fixture.mjs'
import { flyDeparture } from './departure-fixture.mjs'
import { consignment } from './drop-fixture.mjs'
import { flyToMast } from './tally-fixture.mjs'
import { AirCrane } from '../src/passage/drop/crane.js'
import { brakingRange, rangeTo } from '../src/passage/drop/station.js'
import { indication } from '../src/passage/drop/boreas.js'
import { forecast, bulletin } from '../src/passage/drop/plot.js'
import { riskSeconds, earned } from '../src/passage/drop/release.js'
import { settle } from '../src/passage/settlement.js'
import { tick } from '../src/passage/route.js'

const access = { ...nav.access, lashed: true, moored: false, stop: 5 }
const player = { x: 123.9, y: 2.63 }
export const rigCrane = (r) => new AirCrane(plan, access, r, player)
export const round = (n) => Math.round(n * 100) / 100

// Fly from the mast through the three fixes on the flight card.
export function finalApproach({
  carrier,
  key = 'valley',
  onCruise,
  crash = false,
  compression = 20,
  ...options
} = {}) {
  const r = consignment({ carrier, key, compression, crash, ...options })
  r.setCrash(crash)
  r.setCompression(compression)
  flyDeparture(r)
  onCruise?.(r)
  return approachField(r)
}

export function approachField(r) {
  for (const x of [7800, 4200, 1200]) {
    for (let j = 0; r.fix.range > x && j < 110000; j++) advance(r, 0.1)
    assert.ok(r.fix.range <= x)
    if (x === 7800) assert.equal(r.order('pattern'), '')
    assert.equal(r.order('plot'), '')
  }
  return r
}

// The optional speed change varies arrival against the published gust cycle.
export function inbound({ reaction = 1, change = 0, lead = 0, ...options } = {}) {
  const r = finalApproach(options)
  return matchWind(r, { reaction, change, lead })
}

export function matchWind(r, { reaction = 1, change = 0, lead = 0 } = {}) {
  if (change) {
    advance(r, Math.abs(change) / 7, { throttle: Math.sign(change) })
    assert.equal(r.order('plot'), '')
  }
  // Same prompt as the bridge, with a measured delay for the keypress.
  for (let j = 0; j < 3200; j++) {
    const o = r.station
    if (o.range <= brakingRange(r, o) + o.ground.speed * 1.1 + 4 + lead) break
    advance(r, 0.05)
  }
  advance(r, reaction)
  assert.equal(r.order('slow'), '')
  for (let j = 0; j < 320 && !r.station.parked; j++) advance(r, 0.1)
  return r
}

export function travelHook(h, id, step) {
  const { x, y } = plan.stations[id] || h.quay
  for (let i = 0; i < 120; i++) {
    const dx = x - h.pose.x,
      dy = y - h.pose.y
    h.dx = Math.abs(dx) < 0.43 ? 0 : Math.sign(dx)
    h.dy = Math.abs(dy) < 0.43 ? 0 : Math.sign(dy)
    step(0.05)
    if (!h.dx && !h.dy) break
  }
  h.dx = h.dy = 0
  step(0.4)
  assert.equal(h.atHatch ? 'S04' : h.bay, id)
}

export function throughHatch(h, bay, step) {
  travelHook(h, bay, step)
  assert.equal(h.operate(), '')
  step(2.1)
  assert.equal(h.stage, 'raised')
  travelHook(h, 'S04', step)
  assert.equal(h.operate(), '')
  step(5.4)
  assert.equal(h.stage, 'staged')
}

export function cast(h, step, maxWait = 40) {
  const r = h.run
  const start = r.steps
  // A gust can close the gap on the exact commitment tick. Leave
  // the case aboard and make a fresh attempt in the next lull.
  while ((r.steps - start) * tick < maxWait) {
    if (!r.station.parked) {
      step(0.1)
      continue
    }
    assert.equal(h.operate(), '')
    step(tick)
    if (h.stage === 'staged') {
      assert.equal(h.pending, false)
      assert.equal(h.item.location, 'hook')
      step(0.5)
      continue
    }
    step(riskSeconds + 0.1)
    assert.equal(h.stage, 'idle')
    return true
  }
  assert.ok(h.cancel())
  step(14)
  return false
}
// Coast into a chosen altitude on the actual elevator axis and engage J.
export function levelOff(r, target) {
  r.helm = true
  const lift = Math.sign(target - r.ship.altitude)
  for (let i = 0; i < 2400 && (target - r.ship.altitude - r.ship.climb / 1.45) * lift > 0; i++)
    advance(r, tick, { lift })
  for (let i = 0; i < 160 && Math.abs(r.ship.climb) > 0.08; i++) advance(r, tick)
  if (!r.ship.holdAltitude) assert.equal(r.order('altitude'), '')
}
export function release(r, i, { walk = 4, delay = 0 } = {}) {
  r.helm = false
  const step = (t) => advance(r, t, { onDeck: true })
  step(walk)
  const h = rigCrane(r)
  throughHatch(h, r.freight[i].bay, step)
  step(delay)
  const warning = bulletin(r, forecast(r))
  assert.ok(cast(h, step))
  assert.ok(h.detach())
  return warning
}

export function returnFlight(r, metres = 0) {
  r.helm = true
  if (r.dropTarget) r.toggleTarget()
  assert.equal(r.order('cruise'), '')
  assert.equal(r.order('plot'), '')
  for (let j = 0; j < 2000 && r.ship.altitude < 2015; j++) advance(r, 0.1, { lift: 1 })
  if (!r.ship.holdAltitude) assert.equal(r.order('altitude'), '')
  return flyToMast(r, metres)
}
export function collect(r) {
  returnFlight(r)
  const { receipt, error } = settle(r, r.job.id)
  assert.ok(receipt, error)
  return receipt
}

// Each sample is a real time history from the moment the ship first
// settles, including the walk, hook, catches, risk and any re-stow.
// Pair each job with an equally long, no-release watch. The instrument
// disengages after the last catch so avoid counting drift after the job.
export function measure(
  r,
  { grade = 0, walk = 37, rest = 2, reverse = false, watch = 0, power = 0 } = {},
) {
  const initial = r.station,
    mark = initial.hatch,
    level = r.ship.altitude,
    step0 = r.steps
  const metrics = {
    grade,
    reverse,
    walk,
    rest,
    windTick: r.delivery.localTicks,
    skySeed: r.skySeed,
    arrived: initial.parked,
    initial: round(initial.range),
    fuel: round(r.fuel),
  }
  const rows = [],
    closures = []
  let drift = 0,
    range = 0,
    rise = 0,
    sink = 0,
    inside = 0,
    held = 0,
    limit = 0,
    stop = 0,
    saturated = false,
    recovery = 0,
    away = 0
  const el = () => tick * (r.steps - step0)
  let danger = false,
    firstExit = null
  function sample() {
    const o = r.station,
      drive = indication(r)
    if (!r.helm) away += tick
    if (!o.error) inside += tick
    else if (firstExit === null) firstExit = round(el())
    if (o.parked) held += tick
    drift = Math.max(drift, rangeTo(mark, o.hatch))
    range = Math.max(range, o.range)
    rise = Math.max(rise, r.ship.altitude - level)
    sink = Math.max(sink, level - r.ship.altitude)
    if (drive.state === 'At limit') {
      limit += tick
      saturated = true
    }
    if (!o.parked && !danger) {
      stop = el()
      danger = true
    }
    if (danger && o.parked) {
      recovery = Math.max(recovery, el() - stop)
      danger = false
    }
    if ((r.steps - step0) % 30 === 0)
      rows.push([
        round(el()),
        round(o.hatch.s - o.site.s),
        round(o.hatch.t - o.site.t),
        round(r.ship.altitude - level),
        round(drive.effort),
        drive.state === 'At limit' ? 1 : 0,
        Number(o.parked),
      ])
  }
  const step = (t) =>
    r.advance(t, (dt, v) => {
      r.step(dt, v, { onDeck: !r.helm })
      sample()
    })
  if (initial.parked && grade) assert.equal(r.order('boreas'), '')
  if (initial.parked && power) advance(r, power * tick, { throttle: 1 })
  if (watch) {
    r.helm = false
    step(watch)
    return {
      rows,
      inside: round(inside),
      eligible: round(held),
      limit: round(limit),
      maxDrift: round(drift),
      firstExit,
      pending: danger,
      recovery: round(recovery),
    }
  }
  if (initial.parked) {
    r.helm = false
    step(walk)
    const h = rigCrane(r)
    for (const i of reverse ? [2, 1, 0] : [0, 1, 2]) {
      throughHatch(h, r.freight[i].bay, step)
      step(rest)
      const first = round(el())
      const result = cast(h, step)
      const { drop, location } = r.freight[i]
      closures.push({
        case: i + 1,
        first,
        release: result ? round((drop.start - step0) * tick) : null,
        location,
        cause: drop?.failure?.limit ?? null,
      })
      if (!result) break
      step(1.7)
    }
    assert.ok(h.detach())
    r.helm = true
  }
  if (danger) recovery = null
  const won = earned(r)
  const receipt = collect(r)
  assert.equal(receipt.fee, won)
  return {
    metrics: {
      ...metrics,
      away: round(away),
      inside: round(inside),
      eligible: round(held),
      firstExit,
      maxDrift: round(drift),
      maxRange: round(range),
      rise: round(rise),
      sink: round(sink),
      saturated,
      limit: round(limit),
      recovery: recovery === null ? null : round(recovery),
      delivered: receipt.manifest.length,
      lost: closures.filter((c) => c.location === 'lost').length,
      fee: won,
      net: receipt.net,
      closures,
    },
    rows,
  }
}
