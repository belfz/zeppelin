import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { skyAt } from '../src/astronomy.js'
import { Circuits } from '../src/circuits.js'
import { Eyes, meter } from '../src/exposure.js'
import { origin } from '../src/voyage-clock.js'

const { electrical } = JSON.parse(readFileSync('public/deck.json', 'utf8'))
const switches = new Circuits(electrical)
const sky = (utcMs) => skyAt({ utcMs, observer: origin })
const dark = sky(Date.UTC(1936, 2, 22, 3))
const full = sky(Date.UTC(1936, 5, 5, 0))
const noon = sky(Date.UTC(1936, 5, 1, 12))
const bridge = { onBridge: true, pitch: 0 }

function watch(eyes, seconds, { hz = 60, scene = dark, aboard = true } = {}) {
  let gain
  for (let frame = 0; frame < seconds * hz; frame++)
    gain = eyes.bridgeGain(aboard, scene, switches, 1 / hz)
  return gain
}

for (const scene of [dark, full]) {
  // Neither dimming the gauges nor turning off room power should change
  // the exposure of the landscape and stars outside the windows.
  const outside = meter('exterior', null, scene)
  for (const master of [true, false]) {
    switches.setMaster(master)
    for (const level of [0.24, 1, 0]) {
      switches.setLevel('instruments', level)
      assert.equal(meter('interior', bridge, scene, switches), outside)
    }
  }
}

// Check the times in real seconds at several render rates, including a
// pause at the first silhouette and quick recovery after relighting.
const eyes = new Eyes()
for (const hz of [20, 30, 60, 144]) {
  switches.setMaster(false)
  assert.equal(eyes.bridgeGain(true, dark, switches, 0), 1)
  const glimpse = watch(eyes, 4, { hz })
  assert.ok(Math.abs(glimpse - 2) < 0.001)
  assert.equal(eyes.bridgeGain(true, dark, switches, 0), glimpse)
  const settled = watch(eyes, 16, { hz })
  assert.ok(settled > 3.8 && settled < 4)
  switches.setMaster(true)
  assert.ok(watch(eyes, 1, { hz }) < 1.1)
  assert.equal(watch(eyes, 1, { hz, scene: noon }), 1)
}

switches.setMaster(false)
const moonlight = watch(eyes, 20, { scene: full })
assert.ok(moonlight > 2 && moonlight < 2.4)
switches.toggle('instruments')
assert.equal(switches.level('instruments'), 1)
const bright = watch(eyes, 2)
assert.ok(bright > 1 && bright < 1.4)
switches.toggle('instruments')
const dim = watch(eyes, 20)
assert.ok(dim > 2.8 && dim < 3.2)
switches.blackout(true)
assert.ok(watch(eyes, 4) > dim)
switches.blackout(false)
assert.equal(switches.level('instruments'), 0.24)

// A brief glance outside preserves some adaptation. A longer look clears
// it. Neither orbit nor any other deck receives the local gain.
assert.equal(watch(eyes, 1, { aboard: false }), 1)
const glance = eyes.bridgeGain(true, dark, switches, 0)
assert.ok(glance > 1 && glance < dim)
assert.equal(watch(eyes, 20, { aboard: false }), 1)
assert.equal(eyes.bridgeGain(true, dark, switches, 0), 1)

switches.toggle('instruments')
eyes.mode = 'reduced'
const reduced = watch(eyes, 20)
assert.ok(reduced > 1.6 && reduced < 1.8)
eyes.mode = 'fixed'
eyes.offset = -0.5
assert.equal(watch(eyes, 20), 1)
assert.equal(eyes.update(1, 0), 2 ** -0.5)
eyes.mode = 'adaptive'
assert.equal(eyes.bridgeGain(true, dark, switches, 0), 1)
assert.equal(watch(eyes, 20, { scene: noon }), 1)
console.log(
  'Verified bridge adaptation timing, camera changes, dimmer, blackout, Moon, terrain and brightness.',
)

// Sit beside each circuit in turn. The eye follows the nearby room, never
// a neighbouring control, a reflection or a glance outside.
const port = { x: 70, y: -11, yaw: 0.2, pitch: 0 }
const starboard = { ...port, y: 10 }
const pantry = { ...port, x: 92, y: 3 }
const room = (where, seconds, sky = dark) => {
  for (let n = 0; n < seconds * 60; n++) eyes.watchGain(where, sky, switches, 1 / 60)
  return eyes.watchGain(where, sky, switches, 0)
}
switches.setMaster(true)
switches.setLevel('lounge', 0)
assert.equal(room(starboard, 10), 1)
assert.ok(Math.abs(room(port, 4) - 2) < 0.001)
switches.setLevel('dining', 0)
const beforeTurn = room(port, 16)
assert.ok(beforeTurn > 3.8)
assert.equal(beforeTurn, room({ ...port, yaw: 3, pitch: 0.6 }, 0))
assert.ok(room(starboard, 1) > 3.8)
switches.setLevel('dining', 1)
assert.ok(room(pantry, 1) < 1.1)
switches.setMaster(false)
assert.ok(room(pantry, 16) > 3.5)
assert.equal(room(port, 1, noon), 1)
assert.ok(room(port, 20, full) < 2.4)
assert.equal(room(null, 1), 1)
for (const scene of [dark, full]) {
  const meterAtRail = meter('interior', port, scene, switches)
  assert.equal(meterAtRail, meter('exterior', null, scene))
  assert.equal(meterAtRail, meter('interior', { ...starboard, yaw: 3 }, scene, switches))
}
console.log('Verified night vision at the promenade rails and serving pantry.')

// There is no view of the Moon behind a closed cabin door. Both banks
// have separate switches and two aisle levers share their own circuit.
switches.setMaster(true)
for (const { id, station, side } of JSON.parse(readFileSync('public/deck.json')).passengerRooms) {
  const bed = { x: station, y: side === 'port' ? -3.1 : 3.1 }
  const adjacent = { x: station, y: -bed.y }
  const corridor = { x: station, y: 0 }
  switches.setLevel(id, 0)
  assert.ok(room(bed, 20, full) > 3.8, id)
  assert.ok(room(adjacent, 2, full) < 1.01, id)
  switches.setLevel(id, 1)
  switches.setLevel('aisle', 0)
  assert.ok(room(corridor, 20, full) > 3.8)
  assert.ok(room(bed, 2) < 1.01)
  switches.setLevel('aisle', 1)
}

// A continuous climb leaves the camera at the same gain as the next
// walk frame. Reversing the climb must not reverse the eye response.
switches.setMaster(false)
switches.setLevel('instruments', 0)
const landing = { x: 91, y: -1, level: 'landing' }
const galley = { x: 91, y: 3, level: 'galley' }
const fore = { x: 56, y: 0 }
const aft = { x: 99, y: 0 }
const stairs = { x: 91, y: -3, level: 'stair' }
for (const place of [fore, aft, stairs, landing, galley]) {
  assert.equal(
    meter('interior', { ...place, yaw: 0, pitch: 0 }, dark, switches),
    meter('exterior', null, dark),
  )
  assert.ok(room(place, 24) > 3.8)
}
switches.setMaster(true)
switches.setLevel('galley', 0)
assert.ok(room(galley, 5) > 3.8)
assert.ok(room(landing, 1) < 1.1)
switches.setLevel('forward', 0)
switches.setLevel('bridge', 1)
for (const up of [true, false]) {
  let gain = room(up ? bridge : fore, 22)
  for (let frame = 0; frame < 210; frame++) {
    const next = room({ ...fore, onBridge: up, climb: { time: frame / 60 } }, 1 / 60)
    assert.ok(Math.abs(next - gain) < 0.07, 'exposure jump on ladder')
    gain = next
  }
  assert.equal(room(up ? fore : bridge, 0), gain)
  assert.ok(up ? gain > 1.3 : gain < 1.1)
}
console.log('Verified both ladder directions, master cutoff and independent stair and galley lighting.')

// Walk along the moving boundary between the last two live beams. The
// order of the lever is not a cue for the meter or the gallery glass.
switches.setMaster(true)
switches.setLevel('keel', 1)
switches.setLevel('cargo', 1)
const hold = { x: 118, y: 0.1, yaw: 1.55, pitch: 0.1 }
const gallery = { ...hold, x: 172 }
switches.toggle('cargo')
assert.equal(switches.cargoLightAt(172), 1)
switches.advance(0.09)
assert.equal(switches.cargoLightAt(172), 0)
assert.equal(switches.cargoLightAt(170), 0.5)
assert.equal(switches.cargoLightAt(168), 1)
assert.ok(room(gallery, 20) > 3.8)
assert.ok(room(hold, 1) < 1.1)
switches.toggle('cargo')
assert.equal(switches.cargoLightAt(172), 0)
switches.advance(0.1)
assert.equal(switches.cargoLightAt(172), 1)
switches.setLevel('cargo', 0)
assert.ok(room({ ...hold, x: 104.48 }, 10) > 1.9)
assert.ok(room(hold, 24, full) > 3.8)
const daylight = meter('exterior', null, dark)
assert.equal(meter('interior', hold, dark, switches), daylight)
const darkGallery = room(gallery, 5, full)
assert.ok(darkGallery < 2.4 && darkGallery > 2)
switches.setLevel('cargo', 1)
switches.blackout(true)
assert.equal(switches.cargoLightAt(118), 0)
switches.blackout(false)
assert.equal(switches.cargoLightAt(118), 1)
assert.ok(room(hold, 1) < 1.1)
console.log(
  'Verified local eye response along the cargo sequence, mid-stroke reversal and alarm recovery.',
)

// From a full blackout the seven metres of lit stairs return the viewer
// gradually to the exterior response. The yard is never on the ship bus.
switches.setMaster(false)
const stairEyes = new Eyes()
const step = {
  x: 93,
  y: -1.6,
  level: 'landing',
  nav: { access: { threshold: [93, -1.6, -18.88], foot: -8.8 } },
}
const adapt = () => stairEyes.watchGain(step, dark, switches, 1 / 60)
for (let t = 0; t < 1400; t++) adapt()
const sill = adapt()
assert.ok(sill > 3.8)
step.level = 'boarding'
assert.ok(Math.abs(sill - adapt()) < 0.001)
let value = sill
for (let n = 1; n <= 180; n++) {
  step.y = -1.6 - n * 0.04
  const next = adapt()
  assert.ok(Math.abs(next - value) < 0.05)
  value = next
}
assert.ok(value < 1.15)
step.level = 'stage'
assert.equal(adapt(), 1)
step.level = 'apron'
assert.equal(adapt(), 1)
switches.setMaster(true)
step.level = 'boarding'
assert.ok(adapt() < 1.15)
console.log('Verified the B Deck exit, independent platform and return to the stairs.')

// Compare the largest change in a single frame on the way out of a dark
// room. Standing on the centreline must not pick up a neighbour's lamp.
const nav = JSON.parse(readFileSync('public/deck.json'))
const crossing = (point, distance) => {
  const eyes = new Eyes()
  const at = (p) => eyes.watchGain(p, dark, switches, 1 / 30)
  let prev
  for (let i = 0; i < 720; i++) prev = at(point(0))
  assert.ok(prev > 3.8)
  let peak = 0
  for (let d = 0; d < distance; d += 0.08) {
    const next = at(point(d))
    assert.ok(next <= prev + 0.001)
    peak = Math.max(peak, Math.abs(Math.log2(next / prev)))
    prev = next
  }
  assert.ok(prev < 1.5)
  assert.ok(peak < 0.11, 'Abrupt recovery of ' + peak + ' EV')
}
switches.setLevel('aisle', 1)
for (const d of nav.doors) {
  const id = 'cabin-' + String(d.number).padStart(2, '0')
  const point = (m) => ({ nav, x: d.station, y: Math.sign(d.y) * (3.1 - m) })
  switches.setLevel(id, 0)
  d.open = 0
  assert.ok(room(point(1.05), 24) > 3.8)
  d.open = 1
  crossing(point, 3.1)
  switches.setLevel(id, 1)
}
for (const side of [-1, 1]) {
  switches.setLevel(side < 0 ? 'forward' : 'keel', 0)
  crossing((d) => ({ nav, x: 79 + side * (17 - d), y: 0 }), 4.9)
}
console.log('Verified eye adjustment at both keel entrances and all twelve doorways.')
