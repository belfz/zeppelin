import assert from 'node:assert/strict'
import * as T from 'three'
import { Circuits } from '../src/circuits.js'
import { larkFrame } from '../src/defence/frames.js'
import { fixtureLight } from '../src/fixture-light.js'
import { obstructionTest } from '../src/obstruction.js'
import { scoutRig } from '../src/scout-rig.js'
import { Sortie, boardPrompt, releaseTime } from '../src/sortie.js'
import { Walk, canStand } from '../src/walk.js'

// Use the exported triangles for obstruction rays, including the two permanent
// runners that used to share their meshes with the removable winches.
function berth(gltf, glb) {
  const ship = new T.Group()
  const offset = glb.byteOffset + 28 + glb.readUInt32LE(12)
  function attribute(index, size) {
    const a = gltf.accessors[index]
    const view = gltf.bufferViews[a.bufferView]
    const start = offset + (view.byteOffset || 0) + (a.byteOffset || 0)
    const Type = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[
      a.componentType
    ]
    return new T.BufferAttribute(new Type(glb.buffer, start, size * a.count), size)
  }
  for (const n of gltf.nodes) {
    if (!n.extras?.scoutPart) continue
    const root = new T.Group()
    root.userData = n.extras
    root.position.fromArray(n.translation)
    if (n.rotation) root.quaternion.fromArray(n.rotation)
    if (n.scale) root.scale.fromArray(n.scale)
    for (const p of gltf.meshes[n.mesh].primitives) {
      const g = new T.BufferGeometry()
      g.setIndex(attribute(p.indices, 1))
      g.setAttribute('position', attribute(p.attributes.POSITION, 3))
      root.add(new T.Mesh(g, new T.MeshStandardMaterial({ side: T.DoubleSide })))
    }
    ship.add(root)
  }
  return ship
}

// Sweep the exported hinges in the actual rig. Test even the thin metal
// stays against the whole space occupied by each moving leaf and the jaw.
function checkFrames(rig, flight, camera) {
  const { airframe, skyhook, trapeze, propeller } = rig.parts
  const parts = Object.values(rig.parts).filter((part) => part.userData.hinge)
  parts.push(skyhook, trapeze, propeller)
  const sweep = parts.map((part) => ({ part, box: new T.Box3() }))
  for (let i = 0; i <= 16; i++) {
    flight.aileron = flight.elevator = flight.rudder = i / 8 - 1
    rig.view(flight, camera, 0, 30)
    skyhook.rotation.z = -T.MathUtils.degToRad(skyhook.userData.swingDegrees) * i / 16
    airframe.updateMatrixWorld(true)
    for (const { part, box } of sweep) box.expandByObject(part, true)
  }
  flight.stow()
  rig.view(flight, camera, 0, 30)
  const offset = airframe.position.clone().negate()
  for (const { box } of sweep) box.translate(offset).expandByScalar(0.003)
  const tri = new T.Triangle()
  for (const light of [true, false]) {
    const frame = larkFrame(light)
    for (const mesh of frame.children) {
      const points = mesh.geometry.attributes.position
      for (let i = 0; i < points.count; i += 3) {
        tri.a.fromBufferAttribute(points, i)
        tri.b.fromBufferAttribute(points, i + 1)
        tri.c.fromBufferAttribute(points, i + 2)
        for (const { part, box } of sweep) if (box.intersectsTriangle(tri))
          assert.fail(frame.name + ' crowds ' + part.userData.scoutPart)
      }
    }
  }
}

export function verifyScoutBerth(deck, gltf, glb) {
  const nav = structuredClone(deck)
  const ship = berth(gltf, glb)
  const circuits = new Circuits(nav.electrical, () => deckLighting.refresh(null))
  const deckLighting = fixtureLight(nav.electrical, circuits)
  const table = deckLighting.uniforms.lampTable.value.image.data
  const original = table.slice()
  const lamp = 16 * (nav.electrical.fixtures.findIndex((f) => f.id === 'emergency-143-0') + 1)
  const rig = scoutRig({ ship, nav, deckLighting })
  const { airframe, gear, skyhook, trapeze, pilot, helmet, propeller } = rig.parts
  assert.ok(gear.parent === airframe && skyhook.parent === airframe)
  const flight = new Sortie(nav)
  const camera = new T.PerspectiveCamera()
  checkFrames(rig, flight, camera)
  const blocked = obstructionTest(ship)
  const { station, parked } = nav.scout
  const eye = new T.Vector3(station - 125, nav.floor + 1.66, 0)
  const overhead = new T.Raycaster(eye, new T.Vector3(0, 1, 0), 0, 2.8)
  const deckPlate = new T.Raycaster(eye, new T.Vector3(0, -1, 0), 0, 1.7)
  const walk = Object.assign(Object.create(Walk.prototype), {
    nav,
    active: true,
    keys: new Set(),
    stick: new T.Vector2(),
    phase: 0,
  })
  function jump() {
    walk.go('Scout bay')
    walk.x = station
    walk.y = 0
    walk.jump()
    walk.update(camera, 0.3)
    return walk.air.height
  }

  // The loading render must see both sets of materials even though the
  // pilot, the propeller disc and the slipstream are hidden in the hold.
  const preview = rig.launchPreview()
  assert.equal(preview.parent, null)
  assert.ok(preview.children.every((node) => !node.frustumCulled && node.visible))
  assert.ok(preview.children.some((node) => node.isLineSegments))
  assert.ok(preview.children.some((node) => node.isSprite))
  function prepared() {
    airframe.traverse((node) => {
      if (!node.isMesh) return
      assert.ok(
        preview.children.some(
          (copy) => copy.geometry === node.geometry && copy.material === node.material,
        ),
      )
    })
  }
  prepared()
  assert.ok(!pilot.visible && pilot.parent === airframe && airframe.parent === ship)
  assert.ok(blocked(overhead) && jump() < 0.35, 'Sandbox starts with the parked aircraft')
  rig.setFitted(false)
  assert.equal(nav.scout.fitted, false)
  assert.deepEqual(
    ship.children
      .map((n) => n.userData.scoutPart)
      .filter(Boolean)
      .sort(),
    ['deck-1', 'deck1', 'frame-1', 'frame1', 'shell-1', 'shell1'],
  )
  walk.go('Scout bay')
  assert.ok(!boardPrompt(walk) && !flight.launch(), 'An empty berth cannot be boarded or launched')
  assert.ok(!blocked(overhead) && blocked(deckPlate))
  assert.ok(Math.abs(jump() - 0.44145) < 1e-6, 'Full jump under an empty ceiling')
  for (let x = 137; x <= 149; x += 0.1) assert.ok(canStand(nav, x, 0))
  for (const k of [-1, 1]) {
    const frame = new T.Box3().setFromObject(rig.parts['frame' + k])
    assert.ok(frame.max.y < nav.floor && frame.min.y < nav.floor - 3)
  }
  assert.ok(table[lamp + 14] > 0)
  circuits.blackout(true)
  assert.equal(table[lamp + 11], 0)
  circuits.blackout(false)
  circuits.setLevel('cargo', 0)
  assert.equal(table[lamp + 11], 0)
  circuits.setLevel('cargo', 1)
  rig.setFitted(true)
  assert.deepEqual(table, original, 'Fitting the hoist restores the original pool of light')
  assert.ok(blocked(overhead) && jump() < 0.35)
  assert.equal(pilot.visible, false)

  function advance(seconds) {
    flight.update(seconds)
    rig.view(flight, camera, 1 / 60, 30)
    ship.updateMatrixWorld(true)
  }
  // Probe up through the crossbar and the closed jaw at the same station.
  function seated() {
    const probe = new T.Raycaster(trapeze.position, new T.Vector3(0, 1, 0), 0, 0.09)
    const [bar] = probe.intersectObject(trapeze)
    const [jaw] = probe.intersectObject(skyhook)
    assert.ok(
      bar && jaw && jaw.distance > bar.distance && jaw.distance - bar.distance < 0.004,
      'The seated jaw must fit over the trapeze',
    )
  }
  assert.ok(flight.launch())
  advance(releaseTime - 0.22)
  seated()
  advance(0.11)
  const halfOpen = skyhook.rotation.z
  const travel = T.MathUtils.degToRad(skyhook.userData.swingDegrees)
  assert.ok(travel > Math.PI / 2 && Math.abs(halfOpen + travel / 2) < 1e-6)
  flight.paused = true
  advance(0.2)
  assert.equal(skyhook.rotation.z, halfOpen)
  flight.paused = false
  advance(0.11)
  assert.ok(Math.abs(skyhook.rotation.z + travel) < 1e-6)
  advance(1)
  assert.ok(Math.abs(skyhook.rotation.z) < 1e-6)
  advance(12 - flight.time)
  assert.equal(flight.phase, 'flying')
  prepared()
  assert.ok(pilot.visible && helmet.parent === pilot && propeller.rotation.x !== 0)
  rig.setFitted(true)
  assert.equal(airframe.position.y, flight.position.y)
  assert.ok(
    !blocked(overhead) && !blocked(deckPlate),
    'No parked copy or closed hatch during flight',
  )
  flight.position.copy(flight.home)
  flight.position.x += 0.01
  flight.speed = 40
  advance(0.01)
  assert.equal(flight.phase, 'recover')
  advance(1)
  seated()
  advance(7.6)
  assert.ok(blocked(overhead) && blocked(deckPlate))
  assert.equal(airframe.position.y, parked)
  assert.ok(!pilot.visible && propeller.rotation.x === 0)
  rig.setFitted(false)
  assert.ok(!blocked(overhead) && blocked(deckPlate))
  console.log(
    'Verified the empty berth, jump clearance, hold lamp, armed scout, launch and recovery.',
  )
}
