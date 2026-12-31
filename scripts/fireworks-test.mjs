import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Group, Matrix4, PerspectiveCamera } from 'three'
import { launchSites, newYear } from '../src/passage/fireworks.js'
import { Passage, tick } from '../src/passage/route.js'
import { decode, encode } from '../src/passage/snapshot.js'
import { advance, nav, plan, terrain } from './dispatch-fixture.mjs'

const demo = readFileSync('docs/passage/fireworks/midnight.json', 'utf8')
const { trip, cabin } = decode(demo, { nav, plan, terrain })
assert.equal(trip.to, 'falkenau')
assert.equal(cabin.mode, 'helm')
assert.equal(trip.rate, 1)
assert.equal(trip.clock.utcMs, Date.UTC(1936, 11, 31, 23, 59, 58))

// Load the demo during the opening volley, then let its short-lived
// timing marker expire. The regular voyage record needs no particle data.
advance(trip, 2.75)
assert.equal(trip.clock.utcMs, Date.UTC(1937, 0, 1, 0, 0, 0, 750))
assert.ok(Math.abs(trip.realSeconds - trip.clock.midnightAt - 0.75) < 0.001)
const saved = decode(encode(trip, cabin), { nav, plan, terrain })
assert.equal(saved.trip.clock.midnightAt, trip.clock.midnightAt)
advance(saved.trip, 6)
assert.ok(!('midnightAt' in saved.trip.clock.toJSON()))

// A hamlet, a church town, a flooded plot, an abandoned plot and a cliff.
// Use the exact sector transforms used for the real village batches.
const squares = [1100, 1700, 2450, 3100, 3700].map((s) => ({ s, t: 0, big: s === 1700 }))
const relief = {
  waterline: (s) => (Math.abs(s - 2450) < 70 ? -10 : 200),
  elevation: (s) => (s > 3500 ? 2010 : 500 + s / 20),
}
const origin = 1200
const data = []
function house(s, t) {
  const matrix = new Matrix4().makeScale(15, 20, 10)
  matrix.setPosition(origin - s, relief.elevation(s, t), -t)
  data.push(...matrix.elements)
}
for (const { s, big } of squares) {
  if (s === 3100) continue
  for (const i of [-65, 0, 65]) {
    house(s + i, -59)
    house(s + i, 59)
  }
  if (big) house(s, 0)
}
const roofs = [{ origin, data }]
const sites = launchSites(relief, squares, roofs)
assert.equal(sites.length, 2)
const [hamlet, town] = sites
assert.equal(hamlet.s, 1100)
assert.ok(town.large && !hamlet.large && town.period < hamlet.period)
assert.ok(Math.hypot(town.s - 1700, town.t) > 18, 'clear of the church')
assert.equal(town.ground, relief.elevation(town.s, town.t))

const eye = { s: 0, t: 0, altitude: 875 }
const renderer = { getCurrentViewport: (v) => v.set(0, 0, 1280, 800) }
const camera = new PerspectiveCamera(65, 1.6, 0.1, 75000)
function view(forward) {
  camera.lookAt(forward ? -1 : 1, 0, 0)
  camera.updateMatrixWorld()
}
view(true)

function scene() {
  const root = new Group()
  const update = newYear(root, relief, squares, roofs)
  return (run, observer = eye) => {
    update(observer, run)
    const lights = root.children[0]
    if (!lights?.visible) {
      if (lights) assert.equal(lights.geometry.instanceCount, 0)
      return null
    }
    assert.ok(lights.material.depthTest && !lights.material.depthWrite)
    lights.onBeforeRender(renderer, null, camera)
    const { origins, shells } = lights.material.uniforms
    return origins.value.slice(0, lights.geometry.instanceCount).map(({ x, y, z, w }, i) => ({
      s: observer.s - x,
      t: observer.t - z,
      height: y + observer.altitude,
      age: w,
      shell: shells.value[i].toArray(),
    }))
  }
}

const step = (run, seconds) => run.advance(seconds, () => {})
for (const compression of [1, 20]) {
  const midnight = Date.UTC(1937, 0, 1)
  const run = new Passage({ compression })
  run.clock.setCalendar(midnight - 6)
  const frame = scene()
  assert.equal(frame(run), null)
  step(run, tick)
  assert.ok(run.clock.utcMs > midnight)
  assert.ok(frame(run))
  let checked = false
  const started = [new Set(), new Set()]
  for (let i = 0; i < 114; i++) {
    step(run, 0.25)
    const visible = frame(run)
    assert.deepEqual(frame(run, { ...eye, s: -12000 }), [], 'outside the settlement radius')
    for (const shot of visible) {
      const index = sites.findIndex((site) => Math.abs(shot.s - site.s) < 1e-6)
      assert.equal(shot.height, sites[index].ground + 2)
      const launch = Math.round((run.realSeconds - shot.age) * 1000)
      assert.ok(launch >= 0, 'every visible launch followed the actual rollover')
      started[index].add(launch)
    }
    if (checked || !visible.some((p) => p.age > 1 && p.age < 3)) continue
    checked = true
    view(false)
    assert.deepEqual(frame(run), [], 'behind the camera')
    view(true)
    assert.deepEqual(frame(run, { ...eye, s: 106, t: 22 }), visible, 'fixed in the world')
    run.pause(true)
    step(run, 1)
    assert.deepEqual(frame(run), visible)
    const restored = Passage.restore(JSON.parse(JSON.stringify(run)))
    assert.deepEqual(scene()(restored), visible)
    run.pause(false)
    run.setCompression(compression === 1 ? 20 : 1)
    assert.deepEqual(frame(run), visible, 'speed changes do not retrigger the shell')
    assert.deepEqual(scene()(Passage.restore(JSON.parse(JSON.stringify(run)))), visible)
    run.setCompression(compression)
  }
  assert.ok(checked && started.every((launches) => launches.size > 0))
  run.clock.setCalendar(Date.UTC(1937, 0, 1, 0, 10))
  assert.equal(frame(run), null)
  run.clock.setCalendar(Date.UTC(1937, 0, 2))
  assert.equal(frame(run), null)
  run.clock.setCalendar(Date.UTC(1938, 0, 1))
  assert.ok(frame(run))
  let shots = 0
  for (let i = 0; i < 20; i++) {
    step(run, 1)
    shots += frame(run).length
  }
  assert.ok(shots > 0)
  run.clock.setCalendar(Date.UTC(1939, 3, 10))
  assert.equal(frame(run), null)
}
console.log(
  'Verified New Year at 1× and 20×, safe launch sites, occlusion flags, pause and reload.',
)
