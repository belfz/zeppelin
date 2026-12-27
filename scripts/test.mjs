import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { canStand, stops, locationName, pilots, Walk } from '../src/walk.js'
import { PerspectiveCamera, Vector2 } from 'three'
import { route, views } from './lounge.mjs'

const nav = JSON.parse(readFileSync('public/deck.json'))
const glb = readFileSync('public/aurelia.glb')
assert.equal(glb.toString('ascii', 0, 4), 'glTF')
const gltf = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)))
for (const [prefix, count] of Object.entries({ Rotor: 4, Cell: 16, Removable: 4, Diesel: 4 })) {
  assert.equal(gltf.nodes.filter((n) => n.name.startsWith(prefix)).length, count, prefix)
}
const bounds = gltf.meshes.flatMap((m) => m.primitives.map((p) => gltf.accessors[p.attributes.POSITION]))
assert.equal(Math.max(...bounds.map((b) => b.max[0])) - Math.min(...bounds.map((b) => b.min[0])), 250)
assert.ok(gltf.images.every((i) => i.bufferView !== undefined))
console.log(
  '250 m GLB, four engines and pivoted rotors, 16 cells, split shell and embedded textures verified.',
)

// Flood fill at 25 cm intervals, including both rows of cabins and both promenades.
const cell = (x, y) => Math.round(x * 4) * 1000 + Math.round(y * 4)
const seen = new Set([cell(50, 0)])
for (const id of seen) {
  for (const step of [1, -1, 1000, -1000]) {
    const next = id + step
    if (seen.has(next)) continue
    const base = Math.round(next / 1000)
    if (canStand(nav, base / 4, (next - base * 1000) / 4)) seen.add(next)
  }
}
function accessible(x, y) {
  assert.ok(canStand(nav, x, y), 'Blocked at ' + x + ', ' + y)
  assert.ok(seen.has(cell(x, y)), 'Disconnected at ' + x + ', ' + y)
}
for (const [name, [x, y]] of Object.entries(stops)) {
  if (name === pilots) continue
  accessible(x, y)
  assert.equal(locationName(x, y), name)
}
for (const side of [-1, 1]) {
  for (let i = 0; i < 6; i++) accessible(68 + ((i + 0.5) * 22) / 6, side * 3.5)
  for (const x of [65, 78, 93]) accessible(x, side * 10.35)
  for (const x of [109, 147]) accessible(x, side * 9)
  for (const [x, y] of [
    [66, 13],
    [80, 5.7],
    [64, 6],
    [110, 10],
    [97, 2],
    [49, 2],
  ])
    assert.ok(!canStand(nav, x, y * side))
}
assert.ok(!canStand(nav, 48, 0) && !canStand(nav, 174, 0))
for (let x = 49; x <= 173; x += 0.1) accessible(x, 0)

// Preserve the two port lounge aisles and all three comparison views when furnishing.
for (const { x, y } of views) accessible(x, y)
for (const [inner, outer] of [
  [8.35, 9.55],
  [9.9, 12],
]) {
  for (const [a, b, c, d] of nav.walls) {
    const intrudes = a < route.to && b > route.from && -d < outer && -c > inner
    assert.ok(!intrudes, 'Obstruction in port lounge aisle at ' + [a, b, c, d])
  }
  for (let i = route.from * 10; i <= route.to * 10; i++) accessible(i / 10, -(inner + outer) / 2)
}
assert.equal(route.y, -(9.9 + 12) / 2)
for (const [x, rail] of nav.widths) {
  if (x >= route.from && x <= route.to) assert.ok(rail - 0.048 >= 12, 'Rail encroaches at ' + x)
}
console.log('Port lounge camera positions and both walking routes are clear.')

// Compare the ship-local footprints with the linked Blender instances in the GLB.
const seats = nav.furniture.filter(({ x, y }) => x >= route.from && x <= route.to && y < -5.76)
const chairs = gltf.nodes.filter((node) => node.name.startsWith('Lounge chair '))
const table = seats.find((item) => item.radius)
assert.equal(seats.length, 3)
assert.equal(chairs.length, 2)
assert.equal(chairs[0].mesh, chairs[1].mesh)
for (const node of [...chairs, gltf.nodes.find((node) => node.name === 'Lounge table')]) {
  const [x, height, z] = node.translation
  assert.equal(height, nav.floor)
  const item = seats.find((p) => Math.hypot(p.x - (x + 125), p.y + z) < 0.01)
  assert.ok(item, 'Missing footprint for ' + node.name)
  assert.ok(!canStand(nav, item.x, item.y))
  if (item === table) {
    assert.ok(item.y - item.radius >= -8.3 && item.y + item.radius <= -5.9)
    assert.ok(item.x - item.radius >= 73.2 && item.x + item.radius <= 78.8)
    continue
  }
  const c = Math.cos(item.angle)
  const s = Math.sin(item.angle)
  assert.ok(Math.abs(2 * Math.atan2(node.rotation[1], node.rotation[3]) - item.angle) < 0.0001)
  for (const u of [-item.width / 2, item.width / 2]) {
    for (const v of [-item.depth / 2, item.depth / 2]) {
      const px = item.x + u * c - v * s
      const py = item.y + u * s + v * c
      assert.ok(px >= 73.2 && px <= 78.8 && py >= -8.3 && py <= -5.9)
      assert.ok(!canStand(nav, px, py))
    }
  }
  // On the window side, only the player's radius should extend past the chair.
  const edge = item.width / 2
  const side = Math.sign(s)
  const beside = (gap) => canStand(nav, item.x - side * c * (edge + gap), item.y - side * s * (edge + gap))
  assert.ok(!beside(0.27) && beside(0.29))
}
for (const x of [73.5, 78.5]) {
  for (let y = -11.75; y <= -6.25; y += 0.25) accessible(x, y)
}

// Traverse the actual camera path and both landings without browser input.
const walk = Object.assign(Object.create(Walk.prototype), {
  nav,
  active: true,
  keys: new Set(),
  stick: new Vector2(),
  phase: 0,
})
const camera = new PerspectiveCamera()
// Walk from the handrail to the tabletop, then back out without catching a leg.
Object.assign(walk, views.find((v) => v.name === 'handrail'), { bob: 0 })
walk.keys.add('KeyW')
for (let i = 0; i < 120; i++) walk.update(camera, 1 / 60)
const clearance = table.y - table.radius - walk.y
assert.ok(clearance >= 0.28 && clearance < 0.32, 'Table approach blocked or overlapping')
accessible(walk.x, walk.y)
walk.keys.clear()
walk.keys.add('KeyS')
for (let i = 0; i < 90; i++) walk.update(camera, 1 / 60)
walk.keys.clear()
assert.ok(walk.y < -11.6)
console.log('Verified chair rotation, table approach, return to the rail and both lounge crossings.')

function climb(destination, floor) {
  assert.ok(walk.ladderAction)
  walk.useLadder()
  assert.equal(walk.ladderAction, null)
  let label
  for (let i = 0; i < 240; i++) {
    label = walk.update(camera, 1 / 60)
    if (camera.position.y < nav.floor && camera.position.y > -18.51) {
      assert.ok(Math.abs(walk.x - nav.bridge.ladder) < 0.35 && Math.abs(walk.y) < 0.45)
    }
  }
  assert.equal(label, destination)
  assert.ok(Math.abs(camera.position.y - floor - 1.66) < 0.001)
  assert.ok(canStand(nav, walk.x, walk.y, walk.onBridge))
}
walk.go('Promenade')
assert.equal(walk.ladderAction, null)
walk.go('Forward service')
climb(pilots, nav.bridge.floor)
for (let x = 40.8; x <= 47.5; x += 0.05) assert.ok(canStand(nav, x, 0, true))
for (const [x, y] of [
  [40.1, 0],
  [44, 1.3],
  [42.4, -1],
  [42.3, 1],
  [45, 0.8],
  [47.87, 0],
])
  assert.ok(!canStand(nav, x, y, true))
walk.go(pilots)
assert.equal(walk.update(camera, 0), pilots)
assert.equal(walk.ladderAction, null)
walk.keys.add('KeyS')
for (let i = 0; i < 60; i++) walk.update(camera, 1 / 60)
walk.keys.clear()
climb('Forward service', nav.floor)
accessible(walk.x, walk.y)
console.log('Verified both ladder directions, hatch clearance, bridge instruments and helm access.')
console.log(
  'Each jump point, all 12 cabins, both promenades and all four hold corners reachable from forward service. Checked outer rails, partitions and the keel path.',
)
