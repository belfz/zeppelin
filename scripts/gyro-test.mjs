import { flyDeparture } from './departure-fixture.mjs'
import assert from 'node:assert/strict'
import {
  operations,
  changePassage,
  watch,
  acknowledge,
  service,
  progress,
  nextOperation,
} from '../src/passage/gyropilot.js'
import { settle } from '../src/passage/settlement.js'
import { prepared, manualApproach, advance, unloadDue } from './dispatch-fixture.mjs'

const logs = []
for (const fps of [20, 30, 60, 144]) {
  const r = prepared()
  assert.ok(!changePassage(r, 'quiet'))
  flyDeparture(r)
  let corrected = false
  for (let i = 0; i < fps * 360 && r.ship.gyro; i++) {
    if (!corrected && r.rate === 20) {
      assert.equal(r.order('plot'), '')
      corrected = true
    }
    if (i === fps * 120) {
      r.pause(true)
      const t = r.clock.utcMs
      advance(r, 100)
      assert.equal(r.clock.utcMs, t)
      r.pause(false)
    }
    advance(r, 1 / fps)
  }
  const f = r.gyropilot,
    a = r.ship
  assert.equal(f.state, 'blown')
  assert.equal(a.holdHeading, false)
  assert.equal(a.holdAltitude, false)
  assert.equal(r.rate, 20)
  assert.equal(r.phase, 'cruise')
  assert.ok(f.failedAt - r.job.departed >= 3600000 && f.failedAt - r.job.departed <= 3600340)
  logs.push([f.failedStep, f.failedAt])
  for (const command of ['heading', 'altitude', 'plot']) assert.match(r.order(command), /offline/)
  assert.match(service(r, 'replace'), /Live/)
  assert.match(service(r, 'restore'), /open/)
  assert.equal(f.spares, 1)
  acknowledge(r)
  assert.ok(f.acknowledged && !a.gyro)
  const t = a.t,
    s = a.s,
    elapsed = r.elapsed
  r.helm = false
  advance(r, 35)
  assert.ok(a.s - s > 20000 && Math.abs(a.t - t) > 50)
  assert.ok(Math.abs(r.elapsed - elapsed - 700) < 0.001)
  for (const key of ['isolate', 'replace', 'restore']) {
    assert.equal(nextOperation(f), key)
    assert.equal(service(r, key), '')
    assert.ok(service(r, key))
    advance(r, operations[key].duration * 0.5)
    assert.ok(Math.abs(progress(r) - 0.5) < 0.03)
    r.pause(true)
    const json = JSON.stringify(f)
    advance(r, 10)
    assert.equal(JSON.stringify(f), json)
    r.pause(false)
    advance(r, operations[key].duration * 0.5 + 0.02)
    assert.equal(f.state, operations[key].after)
    assert.equal(f.action, null)
    assert.ok(service(r, key))
    if (key === 'isolate') assert.ok(service(r, 'restore'))
  }
  assert.equal(f.spares, 0)
  assert.equal(f.used, 1)
  assert.ok(a.gyro && !a.holdHeading && !a.holdAltitude)
  r.helm = true
  assert.equal(r.order('plot'), '')
  assert.equal(r.order('altitude'), '')
  advance(r, 120)
  assert.equal(f.state, 'powered')
  assert.ok(a.holdHeading && a.holdAltitude)
}
for (const log of logs) assert.deepEqual(log, logs[0])
console.log(
  'Fixed fuse at step',
  logs[0][0],
  new Date(logs[0][1]).toISOString(),
  '· repair, pause, drift, one spare and explicit restart at four frame rates.',
)
for (const scenario of ['quiet', 'wind']) {
  const r = prepared({ scenario })
  flyDeparture(r)
  advance(r, 260)
  assert.equal(r.gyropilot.state, 'healthy')
  assert.equal(r.gyropilot.failedAt, null)
}
{
  const r = prepared()
  advance(r, 10)
  r.clock.utcMs = r.job.departed + 3600000
  for (const bad of [
    { s: 2000 },
    { s: 266000 },
    { altitude: 1400 },
    { turn: 4 },
    { airspeed: 10 },
    { t: 70000 },
  ]) {
    Object.assign(r.ship, { s: 92000, t: 100, airspeed: 29, altitude: 1750, turn: 0 }, bad)
    watch(r)
    assert.ok(r.ship.gyro)
  }
  Object.assign(r.ship, { t: 300 })
  r.ship.holdHeading = r.ship.holdAltitude = false
  const before = { ...r.ship }
  watch(r)
  assert.ok(!r.ship.gyro)
  assert.deepEqual(r.ship, { ...before, gyro: false })
}
for (const from of ['seeburg', 'valdora']) {
  const r = prepared({ from, job: from === 'seeburg' ? 'optics' : 'machinery' })
  flyDeparture(r)
  let manual = false
  for (let i = 0; i < 8500 && !r.port; i++) {
    if (!r.ship.gyro) manual = true
    const keys = manual && r.phase === 'cruise' ? manualApproach(r) : {}
    advance(r, 0.1, keys)
    if (r.miss) throw Error(JSON.stringify({ miss: r.miss, approach: r.approach, ship: r.ship }))
  }
  assert.ok(manual && !r.ship.gyro)
  assert.equal(r.phase, 'secured')
  unloadDue(r)
  const { receipt } = settle(r, r.job.id)
  assert.equal(receipt.fuse, 'blown')
  assert.equal(receipt.sparesUsed, 0)
  assert.equal(r.gyropilot.spares, 1)
  assert.ok(r.ship.gyro)
  console.log('Manual arrival', from, Math.round(receipt.seconds), 's, intact spare.')
}
