import assert from 'node:assert/strict'
import { checks, advance, plan, terrain, unloadDue } from './dispatch-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'
import { flyDeparture } from './departure-fixture.mjs'
import { commitPlacement } from '../src/passage/stowage.js'
import { FreightRun } from '../src/passage/freight.js'
import { approachHeight } from '../src/passage/approach.js'
import { stationLimits } from '../src/passage/drop/station.js'
import { settle } from '../src/passage/settlement.js'

export function booked(
  from,
  to,
  {
    key = 'machinery',
    skySeed = 7270,
    crash = true,
    compression = 20,
    utcMs = Date.UTC(1936, 5, 1, 13),
  } = {},
) {
  const r = new FreightRun({ from, skySeed, crash, compression, utcMs }, terrain)
  assert.equal(r.book(key, plan, to), '')
  for (const [i, id] of r.job.manifest.entries())
    assert.equal(commitPlacement(plan, r, id, ['P03', 'S05', 'P06'][i], 0), '')
  r.helm = r.sealed = true
  return r
}

// A human-paced pilot, with the regular helm orders and the same clock
// and terrain collisions as a played flight. Never change ship coordinates.
export function flyRoute(from, to, options = {}) {
  const r = booked(from, to, options)
  assert.equal(r.leave(checks), '')
  flyDeparture(r, options.turn || 1)
  return arrive(r, options)
}

export function homeFromField(r, options) {
  r.helm = true
  assert.ok(r.selectPort('falkenau'))
  assert.equal(r.order('cruise'), '')
  assert.equal(r.order('plot'), '')
  const a = r.ship
  for (let i = 0; i < 2000; i++) {
    const input = {}
    if (a.altitude + (a.climb * r.rate) / 1.45 < 2048) input.lift = 1
    else if (a.climb < 0.24 && !a.holdAltitude) assert.equal(r.order('altitude'), '')
    if (a.holdAltitude && r.station.range >= stationLimits.approach + 200) break
    advance(r, 0.1, input)
  }
  assert.ok(r.station.range > stationLimits.approach && a.holdAltitude)
  return arrive(restore(record(r)), options)
}

export function arrive(
  run,
  { visit = () => {}, retry = false, reload = false, reaction = 0, stopBeforeSettlement = false } = {},
) {
  let r = run
  let last,
    correction,
    goAround = false
  let fixes = [2200, 1200, 640]
  const city = r.to === 'falkenau'
  const note = (label) => visit(label, r)
  for (let i = 0; i < 200000; i++) {
    const f = r.approach,
      n = r.fix
    let a = r.ship
    const input = {}
    if (r.phase === 'secured') {
      if (stopBeforeSettlement) return r
      const { id } = r.job
      unloadDue(r)
      const { receipt, error } = settle(r, id)
      assert.ok(receipt && !error, error)
      assert.equal(settle(r, id).receipt, receipt)
      assert.equal(r.receipts.length, 1)
      note('berthed')
      return r
    }
    if (!['cruise', 'hauling', 'circuit'].includes(r.phase) || !a.gyro) {
      note(r.phase)
      throw Error('Flight interrupted ' + r.phase + ' ' + r.gyropilot.state + ' ' + JSON.stringify(a))
    }
    if (r.phase === 'cruise') {
      if (last !== n.target.name) {
        if (last && reaction) advance(r, reaction)
        note(n.target.name)
        assert.equal(r.order('plot'), '')
        last = n.target.name
        correction = true
        if (reload) {
          r = restore(record(r))
          a = r.ship
        }
      } else if (
        correction &&
        Math.abs(a.turn) < 0.2 &&
        Math.abs(a.order - a.airspeed) < 0.3 &&
        Math.abs(n.turn) < 25
      ) {
        note('steady')
        assert.equal(r.order('plot'), '')
        correction = false
      }
      if (n.target === n.destination && n.range < 35000 && !r.miss) {
        if (city && f.range < 16300 && f.range > 8100 && a.order > 20) {
          if (reaction) advance(r, reaction)
          note('brake')
          r.order('slow')
          correction = true
        }
        const level = approachHeight(r)
        if (
          f.along > 550 &&
          a.altitude > level + 3 &&
          (!a.holdAltitude || Math.abs(a.setAltitude - level) > 1)
        ) {
          if (reaction) advance(r, reaction)
          note('down')
          assert.equal(r.order('pattern'), '')
          if (reload) {
            r = restore(record(r))
            a = r.ship
          }
        }
        if (f.along < fixes[0]) {
          fixes.shift()
          note('correct')
          r.order('plot')
        }
        if ((!retry || goAround) && f.along <= 400 && a.order > 6) {
          note('slow')
          r.order('slow')
        }
        if ((!retry || goAround) && f.along <= 550 && f.vertical > 2) input.lift = -1
        if ((!retry || goAround) && f.along <= 55 && f.along > 0) {
          note('line')
          if (reload) r = restore(record(r))
          const line = r.order('line')
          if (line) throw Error(line + ' ' + JSON.stringify(f))
          note('catch')
        }
      }
      if (r.miss) {
        if (!retry || goAround) throw Error('Missed ' + r.miss + ' ' + JSON.stringify(f))
        note('miss')
        goAround = true
        fixes = [1200, 640]
        assert.equal(r.order('wave'), '')
      }
      if ((r.from === 'falkenau' && r.distance < 12000) || (city && n.range < 10500 && n.range > 5700))
        note('saddle')
    }
    advance(r, 0.1, input)
  }
  throw Error('No arrival ' + JSON.stringify(r.ship))
}
