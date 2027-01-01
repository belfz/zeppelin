import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Group, Mesh, PerspectiveCamera, PlaneGeometry, Scene } from 'three'
import { cabinMirror } from '../src/cabin-mirror.js'
import { cabinSpill } from '../src/cabin-spill.js'
import { Circuits } from '../src/circuits.js'
import { fixtureLight } from '../src/fixture-light.js'
import { roomDoors } from '../src/room-doors.js'

const nav = JSON.parse(readFileSync(new URL('../public/deck.json', import.meta.url)))
const ship = new Group()
for (const { number } of nav.doors) {
  const leaf = new Group()
  const bolt = new Group()
  leaf.userData.slidingDoor = number
  bolt.userData.doorBolt = number
  ship.add(leaf, bolt)
}
const walk = { level: 0, x: 70, y: 0 }
const doors = roomDoors(ship, nav, walk)
const { uniforms, update } = cabinSpill(nav)
const { cabinGaps: gaps, cabinLamps: lamps, cabinLayout: layout } = uniforms

// Each pair shares aisle lamps. The private lamp slots follow the actual
// fixture table order, which differs from the numbering of the doors.
const circuits = new Circuits(nav.electrical)
const fixtures = fixtureLight(nav.electrical, circuits)
const power = (slot) => fixtures.uniforms.lampTable.value.image.data[lamps.value[slot] * 16 + 11]
const close = (a, b) => assert(Math.abs(a - b) < 1e-6, `${a} vs ${b}`)
const [origin, floor, inversePitch, track] = layout.value
assert.equal(floor, nav.floor)
for (const d of nav.doors) {
  const room = nav.passengerRooms.find((r) => r.number === d.number)
  const row = Math.floor((d.station - 125 - origin) * inversePitch)
  const side = d.y < 0 ? 0 : 1
  close(Math.abs(d.y), track)
  close(gaps.value[2 * row + side], 0.99)
  const slot = 4 * row
  const source = (i) => nav.electrical.fixtures[lamps.value[slot + i] - 1]
  for (const i of [0, 1]) {
    assert.equal(source(i).circuit, 'aisle')
    assert.equal(source(i).position[2], 0)
    assert(source(i).position[1] > floor)
    assert(Math.abs(source(i).position[0] + 125 - d.station) < 3)
  }
  assert.equal(source(2 + side).circuit, room.id)
  circuits.toggle(room.id)
  fixtures.refresh(null)
  assert.equal(power(slot + 2 + side), 0)
  assert.equal(power(slot + 3 - side), 0.75)
  assert.equal(power(slot), 0.75)
  circuits.toggle(room.id)
}
circuits.toggle('aisle')
const saved = circuits.toJSON()
for (const action of [() => circuits.setMaster(false), () => circuits.blackout(true)]) {
  action()
  fixtures.refresh(null)
  for (let i = 0; i < lamps.value.length; ++i) assert.equal(power(i), 0)
  circuits.blackout(false)
  circuits.restore(saved)
  fixtures.refresh(null)
  for (let i = 0; i < lamps.value.length; ++i) assert.equal(power(i), i % 4 < 2 ? 0 : 0.75)
}

// The leaf first crosses the 5 cm overlap with the jamb. Half travel
// exposes 47 cm. The privacy bolt and passenger latch both leave zero gap.
const states = doors.snapshot()
for (const d of nav.doors) {
  const i = d.number - 1
  const one = states.with(i, { phase: 1, goal: 0 })
  doors.restore(one)
  doors.update(0.5 / 1.65, walk)
  update()
  close(gaps.value[i], 0.47)
  close(gaps.value[i ^ 1], 0.99)
  doors.update(0.5 / 1.65, walk)
  update()
  assert.equal(gaps.value[i], 0)
  for (const phase of [-0.24, 0, 0.1]) {
    doors.restore(states.with(i, { phase, goal: 1 }))
    update()
    assert.equal(gaps.value[i], 0)
  }
}
doors.restore(states)
doors.setPassengers(16)
update()
for (const r of nav.passengerRooms) close(gaps.value[r.number - 1], r.assignable ? 0 : 0.99)
doors.restore(states)

// Render selection only. An oblique view of the glass through the jamb
// may still be hidden by the panel, 18 cm farther inside the room.
const scene = new Scene()
scene.add(ship)
const camera = new PerspectiveCamera(65, 1.6, 0.05, 200)
const panes = nav.doors.slice(0, 2).map(({ number, station, y }) => {
  const pane = new Mesh(new PlaneGeometry(0.75, 0.976))
  const bank = -Math.sign(y)
  pane.position.set(station - 125 + bank * 1.618, floor + 1.641, bank * 4.087)
  pane.rotation.y = (-bank * Math.PI) / 2
  pane.userData.lookingGlass = number
  ship.add(pane)
  return pane
})
let renders = 0
const renderer = {
  getRenderTarget() {},
  setRenderTarget() {},
  xr: {},
  shadowMap: {},
  state: { buffers: { depth: { setMask() {} } } },
  render() {
    renders++
  },
}
const silver = panes.map((p) => p.material)
const reflect = cabinMirror(renderer, scene, ship, {}, nav)
function mirror(index, along, depth, phase, visible) {
  const door = nav.doors[index]
  doors.restore(states.with(index, { phase, goal: 1 }))
  camera.position.set(door.station - 125 + along, floor + 1.66, depth)
  camera.lookAt(panes[index].position)
  renders = 0
  reflect('interior', camera)
  assert.equal(renders, Number(visible))
  assert.equal(panes[index].material !== silver[index], visible)
  assert.equal(panes[1 - index].material, silver[1 - index])
}
mirror(0, -0.5, 0, 1, true)
mirror(0, -0.27, 0, 1, false)
mirror(1, 0.76, 0, 0.5, true)
mirror(1, 0.76, 0, 0, false)
mirror(1, 0, -3, -0.24, true)
