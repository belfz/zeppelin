import './experience-test.mjs'
import './planetarium-test.mjs'
import './night-eyes-test.mjs'
import './cabin-spill-test.mjs'
import './propeller-test.mjs'
import { verifyHoldOcclusion } from './hold-occlusion-test.mjs'
import { verifyOpenPanes } from './casement-test.mjs'
import { verifyWheels } from './undercarriage-test.mjs'
import { verifyDumbwaiter } from './dumbwaiter-test.mjs'
import { verifyTail } from './tail-test.mjs'
import './departure-test.mjs'
import './relay-test.mjs'
import './mixed-airbill-test.mjs'
import './timetable-test.mjs'
import './forecast-test.mjs'
import './passenger-test.mjs'
import './express-test.mjs'
import './passage-test.mjs'
import './shore-test.mjs'
import './shelf-test.mjs'
import './boulders-test.mjs'
import './ground-patches-test.mjs'
import './local-relief-test.mjs'
import './alpine-contact-test.mjs'
import './buildings-test.mjs'
import './hamlets-test.mjs'
import './basin-test.mjs'
import './settlements-test.mjs'
import './lanes-test.mjs'
import './canopy-test.mjs'
import './anchors-test.mjs'
import './undergrowth-test.mjs'
import './wayside-test.mjs'
import './corridors-test.mjs'
import './corridor-draw-test.mjs'
import './compression-test.mjs'
import './contact-test.mjs'
import './altimeter-test.mjs'
import './incident-bookmarks.mjs'
import './mooring-test.mjs'
import './delivery-test.mjs'
import './receiving-test.mjs'
import './receiving-crane-test.mjs'
import './approach-window-test.mjs'
import './go-around-test.mjs'
import './regional-test.mjs'
import './yard-camera-test.mjs'
import './shadow-test.mjs'
import './pilotage-test.mjs'
import './stowage-test.mjs'
import './outpost-test.mjs'
import './station-test.mjs'
import './release-test.mjs'
import './air-crane-test.mjs'
import './breakage-test.mjs'
import './master-test.mjs'
import './calendar-test.mjs'
import './fireworks-test.mjs'
import './defence-test.mjs'
import { verifyPanels } from './breakage-mesh.mjs'
import './drop-plot-test.mjs'
import './descent-test.mjs'
import './tally-test.mjs'
import './boreas-test.mjs'
import './market-test.mjs'
import './docked-purchase-test.mjs'
import './equipment-tree-test.mjs'
import './market-tree-test.mjs'
import './market-refit-test.mjs'
import './equipment-ledger-test.mjs'
import './fuel-test.mjs'
import './drive-test.mjs'
import './fast-carrier-test.mjs'
import './trim-controls-test.mjs'
import './defence-fittings-test.mjs'
import './service-fittings-test.mjs'
import './sight-test.mjs'
import './airmail-test.mjs'
import './trim-test.mjs'
import './handling-test.mjs'
import './gyro-test.mjs'
import './mission-test.mjs'
import './survey-test.mjs'
import './survey-physics-test.mjs'
import './bathyscaphe-model-test.mjs'
import './survey-water-test.mjs'
import './accounts-test.mjs'
import './assist-test.mjs'
import './save-test.mjs'
import './bookmarks-test.mjs'
import './ledger-test.mjs'
import { verifyRaids } from './raid-test.mjs'
import { verifyJumps } from './jump-test.mjs'
import { verifyDirections } from './evening-test.mjs'
import { verifySeats } from './seat-test.mjs'
import { verifySimmer } from './simmer-test.mjs'
import './lark-sortie-test.mjs'
import './radial-test.mjs'
import './airfield-audio-test.mjs'
import './apron-pools-test.mjs'
import { verifyScarf } from './scout-scarf-test.mjs'
import { verifyScoutBerth } from './scout-berth-test.mjs'
import { verifyScout } from './scout-test.mjs'
import { verifyAccess } from './boarding-test.mjs'
import { verifyBathrooms } from './bathroom-test.mjs'
import { verifyIndex } from './index-test.mjs'
import { RenderScale } from '../src/render-scale.js'
import { verifyCircuits } from './circuit-test.mjs'
import { attitude } from '../src/ship-shadows.js'
import './astronomy-test.mjs'
import './eclipse-test.mjs'
import './aurora-test.mjs'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { canStand, stops, locationName, pilots, Walk } from '../src/walk.js'
import { Box3, BufferAttribute, PerspectiveCamera, Triangle, Vector2, Vector3 } from 'three'
import { route, views } from './lounge.mjs'
import { cabinMix, loopBuffer } from '../src/ambience.js'
import { VoyageClock, departure, origin, shipDirection } from '../src/voyage-clock.js'

// The clock runs on unclamped frame timestamps, independent of walking physics.
for (const fps of [24, 60, 144]) {
  const clock = new VoyageClock()
  for (let frame = 0; frame <= fps * 5; frame++) clock.tick((frame * 1000) / fps)
  assert.equal(clock.utcMs, departure + 5000)
  clock.setObserver({ ...origin, longitude: 179, heading: 90 })
  clock.rate = 0
  clock.tick(6000)
  clock.tick(7000)
  assert.equal(clock.utcMs, departure + 5000)
  clock.rate = 60
  const restored = new VoyageClock(JSON.parse(JSON.stringify(clock)))
  assert.deepEqual(restored.observer, clock.observer)
  restored.setObserver({ ...restored.observer, longitude: 181 })
  assert.equal(restored.observer.longitude, -179)
  assert.equal(restored.utcMs, clock.utcMs)
  restored.tick(0)
  restored.tick(1000)
  clock.tick(8000)
  assert.equal(restored.utcMs, departure + 65000)
  assert.equal(restored.utcMs, clock.utcMs)
  clock.disconnect()
  clock.tick(9000)
  clock.tick(90000)
  assert.equal(clock.utcMs, restored.utcMs)
  clock.tick(91000)
  assert.equal(clock.utcMs, departure + 125000)
}
for (const [start, end] of [
  ['1936-02-28', '1936-02-29'],
  ['1936-02-29', '1936-03-01'],
  ['1936-12-31', '1937-01-01'],
]) {
  const clock = new VoyageClock({ utcMs: Date.parse(start + 'T23:59:59Z') })
  clock.tick(0)
  clock.tick(1000)
  assert.equal(clock.utcMs, Date.parse(end + 'T00:00:00Z'))
}
// Nose up puts the forward horizon below the bow. Right wing down puts
// the starboard horizon above that wing, independent of observer heading.
for (const [pitch, roll, bearing, expected] of [
  [30, 0, 0, -0.5],
  [0, 30, 90, 0.5],
]) {
  const ray = new Vector3(...shipDirection(bearing, 0, 0)).applyQuaternion(attitude({ pitch, roll }))
  assert.ok(Math.abs(ray.y - expected) < 1e-8)
}
assert.equal(shipDirection(90, 0, 90)[0], -1)
assert.equal(shipDirection(0, 0, 90)[2], 1)
assert.equal(shipDirection(90, 0, 0)[2], -1)
assert.throws(() => new VoyageClock({ observer: { ...origin, latitude: -91 } }), RangeError)
assert.throws(() => new VoyageClock({ utcMs: NaN }), RangeError)
assert.throws(() => new VoyageClock({ rate: -1 }), RangeError)
console.log('Verified voyage time, frame-rate independence, pause, restore, sleep and UTC rollovers.')

const nav = JSON.parse(readFileSync('public/deck.json'))
verifyIndex(nav)
const glb = readFileSync('public/aurelia.glb')
assert.equal(glb.toString('ascii', 0, 4), 'glTF')
const gltf = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)))
verifyCircuits(nav.electrical,gltf,glb)
verifyPanels(nav,gltf,glb)
verifyBathrooms(nav, gltf)
verifyAccess(nav, gltf)
verifyDirections(nav, gltf)
verifySeats(nav)
verifySimmer(gltf, glb)
verifyScout(nav, gltf, glb)
verifyScoutBerth(nav, gltf, glb)
verifyScarf(nav, gltf)
verifyTail(nav, gltf, glb)
verifyRaids(nav)
verifyJumps(nav)
const hubs = gltf.nodes
  .filter((node) => node.name.startsWith('Rotor'))
  .map(({ translation: [x, , z] }) => ({ x: x + 125, y: -z }))
const listen = (x, y, yaw = 0, onBridge = false) => cabinMix({ x, y, yaw, onBridge }, hubs)
const promenade = listen(76, -11)
const cabin = listen(76, -3)
const hold = listen(112, -7)
assert.ok(cabin.engine < promenade.engine && promenade.engine < hold.engine)
assert.ok(cabin.cutoff < promenade.cutoff && promenade.cutoff < hold.cutoff)
const bridge = listen(41.37, 0.34, 0, true)
assert.ok(bridge.wind > 0 && bridge.wind < cabin.wind && cabin.wind < promenade.wind)
assert.equal(listen(44, -1, Math.PI, true).wind, bridge.wind)
assert.ok(hold.frame > promenade.frame && promenade.frame > cabin.frame)
assert.ok(promenade.pan > 0 && listen(76, -11, Math.PI).pan < 0)
// At the wrap point both channels must resume on the next original sample.
function createBuffer(numberOfChannels, length, sampleRate) {
  const data = Array.from({ length: numberOfChannels }, () => new Float32Array(length))
  return { numberOfChannels, length, sampleRate, getChannelData: (i) => data[i] }
}
const signal = createBuffer(2, 1000, 100)
for (let i = 0; i < signal.length; i++) {
  signal.getChannelData(0)[i] = i
  signal.getChannelData(1)[i] = -i
}
const loop = loopBuffer({ createBuffer }, signal, 1)
for (const channel of [0, 1]) {
  const samples = loop.getChannelData(channel)
  assert.equal(samples[0] - samples.at(-1), channel ? -1 : 1)
}
console.log('Verified sound zones, engine bearings and stereo loop joins.')
for (const [prefix, count] of Object.entries({ Rotor: 4, Cell: 16, Removable: 4, Diesel: 4 })) {
  assert.equal(gltf.nodes.filter((n) => n.name.startsWith(prefix)).length, count, prefix)
}
const bounds = gltf.meshes.flatMap((m) => m.primitives.map((p) => gltf.accessors[p.attributes.POSITION]))
assert.equal(Math.max(...bounds.map((b) => b.max[0])) - Math.min(...bounds.map((b) => b.min[0])), 250)
assert.ok(gltf.images.every((i) => i.bufferView !== undefined))
// The deck is a 24-sided polygon, narrower than the window sill. Test the
// actual bottom ring of the cast foot against every edge, including the
// chamfered timber skirting, in glTF coordinates (+Z to port).
function verifyElevator(data) {
  const { floor, center, lengthRadius, widthRadius } = nav.bridge
  const pivot = (part) => gltf.nodes.find(n => n.name === 'Helm ' + part).translation
  const [x, , z] = pivot('elevator wheel')
  const panel = gltf.meshes.find(m => m.name === 'Helm consoles and binnacles')
  const casting = panel.primitives.find(p => gltf.materials[p.material].name === 'Helm Bakelite')
  const positions = data(casting.attributes.POSITION)
  const foot = []
  for (let i = 0; i < positions.length; i += 3) {
    const [u, h, v] = positions.subarray(i, i + 3)
    if (Math.abs(u - x) < 0.25 && v > 0 && Math.abs(h - floor) < 0.033) foot.push(new Vector2(u, v))
  }
  assert.ok(foot.length && foot.some(p => p.y > z + 0.57), 'Missing elevator base')
  const corner = a => new Vector2(center - 125 + lengthRadius * Math.cos(a), widthRadius * Math.sin(a))
  let clearance = Infinity
  for (let i = 0; i < 24; i++) {
    const a = corner(i * Math.PI / 12)
    const edge = corner((i + 1) * Math.PI / 12).sub(a).normalize()
    for (const point of foot) clearance = Math.min(clearance, edge.cross(point.clone().sub(a)))
  }
  assert.ok(clearance > 0.1, 'Elevator casting too close to the skirting')
  for (const name of ['altitude needle', 'climb needle', 'pitch needle']) {
    assert.ok(Math.abs(pivot(name)[2] - z - 0.227) < 0.001, name + ' detached from stand')
  }
  const trim = nav.electrical.fixtures.find(f => f.id === 'watch-trim')
  assert.ok(Math.abs(trim.position[2] - z - 0.08) < 0.001)
  assert.ok(!canStand(nav, x + 125, -z, true) && canStand(nav, x + 125, 0, true))
  console.log('Elevator foot to deck edge:', Math.round(clearance * 1000), 'mm')
}

// A diagonal brace can pierce the promenade even with both ends outside it.
// Test the actual triangles in the GLB, including the thickness of the wires.
function verifyClearances() {
  const deck = new Box3(new Vector3(64 - 125, nav.floor, -17), new Vector3(94 - 125, -13, 17))
  const triangle = new Triangle()
  const bin = glb.byteOffset + 28 + glb.readUInt32LE(12)
  let checked = 0, sections = 0
  // Swept volume of the covered tray through the two deck linings.
  const throat = new Box3(new Vector3(92.86 - 125, -17.32, -4.85), new Vector3(93.43 - 125, -14.48, -4.23))
  function data(index) {
    const a = gltf.accessors[index]
    const view = gltf.bufferViews[a.bufferView]
    const Type = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType]
    const offset = bin + (view.byteOffset || 0) + (a.byteOffset || 0)
    return new Type(glb.buffer, offset, a.count * (a.type === 'VEC3' ? 3 : 1))
  }
  verifyElevator(data)
  verifyWheels(gltf, data)
  verifyDumbwaiter(gltf, data)
  verifyOpenPanes(nav, gltf, data)
  verifyHoldOcclusion(nav, gltf, data)
  // Only the moving covers may carry fittings over the hatch openings.
  const wells = [nav.access.well, nav.scout.well].map(
    ([a, b, c, d]) => new Box3(new Vector3(a - 125, nav.floor, -d), new Vector3(b - 125, nav.floor + 2, -c)),
  )
  const fittings = gltf.meshes.find((mesh) => mesh.name === 'Cargo bay fittings')
  assert.ok(fittings?.primitives.length, 'Missing cargo bay fittings')
  for (const part of fittings.primitives) {
    const xyz = new BufferAttribute(data(part.attributes.POSITION), 3)
    const indices = data(part.indices)
    for (let i = 0; i < indices.length; i += 3) {
      triangle.setFromAttributeAndIndices(xyz, indices[i], indices[i + 1], indices[i + 2])
      for (const well of wells) {
        if (well.intersectsTriangle(triangle))
          assert.fail('Fixed fitting over an open hatch at ' + triangle.a.toArray())
      }
    }
  }
  for (const mesh of gltf.meshes) {
    const ring = /^Ring \d+$/.test(mesh.name)
    if (!ring && !/^(Cabins saloon|Galley lining|Galley dumbwaiter)/.test(mesh.name)) continue
    for (const part of mesh.primitives) {
      const position = gltf.accessors[part.attributes.POSITION]
      if (position.max[0] < deck.min.x || position.min[0] > deck.max.x) continue
      const xyz = new BufferAttribute(data(part.attributes.POSITION), 3)
      const indices = data(part.indices)
      for (let i = 0; i < indices.length; i += 3) {
        triangle.setFromAttributeAndIndices(xyz, indices[i], indices[i + 1], indices[i + 2])
        if (ring) {
          checked++
          assert.ok(!deck.intersectsTriangle(triangle), mesh.name + ' crosses the passenger deck')
        } else {
          sections++
          assert.ok(!throat.intersectsTriangle(triangle), mesh.name + ' blocks the tray shaft')
        }
      }
    }
  }
  assert.ok(sections > 0, 'No service shaft structure found')
  assert.ok(checked > 0, 'No hull framing found at the promenade')
  console.log('Checked', checked, 'hull frame triangles for passenger deck clearance.')
}
verifyClearances()

// Verify the exported material links, including data maps that may be packed by Blender.
function imageName(texture) {
  return gltf.images[gltf.textures[texture.index].source].name
}
// A texture edit must also reach the embedded GLB used by the game and portable build.
for (const [name, atlas] of Object.entries({
  'Doped linen': 'envelope',
  'Rudder fabric': 'rudder',
  'Elevator fabric': 'elevator',
  'Oiled oak landing': 'landing',
})) {
  const { baseColorTexture } = gltf.materials.find((m) => m.name === name).pbrMetallicRoughness
  const image = gltf.images[gltf.textures[baseColorTexture.index].source]
  assert.equal(image.name, atlas)
  const view = gltf.bufferViews[image.bufferView]
  const start = 28 + glb.readUInt32LE(12) + (view.byteOffset || 0)
  assert.ok(glb.subarray(start, start + view.byteLength).equals(readFileSync('model/' + atlas + '.jpg')), atlas)
}
for (const [name, texture] of Object.entries({
  Velour: 'carpet',
  'Lagoon moquette': 'moquette',
  'Ivory silk': 'ivory',
  'Chestnut veneer': 'walnut',
  'Walnut rails': 'walnut',
  'Oiled oak landing': 'landing',
  'Satin brass': 'satin',
  'Polished aluminium': 'polish',
  'Library bindings': 'bindings',
  'Cast enamel': 'ceramic',
  'Glazed ivory': 'ceramic',
  'Varnished walnut': 'walnut',
  'Helm mahogany': 'quarter-cut',
  Teak: 'quarter-cut',
  'Helm Bakelite': 'phenolic',
  'Flight deck ivory': 'coachpaint',
  'Patinated brass': 'gunmetal',
  'Fluted rubber': 'ribbed-sole',
  'Vulcanised tread': 'landing-tyre',
  'Lark • tread': 'landing-tyre',
})) {
  const { pbrMetallicRoughness: pbr, normalTexture, extras } = gltf.materials.find((m) => m.name === name)
  assert.ok(extras.repeat_m.length === 2 && extras.repeat_m.every((m) => m > 0))
  if (['walnut', 'satin', 'polish'].includes(texture)) assert.ok(extras.loungeReflection)
  assert.equal(imageName(pbr.metallicRoughnessTexture), texture + '-mr')
  if (texture !== 'polish') assert.equal(imageName(normalTexture), texture + '-normal')
  if (!['satin', 'polish', 'ceramic'].includes(texture)) assert.equal(imageName(pbr.baseColorTexture), texture)
}
const consoleMesh = gltf.meshes.find(m => m.name === 'Helm consoles and binnacles')
assert.ok(consoleMesh.primitives.length <= 12, 'batch the static control car fittings')
for (const part of consoleMesh.primitives) {
  const m = gltf.materials[part.material]
  if (!m.normalTexture) continue
  assert.ok(part.attributes.COLOR_0 !== undefined, 'missing local recess shading on ' + m.name)
  assert.ok(part.attributes.TEXCOORD_0 !== undefined, 'missing physical UVs on ' + m.name)
}
for(const name of ['Helm rudder wheel','Helm elevator wheel']) {
  const mesh = gltf.meshes.find(m => m.name === name)
  const grips = mesh.primitives.find(part => gltf.materials[part.material].name === 'Helm mahogany')
  assert.ok(grips.attributes.COLOR_0 !== undefined, 'missing grip wear on ' + name)
}
// Opposite washrooms must share each detailed fixture, including its baked shading.
const library = gltf.nodes.find((n) => n.name === 'Library shelves')
assert.ok(library.extras.volumes > 200)
for (const part of ['water closet', 'linen press', 'washbasin', 'shower', 'linings']) {
  const fixtures = ['05', '06', '07', '08'].map((id) => gltf.nodes.find((n) => n.name === 'Room ' + id + ' ' + part))
  assert.equal(new Set(fixtures.map((n) => n.mesh)).size, 1, part)
  if (part === 'linings') continue
  for (const primitive of gltf.meshes[fixtures[0].mesh].primitives) {
    assert.ok(primitive.attributes.COLOR_0 !== undefined, 'Missing recess shading on ' + part)
  }
}
// Window frames and furnishings must enter the same daylight shadow pass.
for (const node of gltf.nodes) {
  if (/^(Lounge |Cabins saloon|Tea for two|Lake crossing)/.test(node.name))
    assert.equal(node.extras?.passengerDeck, true, node.name)
  if (/^(Removable|Cargo|Rotor)/.test(node.name)) assert.ok(!node.extras?.passengerDeck, node.name)
}
const contact = gltf.meshes.find((m) => m.name === 'Lounge contacts').primitives[0]
assert.equal(gltf.materials[contact.material].alphaMode, 'BLEND')
assert.equal(gltf.accessors[contact.attributes.COLOR_0].type, 'VEC4')
assert.equal(contact.attributes.COLOR_1, undefined, 'Contact opacity must be in the first colour channel')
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
const { loads, bays } = nav.freight
assert.equal(new Set(bays.map(b => b.id)).size, 16)
assert.equal(new Set(loads.map(l => l.id)).size, loads.length)
assert.ok(bays.some(b => loads.every(l => l.bay !== b.id)))
const meshes = new Set()
for (const { id, bay, position } of loads) {
  const node = gltf.nodes.find(n => n.extras?.consignment === id)
  const footprint = nav.furniture.find(f => f.consignment === id)
  const slot = bays.find(b => b.id === bay)
  assert.ok(node && footprint && slot && node.extras.bay === bay)
  const [x,y,z] = position
  assert.ok(x > slot.start && x < slot.end && (y < 0) === (slot.side === 'P'))
  assert.ok(Math.abs(node.translation[0]+125-x) < .001 && Math.abs(node.translation[2]+y) < .001)
  assert.equal(node.translation[1],z)
  meshes.add(node.mesh)
  const parts = gltf.meshes[node.mesh].primitives
  assert.equal(parts.length,1)
  const {min,max} = gltf.accessors[parts[0].attributes.POSITION]
  for (const [axis, key] of [[0,'width'],[1,'height'],[2,'depth']])
    assert.ok(Math.abs(max[axis]-min[axis]-footprint[key]) < .001, id+' '+key)
  assert.ok(!canStand(nav,x,y))
  assert.ok(canStand({...nav, furniture:nav.furniture.filter(f => f !== footprint)},x,y))
  accessible(x-1.85,y)
  accessible(x+1.85,y)
}
assert.ok(meshes.size < loads.length)
for (const side of [-1,1]) {
  for(let x=109;x<=147;x+=.25) for(const y of [1.4,5.15,8.85]) accessible(x,y*side)
}
console.log('Verified linked load meshes, footprints, unload clearance and paths around all freight.')
// Check the places used by the crew against the actual exported meshes.
const byName = new Map(gltf.nodes.map((node) => [node.name, node]))
const { frames, equipment } = nav.inspection
assert.deepEqual(frames.map((f) => f.station), [150, 165])
for (const { station, ring, plates } of frames) {
  assert.ok(byName.has(ring) && ring === 'Ring ' + station)
  const pair = byName.get(plates)
  assert.equal(pair.extras.ringStation, station)
  const { min, max } = gltf.accessors[gltf.meshes[pair.mesh].primitives[0].attributes.POSITION]
  assert.ok(Math.abs((min[0] + max[0]) / 2 + 125 - station) < 0.001)
  assert.ok(min[2] < -1.9 && max[2] > 1.9)
  for (const y of [-1.25, 1.25]) accessible(station, y)
}
assert.deepEqual(equipment.map((item) => item.station), [152, 172])
for (const { station, asset, fixture } of equipment) {
  const prop = byName.get(asset)
  assert.equal(prop.extras.inspectionStation, station)
  assert.equal(prop.translation[0] + 125, station)
  const item = nav.furniture.find((f) => f.name === asset)
  assert.equal(item.x, station)
  assert.ok(!canStand(nav, station, item.y))
  accessible(station, Math.sign(item.y) * 0.75)
  const light = nav.electrical.fixtures.find((f) => f.id === fixture)
  assert.equal(light.circuit, 'cargo')
  assert.equal(light.position[0] + 125, station)
  assert.ok(light.position[1] > nav.floor + 2.2 && light.position[2] * item.y < 0)
}
for (const id of [5, 6, 7]) {
  const tapes = gltf.nodes.find((n) => n.extras?.restrainedCell === id)
  const cell = byName.get('Cell 0' + id)
  const [web, silk] = [tapes, cell].map((n) => gltf.accessors[gltf.meshes[n.mesh].primitives[0].attributes.POSITION])
  assert.ok(web.min[0] > silk.min[0] && web.max[0] < silk.max[0], 'Tapes crossing ring ' + id)
  assert.ok(web.min[1] < silk.min[1] && web.min[1] > silk.min[1] - 0.11)
}
for (let x = 148; x <= 173.5; x += 0.25) {
  for (const y of [-1, 0, 1]) accessible(x, y)
}
console.log('Verified inspection stops, frame IDs, cell restraints and the clear aft route.')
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

// All six complete four-place services can be removed without touching navigation.
const service = gltf.nodes.filter((node) => node.extras?.tableService)
assert.equal(service.length, 6)
assert.equal(new Set(service.map((n) => n.mesh)).size, 2)
for (const [prefix, count] of [['Dining table', 6], ['Dining chair', 24], ['Sideboard', 1]]) {
  const fittings = nav.furniture.filter((item) => item.name.startsWith(prefix))
  assert.equal(fittings.length, count)
  for (const { x, y } of fittings) assert.ok(!canStand(nav, x, y))
  assert.equal(new Set(gltf.nodes.filter((n) => n.name.startsWith(prefix)).map((n) => n.mesh)).size, 1)
}
for (const [i, setting] of service.entries()) {
  assert.ok(!nav.furniture.some((f) => f.name === setting.name))
  const x = 68 + (i + .5) * 22 / 6
  accessible(x, 6.25)
  accessible(x, 8.75)
  for (let y = 6.25; y < 9; y += .125) accessible(68 + i * 22 / 6, y)
}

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
const cabinets = gltf.nodes.filter((node) => node.name.startsWith('Lounge cabinet '))
const table = seats.find((item) => item.radius)
assert.equal(seats.length, 5)
assert.equal(chairs.length, 10)
assert.ok(chairs.every((node) => node.mesh === chairs[0].mesh))
assert.equal(gltf.nodes.filter((n) => n.extras?.routeMural).length, 1)
for (const side of [-1, 1]) {
  for (let x = 65; x <= 93; x += 0.125) {
    accessible(x, side * 10.5)
    accessible(x, side * 9)
  }
  for (const x of [66, 92]) {
    for (let y = 0; y <= 10.5; y += 0.125) accessible(x, side * y)
  }
}
for (const item of nav.furniture.filter((item) => item.y < -5.76 && item.x < 94)) {
  assert.ok(!canStand(nav, item.x, item.y), item.name)
}
assert.equal(cabinets.length, 2)
assert.equal(cabinets[0].mesh, cabinets[1].mesh)
for (const node of [...chairs, ...cabinets, gltf.nodes.find((node) => node.name === 'Lounge table')]) {
  const [x, height, z] = node.translation
  assert.equal(height, nav.floor)
  const item = nav.furniture.find((p) => p.name === node.name)
  assert.ok(item, 'Missing footprint for ' + node.name)
  // Recover the centre and extents independently from all the exported primitives.
  // The mesh pivot can differ from the centre, e.g. because of drawer pulls.
  const parts = gltf.meshes[node.mesh].primitives.map((p) => gltf.accessors[p.attributes.POSITION])
  const extents = (axis) => [
    Math.min(...parts.map((p) => p.min[axis])),
    Math.max(...parts.map((p) => p.max[axis])),
  ]
  const [left, right] = extents(0)
  const [near, far] = extents(2)
  const rotation = node.rotation || [0, 0, 0, 1]
  const angle = 2 * Math.atan2(rotation[1], rotation[3])
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const localX = (left + right) / 2
  const localY = -(near + far) / 2
  assert.ok(Math.abs(item.x - (x + 125 + c * localX - s * localY)) < 0.0001)
  assert.ok(Math.abs(item.y - (-z + s * localX + c * localY)) < 0.0001)
  assert.ok(!canStand(nav, item.x, item.y))
  if (item === table) {
    assert.ok(Math.abs(item.radius - right) < 0.0001)
    assert.ok(item.y - item.radius >= -8.3 && item.y + item.radius <= -5.9)
    assert.ok(item.x - item.radius >= 73.2 && item.x + item.radius <= 78.8)
    continue
  }
  assert.ok(Math.hypot(c - Math.cos(item.angle), s - Math.sin(item.angle)) < 0.0001)
  assert.ok(Math.abs(right - left - item.width) < 0.0001)
  assert.ok(Math.abs(far - near - item.depth) < 0.0001)
  for (const u of [-item.width / 2, item.width / 2]) {
    for (const v of [-item.depth / 2, item.depth / 2]) {
      const px = item.x + u * c - v * s
      const py = item.y + u * s + v * c
      if (seats.includes(item)) assert.ok(px >= 73.2 && px <= 78.8)
      assert.ok(py >= -8.3 && py <= -5.84, node.name)
      assert.ok(!canStand(nav, px, py))
    }
  }
  if (!seats.includes(item)) continue
  if (cabinets.includes(node)) {
    assert.ok(!canStand(nav, item.x, item.y - item.depth / 2 - 0.27))
    continue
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
// Aisle to the lower berth, across to the washstand and back through the doorway.
assert.equal(gltf.nodes.filter((n) => n.extras?.lookingGlass).length, 12)
const cabins = nav.passengerRooms.filter((r) => r.assignable)
for (const part of ['rack', 'ladder', 'washstand', 'berths']) {
  const fittings = cabins.map(({ id }) => byName.get('Room ' + id.slice(-2) + ' ' + part))
  assert.equal(new Set(fittings.map((f) => f.mesh)).size, part === 'berths' ? 3 : 1)
}
function pace(key, frames) {
  walk.keys.add(key)
  for (let i = 0; i < frames; i++) walk.update(camera, 1 / 60)
  walk.keys.clear()
  assert.ok(canStand(nav, walk.x, walk.y))
}
for (const { id, station: x, side } of cabins) {
  const sign = side === 'port' ? 1 : -1
  const room = 'Room ' + id.slice(-2)
  assert.equal(byName.get(room + ' sliding door').extras.cabinDoor, id)
  assert.ok(byName.get(room + ' valise').extras.belongings)
  assert.equal(nav.electrical.fixtures.find((f) => f.id === id + '-wash').circuit, id)
  assert.ok(!canStand(nav, x + .47, -sign * 1.58))
  for (const item of nav.furniture.filter((f) => f.name.startsWith(room))) {
    assert.ok(!canStand(nav, item.x, item.y))
  }
  Object.assign(walk, { x, y: 0, yaw: sign === 1 ? Math.PI : 0, pitch: 0, bob: 0 })
  pace('KeyW', 104)
  assert.equal(locationName(walk.x, walk.y), 'Cabin ' + id.slice(-2))
  assert.ok(Math.abs(walk.y * sign + 4.16) < .001)
  pace('KeyD', 24)
  assert.ok(Math.abs((x - walk.x) * sign - .36) < .03)
  pace('KeyA', 46)
  assert.ok(Math.abs((walk.x - x) * sign - .76) < .03)
  pace('KeyD', 19)
  walk.turn(Math.PI, 0)
  pace('KeyW', 104)
  assert.ok(Math.abs(walk.y) < .001)
}
console.log('Entered, turned and left all eight sleeping cabins, checking both banks of fittings.')

// Walk from the handrail to the tabletop, then back out without catching a leg.
Object.assign(
  walk,
  views.find((v) => v.name === 'handrail'),
  { bob: 0 },
)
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
  'Each jump point, all 12 passenger rooms, both promenades and all four hold corners reachable from forward service. Checked outer rails, partitions and the keel path.',
)

const density = new RenderScale()
const sampleFrames = (n, ms) => {
  for (let i = 0; i < n; i++) density.sample(ms)
}
assert.equal(density.reset('auto', 2, 1440 * 900), 1.5)
density.sample(1000)
sampleFrames(35, 33)
assert.equal(density.scale, 1.5)
density.sample(33)
assert.equal(density.scale, 1.3125)
sampleFrames(50 * 36, 16.7)
assert.equal(density.scale, 1.5)
sampleFrames(360, 33)
assert.equal(density.scale, 0.75)
assert.equal(density.sample(16, true), 1.5)
for (let i = 0; i < 180; i++) density.sample(33, true)
assert.equal(density.scale, 1.125)
for (let i = 0; i < 540; i++) density.sample(16, true)
assert.equal(density.scale, 1.5)
assert.equal(density.reset('native', 3, 1440 * 900), 2)
sampleFrames(360, 33)
assert.equal(density.scale, 2)
assert.equal(density.reset('economy', 2, 1440 * 900), 1)
const phoneDensity = new RenderScale({ maxRatio: 1.65, maxPixels: 1200000, slowFrame: 35 })
assert.equal(phoneDensity.reset('auto', 3, 844 * 390), 1.65)
for (let i=0; i<36; i++) phoneDensity.sample(33.34)
assert.equal(phoneDensity.scale, 1.65)
for (let i=0; i<36; i++) phoneDensity.sample(43)
assert.ok(phoneDensity.scale < 1.65)
assert.ok(phoneDensity.reset('auto', 2, 1024 * 768) ** 2 * 1024 * 768 <= 1200001)
console.log('Verified resolution limits, slow-frame response and recovery.')

const controls = gltf.nodes.filter(n => n.extras?.controlAxis)
assert.equal(controls.length,11)
for (const n of controls) {
  const [x,y,z] = n.translation
  const [u,v,w] = n.extras.controlAxis
  const axis = [u,w,-v] // Blender Z up to glTF Y up
  assert.ok(x > -86 && x < -81 && y < -18 && Math.abs(z)<1.5)
  if (n.name.includes('telegraph') || n.name.includes('order')) assert.deepEqual(axis.map(Math.abs), [0,0,1])
  const p = gltf.meshes[n.mesh].primitives.flatMap(part => gltf.accessors[part.attributes.POSITION])
  for (let i=0;i<3;i++) {
    if (axis[i]) continue
    assert.ok(Math.min(...p.map(a=>a.min[i]))<=0 && Math.max(...p.map(a=>a.max[i]))>=0, n.name)
  }
}
assert.equal(byName.get('Helm navigation chart').extras.north,'+Y starboard')

import { inSector } from '../src/position-lights.js'
const signals = gltf.nodes.filter(n=>n.extras?.sector)
for (const zone of ['port','starboard','bow','stern']) {
  const pair = signals.filter(n=>n.extras.sector===zone)
  assert.equal(pair.length,2)
  const axis = ['bow','stern'].includes(zone) ? 1 : 0
  assert.ok(Math.abs(pair[0].translation[axis]-pair[1].translation[axis])>=2)
}
for (const [deg,expected] of [[-90,'bow port'],[90,'bow starboard'],[0,'bow port starboard'],[179,'stern'],[-111,'stern']]) {
  assert.equal(['bow','port','starboard','stern'].filter(id=>inSector(id,deg)).join(' '),expected)
}

import { Eyes } from '../src/exposure.js'
const eyes = new Eyes()
assert.equal(eyes.update(0,0),1)
const gain = eyes.update(.8,1/60)
assert.ok(gain > 1 && gain < 1.02)
for (let i=0;i<600;i++) eyes.update(.8,1/60)
assert.ok(Math.abs(eyes.ev-.8)<.001)
eyes.mode='reduced'
eyes.update(.8,0,true)
assert.ok(Math.abs(eyes.ev-.32)<.001)
eyes.mode='fixed'
assert.equal(eyes.update(-.4,.1),1)
eyes.offset=2
assert.equal(eyes.update(.5,.1),Math.SQRT2)
