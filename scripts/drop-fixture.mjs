import assert from 'node:assert/strict'
import { nav, terrain, checks, plan, advance, legacyBooking } from './dispatch-fixture.mjs'
import { dropFloor, suspend } from '../src/passage/drop/release.js'
import { Circuits } from '../src/circuits.js'
import { FreightRun } from '../src/passage/freight.js'
import { commitPlacement } from '../src/passage/stowage.js'
import { encode, decode } from '../src/passage/snapshot.js'

export const bays = ['P03', 'S05', 'P06']
export function consignment({
  key = 'valley',
  from = 'seeburg',
  scenario = 'quiet',
  utcMs,
  pads = bays,
  compression = 20,
  crash = false,
  docked = false,
  carrier,
} = {}) {
  const r =
    carrier ?? new FreightRun({ from, scenario, skySeed: 1647, compression, crash, utcMs }, terrain)
  assert.equal(legacyBooking(r, key, scenario), '')
  for (const [i, id] of r.job.manifest.entries()) {
    const pad = plan.stations[pads[i]]
    assert.equal(commitPlacement(plan, r, id, pad.id, Number(pad.depth > pad.width)), '')
  }
  r.helm = true
  if (!docked) {
    r.sealed = true
    assert.equal(r.leave(checks), '')
    advance(r, 11)
  }
  return r
}

export function record(r, slot = 'voyage') {
  const lights = new Circuits(nav.electrical)
  return encode(
    r,
    {
      mode: slot === 'port' ? 'office' : r.helm ? 'helm' : 'exterior',
      walk: null,
      doors: nav.doors.map(({ number }) => ({ number, phase: 0, goal: 0 })),
      lights: lights.toJSON(),
      rows: lights.litRows,
      delay: lights.rowDelay,
    },
    slot,
  )
}
export const restore = (data) => decode(data, { terrain, nav, plan }).trip
export function tamper(run, edit) {
  const packet = JSON.parse(record(run))
  edit(packet.state)
  assert.throws(() => restore(JSON.stringify(packet)), /Invalid/)
}

// A repeatable short final for isolated manoeuvres. Full departures for
// end-to-end trials use the bridge controls from the mast.
export function atField({ ds = 0, dt = 0, phase = 0, velocity = 0, level, heading, ...options } = {}) {
  const r = consignment(options)
  const { site } = r.job
  const a = r.ship
  r.delivery.localTicks = Math.round(phase * 60)
  a.s = site.s + ds
  a.t = site.t + dt
  a.heading = a.setHeading = heading ?? site.from
  a.holdHeading = a.holdAltitude = true
  a.altitude = a.setAltitude = level ?? (site.high + site.low) * 0.5
  a.climb = a.turn = a.pitch = a.roll = 0
  a.airspeed = a.order = site.wind + velocity
  r.setCompression(r.compression)
  advance(r, 1 / 60)
  return r
}

// Minimal mechanical fixture to exercise the simulation without a renderer.
export function staged(r, i = 0) {
  const item = r.freight[i]
  r.helm = false
  const [x, y] = r.delivery.hatch
  const pose = { x, y, z: dropFloor, turn: 0, sling: 1 }
  assert.ok(suspend(r, item, pose))
  r.airCrane = { item, pose, stage: 'staged', door: 1 }
  return item
}
