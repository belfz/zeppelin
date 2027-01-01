import assert from 'node:assert/strict'
import * as T from 'three'
import { terrain } from './dispatch-fixture.mjs'
import { settlementSites } from '../src/passage/woodlots.js'
import { villages } from '../src/passage/villages.js'
import { ports } from '../src/passage/route.js'
import { gate, gateCentre, gateEnd } from '../src/passage/roadbed.js'
import { crossings } from '../src/passage/crossings.js'
import { outposts } from '../src/passage/drop/outposts.js'
import { railway, towpath } from '../src/passage/relief.js'
import { fieldEdge } from '../src/passage/field-edges.js'
import { locate, grain } from '../src/passage/hedgerows.js'

const survey = terrain.survey ?? terrain
const bytes = new Uint8Array(512 * 512 * 4)
let seed = 375967
for (let i = 0; i < bytes.length; i++) {
  seed ^= seed << 13
  seed ^= seed >>> 17
  seed ^= seed << 5
  bytes[i] = seed & 255
}

// Both used to grow a trunk directly on a cart track west of the valley.
for (const [s, t] of [
  [2633.333, 1642.456],
  [3162.324, -603.681],
]) {
  assert.equal(fieldEdge(bytes, s, t), -1)
}

// Check the orchard inverse against the three scales of the shader warp.
for (const [x, y] of [
  [-7021, 133],
  [36128, -2203],
  [152316, -111265],
]) {
  const { s, t } = locate(bytes, x, y)
  const a = grain(bytes, s, t, 1340, 0),
    b = grain(bytes, s, t, 1340, 1)
  const fold = (i) => grain(bytes, s + 270 * a, t + 270 * b, 240, i)
  const tuft = (i) => grain(bytes, s + 24 * fold(0), t + 24 * fold(1), 37, i)
  assert.ok(
    Math.abs(0.96 * s + 0.28 * t + a * 391 + fold(1) * 39 + (tuft(0) - 0.5) * 2.1 - x) < 0.25,
  )
  assert.ok(
    Math.abs(0.96 * t - 0.28 * s + b * 391 + fold(2) * 39 + (tuft(1) - 0.5) * 2.1 - y) < 0.25,
  )
}

// Only the transform of the street plan matters to the placement test.
// Run the original district layout without a browser or a graphics device.
class Plan {
  m = new T.Matrix3()
  save() {
    this.stored = this.m.clone()
  }
  restore() {
    this.m.copy(this.stored)
  }
  translate(x, y) {
    this.m.multiply(new T.Matrix3().makeTranslation(x, y))
  }
  scale(x, y) {
    this.m.multiply(new T.Matrix3().makeScale(x, y))
  }
  rotate(a) {
    this.m.multiply(new T.Matrix3().makeRotation(a))
  }
  getTransform() {
    const [a, b, , c, d, , e, f] = this.m.elements
    return { a, b, c, d, e, f }
  }
  fillRect() {}
  beginPath() {}
  moveTo() {}
  lineTo() {}
  stroke() {}
}
const uniforms = { grain: { value: { image: { data: bytes } } }, basin: {} }
const sites = settlementSites(),
  root = new T.Group()
const original = globalThis.document
let update
try {
  globalThis.document = { createElement: () => ({ getContext: () => new Plan() }) }
  update = villages(root, survey, uniforms, sites)
} finally {
  if (original === undefined) delete globalThis.document
  else globalThis.document = original
}

const blocks = root.getObjectByName('Valley settlements')
const close = blocks.children.filter((q) => q.isMesh)
const populations = [0, 0, 0, 0],
  clearings = Object.values(outposts).map((o) => o.site)
// Check the real district output, including bell towers. A clearance
// filter must not quietly delete the first row of houses to fit a road.
for (const port of Object.values(ports)) {
  const { s: a, t: b } = port.axis
  let houses = 0
  for (const sector of blocks.children.filter((q) => q.isGroup)) {
    for (const mesh of sector.children) {
      if (!mesh.isInstancedMesh || mesh === sector.userData.shade || mesh.material.defines.FIR)
        continue
      const data = mesh.instanceMatrix.array
      for (let i = 0; i < mesh.count * 16; i += 16) {
        const x = port.s + sector.position.x + data[i + 12],
          y = port.t + data[i + 14]
        if (Math.abs(x) >= 550 || Math.abs(y) >= 550) continue
        houses++
        const radius = 0.56 * Math.hypot(data[i], data[i + 2], data[i + 8], data[i + 10])
        const across = x * a + y * b
        const along = (y * a - x * b) * (a > 0 ? 1 : -1)
        for (let m = gate.start; m <= gateEnd(a); m++) {
          const lane = gateCentre(m)
          assert.ok(Math.hypot(m - along, lane - across) > 6 + radius)
        }
      }
    }
  }
  assert.equal(houses, { seeburg: 18, valdora: 68, falkenau: 265 }[port.id])
}
const sources = new Set()
const search = process.argv.includes('--density') ? new Map() : null
for (const sector of blocks.children.filter((q) => q.isGroup)) {
  const stand = sector.children.find((q) => q.material.defines.FIR)
  if (!stand) continue
  assert.equal(stand.geometry.index.count, 16 * 3)
  const data = stand.instanceMatrix.array
  const shade = sector.userData.shade
  const offset = (shade.count - stand.count) * 16
  for (let i = 0; i < stand.count * 16; i += 16) {
    const s = -sector.position.x - data[i + 12],
      t = -data[i + 14]
    const w = Math.hypot(data[i], data[i + 2]),
      h = data[i + 5]
    if (search) {
      const key = Math.round(s / 326) * 2048 + Math.round(t / 326)
      if (!search.has(key)) search.set(key, { s, t, base: data[i + 13], count: 0 })
      search.get(key).count++
    }
    const aspect = w / h
    const form = aspect < 0.425 ? 0 : aspect < 0.546 ? 1 : aspect < 0.692 ? 2 : 3
    populations[form]++
    const radius = 0.66 * w
    assert.ok(sites.clear(s, t, radius, true) && sites.wood(s, t) > 0.99)
    assert.equal(shade.instanceMatrix.array[offset + i + 12], data[i + 12])
    assert.equal(shade.instanceMatrix.array[offset + i + 14], data[i + 14])
    assert.ok(Math.abs(survey.elevation(s, t) - data[i + 13]) < 0.01)
    assert.ok(Math.abs(s - 151000) > 190 + radius || Math.abs(t + 120000) > 3400)
    assert.ok(Math.min(Math.abs(s), Math.abs(s - 300000)) > 900 || Math.abs(t) > 124 + radius)
    for (const site of clearings)
      assert.ok((site.s - s) ** 2 + (site.t - t) ** 2 > (site.radius + radius) ** 2)
    for (const [x, z, k, , left, right] of crossings) {
      const q = t - z
      assert.ok(q < left - 60 || q > right + 60 || Math.abs(s - x - k * q) > 46 + 1.29 * radius)
    }
    const bank = survey.waterline(s, t)
    if (bank > 50 && data[i + 13] < 1750)
      assert.ok(fieldEdge(bytes, s, t, radius - 0.02) >= 0, 'crown clips a farm track')
    if (bank < 180)
      for (let k = 0; k < 8; k++) {
        const angle = (Math.PI * k) / 4
        const d = survey.waterline(s + radius * Math.cos(angle), t + radius * Math.sin(angle))
        assert.ok(d > 0 && Math.abs(railway - d) > 6 && Math.abs(towpath - d) > 15)
      }
    if (Math.abs(s - 15440) < 3500 && Math.abs(t + 780) < 3500)
      sources.add([form, s.toFixed(2), t.toFixed(2), h].join('/'))
  }
}
assert.ok(populations.every((n) => n > 10000))
assert.equal(close.length, 4)
for (const model of close) {
  const geo = model.geometry
  const p = geo.attributes.position
  assert.ok(!model.material.transparent && model.material.depthWrite)
  assert.ok(geo.index.count > 500 * 3 && geo.index.count <= 800 * 3)
  for (let i = 0; i < p.count; i++) {
    assert.ok(Math.hypot(p.getX(i), p.getZ(i)) < 0.62)
    assert.ok(new T.Vector3().fromBufferAttribute(geo.attributes.normal, i).length() > 0.99)
  }
}

const camera = new T.PerspectiveCamera(44, 1.6, 0.04, 75000)
const renderer = {
  getCurrentViewport(v) {
    v.w = 1800
    return v
  },
}
const textures = close.map((m) => m.material.uniforms.nearTrees.value)
const visit = (s, t, altitude, direction = 1, lens = 1) => {
  update({ s, t, altitude }, { clock: { utcMs: Date.UTC(1936, 5) } })
  root.updateMatrixWorld()
  camera.zoom = lens
  camera.updateProjectionMatrix()
  camera.position.set(-11, -98, 2)
  if (lens === 7) camera.lookAt(560, -350, 660)
  else camera.lookAt(-11 - 14 * direction, -102, 2 + 50 * direction)
  camera.updateMatrixWorld()
  const result = []
  for (const [form, tree] of close.entries()) {
    tree.onBeforeRender(renderer, root, camera)
    const texture = tree.material.uniforms.nearTrees.value
    assert.equal(texture, textures[form])
    const data = texture.image.data
    const count = tree.geometry.instanceCount
    assert.ok(count * 8 <= data.length)
    for (let i = 0; i < count * 8; i += 8) {
      const x = -tree.position.x - data[i],
        z = -tree.position.z - data[i + 2]
      result.push([form, x.toFixed(2), z.toFixed(2), data[i + 3]].join('/'))
    }
  }
  assert.equal(new Set(result).size, result.length)
  return result
}
const first = visit(15438, -780, 594)
assert.ok(first.length > 32 && first.every((id) => sources.has(id)))
const revisions = textures.map((t) => t.version)
assert.deepEqual(visit(15438, -780, 594), first)
assert.deepEqual(
  textures.map((t) => t.version),
  revisions,
)
visit(15438, -780, 594, -1)
assert.ok(visit(151000, -120000, 1370, 1, 7).length)
assert.equal(visit(15438, -780, 4000).length, 0)
assert.deepEqual(visit(15438, -780, 594), first)
console.log(
  'Verified four crown models, return to the same stand and survey populations',
  populations,
)

// Optional camera search for new high-density stress cases. Count every
// submitted root, including the safety margin at either end of the fade.
if (search) {
  const stands = [...search.values()].sort((a, b) => b.count - a.count).slice(0, 360)
  camera.position.set(0, 0, 0)
  for (const zoom of [1, 7]) {
    camera.fov = zoom === 7 ? 68 : 54
    camera.zoom = zoom
    camera.updateProjectionMatrix()
    let best = { count: 0 }
    for (const site of stands) {
      for (let i = 0; i < 12; i++) {
        const angle = (i * Math.PI) / 6,
          range = zoom === 7 ? 930 : 160
        const aim = [-range * Math.cos(angle), zoom === 7 ? -290 : -40, -range * Math.sin(angle)]
        const s = Math.round(Math.round(site.s) + aim[0]),
          t = Math.round(Math.round(site.t) + aim[2])
        const altitude = Math.round(Math.max(survey.elevation(s, t) + 72, site.base + 22 - aim[1]))
        update({ s, t, altitude }, { clock: { utcMs: Date.UTC(1936, 5) } })
        root.updateMatrixWorld()
        camera.lookAt(...aim)
        camera.updateMatrixWorld()
        let count = 0
        for (const model of close) {
          model.onBeforeRender(renderer, root, camera)
          assert.ok(
            model.geometry.instanceCount * 8 <=
              model.material.uniforms.nearTrees.value.image.data.length,
          )
          count += model.geometry.instanceCount
        }
        if (count > best.count) best = { count, s, t, altitude, aim: aim.map(Math.round) }
      }
    }
    console.log(zoom + '×', stands.length * 12, 'views', best)
  }
}
