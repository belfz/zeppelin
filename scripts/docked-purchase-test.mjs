import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { agreement } from '../src/passage/accounts.js'
import { originalAirway } from '../src/passage/airway.js'
import { commitTrade, fitEquipment, quote, sellEquipment } from '../src/passage/fitting.js'
import { FreightRun } from '../src/passage/freight.js'
import { ports } from '../src/passage/route.js'
import { recover, settle } from '../src/passage/settlement.js'
import { commitPlacement } from '../src/passage/stowage.js'
import { workshopLoad } from './boreas-fixture.mjs'
import { advance, checks, plan, terrain, unloadDue } from './dispatch-fixture.mjs'
import { flyDeparture } from './departure-fixture.mjs'
import { record, restore, tamper } from './drop-fixture.mjs'
import { deliverDrums } from './express-pilot.mjs'
import { marketAccount } from './market-career-fixture.mjs'
import { flyToMast } from './tally-fixture.mjs'

// A signed order must not mask the actual reason a part can't be fitted.
{
  const r = new FreightRun({ from: 'seeburg' }, terrain)
  r.balance = 1073
  assert.equal(r.book('optics', plan), '')
  const before = JSON.stringify(r)
  assert.equal(quote(r, 'armour').short, 727)
  assert.equal(quote(r, 'boreas-2').requires, 'Mk I')
  assert.ok(fitEquipment(r, 'armour'))
  assert.equal(JSON.stringify(r), before)
}

// Buy after signing, then complete a direct order from the saved checkpoint.
{
  const r = workshopLoad()
  assert.equal(r.book('optics', plan), '')
  const { fee, id, manifest } = r.job
  advance(r, 30)
  const offer = quote(r, 'trim')
  assert.equal(commitTrade(r, offer).error, '')
  assert.ok(commitTrade(r, offer).error)
  assert.equal(r.balance, 1200)
  assert.equal(r.job.fee, fee)
  const ship = restore(record(r, 'port'))
  assert.equal(commitPlacement(plan, ship, manifest[0], 'P03', 0), '')
  ship.helm = ship.sealed = true
  assert.equal(ship.leave(checks), '')
  assert.ok(fitEquipment(ship, 'gauge'))
  flyDeparture(ship)
  unloadDue(flyToMast(ship))
  const { receipt, error } = settle(ship, id)
  assert.ok(receipt?.complete, error)
  assert.equal(receipt.fee, fee)
  assert.equal(receipt.opening, 1200)
  assert.equal(restore(record(ship, 'port')).balance, 1200 + receipt.net)
}

// The same journey with and without two purchases partway through loading.
// The party's fare and the completed drop must never be recalculated.
{
  const pickup = readFileSync('docs/express/saves/express/pickup.json', 'utf8')
  function load(r) {
    assert.equal(commitPlacement(plan, r, r.job.manifest[1], 'S05', 0), '')
    return r
  }
  const r = restore(pickup)
  const calls = structuredClone(r.job.calls)
  const freight = structuredClone(r.freight)
  advance(r, 24)
  assert.equal(fitEquipment(r, 'trim'), '')
  assert.deepEqual(r.freight, freight)
  assert.deepEqual(r.job.calls, calls)
  const loaded = load(restore(record(r, 'port')))
  assert.equal(fitEquipment(loaded, 'gauge'), '')
  assert.equal(loaded.balance, 804)
  assert.ok(sellEquipment(loaded, 'gauge'))
  assert.deepEqual(
    loaded.freight.map((f) => f.bay),
    ['P03', 'S05'],
  )
  assert.deepEqual(loaded.job.calls, calls)
  tamper(loaded, (s) => (s.trades[0].after = null))
  tamper(loaded, (s) => (s.trades[0].port = 'seeburg'))
  tamper(loaded, (s) => (s.trades[0].utc = calls[0].utc - 1))
  tamper(loaded, (s) => (s.job.terms.opening += 730))

  const abandoned = restore(record(loaded))
  assert.ok(recover(abandoned))
  assert.equal(abandoned.receipts[0].equipment, 730)
  assert.equal(restore(record(abandoned, 'port')).balance, 804)
  assert.deepEqual(abandoned.upgrades, loaded.upgrades)

  const baseline = deliverDrums(load(restore(pickup))).run
  const { run } = deliverDrums(loaded)
  const bill = run.receipts[0]
  assert.equal(baseline.balance, 2175)
  assert.equal(bill.net, baseline.receipts[0].net)
  assert.equal(bill.equipment, 730)
  assert.equal(run.balance, baseline.balance - bill.equipment)
  assert.equal(settle(run, bill.id).receipt, bill)
  assert.equal(restore(record(run, 'port')).balance, 1445)
  tamper(run, (s) => (s.receipts[0].equipment = 0))
  assert.equal(sellEquipment(run, 'gauge'), '')
  assert.equal(restore(record(run)).balance, 1445 + 315)
}

// A pre-Bergtor order keeps its original survey even if new equipment
// changes the planned fuel consumption while it is still at the mast.
{
  const r = marketAccount(30000, 'falkenau')
  assert.equal(r.book('alpine', plan), '')
  const { site } = r.job
  site.distance = originalAirway(ports[r.from], site).length
  r.job.terms = agreement(r.job, r, originalAirway)
  const ship = restore(record(r))
  for (const id of ['trim', 'engine-1', 'tank-1', 'engine-2', 'albatross', 'governor']) {
    advance(ship, 10)
    assert.equal(fitEquipment(ship, id), '')
    const saved = restore(record(ship, 'port'))
    assert.equal(saved.job.site.distance, site.distance)
    assert.equal(saved.job.terms.expected.kg, id === 'governor' ? 575 : 653)
    assert.ok(saved.fuel <= 4500)
  }
  assert.equal(ship.fuel, 4500)
}
console.log(
  'Docked upgrades, direct and onward delivery, recovery, original charts and purchase history checked.',
)
