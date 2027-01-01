import assert from 'node:assert/strict'
import { inspectRooms } from './night-rooms.mjs'
const rail = [67, -10.13, 1.65, -0.16]
const writing = [86.04, -7.22, -0.71, -0.77]
const lounge = [90.42, -6.92, -1.17, -0.16]
const dining = [67.22, 9.18, 1.87, -0.16]
const library = [69.4, -9.83, 0.33, -0.22]
const bureau = [86.14, -8.97, 0, -0.19]
const cover = [78.97, 8.32, -1.99, -0.46]
const pantry = [91.14, 3.98, 1.51, -0.14]
const glass = [74, -10, -2.16, -0.16]
const port = { lounge: 0 }
const starboard = { dining: 0 }
const moon = { time: 'moon', heading: 284, lamps: port }
const exterior = (side) => [
  [-46, -12, side * 10],
  [-62, -48, side * 65],
]
const scenes = {
  rail: { pose: rail, lamps: port, publish: true },
  lights: { pose: rail, publish: true },
  lounge: { pose: lounge, publish: true },
  night: { pose: lounge, lamps: port },
  bureau: { pose: bureau },
  writing: { pose: writing, publish: true },
  paper: { pose: writing, lamps: port, publish: true },
  library: { pose: library },
  dark: { pose: library, lamps: port },
  moon: { pose: rail, ...moon, publish: true },
  cross: { pose: library, ...moon },
  sweep: { pose: rail, ...moon, heading: 316 },
  dining: { pose: dining, publish: true },
  table: { pose: cover },
  linen: { pose: cover, publish: true, time: 'moon', heading: 104, lamps: starboard },
  pantry: { pose: pantry, publish: true },
  glass: { pose: glass },
  clear: { pose: glass, lamps: port },
  dusk: { pose: rail, lamps: port, time: 'dusk', publish: true },
  day: { pose: rail, lamps: port, time: 'day', publish: true },
  master: { pose: rail, master: false },
  diningOff: { pose: dining, lamps: starboard },
  diningOnly: { pose: dining, lamps: port },
  fixed: { pose: rail, lamps: port, mode: 'fixed' },
  reduced: { pose: rail, lamps: port, mode: 'reduced' },
  first: { pose: rail, lamps: port, adapt: 0 },
  portOn: { pose: rail, orbit: exterior(1), lamps: starboard },
  portOff: { pose: rail, orbit: exterior(1), lamps: port },
  otherOn: { pose: dining, orbit: exterior(-1), lamps: port },
  otherOff: { pose: dining, orbit: exterior(-1), lamps: starboard },
}
const carpet = {
  carpet: [0.32, 0.68, 0.38, 0.28],
  shelf: [0.015, 0.48, 0.12, 0.19],
  glass: [0.79, 0.32, 0.14, 0.12],
}
const paper = { letter: [0.422, 0.421, 0.062, 0.047], book: [0.76, 0.67, 0.085, 0.072] }
const frame = { windows: [0.3, 0.28, 0.4, 0.44] }
await inspectRooms('saloon', scenes, {
  probes: {
    rail: carpet,
    moon: carpet,
    lights: carpet,
    master: carpet,
    first: carpet,
    fixed: carpet,
    reduced: carpet,
    writing: paper,
    paper,
    portOn: frame,
    portOff: frame,
    otherOn: frame,
    otherOff: frame,
  },
  check(r, old) {
    const value = (key, probe = 'frame') => r[key].light[probe]
    for (const surface of ['carpet', 'shelf']) {
      assert.ok(value('lights', surface) > value('rail', surface) * 1.6, surface)
      assert.ok(value('rail', surface) > value('first', surface), surface)
      assert.ok(value('rail', surface) > value('reduced', surface), surface)
      assert.ok(value('reduced', surface) > value('fixed', surface), surface)
      assert.ok(Math.abs(value('rail', surface) - value('master', surface)) < 2, surface)
    }
    assert.ok(value('moon', 'carpet') > value('rail', 'carpet') + 2)
    for (const surface of ['letter', 'book'])
      assert.ok(value('writing', surface) > 2.5 * value('paper', surface))
    assert.ok(value('diningOnly') > 1.5 * value('diningOff'))
    assert.ok(Math.abs(value('diningOnly') - value('dining')) < 2)
    for (const side of ['port', 'other'])
      assert.ok(value(side + 'On', 'windows') > value(side + 'Off', 'windows') + 0.5, side)
    if (old) assert.ok(Math.abs(value('day') - old.day.light.frame) < 1)
  },
})
