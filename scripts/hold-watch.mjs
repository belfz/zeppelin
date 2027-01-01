import assert from 'node:assert/strict'
import { inspectRooms } from './night-rooms.mjs'
const save = (id) => 'docs/night-watch/hold/saves/' + id + '.json'
const off = { lamps: { cargo: 0 } }
const moon = { ...off, time: 'moon', heading: 258 }
const trip = { pose: [105.07, -0.63, 1.9, -0.16] }
const aisle = { pose: [109.2, 0, 1.57, -0.12] }
const nose = { pose: [110.6, 0, -1.59, 0] }
const crates = { pose: [111.2, -1.37, 2.25, -0.28] }
const edges = { pose: [117.2, -1.32, -2.62, -0.43] }
const trolley = { pose: [124.71, 1.32, 0.37, -0.35] }
const floor = { pose: [139.8, 6.12, 2.86, -0.46] }
const bay = { pose: [136.65, 0.3, 1.63, 0.285] }
const empty = { save: save('empty') }
const lark = { save: save('scout-fitted') }
const gallery = { pose: [149.8, 0.12, 1.57, -0.09] }
const glass = { pose: [170.82, -0.67, -0.91, -0.028] }
const outside = {
  ...glass,
  orbit: [
    [43, -14.53, 10],
    [44, -22, 27],
  ],
}
const bench = { pose: [171.15, 0.22, 2.74, -0.38] }
const scenes = {
  approach: { ...trip, publish: true },
  entrance: { ...aisle, publish: true },
  dark: { ...aisle, ...off, publish: true },
  first: { ...aisle, ...off, adapt: 0 },
  four: { ...aisle, ...off, adapt: 4 },
  dim: { ...aisle, ...off, mode: 'reduced' },
  fixed: { ...aisle, ...off, mode: 'fixed' },
  moon: { ...aisle, ...moon, publish: true },
  sunset: { ...aisle, time: 'dusk', publish: true },
  day: { ...aisle, time: 'day', publish: true },
  nose: { ...nose, publish: true },
  noseDark: { ...nose, master: false },
  crates: { ...crates, publish: true },
  edges: { ...edges },
  s04: { ...trolley, publish: true },
  s04Dark: { ...trolley, ...off },
  rim: { pose: [139.4, 4.35, 2.5, -0.43] },
  holdSide: { pose: [122.81, -0.43, 2.42, -0.01] },
  return: { pose: [149.8, 0, -1.571, -0.06] },
  top: { pose: [113.31, 0, 1.72, 0.44] },
  gallery: { ...gallery, publish: true },
  galleryDark: { ...gallery, ...off },
  windows: { ...glass, ...moon, publish: true },
  windowLamp: { ...glass },
  beam: { pose: [163.1, 0.12, 1.67, -0.29], ...moon, heading: 283 },
  outside: { ...outside, publish: true },
  outsideOff: { ...outside, ...off, publish: true },
  outsideNoSaloons: { ...outside, lamps: { lounge: 0, dining: 0 } },
  nearGlass: { ...glass, ...off },
  work: { ...bench, publish: true },
  benchDark: { ...bench, ...off },
  inspection: { pose: [151.2, -0.18, 0.54, -0.22] },
  empty: { ...empty, ...aisle, publish: true },
  space: { ...empty, ...crates, publish: true },
  gap: { ...empty, ...edges },
  vacant: { ...empty, ...bay, publish: true },
  clear: { ...empty, ...floor },
  scout: { ...lark, ...bay, publish: true },
  scoutDark: { ...lark, ...bay, ...off, publish: true },
  wing: { ...lark, ...floor, publish: true },
}
const windowPatch = { panes: [0.36, 0.4, 0.25, 0.14] }
const probes = { outside: windowPatch, outsideOff: windowPatch, outsideNoSaloons: windowPatch }
function check(views, old) {
  const light = (key) => views[key].light.frame
  assert.ok(light('entrance') > 2 * light('dark'))
  assert.ok(light('first') + 1 < light('four') && light('four') + 1 < light('dark'))
  assert.ok(light('dim') > light('fixed') && light('dim') < light('dark'))
  assert.ok(light('scout') > light('scoutDark') + 8)
  assert.ok(light('work') > light('benchDark') + 10)
  const glass = (key) => views[key].light.panes
  assert.ok(glass('outside') > glass('outsideOff') + 4)
  assert.ok(Math.abs(glass('outside') - glass('outsideNoSaloons')) < 1)
  if (old) assert.ok(Math.abs(light('day') - old.day.light.frame) < 1)
}
await inspectRooms('hold', scenes, { save: save('loaded-s04'), probes, check })
