import assert from 'node:assert/strict'
import { nav, terrain, advance } from './dispatch-fixture.mjs'
import { consignment } from './drop-fixture.mjs'
import { missionWinds } from '../src/passage/logistics.js'
import { FreightRun } from '../src/passage/freight.js'
import {
  acknowledgeCrash,
  brokenCase,
  crateFace,
  toolRack,
  useCase,
  workPose,
  workTicks,
} from '../src/passage/breakage.js'
import { tick } from '../src/passage/route.js'
import { flyDeparture } from './departure-fixture.mjs'

export const rack = toolRack(nav)
export const atFace = (point) => ({ active: true, ...workPose(point) })
export const atCase = (r) => atFace(crateFace(brokenCase(r)))

export function outbound({ key = 'machinery', skySeed = 23, pads, crash = true } = {}) {
  const carrier = new FreightRun({ skySeed, crash, utcMs: Date.UTC(1936, 5, 1, 13) }, terrain)
  const r = consignment({ key, scenario: missionWinds[key], carrier, pads })
  flyDeparture(r)
  return r
}

export function ahead(r, seconds = 4) {
  assert.equal(r.breakage.stage, 'armed')
  assert.equal(r.rate, 20)
  const until = (r.breakage.due - r.clock.utcMs) / 1000 / r.rate
  assert.ok(until > seconds)
  advance(r, until - seconds)
  assert.equal(r.breakage.stage, 'armed')
  return r
}

export function spill(r) {
  ahead(r)
  advance(r, 12)
  assert.ok(r.paused)
  assert.equal(acknowledgeCrash(r), true)
  return r
}

export function pair() {
  const r = spill(outbound({ skySeed: 114 }))
  assert.equal(r.gyropilot.state, 'healthy')
  advance(r, 4)
  assert.equal(r.gyropilot.state, 'blown')
  return r
}

export function repair(r) {
  r.helm = false
  const walk = atCase(r)
  assert.equal(useCase(r, walk, rack), 'inspect')
  assert.equal(useCase(r, atFace(rack), rack), 'tools')
  advance(r, workTicks * tick, { repair: walk, onDeck: true })
  assert.equal(r.breakage.stage, 'patched')
}
