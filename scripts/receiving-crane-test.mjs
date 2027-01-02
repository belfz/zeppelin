import assert from 'node:assert/strict'
import { arrivals } from '../src/boarding.js'
import { Handling } from '../src/passage/handling.js'
import { nav, plan } from './dispatch-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'
import { travelHook } from './field-pilot.mjs'
import { secured } from './receiving-run.mjs'

const [x, y] = arrivals['Freight hatch']
function open(run) {
  const access = { ...nav.access, moored: true, lashed: true, stop: 5 }
  const h = new Handling(plan, access, run, { x, y })
  assert.ok(h.receiving)
  assert.equal(h.waiting, undefined)
  assert.equal(h.pickup, h.due[0])
  return h
}
const drive = (h, pad) => travelHook(h, pad, (dt) => h.advance(dt, h.dx, h.dy))
function stroke(h, stage) {
  assert.equal(h.operate(), '')
  h.advance(5)
  assert.equal(h.stage, stage)
}

// Only the mail for Falkenau can leave. Restow it sideways in a new
// bay, turn it straight again for the well and check the final trim.
const relay = open(secured('relay'))
const [mail, optics] = relay.run.freight
const through = structuredClone(optics)
drive(relay, optics.bay)
assert.equal(relay.pickup, undefined)
assert.match(relay.operate(), /Valdora/)
drive(relay, mail.bay)
stroke(relay, 'raised')
drive(relay, optics.bay)
assert.match(relay.operate(), /occupied/)
drive(relay, 'P05')
assert.match(relay.operate(), /Rotate/)
relay.rotate()
relay.advance(0.5)
const sideways = relay.goal.trim
stroke(relay, 'idle')
assert.equal(mail.bay, 'P05')
assert.deepEqual(relay.run.trim, sideways)
stroke(relay, 'raised')
drive(relay, 'S04')
assert.match(relay.operate(), /lengthwise/)
relay.rotate()
assert.match(relay.operate(), /turning/)
relay.advance(0.5)
const projected = relay.goal.trim
stroke(relay, 'idle')
assert.deepEqual(relay.run.trim, projected)
assert.equal(mail.location, 'delivered')
assert.deepEqual(optics, through)
assert.ok(relay.operate())

// Exercise the real key-driven traverse with a turned case. Once below
// deck it may only move vertically, even on a very late cancellation.
const snapshot = record(secured('express'))
function descend() {
  const h = open(restore(snapshot))
  assert.equal(h.pickup.bay, 'P05')
  stroke(h, 'raised')
  drive(h, 'S04')
  h.rotate()
  h.advance(0.5)
  assert.equal(h.operate(), '')
  return h
}
function advanceTo(h, time) {
  const before = structuredClone(h.run.freight)
  while (h.moving && h.time < time) {
    h.advance(Math.min(1 / 60, time - h.time), 1, -1)
    if (h.load.z < plan.deck) {
      const { x, y, z, turn, hook, sling } = h.load
      assert.equal(turn, 0)
      assert.ok(Math.hypot(x - h.quay.x, y - h.quay.y) < 0.001)
      assert.ok(z >= h.quay.z - 0.001)
      if (z > h.quay.z + 0.001) {
        assert.equal(sling, 1)
        assert.ok(Math.abs(hook - z - nav.access.hookHeight) < 0.001)
      }
    }
    assert.deepEqual(h.run.freight, before)
  }
}
for (const part of [0, 0.2, 0.45, 0.65, 0.8, 0.999]) {
  const h = descend()
  advanceTo(h, h.path.end * part)
  assert.ok(h.store(), 'No early acceptance')
  const at = h.load
  assert.ok(h.cancel())
  assert.ok(!h.cancel())
  for (const key of ['x', 'y', 'z', 'turn', 'sling', 'hook']) assert.equal(h.load[key], at[key])
  advanceTo(h, h.path.end)
  assert.equal(h.stage, 'cancelled')
  assert.equal(h.due[0].bay, 'P05')
  assert.equal(h.due[0].rotation, 1)
  assert.deepEqual(h.run.freight, restore(snapshot).freight)
}
const blocked = descend()
blocked.access.moored = false
blocked.advance(10)
assert.equal(blocked.stage, 'returning')
advanceTo(blocked, blocked.path.end)
assert.equal(blocked.due.length, 1)

const direct = open(secured('post'))
stroke(direct, 'raised')
drive(direct, 'S04')
const trim = direct.goal.trim
assert.equal(direct.operate(), '')
advanceTo(direct, direct.path.end - 0.001)
assert.equal(direct.load.z, direct.quay.z)
assert.equal(direct.load.sling, 0)
assert.equal(direct.due.length, 2)
direct.advance(1)
assert.equal(direct.attached, false)
assert.equal(direct.pickup, undefined)
assert.deepEqual(direct.run.trim, trim)
const resumed = open(restore(record(direct.run)))
assert.equal(resumed.pickup.bay, 'S05')
assert.equal(resumed.due.length, 1)
stroke(resumed, 'raised')
drive(resumed, 'S04')
stroke(resumed, 'idle')
assert.equal(resumed.run.trim.payload, 0)
assert.equal(resumed.due.length, 0)
console.log(
  'Verified receiving crane clearance, reattachment, through freight, restow and a partial reload.',
)
