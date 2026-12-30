import assert from 'node:assert/strict'
import { FreightRun } from '../src/passage/freight.js'
import { catalogue } from '../src/passage/catalogue.js'
import { atOutfitter, fitEquipment, quote } from '../src/passage/fitting.js'
import { fitted } from '../src/passage/drop/boreas.js'
import { ports } from '../src/passage/route.js'
import { terrain, plan, prepared } from './dispatch-fixture.mjs'
import { workshopLoad } from './boreas-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'

const ids = catalogue.map(({ id }) => id)
assert.equal(new Set(ids).size, ids.length)
assert.equal(atOutfitter(null), false)
const inFlight = prepared()
assert.equal(atOutfitter(inFlight), false)
assert.match(fitEquipment(inFlight, 'trim'), /mast/)

for (const from of Object.keys(ports)) {
  const r = new FreightRun({ from }, terrain)
  assert.ok(atOutfitter(r))
  r.balance = 230
  const before = JSON.stringify(r)
  assert.equal(quote(r, 'trim').short, 50)
  assert.equal(quote(r, 'boreas-2').requires, 'Mk I')
  for (const id of [...ids, 'missing', 'constructor', { price: 0 }]) assert.ok(fitEquipment(r, id))
  assert.equal(JSON.stringify(r), before)
  r.balance = 280
  assert.equal(quote(r, 'trim').after, 0)
  assert.equal(fitEquipment(r, 'trim'), '')
  assert.ok(quote(r, 'trim').installed)
  assert.ok(fitEquipment(r, 'trim'))
  assert.equal(r.balance, 0)
  assert.equal(r.upgrades.trim.port, from)

  const busy = new FreightRun({ from }, terrain)
  busy.balance = 2000
  assert.equal(quote(busy, 'boreas-1').after, 1700)
  assert.equal(busy.book('optics', plan), '')
  assert.ok(atOutfitter(busy))
  for (const id of ids) assert.match(fitEquipment(busy, id), /active order/)
  assert.equal(busy.balance, 2000)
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
assert.equal(fitted(yard).name, 'Mk II')
assert.equal(yard.upgrades.boreas.length, 2)
console.log('Outfitter quotes, order locks, fittings and port checkpoints verified.')
