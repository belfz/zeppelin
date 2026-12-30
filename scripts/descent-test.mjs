import assert from 'node:assert/strict'
import * as T from 'three'
import { atField, staged, restore, record } from './drop-fixture.mjs'
import { advance } from './dispatch-fixture.mjs'
import { tick, route, deg } from '../src/passage/route.js'
import { framing } from '../src/passage/drop/lens.js'
import { riskSeconds, riskTicks, requestRelease, dropFloor } from '../src/passage/drop/release.js'
import { attitude } from '../src/ship-shadows.js'
import {
  descent,
  geometryAt,
  snap,
  skirtRadius,
  lineLength,
  fillAt,
} from '../src/passage/drop/descent.js'

function separate(options, index) {
  const r = atField(options),
    item = staged(r, index)
  advance(r, 3.2)
  assert.equal(requestRelease(r), '')
  advance(r, tick)
  const d = item.drop
  const p = descent(r, item)
  for (const name of ['s', 't', 'altitude']) assert.equal(p[name], d.origin[name])
  assert.deepEqual([p.vs, p.vt, p.up], [d.velocity.s, d.velocity.t, d.velocity.up])
  return [r, item]
}

const up = new T.Vector3(0, 1, 0)
const right = new T.Quaternion()
for (const from of ['seeburg', 'valdora']) {
  for (const [index, key] of ['valley', 'alpine', 'ridge'].entries()) {
    const [r, item] = separate({ from, key }, index)
    const camera = new T.PerspectiveCamera(67, 1.6, 0.045, 1650)
    const eye = new T.Vector3(),
      load = new T.Vector3()
    let peak = 0,
      when,
      slowest = 0
    for (let i = 0; i <= riskTicks; i++) {
      const f = descent(r, item)
      const g = geometryAt(f, f.time)
      const a = r.ship
      const root = attitude(a).multiply(right.setFromAxisAngle(up, (a.heading - route.course) * deg))
      load.set(a.s - f.s, f.altitude - a.altitude, a.t - f.t).applyQuaternion(root)
      framing(camera, r, item)
      camera.updateMatrixWorld()
      if (!i) {
        assert.ok(load.distanceTo(new T.Vector3(1, dropFloor, -4.55)) < 1e-8)
        assert.ok(camera.position.distanceTo(new T.Vector3(-2.8, -24.75, -9.6)) < 1e-8)
      }
      eye.copy(load).project(camera)
      assert.ok(Math.abs(eye.x) < 0.8 && Math.abs(eye.y) < 0.8 && eye.z < 1)
      assert.ok(camera.position.y < -22)
      assert.ok(camera.position.distanceTo(load) > 5.4)
      // Crown and extraction chute must stay below S04 and the pods.
      if (g.stage > 0.002) assert.ok(load.y + item.height + g.span + g.crown + 2 < -23)
      if (g.stage === 1) assert.ok(Math.abs(Math.hypot(g.span, g.radius) - lineLength) < 1e-8)
      if (f.load > peak) {
        peak = f.load
        when = f.time
      }
      slowest = Math.min(slowest, f.up)
      assert.equal(f.fill === 1, i === riskTicks)
      if (i === riskTicks) break
      advance(r, tick)
    }
    const p = descent(r, item)
    assert.equal(p.fill, 1)
    assert.equal(geometryAt(p, p.time).radius, skirtRadius)
    assert.ok(slowest < -23 && p.up > -8 && p.up < -4)
    assert.ok(Math.abs(when - snap) < 0.15)
    assert.ok(Math.hypot(p.swingS, p.swingT) > 0.005)
    delete r.airCrane
    const saved = restore(record(r))
    const clone = saved.freight[index]
    assert.deepEqual(descent(saved, clone), p)
    r.pause(true)
    const spot = structuredClone(p)
    advance(r, 8)
    assert.deepEqual(descent(r, item), spot)
    r.pause(false)
    advance(r, 157)
    advance(saved, 157)
    const ground = descent(r, item)
    assert.deepEqual(ground, descent(saved, clone))
    assert.ok(ground.landed > riskSeconds && ground.landed < 160)
    assert.equal(ground.altitude, r.heightAt(ground.s, ground.t))
    assert.equal(ground.up, 0)
    assert.equal(item.location, 'delivered')
  }
}
assert.equal(fillAt(riskSeconds), 1)
assert.ok(fillAt(riskSeconds - tick) < 1)
for (const ds of [0, -30]) {
  let reference
  for (const fps of [30, 60, 144]) {
    const [r, f] = separate({ key: 'ridge', ds }, 0)
    for (let i = 0; i < fps * 6; i++) {
      advance(r, 1 / fps)
      if (fps === 60) descent(r, f)
      if (fps === 30 && i < 20) framing(new T.PerspectiveCamera(), r, f)
    }
    const actual = { load: descent(r, f), state: f.location, drop: f.drop }
    if (reference) assert.deepEqual(actual, reference)
    assert.equal(f.location, ds ? 'lost' : 'delivered')
    reference = actual
  }
}
console.log(
  'Verified the release pose, canopy clearance, drag impulse, suspended load, both bearings, skipped and paused shots, restoration and touchdown at 30/60/144 fps.',
)
