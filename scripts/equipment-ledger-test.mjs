import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { catalogue, itemById } from '../src/passage/catalogue.js'
import { equipmentLedger, recordTrade, validateTariff } from '../src/passage/equipment-ledger.js'
import { fitEquipment, quote, sellEquipment } from '../src/passage/fitting.js'
import { archive, storageKey } from '../src/passage/storage.js'
import { nav, plan, terrain } from './dispatch-fixture.mjs'
import { record, restore, tamper } from './drop-fixture.mjs'

validateTariff()
for (const change of [{ price: 6500 }, { requires: ['armour'] }, { exclusive: 'airframe' }]) {
  const edited = catalogue.map((p) => (p.id === 'lark' ? { ...p, ...change } : p))
  assert.throws(() => validateTariff(edited), /catalogue version/)
}

// Exercise the import and Continue paths with actual v1 and v2 exports.
const files = new Map()
const vault = archive({ nav, plan, terrain }, () => ({
  getItem: (key) => files.get(key) ?? null,
  setItem: (key, value) => files.set(key, value),
}))
const read = (file) => readFileSync('docs/' + file + '.json', 'utf8')
for (const folder of ['passage/bookmarks', 'parachute/bookmarks', 'parachute/sight', 'scout/freight']) {
  for (const file of readdirSync('docs/' + folder).filter((name) => name.endsWith('.json'))) {
    const raw = read(folder + '/' + file.slice(0, -5))
    const { state } = JSON.parse(raw)
    const { trip, cabin, slot } = vault.open(raw)
    assert.deepEqual(trip.upgrades, state.upgrades)
    assert.deepEqual(trip.receipts, state.receipts)
    assert.deepEqual(trip.job?.terms, state.job?.terms)
    assert.equal(trip.balance, state.balance)
    assert.ok(trip.trades.every((t) => t.version === 1 && t.action === 'buy' && !t.refund))
    assert.equal(vault.keep(trip, cabin, slot), 'local')
    const resumed = vault.entries().choices.find((entry) => entry.slot === slot).trip
    assert.deepEqual(resumed.trades, trip.trades)
    assert.deepEqual(resumed.upgrades, trip.upgrades)
    assert.equal(resumed.balance, state.balance)
  }
}
const ridge = restore(read('parachute/sight/ridge'))
assert.deepEqual(ridge.trades.map((t) => t.id), ['sight', 'boreas-1', 'boreas-2'])
assert.equal(new Set(ridge.trades.map((t) => t.utc)).size, 1)

// The paid scout's receipt is from the exact tick of the workshop file.
// Put it back in its berth to test resale without finishing another flight.
const yard = JSON.parse(read('scout/freight/01-workshop'))
const scout = JSON.parse(read('scout/freight/02-free-flight')).state.upgrades.lark
yard.state.upgrades.lark = scout
yard.state.balance = scout.balance
for (const price of [4300, 6500]) {
  const altered = structuredClone(yard)
  const paid = altered.state.upgrades.lark
  paid.price = price
  altered.state.balance = paid.balance = paid.opening - price
  assert.throws(() => vault.open(JSON.stringify(altered)), /Invalid/)
}
const previous = JSON.stringify(yard)
const part = itemById('lark')
const original = part.price
let run
try {
  part.price = 6500
  run = restore(previous)
  assert.equal(quote(run, 'lark', 'sell').refund, 2940)
  assert.equal(sellEquipment(run, 'lark'), '')
  assert.equal(run.balance, 3064)
  assert.equal(restore(record(run, 'port')).balance, 3064)
} finally {
  part.price = original
}

// A single UTC value and invoice cover the legacy purchase, its sale,
// and the complete buy/sell/rebuy sequence. The second buy owns the sight.
assert.equal(fitEquipment(run, 'sight'), '')
assert.equal(sellEquipment(run, 'sight'), '')
assert.equal(fitEquipment(run, 'sight'), '')
assert.deepEqual(run.trades.map((t) => t.sequence), [1, 2, 3, 4, 5])
assert.deepEqual(run.trades.map((t) => t.version), [1, 2, 2, 2, 2])
assert.equal(new Set(run.trades.map((t) => t.utc)).size, 1)
assert.equal(run.upgrades.sight.opening, 2992)
assert.equal(run.balance, 2752)
for (const slot of ['port', 'voyage']) {
  const saved = record(run, slot)
  assert.equal(record(restore(saved), slot), saved)
}
for (const change of [
  (s) => delete s.trades,
  (s) => s.trades.reverse(),
  (s) => s.trades.splice(1, 1),
  (s) => (s.trades[1].version = 1),
  (s) => (s.trades[4].version = 1),
  (s) => (s.trades[4].version = 999),
  (s) => (s.trades[3].sequence = 2),
  (s) => (s.trades[1].price = 6500),
  (s) => (s.trades[1].refund = 4550),
  (s) => (s.trades[2].port = 'valdora'),
  (s) => (s.trades[2].after = s.receipts[0].id),
  (s) => s.trades[2].opening++,
  (s) => s.trades[3].utc++,
  (s) => (s.trades[2].extra = true),
  (s) => (s.upgrades.sight.opening = s.trades[2].opening),
  (s) => (s.receipts[0].labour += 12),
]) tamper(run, change)

const portKey = storageKey('port')
files.set(portKey, previous)
const bad = restore(record(run, 'port'))
bad.trades[1].refund++
assert.throws(() => vault.keep(bad, yard.cabin, 'port'), /Invalid/)
assert.equal(files.get(portKey), previous)
assert.equal(vault.entries().choices.find((e) => e.slot === 'port').trip.balance, 124)
assert.equal(run.book('optics', plan), '')
const active = restore(record(run))
assert.deepEqual(active.job.terms, run.job.terms)
assert.deepEqual(active.trades, run.trades)
assert.throws(() => recordTrade(active, 'sight', 'sell', 240, 168), /Invalid equipment/)
assert.equal(record(active), record(run))

// Isolate historical branch rules from today's release switches. Give
// the auditor internally balanced entries so bad arithmetic cannot mask
// an impossible order, a second refund or an unissued part.
const invoice = { ...yard.state.receipts.at(-1), balance: 60000 }
function audit(ids) {
  let opening = invoice.balance
  const trades = ids.map((key, index) => {
    const selling = key.startsWith('-')
    const id = selling ? key.slice(1) : key
    const price = itemById(id).price
    const refund = selling ? Math.round(price * 0.7) : 0
    const balance = opening + (selling ? refund : -price)
    const trade = {
      id, version: 2, sequence: index + 1, action: selling ? 'sell' : 'buy',
      after: invoice.id, port: invoice.destination, utc: invoice.utc, opening, price, refund, balance,
    }
    opening = balance
    return trade
  })
  const ledger = equipmentLedger(trades, invoice.utc)
  assert.equal(ledger.after(invoice).balance, opening)
  assert.ok(ledger.complete())
  return ledger.upgrades
}
const engine = ['engine-1', 'tank-1', 'engine-2']
for (const ids of [
  ['rifle'], ['camera'], ['sight', 'winch'], ['trim', 'trim'], ['boreas-2'],
  ['sight', '-sight', '-sight'], ['engine-1', 'engine-2'], ['tank-1', 'engine-2'],
  [...engine, '-tank-1'], [...engine, 'kestrel', 'albatross'],
  [...engine, 'kestrel', 'clutch', '-kestrel'], ['lark', 'light-frame', 'armoured-frame'],
]) assert.throws(() => audit(ids), /Invalid equipment/)
const switched = audit([...engine, 'kestrel', 'clutch', '-clutch', '-kestrel', 'albatross'])
assert.ok(switched.albatross && !switched.kestrel && !switched.clutch)
const bench = restore(read('scout/freight/01-workshop'))
recordTrade(bench, 'trim', 'buy', 280)
recordTrade(bench, 'gauge', 'buy', 450)
assert.deepEqual(restore(record(bench)).upgrades, bench.upgrades)
assert.throws(() => recordTrade(bench, 'trim', 'sell', 280, 196), /Invalid equipment/)
assert.equal(bench.trades.length, 2)
console.log('Verified legacy equipment, paid prices, ordered trades, branch rules and port recovery.')
