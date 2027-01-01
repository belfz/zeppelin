import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { driveFor } from '../src/passage/drive.js'
import { itemById } from '../src/passage/catalogue.js'
import { refundFor, resaleRate } from '../src/passage/equipment-ledger.js'
import { fitEquipment, inventory, quote, sellEquipment } from '../src/passage/fitting.js'
import { record, restore } from './drop-fixture.mjs'

const read = id => restore(readFileSync('docs/market/trials/' + id + '.json', 'utf8'))
let r = read('yard')
const opening = r.balance
const exchange = (...ids) => {
  for (const id of ids) {
    const sale = id.startsWith('-')
    const p = sale ? id.slice(1) : id
    const { error, after } = quote(r, p, sale ? 'sell' : 'buy')
    assert.equal(error, '', id)
    assert.equal(sale ? sellEquipment(r, p) : fitEquipment(r, p), '')
    assert.equal(r.balance, after)
  }
  const spec = driveFor(r)
  const raw = record(r, 'port')
  r = restore(raw)
  assert.deepEqual(driveFor(r), spec)
  assert.equal(record(r, 'port'), raw)
  return spec
}
function blocked(...ids) {
  const before = record(r, 'port')
  for (const id of ids)
    assert.ok(id.startsWith('-') ? sellEquipment(r, id.slice(1)) : fitEquipment(r, id))
  assert.equal(record(r, 'port'), before)
}

// Reverse the specialisation twice. Every intermediate save must replay,
// including after a sale on the same UTC tick.
assert.equal(resaleRate, 70)
assert.equal(exchange('tank-1', 'engine-1', 'engine-2').speed, 172.4)
assert.equal(opening - r.balance, 13400)
exchange('tank-2')
assert.equal(opening - r.balance, 16200)
assert.deepEqual(quote(r, 'tank-1', 'sell').dependants.map(x => x.id).sort(), ['engine-2', 'tank-2'])
assert.equal(exchange('kestrel', 'clutch').speed, 192.4)
blocked('-tank-1', '-kestrel', 'albatross', 'governor')
const start = r.balance
assert.equal(exchange('-clutch', '-kestrel').accelerationTime, 1)
assert.equal(r.balance - start, 4690)
assert.ok(!quote(r, 'clutch').revealed)
assert.ok(!quote(r, 'governor').revealed)
assert.equal(exchange('albatross', 'governor').cruiseBurn, 0.88)
assert.equal(driveFor(r).speed, 162.4)
assert.equal(start - r.balance, 2010)
blocked('-albatross', 'kestrel', 'clutch')
exchange('-governor', '-albatross', 'kestrel', 'clutch')
assert.equal(start - r.balance, 4020)
assert.equal(exchange('-clutch', '-kestrel', '-tank-2').capacity, 4500)
blocked('-tank-1')
exchange('-engine-2', '-tank-1', '-engine-1')
assert.deepEqual(r.upgrades, { trim: null })
assert.equal(r.fuel, 4100)
assert.equal(opening - r.balance, 3 * 2010 + 4860)

// The gas and armour are independent. Changing either one repeatedly
// keeps exactly one multiplier and can never yield a positive balance.
const before = r.balance
for (let i = 1; i <= 3; i++) {
  assert.equal(exchange('helium', 'armour').hull, 140)
  assert.equal(driveFor(r).bridgeDamage, 0.55)
  blocked('helium', 'armour', '-hydrogen', '-rifle')
  assert.equal(exchange('-helium').hull, 100)
  assert.equal(exchange('-armour').bridgeDamage, 1)
  assert.equal(before - r.balance, 4140 * i)
}

// A fully equipped ship with signed sale history still admits a clean
// downgrade to stock. Sell in reverse purchase order, skipping old sales.
r = read('flagship')
assert.equal(r.trades.length, 22)
const initial = r.balance
const parts = [...inventory(r.upgrades).values()].filter(s => s.paid)
assert.equal(parts.length, 18)
const ids = parts.map(s => s.item.id)
const spent = parts.reduce((total, s) => total + s.paid.price, 0)
assert.equal(spent, 48120)
blocked('-boreas-2', '-gauge', '-trim', '-spares', '-meter', 'light-frame', 'armoured-frame', 'camera', 'winch')
const sales = r.trades.filter(t => t.action === 'buy' && ids.includes(t.id)).reverse()
const empty = exchange(...sales.map(t => '-' + t.id))
assert.deepEqual(empty, driveFor(read('yard')))
assert.equal(r.balance, initial + 33684)
assert.equal(opening - r.balance, 2010 + 14436)

// Only 70% is live. Compare other rates on the paid amounts without ever
// changing the rules used to sign or replay the above transactions.
function losses(rate) {
  const loss = price => price - refundFor(price, rate)
  const bundle = (...ids) => ids.reduce((s, id) => s + loss(itemById(id).price), 0)
  return [
    bundle('kestrel', 'clutch'), bundle('lark'), bundle('helium'),
    bundle('spares', 'meter', 'bench'), parts.reduce((n, s) => n + loss(s.paid.price), 0),
  ]
}
assert.deepEqual(losses(70), [2010, 1260, 3600, 975, 14436])
for (const rate of [50, 60, 70, 80, 90]) {
  const row = losses(rate)
  assert.ok(row.every(n => n > 0))
  if (import.meta.main) console.log('|', [rate + '%', ...row].join(' | '), '|')
}
console.log('Replayed both propulsion paths, gas and armour cycles and a full return to stock.')
