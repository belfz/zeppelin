import assert from 'node:assert/strict'
import { advice, canFit, fit, equipment } from '../src/passage/trim-assist.js'
import { commitPlacement } from '../src/passage/stowage.js'
import { FreightRun } from '../src/passage/freight.js'
import { prepared, elevation, plan } from './dispatch-fixture.mjs'
import { balance } from '../src/passage/trim.js'
import { stowageProblem } from '../src/passage/logistics.js'

const bare = new FreightRun({}, elevation)
assert.match(fit(bare), /Earn/)
assert.equal(bare.balance, 0)
assert.match(canFit(prepared()), /mast/)
bare.balance = 500
bare.book('optics', plan)
assert.equal(advice(plan, bare, bare.freight[0].id, 0), null)
assert.equal(fit(bare), '')
assert.ok(advice(plan, bare, bare.freight[0].id, 0)?.best)

const make = (job = 'machinery', from = 'seeburg') => {
  const r = new FreightRun({ from }, elevation)
  r.balance = equipment.trim
  assert.equal(fit(r), '')
  assert.match(fit(r), /already/)
  assert.equal(r.balance, 0)
  assert.equal(r.upgrades.trim.price, equipment.trim)
  assert.equal(r.book(job, plan), '')
  return r
}
let proposals = 0
for (const from of ['seeburg', 'valdora']) {
  for (const job of ['optics', 'machinery']) {
    for (const rotation of [0, 1])
      for (const fuel of [balance.fuel, 3200, 0]) {
        const r = make(job, from)
        r.fuel = fuel
        for (const id of r.job.manifest) {
          const initial = JSON.stringify(r)
          const tip = advice(plan, r, id, rotation)
          assert.deepEqual(tip, advice(plan, r, id, rotation))
          assert.ok(tip.best)
          assert.equal(JSON.stringify(r), initial)
          assert.ok(Object.values(tip.valid).some((v) => v.rank === tip.best.rank))
          for (const v of Object.values(tip.valid)) {
            const test = make(job, from)
            test.fuel = fuel
            assert.equal(commitPlacement(plan, test, id, v.bay, v.rotation), '')
            assert.deepEqual(test.trim, v.after)
            if (v.pair) {
              const second = test.job.manifest.find((k) => k !== id)
              const option = advice(plan, test, second, rotation)
              assert.ok(option.best)
              assert.ok(!option.valid[v.bay])
              assert.equal(commitPlacement(plan, test, second, v.pair.bay, v.pair.rotation), '')
            }
            assert.deepEqual(test.trim, v.final)
            assert.equal(stowageProblem(test), '')
            proposals++
          }
        }
      }
  }
}

const r = make(),
  [id, next] = r.job.manifest
const first = advice(plan, r, id, 0)
assert.equal(first.best.bay, 'P03')
assert.equal(first.best.rotation, 0)
assert.equal(first.best.after.safe, false)
assert.equal(first.best.final.safe, true)
assert.equal(advice(plan, r, id, 1).best.bay, 'P05')
const unrelated = first.valid['S06']
assert.equal(commitPlacement(plan, r, id, unrelated.bay, unrelated.rotation), '')
assert.equal(commitPlacement(plan, r, next, 'S05', 0), '')
assert.match(stowageProblem(r), /heavy/)
const restore = advice(plan, r, next, 0).best
assert.equal(commitPlacement(plan, r, next, restore.bay, restore.rotation), '')
assert.ok(r.trim.safe)
assert.equal(restore.bay, 'P02')
const changed = { ...r.freight[0], bay: null, location: 'warehouse' }
r.freight[0] = changed
assert.ok(advice(plan, r, next, 0).best.pair)
r.ballast = [{ mass: 800, x: 125.5, y: 0 }]
assert.match(advice(plan, r, id, 0).reason, /Overweight/)
r.ballast = []
const blocked = { ...plan, fixed: [{ bounds: [100, 150, -12, 12] }] }
assert.match(advice(blocked, r, id, 0).reason, /clear bed/)
const pilot = { x: plan.stations.S06.x, y: plan.stations.S06.y }
assert.ok(!advice(plan, r, id, 0, pilot).valid.S06)
console.log(
  proposals,
  'trim proposals checked against the real contacts, both orientations, fuel and paired loads.',
)
