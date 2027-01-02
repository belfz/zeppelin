import assert from 'node:assert/strict'
import * as T from 'three'
import { arrivals } from '../src/boarding.js'
import { dumbwaiter } from '../src/dumbwaiter.js'
import { cycle } from '../src/dumbwaiter-sound.js'
import { audio } from './simmer-test.mjs'

// Keep the real indexed triangles and distinct material instances on each
// deck. Copy position buffers so trimming the sills leaves the GLB alone.
function equipment(gltf, data) {
  const ship = new T.Group()
  for (const { name, extras, mesh, translation } of gltf.nodes) {
    if (!extras?.liftCarriage && !extras?.trayId && !name.startsWith('Galley dumbwaiter')) continue
    const root = new T.Group()
    root.name = T.PropertyBinding.sanitizeNodeName(name)
    root.userData = extras
    if (translation) root.position.fromArray(translation)
    for (const { attributes, indices, material } of gltf.meshes[mesh].primitives) {
      const part = new T.Mesh()
      part.geometry.setAttribute('position', new T.Float32BufferAttribute(data(attributes.POSITION), 3))
      part.geometry.setIndex(new T.BufferAttribute(data(indices), 1))
      part.material.name = gltf.materials[material].name
      part.material.userData = gltf.materials[material].extras
      root.add(part)
    }
    ship.add(root)
  }
  return ship
}

export function verifyDumbwaiter(gltf, data) {
  const ship = equipment(gltf, data)
  const shelf = ship.children.find((n) => n.userData.liftCarriage)
  const tray = ship.children.find((n) => n.userData.trayId === 'lift-01')
  const pantry = ship.children.find((n) => n.userData.trayId === 'pantry-01')
  const sideboard = pantry.position.clone()
  const start = tray.position.clone()
  const ambience = audio()
  const camera = new T.PerspectiveCamera()
  const lift = dumbwaiter(ship, ambience)
  const shaft = ship.getObjectByName('Galley_dumbwaiter_shaft_and_guides')
  const path = new T.Box3().setFromObject(shelf).expandByObject(tray)
  path.max.y += 2.88
  const triangle = new T.Triangle()
  let wires
  for (const { geometry, material } of shaft.children) {
    const { index, attributes: { position: p } } = geometry
    if (material.name === 'Polished aluminium') {
      wires = p
      continue
    }
    for (let i = 0; i < index.count; i += 3) {
      triangle.setFromAttributeAndIndices(p, index.getX(i), index.getX(i + 1), index.getX(i + 2))
      assert.ok(!path.intersectsTriangle(triangle), material.name + ' blocks lift')
    }
  }
  function checkCarriage() {
    const rise = 2.88 * lift.position
    assert.ok(Math.abs(shelf.position.y - rise) < 1e-6)
    assert.ok(tray.position.distanceTo(start.clone().setY(start.y + rise)) < 1e-6)
    assert.deepEqual(pantry.position, sideboard)
    assert.equal(ship.children.filter((n) => n.userData.trayId).length, 2)
    if (lift.position > 0 && lift.position < 1) assert.deepEqual(lift.shutters, [0, 0])
    let left = false, right = false
    for (let i = 0; i < wires.count; i++) {
      if (Math.abs(wires.getX(i) + 31.897) > 0.012) continue
      const y = wires.getY(i)
      if (y > -13.3) continue
      assert.ok(Math.abs(y - (-18.88 + 0.925 + rise)) < 1e-5)
      if (wires.getZ(i) < -4.54) left = true
      else right = true
    }
    assert.ok(left && right)
  }
  function hatch(deck) {
    const level = deck ? null : 'galley'
    camera.position.set(deck ? -33.86 : -34.33, deck ? -14.34 : -17.22, deck ? -3.98 : -3.82)
    camera.rotation.set(deck ? -0.14 : -0.165, deck ? -1.51 : -1.22, 0, 'YXZ')
    return lift.focus(camera, { level })
  }
  function doors(lower, upper) {
    ship.updateMatrixWorld(true)
    assert.deepEqual(lift.shutters, [lower, upper])
    for (const deck of [0, 1]) {
      const ray = new T.Raycaster(new T.Vector3(-33.7, deck ? -14.6 : -17.48, -4.54), new T.Vector3(1, 0, 0))
      const hit = ray.intersectObjects(ship.children)[0]
      assert.equal(!!hit.object.parent.userData.liftShutter, !lift.shutters[deck])
    }
  }
  function advance(dt, interior = true) {
    ambience.context.currentTime += dt
    lift.update(dt, camera, interior)
    checkCarriage()
  }
  checkCarriage()
  doors(1, 0)
  assert.equal(hatch(1).label, 'Call lift')
  const [x, y, yaw, pitch, level] = arrivals['Serving pantry']
  camera.position.set(x - 125, -14.34, -y)
  camera.rotation.set(pitch, -yaw, 0, 'YXZ')
  assert.equal(lift.focus(camera, { level }).label, 'Call lift')
  camera.lookAt(pantry.position)
  assert.equal(lift.focus(camera, { level: null }), null)
  camera.position.set(-36.39, -17.22, -3.8)
  camera.lookAt(-35.8, -17.735, -4.849)
  assert.equal(lift.focus(camera, { level: 'galley' }), null)
  const action = hatch(0)
  assert.equal(action.label, 'Send up')
  assert.ok(action.use())
  advance(0.31)
  assert.ok(lift.shutters[0] > 0 && lift.shutters[0] < 1)
  assert.equal(lift.position, 0)
  assert.equal(action.use(), false)
  assert.equal(hatch(1), null)
  advance(0.4)
  doors(0, 0)
  const voice = ambience.sources.at(-1)
  assert.equal(voice.next.next.next, ambience.master)
  advance(1.01, false)
  assert.ok(voice.stopped)
  assert.ok(Math.abs(lift.position - 0.5) < 1e-6)
  advance(0)
  assert.equal(ambience.sources.at(-1), voice)
  advance(0.1)
  assert.ok(Math.abs(ambience.sources.at(-1).offset - 1.82) < 1e-6)
  advance(1.28)
  assert.equal(lift.position, 1)
  assert.ok(lift.shutters[1] > 0 && lift.shutters[1] < 1)
  advance(0.5)
  doors(0, 1)
  assert.ok(!lift.running && ambience.sources.at(-1).stopped)
  assert.equal(action.use(), false)
  assert.equal(hatch(0).label, 'Call lift')
  assert.equal(hatch(1).label, 'Send down')
  // Send back, call without changing decks, and repeat at three frame rates.
  for (const fps of [24, 60, 144]) {
    for (const end of [0, 1]) {
      const target = hatch(1)
      assert.equal(target.label, end ? 'Call lift' : 'Send down')
      assert.ok(target.use())
      for (let i = 0; i <= cycle.end * fps; i++) advance(1 / fps, i < fps)
      assert.equal(lift.position, end)
      doors(1 - end, end)
    }
  }
  assert.ok(hatch(0).use())
  advance(1.4)
  lift.reset()
  checkCarriage()
  assert.ok(!lift.running && ambience.sources.at(-1).stopped)
  doors(1, 0)
  const samples = voice.buffer.getChannelData(0)
  assert.ok(samples.every((v) => Math.abs(v) < 0.7))
  for (const t of [cycle.close, cycle.start + 0.7, cycle.stop, cycle.open])
    assert.ok(samples.slice(t * 24000, (t + 0.14) * 24000).some((v) => v > 0.06))
  console.log('Checked both service hatches, shutters, lift clearance, tray, cables and sound across deck changes.')
}
