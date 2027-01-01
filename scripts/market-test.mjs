import assert from 'node:assert/strict'
import { FreightRun } from '../src/passage/freight.js'
import { catalogue } from '../src/passage/catalogue.js'
import { atMarket, fitEquipment, inventory, quote } from '../src/passage/fitting.js'
import { fitted } from '../src/passage/drop/boreas.js'
import { ports } from '../src/passage/route.js'
import { terrain, plan, prepared } from './dispatch-fixture.mjs'
import { workshopLoad } from './boreas-fixture.mjs'
import { larkAccount } from './lark-fixture.mjs'
import { record, restore, tamper } from './drop-fixture.mjs'

function stock(run, marketIds, fittedIds) {
  const parts = inventory(run.upgrades)
  assert.deepEqual(ids.filter((id) => !parts.get(id).installed), marketIds)
  assert.deepEqual(ids.filter((id) => parts.get(id).active), fittedIds)
}
const ids = ['trim', 'boreas-1', 'boreas-2', 'sight', 'lark']
assert.equal(new Set(catalogue.map((item) => item.id)).size, 30)
assert.equal(atMarket(null), false)
const inFlight = prepared()
assert.equal(atMarket(inFlight), false)
assert.match(fitEquipment(inFlight, 'trim'), /mast/)

for (const from of Object.keys(ports)) {
  const r = new FreightRun({ from }, terrain)
  assert.ok(atMarket(r))
  stock(r, ids, [])
  r.balance = 230
  const before = JSON.stringify(r)
  assert.equal(quote(r, 'trim').short, 50)
  assert.equal(quote(r, 'sight').short, 10)
  assert.equal(quote(r, 'boreas-2').requires, 'Mk I')
  for (const id of [...ids, 'missing', 'constructor', { price: 0 }]) assert.ok(fitEquipment(r, id))
  assert.equal(JSON.stringify(r), before)
  r.balance = 280
  assert.equal(quote(r, 'trim').after, 0)
  assert.equal(fitEquipment(r, 'trim'), '')
  assert.ok(quote(r, 'trim').installed)
  stock(r, ['boreas-1', 'boreas-2', 'sight', 'lark'], ['trim'])
  assert.ok(fitEquipment(r, 'trim'))
  assert.equal(r.balance, 0)
  assert.equal(r.upgrades.trim.port, from)

  const optics = new FreightRun({ from }, terrain)
  optics.balance = 240
  assert.equal(quote(optics, 'sight').after, 0)
  assert.equal(fitEquipment(optics, 'sight'), '')
  assert.ok(fitEquipment(optics, 'sight'))
  assert.equal(optics.upgrades.sight.port, from)
  assert.equal(optics.balance, 0)
  assert.equal(fitted(optics), undefined)
  stock(optics, ['trim', 'boreas-1', 'boreas-2', 'lark'], ['sight'])

  const hangar = new FreightRun({ from }, terrain)
  hangar.balance = 4199
  assert.equal(quote(hangar, 'lark').short, 1)
  assert.ok(fitEquipment(hangar, 'lark'))
  hangar.balance++
  assert.equal(fitEquipment(hangar, 'lark'), '')
  assert.ok(fitEquipment(hangar, 'lark'))
  assert.equal(hangar.upgrades.lark.port, from)
  stock(hangar, ['trim', 'boreas-1', 'boreas-2', 'sight'], ['lark'])
  assert.equal(hangar.balance, 0)

  const busy = new FreightRun({ from }, terrain)
  busy.balance = 2000
  assert.equal(quote(busy, 'boreas-1').after, 1700)
  assert.equal(busy.book('optics', plan), '')
  assert.ok(atMarket(busy))
  stock(busy, ids, [])
  assert.equal(quote(busy, 'boreas-2').requires, 'Mk I')
  assert.equal(fitEquipment(busy, 'boreas-1'), '')
  assert.equal(busy.balance, 1700)
  assert.equal(busy.job.terms.opening, 1700)
  assert.equal(quote(busy, 'lark').short, 2500)
}

// Real accounts, including an installation between the two grades. Each
// port file must stand alone even when all three payments share a clock tick.
let yard = workshopLoad()
for (const [id, after] of [
  ['boreas-1', 1180],
  ['trim', 900],
  ['boreas-2', 0],
]) {
  const before = record(yard, 'port')
  assert.equal(quote(yard, id).after, after)
  assert.equal(yard.balance, JSON.parse(before).state.balance)
  assert.equal(fitEquipment(yard, id), '')
  assert.ok(fitEquipment(yard, id))
  assert.equal(yard.balance, after)
  yard = restore(record(yard, 'port'))
  assert.ok(quote(yard, id).active)
}
assert.equal(quote(yard, 'boreas-1').active, false)
assert.equal(quote(yard, 'boreas-1').installed, true)
stock(yard, ['sight', 'lark'], ['trim', 'boreas-2'])
assert.equal(quote(yard, 'boreas-2').upgradedFrom, 'Mk I')
assert.equal(fitted(yard).name, 'Mk II')
assert.equal(yard.upgrades.boreas.length, 2)
// The last two legs incur a replacement and a yard repair. A valid
// checkpoint pays for the scout from the remaining cash exactly once.
const captain = larkAccount()
assert.equal(captain.receipts.length, 8)
assert.deepEqual(captain.receipts.slice(-2).map((r) => r.parts + r.labour), [18, 30])
assert.equal(captain.upgrades.lark, undefined)
assert.equal(captain.balance, 4324)
assert.equal(fitEquipment(captain, 'lark'), '')
const bought = restore(record(captain, 'port'))
assert.equal(bought.balance, 124)
assert.equal(bought.upgrades.lark.price, 4200)
assert.ok(fitEquipment(bought, 'lark'))
tamper(bought, (r) => { r.upgrades.lark = true })
tamper(bought, (r) => { r.upgrades.lark.after = r.receipts[0].id })
tamper(bought, (r) => { r.upgrades.lark.price-- })
tamper(bought, (r) => { r.upgrades.sight = r.upgrades.lark })
tamper(bought, (r) => { delete r.upgrades.lark })
console.log('Airship Equipment Market quotes, docked fittings and port checkpoints verified.')
