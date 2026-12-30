import assert from 'node:assert/strict'
import { nav, terrain, checks, plan, advance } from './dispatch-fixture.mjs'
import { Circuits } from '../src/circuits.js'
import { FreightRun } from '../src/passage/freight.js'
import { commitPlacement } from '../src/passage/stowage.js'
import { encode, decode } from '../src/passage/snapshot.js'

export const bays = ['P03', 'S05', 'P06']
export function consignment({
  key = 'valley',
  from = 'seeburg',
  scenario = 'quiet',
  pads = bays,
  compression = 20,
  crash = false,
  docked = false,
} = {}) {
  const r = new FreightRun({ from, scenario, skySeed: 1647, compression, crash }, terrain)
  assert.equal(r.book(key, plan), '')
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

export function record(r) {
  const lights = new Circuits(nav.electrical)
  return encode(r, {
    mode: r.helm ? 'helm' : 'exterior',
    walk: null,
    doors: nav.doors.map(({ number }) => ({ number, phase: 0, goal: 0 })),
    lights: lights.toJSON(),
    rows: lights.litRows,
    delay: lights.rowDelay,
  })
}
export const restore = (data) => decode(data, { terrain, nav, plan }).trip
export function tamper(run, edit) {
  const packet = JSON.parse(record(run))
  edit(packet.state)
  assert.throws(() => restore(JSON.stringify(packet)), /Invalid/)
}
