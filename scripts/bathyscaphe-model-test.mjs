import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Box3, BufferAttribute, BufferGeometry, DoubleSide, Mesh, Raycaster, Vector3 } from 'three'
import { surveyHatch, surveyTravel, waterContact, waterPosition } from '../src/passage/survey/physics.js'

const { scout, floor } = JSON.parse(readFileSync(new URL('../public/deck.json', import.meta.url)))
const file = readFileSync(new URL('../public/bathyscaphe.glb', import.meta.url))
const end = 20 + file.readUInt32LE(12)
const doc = JSON.parse(file.subarray(20, end))
const roots = doc.scenes[doc.scene].nodes.map((i) => doc.nodes[i].name)
assert.deepEqual(roots.sort(), ['BathyHull', 'BathyRig', 'BathyRotor'])
assert.ok(doc.images.every((item) => item.bufferView != null && !item.uri))
const paint = doc.materials.find((m) => m.name === 'Bathy_enamel')
assert.ok(paint.normalTexture && paint.pbrMetallicRoughness.baseColorTexture)
assert.ok(paint.pbrMetallicRoughness.metallicRoughnessTexture)
assert.equal(doc.materials.find((m) => m.name === 'Bathy_glass').alphaMode, 'BLEND')
assert.ok(doc.materials.find((m) => m.name === 'Bathy_lamp').emissiveFactor[0] > 0)

function attribute(index, size) {
  const accessor = doc.accessors[index]
  const view = doc.bufferViews[accessor.bufferView]
  const offset = file.byteOffset + end + 8 + (view.byteOffset || 0) + (accessor.byteOffset || 0)
  const Type = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[accessor.componentType]
  return new BufferAttribute(new Type(file.buffer, offset, accessor.count * size), size)
}

const meshes = {}
const bounds = new Box3()
let triangles = 0
for (const node of doc.nodes) {
  const parts = doc.meshes[node.mesh].primitives
  assert.equal(parts.length, 1, node.name)
  const part = parts[0]
  const g = new BufferGeometry()
  g.setAttribute('position', attribute(part.attributes.POSITION, 3))
  g.setIndex(attribute(part.indices, 1))
  triangles += g.index.count / 3
  const mesh = new Mesh(g)
  mesh.material.side = DoubleSide
  mesh.position.set(...(node.translation || [0, 0, 0]))
  mesh.updateMatrixWorld()
  if (node.name !== 'BathyRig') bounds.expandByObject(mesh, true)
  meshes[node.name] = mesh
}
assert.ok(triangles < 135000 && Object.keys(meshes).length === 5)
const { BathyHull: hull, BathyGlass: glass, BathyRig: rig, BathyRotor: prop } = meshes
const [x, y, z] = surveyHatch
const [left, right, port, starboard] = scout.well
assert.equal(x, scout.station)
assert.equal(surveyTravel, scout.drop)
assert.ok(prop.position.distanceTo(new Vector3(2.91, -0.04, 0)) < 0.0001)
assert.ok(bounds.min.x + x > left + 0.5 && bounds.max.x + x < right - 0.5)
assert.ok(bounds.min.z - y > port + 0.5 && bounds.max.z - y < starboard - 0.5)
assert.ok(Math.abs(z + bounds.min.y - floor - 2.2) < 0.0001)

// The same geometry as the water prediction. The keel must strike the
// surface at time of impact, after descending with the Lark's actual winch.
const origin = { s: 0, t: 0, altitude: 40 + z - surveyTravel }
const stopped = { s: 0, t: 0, up: 0 }
const contact = waterContact({ ...stopped, water: 0, radius: 48 }, origin, stopped)
const height = waterPosition(origin, stopped, contact.seconds).altitude
assert.ok(Math.abs(height + bounds.min.y) < 0.0001)

// Probe from the actual crossbar through both sling eyes, then through
// each window. A decorative glass disc over uncut plating would fail.
const bar = scout.parked + scout.hook - z
for (let i = 0; i < 16; i++) {
  const a = (i * Math.PI) / 8
  const start = new Vector3(0.055 * Math.cos(a), bar + 0.055 * Math.sin(a), -1)
  assert.equal(new Raycaster(start, new Vector3(0, 0, 1), 0, 2).intersectObject(rig).length, 0)
}
for (const sign of [-1, 1]) {
  const centre = new Vector3(0, bar, sign * 0.43)
  const eye = new Raycaster(centre, new Vector3(0, 1, 0))
  assert.ok(Math.abs(eye.intersectObject(rig)[0].distance - 0.057) < 0.002)
}
function windowDepth(start, direction) {
  const ray = new Raycaster(start, direction)
  const [first, ...others] = ray.intersectObject(glass)
  const behind = ray.intersectObject(hull)[0] ?? others.find((hit) => hit.distance > first.distance + 1)
  assert.ok(behind && behind.distance > first.distance + 0.3)
}
windowDepth(new Vector3(-3, -0.04, 0), new Vector3(1, 0, 0))
for (const sign of [-1, 1]) {
  for (const station of [-0.88, 0.66]) {
    windowDepth(new Vector3(station, 0.15, sign * 2), new Vector3(0, 0, -sign))
  }
}
console.log('BV-1', triangles, 'triangles, five open viewports, frame clearance and skid contact')
