import assert from 'node:assert/strict'
import { Group, Matrix4, Vector3 } from 'three'
import { countrysideLayer } from '../src/visibility.js'
import { route, vector } from '../src/passage/route.js'
import { surveySite as site } from '../src/passage/survey/physics.js'
import { surveyWater } from '../src/passage/survey/water-art.js'

const station = new Group()
const prepared = []
const draw = surveyWater(station, {}, (group) => prepared.push(group))
const run = { job: { site }, realSeconds: 31, windAt: () => vector(route.course, -4) }
const here = { s: site.s + 35, t: site.t - 5, altitude: site.water + 42 }
draw(here, { job: null })
assert.equal(station.children.length, 0)
draw({ ...here, s: here.s + 15000 }, run)
assert.equal(prepared.length, 1)
assert.equal(prepared[0].visible, false)
draw(here, run)
const field = station.getObjectByName('Lake survey')
const entry = field.getObjectByName('Bathyscaphe · waterline')
const light = field.getObjectByName('Survey light')
const floats = field.getObjectByName('Survey floats')
const offset = (mesh, i) => {
  const matrix = new Matrix4()
  mesh.getMatrixAt(i, matrix)
  const { x, z } = new Vector3().setFromMatrixPosition(matrix)
  return Math.hypot(x, z)
}
assert.deepEqual(field.position.toArray(), [35, -42, -5])
assert.equal(entry.visible, false)
field.traverse((o) => assert.ok(o.layers.isEnabled(countrysideLayer)))
for (let i = 0; i < light.count; i++) assert.ok(offset(light, i) > site.radius + 6)
const radii = Array.from({ length: floats.count }, (_, i) => offset(floats, i))
assert.ok(radii.every((r) => r > 6))
assert.ok(radii.filter((r) => Math.abs(r - site.radius) < 0.001).length >= 32)

// The same chart axes as vessel.js. A westbound hull must leave its
// prop wash at the opposite end to an eastbound hull, even on a miss.
for (const heading of [90, 270, 5, 157]) {
  run.windAt = () => vector(heading, -4)
  const drop = { s: site.s + site.radius + 1, t: site.t - 2, heading, velocity: { s: -0.72, t: 1 } }
  draw(here, run, drop, -0.6)
  assert.equal(entry.visible, false)
  draw(here, run, drop, 0.5)
  assert.ok(entry.visible && entry.children.every((o) => o.visible))
  const bow = vector(heading)
  const lantern = new Matrix4()
  light.getMatrixAt(0, lantern)
  const pennant = new Vector3(1, 0, 0).transformDirection(lantern)
  assert.ok(pennant.dot(new Vector3(bow.s, 0, bow.t)) > 0.99)
  const tip = entry.localToWorld(new Vector3(-1, 0, 0))
  const expected = new Vector3(
    here.s - drop.s - bow.s,
    site.water - here.altitude,
    here.t - drop.t - bow.t,
  )
  assert.ok(tip.distanceTo(expected) < 1e-8)
  draw({ ...here, t: here.t - 17 }, run, drop, 14)
  assert.equal(entry.children.filter((o) => o.visible).length, 1)
  assert.ok(Math.abs(entry.localToWorld(new Vector3()).z - (here.t - drop.t - 17)) < 1e-8)
}
// A legal edge hit can put the keel exactly over a small marker.
const cork = new Matrix4()
floats.getMatrixAt(0, cork)
const { x, z } = new Vector3().setFromMatrixPosition(cork)
draw(here, run, { s: site.s - x, t: site.t - z, heading: 90 }, 1)
floats.getMatrixAt(0, cork)
assert.ok(cork.elements[13] < -0.4)
draw(here, { job: null })
assert.equal(field.visible, false)
draw(here, run)
floats.getMatrixAt(0, cork)
assert.ok(Math.abs(cork.elements[13]) < 0.1)
assert.ok(field.visible && !entry.visible)
assert.equal(station.children.length, 1)
assert.equal(prepared.length, 1)
console.log('Verified survey ring clearance, moving chart frame and splash orientation.')
