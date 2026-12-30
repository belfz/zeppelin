import assert from 'node:assert/strict'
import * as T from 'three'
import { aisleFace, workTicks } from '../src/passage/breakage.js'
import { holdPlan } from '../src/passage/stowage.js'
import { loadArt } from '../src/passage/load-art.js'
import { aperture } from '../src/passage/cargo/fracture.js'

// Use the actual Blender panels and scales. A solid original panel left
// behind a decorative "hole" would still stop this ray at the front.
export function verifyPanels(deck, gltf, glb) {
  const offset = glb.byteOffset + 28 + glb.readUInt32LE(12)
  function data(index, size) {
    const attr = gltf.accessors[index]
    const view = gltf.bufferViews[attr.bufferView]
    const start = offset + view.byteOffset + (attr.byteOffset || 0)
    const Type = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array }[attr.componentType]
    return new T.BufferAttribute(new Type(glb.buffer, start, size * attr.count), size)
  }
  const nav = structuredClone(deck)
  const ship = new T.Group()
  const locker = new T.Group()
  locker.userData.inspectionStation = 152
  ship.add(locker)
  const registry = new Map()
  const plan = holdPlan(nav)
  for (const asset of plan.warehouse) {
    const entry = gltf.nodes.find((n) => n.extras?.consignment === asset)
    const mesh = gltf.meshes[entry.mesh].primitives[0]
    const geo = new T.BufferGeometry()
    geo.setIndex(data(mesh.indices, 1))
    geo.setAttribute('position', data(mesh.attributes.POSITION, 3))
    geo.setAttribute('normal', data(mesh.attributes.NORMAL, 3))
    geo.setAttribute('uv', data(mesh.attributes.TEXCOORD_0, 2))
    const node = new T.Mesh(geo, new T.MeshBasicMaterial({ side: T.DoubleSide }))
    const footprint = nav.furniture.find((f) => f.consignment === asset)
    ship.add(node)
    registry.set(asset, { node, footprint })
  }
  let bakes = 0
  const lighting = {
    prepare() {},
    movingLoad() {},
    geometryChanged() {
      bakes++
    },
  }
  const art = loadArt(ship, nav, registry, lighting)
  for (const asset of ['P01-A', 'P03-A']) {
    const { node } = registry.get(asset)
    const original = node.geometry
    for (let rotation = 0; rotation < 4; rotation++) {
      const spot = plan.stations[rotation % 2 ? 'S03' : 'S05']
      const item = {
        ...plan.sources[asset],
        id: 'freight',
        bay: spot.id,
        x: spot.x,
        y: spot.y,
        z: plan.deck,
        rotation,
        location: 'secured',
      }
      const incident = { id: item.id, face: aisleFace(item), work: 0, stage: 'spilled' }
      const r = {
        breakage: incident,
        job: { key: item.kind === 'machine' ? 'machinery' : 'optics' },
        freight: [item],
      }
      art.sync(r.freight)
      const furniture = nav.furniture
      const { centre, front } = aperture(item, incident.face)
      const origin = node.position
        .clone()
        .add(new T.Vector3(0, centre * item.scale, front * item.scale + 1))
      const ray = new T.Raycaster(origin, new T.Vector3(0, 0, -1), 0, 1.21)
      function panel() {
        ship.updateMatrixWorld(true)
        return ray.intersectObject(node, false).length > 0
      }
      assert.ok(panel())
      // Reload or dismiss the alert on different frames, including a
      // complete paused build. Never leave a partial cut on the live mesh.
      incident.stage = 'alert'
      if (!rotation) {
        art.repairs.update(r, false)
        art.repairs.update(r, false)
        art.repairs.reset()
        assert.ok(panel())
        assert.equal(locker.children.length, 0)
      }
      for (let frame = 0; frame < rotation * 4; frame++) art.repairs.update(r, false)
      incident.stage = 'spilled'
      art.repairs.update(r, false)
      assert.ok(!panel())
      assert.equal(locker.children.length, 1)
      incident.stage = 'tools'
      art.repairs.update(r, false)
      assert.equal(locker.children.length, 0)
      const initial = bakes
      for (let t = 1; t < workTicks; t++) {
        incident.work = t
        art.repairs.update(r, true)
      }
      assert.equal(bakes - initial, 1)
      Object.assign(incident, { work: workTicks, stage: 'patched' })
      art.repairs.update(r, false)
      assert.equal(node.geometry, original)
      assert.ok(panel())
      assert.equal(furniture, nav.furniture)
      assert.equal(furniture.filter((f) => f.orderId === item.id).length, 1)
      assert.equal(node.getObjectByName('Cargo_new_boards').children.length, 3)
      assert.ok(art.airborne(item).getObjectByName('Cargo_new_boards'))
      art.repairs.update({ ...r, breakage: structuredClone(incident) }, false)
      assert.equal(node.children.length, 1)
      art.sync(null)
      assert.equal(node.children.length, 0)
      assert.equal(node.geometry, original)
    }
  }
  console.log('Verified cut and restored Blender panels on both crate designs in all four orientations.')
}
