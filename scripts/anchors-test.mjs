import assert from 'node:assert/strict'
import * as T from 'three'
import { terrain } from './dispatch-fixture.mjs'
import { groundAnchors } from '../src/passage/ground-anchors.js'
import { groundPosts } from '../src/passage/ground-patches.js'

// The seven-power Seeburg view. The foot of a 7.42 m tree was still
// 3.67 m in the air because the 96 m ring crosses a hollow between posts.
const x = Math.fround(2427.2395),
  z = Math.fround(-2542.28345)
const h = terrain.survey.elevation(x, z)
const deck = terrain.survey.elevation
const a = deck(2400, -2592)
const triangle =
  a + ((deck(2496, -2592) - a) * (x - 2400)) / 96 + ((deck(2400, -2496) - a) * (z + 2592)) / 96
assert.ok(Math.abs(triangle - 591.0553) < 0.001 && h - 0.2 * 7.418 - triangle > 3.66)

function district(origin, count) {
  const data = new Float32Array(count * 16)
  data.set([origin - x, h, -z, 1], (count - 1) * 16 + 12)
  const ground = { count, instanceMatrix: { array: data }, material: { uniforms: {} } }
  const stand = { userData: { firstSite: count - 1 } }
  return { position: { x: -origin }, userData: { shade: ground }, visible: true, children: [stand] }
}
const sectors = [district(12000, 512), district(24000, 3), district(0, 1)]
sectors[1].visible = false
let calls = 0,
  layer,
  target,
  failed = false
const previous = {}
const renderer = {
  info: {},
  getRenderTarget: () => previous,
  getActiveCubeFace: () => 4,
  getActiveMipmapLevel: () => 2,
  setRenderTarget(...next) {
    target = next
  },
  render(scene) {
    calls++
    layer = scene.children[0]
    assert.equal(target[0].texture, uniforms.anchors.value)
    if (failed) throw Error('interrupted')
  },
}
const focus = new T.Vector3(6267.24, 950, -2542.28),
  carrier = new T.Vector3()
const uniforms = {
  highFocus: { value: focus },
  carrierFocus: { value: carrier },
  anchors: { value: null },
  firstSite: { value: 0 },
}
const stamp = groundAnchors(renderer, uniforms, sectors)
stamp()
assert.equal(calls, 1)
assert.ok(layer.isPoints && layer.material.vertexShader.includes(groundPosts))
assert.deepEqual(target, [previous, 4, 2])
const geo = layer.geometry
assert.equal(geo.drawRange.count, 513)
assert.equal(geo.index.array[511], 511)
assert.equal(geo.index.array[512], 515)
assert.equal(geo.attributes.position.getX(515), x)
assert.equal(geo.attributes.position.getY(515), z)
const material = { uniforms }
sectors[2].children[0].onBeforeRender(null, null, null, null, material)
assert.equal(uniforms.firstSite.value, 515)
assert.equal(sectors[2].userData.shade.material.uniforms.firstSite.value, 515)

focus.y += 30
carrier.x += 200
stamp()
assert.equal(calls, 1)
focus.x += 11.2
stamp()
carrier.z = 1
stamp()
carrier.x += 1
stamp()
assert.equal(calls, 4)
assert.equal(geo.index.version, 1)
focus.x += 11.2
sectors[0].visible = false
sectors[1].visible = true
stamp()
assert.equal(geo.index.version, 2)
assert.deepEqual([...geo.index.array.slice(0, geo.drawRange.count)], [512, 513, 514, 515])

// Loss and restoration of a stationary WebGL context replace renderer.info.
// Never resume on a blank atlas or leave someone else's target bound.
renderer.info = {}
failed = true
assert.throws(stamp, /interrupted/)
assert.deepEqual(target, [previous, 4, 2])
failed = false
stamp()
stamp()
assert.equal(calls, 7)
console.log('Verified Seeburg hollow, sparse root indices and stationary context restoration.')
