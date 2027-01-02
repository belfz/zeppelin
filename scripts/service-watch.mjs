import assert from 'node:assert/strict'
import { inspectRooms } from './night-rooms.mjs'

const ladder = [49.32, 0, -Math.PI / 2, -0.89]
const climb = [46.95, 0, Math.PI / 2, 1.02, 'bridge']
const keel = [49.41, -0.38, 1.62, -0.09]
const valves = [51.1, 0.08, 2.77, -0.18]
const board = [56.42, 0.25, -0.17, -0.22]
const approach = [94.3, 0, 1.56, -0.1]
const returnTrip = [103.8, -0.25, -1.62, -0.11]
const steps = [91.05, -6.77, 0, -0.62]
const stair = [91.05, -4.57, 0, -0.58, 'stair']
const up = [91.09, 0.12, Math.PI, 0.17, 'landing']
const entrance = [91.16, 0.19, 0, -0.11, 'landing']
const galley = [91.51, 2.45, -1.03, -0.21, 'galley']
const prep = [90.34, 2.95, 0.13, -0.25, 'galley']
const stove = [88.62, 3.05, 0, -0.31, 'galley']
const sink = [89.31, 4.03, -2.62, -0.35, 'galley']
const lift = [90.67, 3.82, 1.22, -0.165, 'galley']
const pantry = [91.14, 3.98, 1.51, -0.14]
const dark = { master: false }
const scenes = {
  ladder: { pose: ladder, publish: true },
  ladderDark: { pose: ladder, ...dark, publish: true },
  climb: { pose: climb },
  climbDark: { pose: climb, ...dark },
  forward: { pose: keel, publish: true },
  unlit: { pose: keel, ...dark, publish: true },
  first: { pose: keel, ...dark, adapt: 0 },
  valves: { pose: valves, publish: true },
  board: { pose: board, publish: true },
  independent: { pose: board, ...dark, publish: true },
  approach: { pose: approach, publish: true },
  return: { pose: returnTrip },
  steps: { pose: steps, publish: true },
  stairsOut: { pose: steps, ...dark, publish: true },
  stair: { pose: stair },
  up: { pose: up },
  upDark: { pose: up, ...dark },
  entrance: { pose: entrance },
  galley: { pose: galley, publish: true },
  dark: { pose: galley, ...dark, publish: true },
  stove: { pose: stove },
  sink: { pose: sink },
  lift: { pose: lift },
  prep: { pose: prep, publish: true },
  upper: { pose: pantry },
  upperOff: { pose: pantry, lamps: { galley: 0 } },
  lower: { pose: prep, lamps: { dining: 0 } },
  lowerOff: { pose: prep, lamps: { galley: 0 } },
  moon: { pose: keel, ...dark, time: 'moon', heading: 284, publish: true },
  dusk: { pose: keel, time: 'dusk', publish: true },
  day: { pose: keel, time: 'day', publish: true },
}
const dial = { dial: [0.366, 0.318, 0.054, 0.074], rail: [0.56, 0.632, 0.11, 0.08] }
const check = (frames, old) => {
  const l = (key) => frames[key].light
  const brightness = (key) => l(key).frame
  assert.ok(brightness('unlit') > 2 * brightness('first'))
  assert.ok(brightness('stairsOut') < brightness('steps'))
  assert.ok(brightness('climbDark') < brightness('climb'))
  assert.ok(brightness('galley') > 2 * brightness('dark'))
  assert.ok(
    l('independent').dial > 100 && Math.abs(l('board').dial - l('independent').dial) < 9,
    'battery lamp',
  )
  assert.ok(l('independent').rail < l('board').rail)
  assert.ok(
    Math.abs(brightness('upper') - brightness('upperOff')) < 1,
    'B Deck lamps crossing pantry ceiling',
  )
  assert.ok(
    Math.abs(brightness('lower') - brightness('prep')) < 1,
    'dining lamps crossing galley ceiling',
  )
  assert.ok(brightness('lower') > 2 * brightness('lowerOff'))
  if (old) assert.ok(Math.abs(brightness('day') - old.day.light.frame) < 1)
}

await inspectRooms('service', scenes, {
  save: 'docs/scout/freight/02-free-flight.json',
  probes: { board: dial, independent: dial },
  check,
})
