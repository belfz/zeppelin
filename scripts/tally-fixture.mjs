import assert from 'node:assert/strict'
import { atField, staged, restore, record } from './drop-fixture.mjs'
import { advance, manualApproach } from './dispatch-fixture.mjs'
import { requestRelease, riskTicks } from '../src/passage/drop/release.js'
import { tick } from '../src/passage/route.js'

// Isolate the accounts from trolley travel. The actual gust, throttle,
// catch and risk window determine every result. Never write an outcome.
export function sendCase(r, i) {
  const item = staged(r, i)
  assert.equal(requestRelease(r), '')
  advance(r, (riskTicks + 1) * tick)
  delete r.airCrane
  return item
}
export function completeAlpine(carrier) {
  const r = atField({ key: 'alpine', carrier })
  for (let i = 0; i < 3; i++) {
    advance(r, 16)
    for (let j = 0; j < 320 && !r.station.parked; j++) advance(r, 0.1)
    assert.equal(sendCase(r, i).location, 'delivered')
  }
  return r
}
export function twoDown() {
  const r = atField({ ds: -333, utcMs: Date.UTC(1936, 5, 1, 13, 35) })
  advance(r, 20)
  assert.equal(sendCase(r, 0).location, 'delivered')
  advance(r, 12.4)
  assert.equal(sendCase(r, 1).drop.failure.limit, 'radius')
  return r
}
export function realign(trip) {
  trip.helm = true
  advance(trip, 0.8, { throttle: 1 })
  advance(trip, 10)
  assert.equal(trip.order('slow'), '')
  advance(trip, 16)
  return trip
}
export function regain(trip = restore(record(twoDown()))) {
  realign(trip)
  assert.equal(sendCase(trip, 2).location, 'delivered')
  return trip
}
export function flyToMast(r, metres = 0) {
  r.helm = true
  if (r.dropTarget) r.toggleTarget()
  assert.equal(r.order('cruise'), '')
  assert.equal(r.order('plot'), '')
  for (let i = 0; i < 13500; i++) {
    if (r.phase === 'secured' || (metres && r.approach.along < metres)) return r
    if (i === 1400) r.order('plot')
    advance(r, 0.1, r.phase === 'cruise' ? manualApproach(r) : {})
  }
  throw Error('Missed mast ' + JSON.stringify(r.approach))
}
