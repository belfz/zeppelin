import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  holdPlan,
  marks,
  assignCargo,
  commitPlacement,
  preview,
  footprint,
  validatePlacement,
} from '../src/passage/stowage.js'
import { arrivals } from '../src/boarding.js'
import { canStand, stops } from '../src/walk.js'
const nav = JSON.parse(readFileSync('public/deck.json'))
const plan = holdPlan(nav)
const cases = [
  assignCargo(plan, 'C1', 'valdora', 'P03-A', 1400),
  assignCargo(plan, 'C2', 'valdora', 'S02-A', 1200),
]
const run = {
  freight: cases,
  phase: 'berth',
  job: { manifest: ['C1', 'C2'] },
  port: 'seeburg',
  sealed: false,
}
const propose = (bay, rotation = 0, id = 'C1') => preview(plan, run.freight, id, bay, rotation)
for (const [invalid, why] of [
  ['S04', /hoist/],
  ['P08', /scout hatch/],
  ['P01', /marked/],
  ['S07', /scout hatch/],
]) {
  assert.match(propose(invalid).error, why)
}
for (const bay of marks) {
  const proposals = [propose(bay), propose(bay, 1)]
  assert.equal(proposals.filter((q) => !q.error).length, 1)
  assert.match(proposals.find((q) => q.error).error, /Rotate/)
  for (const q of proposals) assert.equal(q.candidate.id, 'C1')
}
const starting = JSON.stringify(run)
assert.match(commitPlacement(plan, run, 'C1', 'P05', 0), /Rotate/)
assert.match(commitPlacement(plan, run, 'C1', 'P03', 0, { x: 120.5, y: -3.46 }), /Step clear/)
assert.equal(JSON.stringify(run), starting)
const p = propose('P03')
const obstruct = (x, y) => validatePlacement(plan, cases, { ...p.candidate, x, y })
assert.match(obstruct(120.5, 2.4), /centre aisle/)
assert.match(obstruct(126, 4.55), /well/)
assert.match(obstruct(142, 0), /scout hatch/)
assert.match(obstruct(118.2, -3.46), /cross passage/)
const occupied = { ...plan, fixed: [{ bounds: footprint(p.candidate) }] }
assert.match(preview(occupied, cases, 'C1', 'P03', 0).error, /stores/)
assert.equal(commitPlacement(plan, run, 'C1', 'P03', 0), '')
assert.deepEqual(run.freight, p.projected)
assert.match(commitPlacement(plan, run, 'C2', 'P03', 0), /occupied/)
assert.equal(run.freight[1].bay, null)
assert.equal(commitPlacement(plan, run, 'C1', 'P05', 1), '')
assert.equal(commitPlacement(plan, run, 'C2', 'P03', 0), '')
assert.equal(run.freight[0].id, 'C1')
assert.equal(run.freight[0].rotation, 1)
assert.equal(run.freight[0].asset, 'P03-A')
assert.equal(run.freight[0].bay, 'P05')
assert.equal(cases[0].location, 'warehouse')
run.sealed = true
assert.match(commitPlacement(plan, run, 'C1', 'S03', 1), /Open/)
// Populate every pad at once for worst-case egress. Leave all permanent
// cargo, sampling both edges of the centre aisle as well as the middle.
nav.furniture = nav.furniture.filter((f) => !plan.warehouse.includes(f.consignment))
for (const id of marks) {
  const q = [0, 1].map((turn) => preview(plan, cases, 'C1', id, turn)).find((p) => !p.error)
  nav.furniture.push({ ...q.candidate, angle: (q.candidate.rotation * Math.PI) / 2 })
}
for (let x = 108; x <= 148; x += 0.1) for (const y of [-1.6, 0, 1.6]) assert.ok(canStand(nav, x, y))
for (const name of ['Freight hatch', 'Scout bay', 'Aft gallery']) {
  const [x, y] = stops[name] || arrivals[name]
  assert.ok(canStand(nav, x, y))
}
console.log(
  'Verified measured express skids, rotation, reservations, rejection, commit, identity and clear aisle including the Lark.',
)
