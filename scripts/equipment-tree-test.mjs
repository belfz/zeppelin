import assert from 'node:assert/strict'
import { FreightRun } from '../src/passage/freight.js'
import { categories, catalogue, itemById, receipt, releases, setReceipt, validateCatalogue } from '../src/passage/catalogue.js'
import { recordTrade } from '../src/passage/equipment-ledger.js'
import { commitTrade, fitEquipment, inventory, quotation, quote, sellEquipment, specification } from '../src/passage/fitting.js'
import { terrain } from './dispatch-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'
import { workshopLoad } from './boreas-fixture.mjs'

const tree = (name) => catalogue.filter((part) => part.category === name)
assert.deepEqual(Object.keys(categories).map((name) => tree(name).length), [8, 5, 5, 6, 6])
assert.deepEqual(catalogue.filter((x) => x.standard).map((x) => x.id), ['rifle', 'hydrogen', 'repair-kit'])
const child = (id, requires, exclusive) => ({ ...itemById('governor'), id, requires, exclusive })
assert.throws(() => validateCatalogue([...catalogue, catalogue[0]]), /duplicate/)
assert.throws(() => validateCatalogue([...catalogue, child('new', ['bad'])]), /Unknown/)
assert.throws(() => validateCatalogue([...catalogue, child('a', ['b']), child('b', ['a'])]), /Circular/)
assert.throws(() => validateCatalogue([...catalogue, child('join', ['clutch', 'governor'])]), /Impossible/)
assert.throws(() => validateCatalogue(catalogue, { art: (id) => id !== 'trim', fitting: () => true }), /Missing/)
assert.throws(() => validateCatalogue(catalogue, { art: () => true, fitting: (id) => id !== 'sight' }), /Missing/)
const expanded = [
  ...catalogue, child('extra', ['tank-2', 'engine-2']), child('alt', ['engine-2'], 'tuning'),
  child('higher', ['extra']), child('higher-a', ['higher'], 'new'), child('higher-b', ['higher'], 'new'),
]
validateCatalogue(expanded)
for (const parents of [['engine-1','tank-1'], ['tank-1','engine-1']]) {
  const r = new FreightRun({}, terrain)
  r.balance = 16200
  // Exercise the new desks as their effects become available. Before a
  // release, the same state and archived receipt checks run in isolation.
  const enabled = { ...releases, propulsion: true }
  const state = (id, list = catalogue) => inventory(r.upgrades, list, enabled).get(id)
  function trade(id, action = 'buy') {
    const offer = quotation(r, state(id), action)
    assert.equal(offer.error, '')
    if (releases.propulsion) assert.equal(commitTrade(r, offer).error, '')
    else recordTrade(r, id, action, offer.price, offer.refund)
    assert.equal(r.balance, offer.after)
    return offer
  }
  assert.deepEqual(tree('propulsion').filter((x) => state(x.id).revealed).map((x) => x.id), ['engine-1','tank-1'])
  assert.ok(!state('extra', expanded).revealed)
  trade(parents[0])
  assert.deepEqual(state('engine-2').missing, [parents[1]])
  trade(parents[1])
  assert.ok(state('engine-2').revealed && !state('kestrel').revealed)
  if (parents[0] === 'tank-1') trade('tank-2')
  trade('engine-2')
  assert.equal(r.balance, parents[0] === 'tank-1' ? 0 : 2800)
  assert.ok(state('kestrel').revealed && state('albatross').revealed)
  assert.ok(!state('governor').revealed && !state('clutch').revealed)
  assert.ok(!state('engine-1').active && state('engine-1').installed)
  assert.equal(specification(r.upgrades).speed, 172.4)
  if (parents[0] === 'engine-1') {
    assert.ok(!state('extra', expanded).revealed)
    trade('tank-2')
  }
  assert.ok(state('extra', expanded).revealed && !state('higher', expanded).revealed)
  assert.equal(specification(r.upgrades).capacity, 5300)
  assert.equal(r.balance, 0)
  const blocked = quote(r, 'tank-1', 'sell')
  for (const id of ['engine-2', 'tank-2']) assert.ok(blocked.error.includes(itemById(id).name))
  assert.ok(sellEquipment(r, 'tank-1'))
  trade('tank-2', 'sell')
  assert.match(sellEquipment(r, 'tank-1'), /Engine Mk II/)
  r.balance = 6700
  trade('kestrel')
  assert.equal(state('alt', expanded).blockedBy.id, 'kestrel')
  assert.equal(state('albatross').blockedBy.id, 'kestrel')
  assert.equal(specification(r.upgrades, [...catalogue].reverse()).speed, 192.4)
  trade('clutch')
  assert.equal(r.balance, 0)
  assert.match(sellEquipment(r, 'kestrel'), /Quick clutch/)
  trade('clutch', 'sell')
  trade('kestrel', 'sell')
  assert.equal(r.balance, 4690)
  assert.ok(!state('clutch').revealed && !state('albatross').blockedBy)
  assert.equal(quotation(r, state('albatross'), 'buy').short, 310)
  r.balance += 310
  trade('albatross')
  assert.ok(state('governor').revealed && !state('clutch').revealed)
  assert.equal(specification(r.upgrades).speed, 162.4)
  trade('albatross', 'sell')
  trade('engine-2', 'sell')
  assert.ok(state('engine-1').active && !state('kestrel').revealed)
  trade('tank-1', 'sell')
  assert.ok(!state('engine-2').revealed)
}

const old = workshopLoad()
const first = quote(old, 'sight')
assert.equal(commitTrade(old, first).trade.action, 'buy')
assert.equal(commitTrade(old, first).error.includes('already'), true)
const sale = quote(old, 'sight', 'sell')
assert.equal(sale.refund, 168)
assert.equal(sale.loss, 72)
assert.equal(commitTrade(old, sale).trade.action, 'sell')
assert.ok(commitTrade(old, sale).error)
assert.ok(commitTrade(old, first).error)
assert.equal(fitEquipment(old, 'sight'), '')
assert.ok(commitTrade(old, sale).error)
assert.ok(restore(record(old, 'port')).upgrades.sight)
for (const id of ['repair-kit', 'hydrogen', 'rifle']) assert.ok(sellEquipment(old, id))
assert.ok(!releases.rescue && !releases.photography)
for (const id of ['camera','winch','sling','cradle','lens']) {
  const before = JSON.stringify(old)
  assert.ok(fitEquipment(old, id))
  assert.equal(JSON.stringify(old), before)
}
for (const rescue of [true, false]) for (const photography of [true, false]) {
  const releases = { rescue, photography }
  const parts = structuredClone(old.upgrades)
  const state = (id) => inventory(parts, catalogue, releases).get(id)
  assert.ok(state('camera').revealed && state('winch').revealed)
  assert.ok(!state('lens').revealed && !state('sling').revealed)
  assert.equal(state('winch').stocked, rescue)
  assert.equal(state('camera').stocked, photography)
  setReceipt(parts, 'winch', { price: 1900 })
  setReceipt(parts, 'camera', { price: 1100 })
  assert.ok(state('lens').revealed && state('sling').revealed)
  assert.equal(state('cradle').stocked, rescue)
  assert.equal(state('lens').stocked, photography)
  assert.equal(receipt(parts, 'winch').price, 1900)
  assert.ok(state('winch').active && state('camera').active)
}
console.log('Verified the five trees, joined paths, changing kits, stale presses and independent stock flags.')
