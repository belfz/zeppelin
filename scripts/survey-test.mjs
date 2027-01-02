import assert from 'node:assert/strict'
import { Sortie } from '../src/sortie.js'
import { larkReason } from '../src/defence/lark.js'
import { quote } from '../src/passage/fitting.js'
import { boardKeys, quotation, stowageProblem } from '../src/passage/logistics.js'
import { commitPlacement } from '../src/passage/stowage.js'
import { fieldWork } from '../src/passage/drop/crane.js'
import { payDrops, validAirbill } from '../src/passage/drop/tally.js'
import { remaining } from '../src/passage/drop/release.js'
import { recover, settle } from '../src/passage/settlement.js'
import { cannotSave } from '../src/passage/snapshot.js'
import { hasLark } from '../src/passage/survey/contract.js'
import { beginDeployment, recall, hoistPose, launchProblem } from '../src/passage/survey/deployment.js'
import { advance, checks, nav, plan } from './dispatch-fixture.mjs'
import { dock, fuelWorkshop, tradeFitting } from './fuel-fixture.mjs'
import { record, restore, tamper } from './drop-fixture.mjs'
import { atLake, surveyYard } from './survey-fixture.mjs'

const reload = (run) => restore(record(run))
const brief = (r) => {
  const before = record(r)
  assert.ok(boardKeys(r.port).includes('survey'))
  const q = quotation('survey', r.port)
  assert.equal(q.site.name, 'Lago Verde')
  assert.equal(q.mass, 1350)
  assert.equal(before, record(r))
  return q
}
for (const owner of [false, true]) {
  const r = surveyYard(owner)
  const upgrades = structuredClone(r.upgrades)
  const previous = r.receipts.length
  const q = brief(r)
  assert.equal(hasLark(r), owner)
  assert.equal(r.book('survey', plan), '')
  assert.ok(r.book('optics', plan))
  assert.equal(r.freight.length, 1)
  assert.equal(r.freight[0].bay, 'Scout bay')
  assert.ok(commitPlacement(plan, r, r.freight[0].id, 'P03', 0))
  assert.equal(stowageProblem(r), '')
  assert.equal(hasLark(r), false)
  assert.equal(r.trim.payload, q.mass)
  assert.ok(r.trim.safe)
  assert.equal(reload(r).trim.mass, r.trim.mass)
  assert.equal(remaining(r).length, 1)
  tamper(r, (s) => s.freight[0].x--)
  tamper(r, (s) => s.delivery.hatch[0]++)
  tamper(r, (s) => s.freight.push(s.freight[0]))
  assert.ok(recover(r))
  assert.ok(!r.job && !r.freight.length && r.receipts.length === previous)
  assert.equal(hasLark(reload(r)), owner)
  assert.deepEqual(r.upgrades, upgrades)
  // The cradle goes back to the institute even when returning early to a third port.
  const early = atLake({ run: r })
  assert.ok(early.selectPort('falkenau'))
  assert.ok(beginDeployment(early))
  early.toggleTarget()
  assert.equal(early.dropTarget, early.job.site)
  assert.ok(early.selectPort('falkenau'))
  const back = dock(early)
  assert.equal(back.cases[0].state, 'returned')
  assert.equal(back.fee, 0)
  assert.equal(hasLark(reload(early)), owner)
}

// A Lark bought during loading waits ashore, then comes aboard at the next mast.
const purchase = fuelWorkshop(0)
assert.equal(purchase.book('survey', plan), '')
tradeFitting(purchase, 'lark')
assert.ok(purchase.upgrades.lark && !hasLark(purchase))
const maiden = atLake({ run: reload(purchase) })
assert.equal(maiden.launchLark(new Sortie(nav)), false)
assert.equal(beginDeployment(maiden), '')
advance(maiden, 14)
assert.ok(!hasLark(maiden))
dock(maiden)
assert.ok(hasLark(reload(maiden)))

// Sales stay locked until the contract is closed.
const yard = surveyYard(true)
assert.equal(quote(yard, 'lark', 'sell').error, '')
assert.equal(yard.book('survey', plan), '')
assert.ok(quote(yard, 'lark', 'sell').error)
const parked = atLake({ run: yard })
assert.ok(larkReason(parked))
parked.helm = false
assert.ok(!fieldWork(parked))
assert.equal(launchProblem(parked), '')
assert.equal(beginDeployment(parked), '')
advance(parked, 3.5)
assert.equal(hoistPose(parked).open, 1)
assert.ok(hoistPose(parked).lift > 0)
assert.ok(cannotSave(parked))
assert.ok(!recover(parked))
assert.ok(!parked.selectPort('valdora'))
assert.ok(recall(parked))
advance(parked, 4)
assert.equal(parked.deployment, null)
assert.ok(reload(parked).freight[0].bay)
assert.equal(beginDeployment(parked), '')
advance(parked, 6.1)
assert.equal(parked.freight[0].location, 'falling')
assert.equal(parked.trim.payload, 0)
assert.equal(parked.delivery.paidAt, undefined)
assert.ok(!recall(parked))
assert.ok(!payDrops(parked))
advance(parked, 6)
assert.equal(parked.freight[0].location, 'delivered')
assert.equal(reload(parked).balance, parked.job.terms.opening + parked.job.fee)

// A small change in release position, the same residual speed and a
// full six-second lower. Both releases are legal, only one splashes inside.
for (const offset of [-40, -40.5]) {
  const hit = offset === -40
  const r = atLake({ run: surveyYard(true), offset })
  const { id, fee, terms } = r.job
  const credit = hit ? fee : 0
  assert.equal(beginDeployment(r), '')
  advance(r, 7.6)
  assert.equal(r.freight[0].location, hit ? 'delivered' : 'lost')
  assert.equal(r.balance, terms.opening + credit)
  assert.equal(r.delivery.direct, true)
  assert.equal(r.dropTarget, null)
  assert.equal(r.trim.payload, 0)
  assert.ok(validAirbill(r))
  assert.ok(!payDrops(r))
  advance(r, 5)
  assert.equal(remaining(r).length, 0)
  assert.ok(beginDeployment(r))
  assert.ok(!hasLark(r))
  tamper(r, (s) => (s.freight[0].drop.hit = !hit))
  tamper(r, (s) => s.freight[0].drop.s++)
  tamper(r, (s) => s.freight[0].drop.velocity.s++)
  tamper(r, (s) => delete s.delivery.paidAt)
  tamper(r, (s) => s.balance++)
  const rescued = reload(r)
  assert.ok(recover(rescued))
  assert.equal(rescued.receipts.at(-1).fee, credit)
  assert.equal(hasLark(reload(rescued)), true)
  const returning = reload(r)
  assert.ok(returning.selectPort('valdora'))
  returning.toggleTarget()
  assert.equal(returning.dropTarget, null)
  const divert = reload(returning)
  assert.equal(divert.to, 'valdora')
  assert.ok(!hasLark(divert))
  const receipt = dock(divert)
  assert.equal(receipt.fee, credit)
  assert.equal(receipt.complete, hit)
  assert.equal(receipt.balance, terms.opening + credit - receipt.bunker)
  assert.equal(receipt.cases[0].state, hit ? 'delivered' : 'lost')
  assert.equal(settle(divert, id).receipt, receipt)
  const next = reload(divert)
  assert.ok(hasLark(next))
  assert.deepEqual(next.upgrades, r.upgrades)
  assert.equal(next.port, 'valdora')
  assert.equal(next.freight.length, 0)
  assert.equal(next.book('optics', plan, 'seeburg'), '')
  assert.equal(commitPlacement(plan, next, next.freight[0].id, 'P03', 0), '')
  next.helm = next.sealed = true
  assert.equal(next.leave(checks), '')
  advance(next, 11)
  Object.assign(next.ship, { altitude: 2050, airspeed: 22, order: 22 })
  assert.equal(larkReason(next), '')
  assert.ok(next.launchLark(new Sortie(nav)))
  advance(next, 12)
  assert.ok(next.sortie.active)
}

const refused = atLake({ offset: -41.5 })
assert.equal(beginDeployment(refused), '')
const lift = refused.deployment
advance(refused, 12.1)
assert.ok(lift.reason)
assert.equal(refused.deployment, null)
assert.equal(refused.freight[0].bay, 'Scout bay')
assert.equal(reload(refused).delivery.paidAt, undefined)
console.log(
  'Verified survey bay swaps, recalls, gusts, two real splash outcomes, payment, diversion, recovery and saves.',
)
