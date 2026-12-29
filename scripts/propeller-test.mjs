import assert from 'node:assert/strict'
import * as T from 'three'
import { propellers, Shaft, shaftRpm } from '../src/propellers.js'
import { limits } from '../src/passage/airship.js'
const ship = (speed) => ({ order: speed, airspeed: speed, rpm: Math.abs(speed) / limits.ahead })
const stop = ship(0),
  slow = ship(5),
  cruise = ship(30),
  full = ship(34)
assert.equal(shaftRpm({ ...stop, wind: { s: 20, t: 5 } }), 0)
assert.ok(shaftRpm(slow) > 25 && shaftRpm(slow) < 50)
assert.equal(shaftRpm(ship(-4)), -shaftRpm(ship(4)))
assert.ok(shaftRpm(cruise) > 350 && shaftRpm(full) > shaftRpm(cruise) * 1.25)
assert.ok(shaftRpm({ ...cruise, airspeed: 5 }) < shaftRpm(cruise))
assert.ok(shaftRpm({ ...full, rpm: 0.2 }) < shaftRpm(cruise))

const simulate = (fps, rate) => {
  const hubs = Array.from({ length: 4 }, () => {
    const rotor = new T.Group()
    rotor.add(new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial()))
    return rotor
  })
  const animate = propellers(hubs)
  const state = { ...stop, rate }
  const angle = () => hubs[0].rotation.x
  const frames = (n, passage = state) => {
    for (let i = 0; i < n; i++) animate(1 / fps, passage, false)
  }
  frames(5 * fps)
  assert.equal(angle(), 0)
  Object.assign(state, slow)
  frames(3 * fps)
  const turns = [angle()]
  for (const a of hubs) {
    assert.ok(a.children[0].visible && !a.children[1].visible)
    assert.equal(a.rotation.x, angle())
  }
  for (const target of [cruise, full]) {
    Object.assign(state, target)
    frames(4 * fps)
    turns.push(angle())
    for (const a of hubs) {
      assert.ok(!a.children[0].visible && a.children[1].visible)
      assert.equal(a.rotation.x, angle())
      const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' }
      a.children[1].material.onBeforeCompile(shader)
      assert.equal(shader.uniforms.exposure.value.y, 1)
    }
    const before = angle()
    animate(0, state, false)
    assert.equal(before, angle())
  }
  Object.assign(state, stop)
  const moving = angle()
  frames(1)
  assert.notEqual(angle(), moving)
  frames(8 * fps)
  const rest = angle()
  frames(fps)
  assert.equal(angle(), rest)
  frames(1, full)
  animate(1 / fps, stop, true)
  const moored = angle()
  animate(1 / fps, stop, true)
  assert.equal(angle(), moored)
  return turns
}
const base = simulate(60, 1)
for (const fps of [30, 60, 144]) {
  for (const rate of [1, 20])
    simulate(fps, rate).forEach((a, i) => assert.ok(Math.abs(a - base[i]) < 1e-8))
  const shaft = new Shaft()
  for (let i = 0; i < fps * 5; i++) {
    const before = shaft.rpm
    shaft.advance(shaftRpm(full), 1 / fps)
    assert.ok(shaft.rpm > before && shaft.rpm < 536)
  }
}
console.log(
  'Verified four airscrews at 1× and 20×, 30/60/144 fps, pause, reversal and coast-down.',
  [slow, cruise, full].map((x) => Math.round(shaftRpm(x)) + ' rpm').join(' / '),
)
