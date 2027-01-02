import assert from 'node:assert/strict'
import * as T from 'three'
import { galleySimmer } from '../src/galley-simmer.js'
import { knocks } from '../src/simmer-sound.js'

// Use the runtime rack and lid volumes from the exported ship. Work on
// copies so the other model tests still receive the original GLB.
function cookware(gltf, glb) {
  const rack = new T.Group()
  const root = gltf.nodes.find((n) => n.name === 'Galley copper and saucepan rack')
  rack.name = T.PropertyBinding.sanitizeNodeName(root.name)
  const offset = glb.byteOffset + 28 + glb.readUInt32LE(12)
  for (const { material, attributes } of gltf.meshes[root.mesh].primitives) {
    const mesh = new T.Mesh()
    mesh.material.name = gltf.materials[material].name
    for (const name of ['POSITION', 'NORMAL']) {
      const a = gltf.accessors[attributes[name]]
      const begin = offset + gltf.bufferViews[a.bufferView].byteOffset + (a.byteOffset || 0)
      const values = new Float32Array(glb.buffer, begin, 3 * a.count)
      mesh.geometry.setAttribute(name.toLowerCase(), new T.Float32BufferAttribute(values, 3))
    }
    mesh.layers.set(12)
    rack.add(mesh)
  }
  return rack
}

export function audio() {
  const sources = []
  const connect = function (next) { return this.next = next }
  const param = () => ({ setTargetAtTime(value) { this.value = value } })
  const context = {
    currentTime: 0,
    state: 'running',
    createBuffer(channels, count, rate) {
      assert.equal(channels, 1)
      const samples = new Float32Array(count)
      return { duration: count / rate, getChannelData: () => samples }
    },
    createBufferSource() {
      const voice = { connect, start(at, offset) { this.offset = offset }, stop() { this.stopped = true } }
      sources.push(voice)
      return voice
    },
    createGain: () => ({ connect, gain: param() }),
    createStereoPanner: () => ({ connect, pan: param() }),
  }
  return { context, sources, master: {}, audible: true }
}

export function verifySimmer(gltf, glb) {
  // Both pans share this timeline. The lid can rock about only one edge
  // at a time, and each lift must begin with the rim back on the pan.
  for (let i = 1; i < knocks.length; i++)
    assert.ok(knocks[i].from >= knocks[i - 1].at, 'Overlapping lid motions at ' + knocks[i].from)
  const rack = cookware(gltf, glb)
  const original = rack.children.map(({ geometry }) => geometry.clone())
  const ambience = audio()
  let lit = 1
  const stove = galleySimmer(rack, ambience, { level: () => lit })
  const steam = rack.getObjectByName('Galley_range_steam')
  assert.equal(steam.visible, false)
  assert.equal(steam.layers.mask, rack.children[0].layers.mask)
  const camera = new T.PerspectiveCamera()
  camera.position.set(88.61 - 125, -17.22, -3.8)
  const walk = { level: 'galley' }
  function advance(dt, interior = true) {
    ambience.context.currentTime += dt
    stove.update(dt, camera, interior)
  }
  function atRest() {
    assert.ok(!stove.active && !steam.visible)
    original.forEach(({ attributes }, j) => {
      assert.deepEqual(rack.children[j].geometry.attributes.position.array, attributes.position.array)
      assert.deepEqual(rack.children[j].geometry.attributes.normal.array, attributes.normal.array)
    })
  }
  for (const [x, z, y, radius] of [[-36.82, -5.37, -17.604, 0.183], [-35.8, -4.849, -17.735, 0.151]]) {
    camera.lookAt(x, y, z)
    assert.equal(stove.focus(camera, { level: 'landing' }), null)
    const target = stove.focus(camera, walk)
    assert.ok(target.position.distanceTo(new T.Vector3(x, y + 0.068, z)) < 0.0001)
    assert.ok(target.use())
    advance(0.23)
    assert.equal(stove.focus(camera, walk), null)
    assert.equal(target.use(), false)
    assert.ok(steam.visible)
    const moved = new Set()
    original.forEach(({ attributes }, j) => {
      const mesh = rack.children[j]
      const old = attributes.position
      const { position } = mesh.geometry.attributes
      for (let i = 0; i < old.count; i++) {
        const lift = position.getY(i) - old.getY(i)
        if (!lift) continue
        assert.ok(lift > 0 && lift < 0.017)
        assert.ok(old.getY(i) >= y - 0.0001 && old.getY(i) < y + 0.077)
        assert.ok(Math.hypot(old.getX(i) - x, old.getZ(i) - z) < radius + 0.007)
        moved.add(mesh.material.name)
      }
    })
    assert.deepEqual(moved, new Set(['Polished aluminium', 'Ebonite']))
    const voice = ambience.sources.at(-1)
    assert.equal(voice.next.next.next, ambience.master)
    const near = voice.next.gain.value
    camera.position.x += 8
    advance(0.02)
    assert.ok(voice.next.gain.value < near * 0.18)
    assert.ok(voice.next.next.pan.value < -0.4)
    camera.position.x -= 8
    advance(0)
    assert.ok(voice.stopped)
    assert.equal(steam.material.uniforms.seconds.value, 0.25)
    lit = 0
    advance(0.03)
    const resumed = ambience.sources.at(-1)
    assert.equal(resumed.offset, 0.28)
    assert.equal(steam.material.uniforms.lightLevel.value, 0)
    ambience.audible = false
    advance(0.06)
    assert.ok(resumed.stopped)
    for (let i = 0; i < 80; i++) advance(0.05)
    assert.equal(ambience.sources.at(-1), resumed)
    atRest()
    assert.ok(stove.focus(camera, walk).use())
    advance(0.22)
    stove.reset()
    atRest()
    ambience.audible = true
    lit = 1
  }
  assert.equal(ambience.sources.length, 4)
  const samples = ambience.sources[0].buffer.getChannelData(0)
  assert.ok(samples.every((v) => Math.abs(v) < 1))
  assert.ok(samples.some((v) => v > 0.15))
  camera.lookAt(92.6 - 125, -17.8, -4)
  assert.equal(stove.focus(camera, walk), null)
  console.log('Checked both galley lids, resting geometry, retriggers, pause, spatial sound and mute.')
}
