import assert from 'node:assert/strict'
import { Circuits } from '../src/circuits.js'
import { fixtureGrid } from '../src/fixture-light.js'

export function verifyCircuits(plan, gltf, glb) {
  const { fixtures, circuits } = plan
  const panel = new Circuits(plan)
  const grid = fixtureGrid(plan)
  const referenced = new Set(grid.image.data)
  assert.equal(referenced.size, fixtures.length + 1)
  // Follow the carpet across both open ends of the cabin block. The
  // neighbouring globes must stop at the solid partitions in between.
  const at = (x, z) => {
    const { width, data } = grid.image
    const slot = 4 * (Math.floor((z + 18) * 8) * width + Math.floor((x - 35) * 8))
    return new Set([...data.subarray(slot, slot + 4)].filter(Boolean).map(i => fixtures[i - 1].circuit))
  }
  for (const [sign, room] of [[1, 'lounge'], [-1, 'dining']]) {
    for (const x of [65.5, 67, 91.05]) {
      assert.ok(at(x, sign * 5.4).has(room))
      assert.ok(at(x, sign * 5.98).has('aisle'))
    }
    for (const x of [69.5, 88.62]) {
      assert.ok(!at(x, sign * 5.4).has(room))
      assert.ok(!at(x, sign * 5.98).has('aisle'))
    }
  }
  grid.dispose()
  assert.throws(() => new Circuits({ ...plan, fixtures: [...fixtures, fixtures[0]] }))
  assert.throws(() => new Circuits({ ...plan, circuits: [...circuits, circuits[0]] }))
  assert.throws(
    () =>
      new Circuits({ ...plan, fixtures: [...fixtures, { ...fixtures[0], id: 'spare', circuit: 'lost' }] }),
  )
  // Both outer rows, the centre row and the aft gallery share the entrance lever.
  assert.throws(() => panel.setLevel('cargo', 0.05))
  const cargo = fixtures.filter((f) => /^(hold-port|hold-starboard|emergency|gallery|inspection)-/.test(f.id))
  assert.equal(cargo.length, 36)
  const stations = [108, 113, 118, 123, 128, 133, 138, 143, 148, 152, 156, 160, 164, 168, 172]
  for (const on of [false, true]) {
    const heard = []
    panel.toggle('cargo')
    for (let frame = 0; frame < 240; frame++) {
      panel.advance(1 / 60, (station, state) => {
        assert.equal(state, on)
        heard.push(station)
        // Every lamp on a beam changes together, including both levels at 148.
        for (const f of fixtures) {
          const lit = on ? f.position[0] + 125 <= station : f.position[0] + 125 < station
          assert.equal(panel.power(f.id), !cargo.includes(f) || lit ? 1 : 0, f.id)
        }
      })
    }
    assert.deepEqual(heard, on ? stations : [...stations].reverse())
  }
  // An early reversal should only re-energise the rows that actually went out.
  const cues = []
  const record = (station) => cues.push(station)
  panel.toggle('cargo')
  panel.advance(0.35, record)
  panel.toggle('cargo')
  panel.advance(4, record)
  assert.deepEqual(cues, [172, 168, 168, 172])
  panel.toggle('cargo')
  panel.advance(1)
  panel.restore(panel.toJSON())
  for (const f of cargo) assert.equal(panel.power(f.id), 0)
  panel.setLevel('cargo', 1)
  // Each room owns its window row. The opposite side and aisle stay lit.
  for (const [group, members, count] of [
    ['lounge', /^(lounge|sconce|port-walk)-/, 24],
    ['dining', /^(dining|starboard-walk|pantry)-/, 22],
  ]) {
    assert.equal(fixtures.filter((f) => members.test(f.id)).length, count)
    panel.toggle(group)
    for (const f of fixtures) assert.equal(panel.power(f.id), members.test(f.id) ? 0 : 1, f.id)
    panel.toggle(group)
  }
  assert.throws(() => panel.setLevel('lounge', NaN))
  panel.setLevel('lounge', 0.4)
  assert.equal(panel.power('sconce-fore'), 0.4)
  assert.equal(panel.power('sconce-aft'), 0.4)
  panel.toggle('lounge')
  assert.equal(panel.power('sconce-aft'), 0)
  const saved = JSON.parse(JSON.stringify(panel))
  const restored = new Circuits({ circuits, fixtures: fixtures.slice().reverse() })
  restored.restore(saved)
  assert.deepEqual(restored.toJSON(), saved)
  assert.throws(() => restored.restore({ ...saved, off: ['lost'] }))
  assert.throws(() => restored.restore({ ...saved, version: 2 }))
  assert.deepEqual(restored.toJSON(), saved)
  restored.toggle('lounge')
  assert.equal(restored.power('sconce-aft'), 0.4)
  assert.equal(restored.power('sconce-fore'), 0.4)
  for (const f of fixtures) {
    if (f.id.startsWith('port-walk-')) assert.equal(restored.power(f.id), 0.4)
    if (f.id.startsWith('starboard-walk-')) assert.equal(restored.power(f.id), 1)
  }
  restored.toggle('cabin-01')
  assert.equal(restored.level('cabin-03'), 1)

  // Verify the binary associations, including shared materials, after welding
  // and export. Each diffuser must stay within its own fitting.
  const controls = gltf.nodes.filter((n) => n.extras?.switchCircuit)
  for (const { id } of circuits) {
    const expected = id === 'aisle' ? 2 : 1
    assert.equal(controls.filter((n) => n.extras.switchCircuit === id).length, expected, id)
  }
  assert.equal(controls.length, 22)
  const seen = new Set()
  const bin = 28 + glb.readUInt32LE(12)
  function data(index, n) {
    const a = gltf.accessors[index]
    const b = gltf.bufferViews[a.bufferView]
    assert.equal(a.componentType, 5126)
    return new Float32Array(
      glb.buffer,
      glb.byteOffset + bin + (b.byteOffset || 0) + (a.byteOffset || 0),
      n * a.count,
    )
  }
  for (const node of gltf.nodes) {
    if (node.mesh === undefined) continue
    for (const { attributes, material } of gltf.meshes[node.mesh].primitives) {
      if (gltf.materials[material].name !== 'Opal' || attributes._FIXTURE === undefined) continue
      const slots = data(attributes._FIXTURE, 1)
      const xyz = data(attributes.POSITION, 3)
      for (const [i, slot] of slots.entries()) {
        assert.ok(Number.isInteger(slot) && slot > 0 && slot <= fixtures.length)
        const f = fixtures[slot - 1]
        seen.add(f.id)
        const offset = f.position.map((p, j) => p - xyz[i * 3 + j] - (node.translation?.[j] ?? 0))
        assert.ok(Math.hypot(...offset) < 0.36, 'Misplaced diffuser ' + f.id)
      }
    }
  }
  assert.equal(seen.size, fixtures.length)
  console.log('Verified', seen.size, 'diffusers,', circuits.length, 'circuits, isolation and save/restore.')
}
