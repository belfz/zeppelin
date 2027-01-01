// Rebuild the January 2027 playtest kit with --write. No console grants,
// shelf overrides or save edits. The workshop uses accelerated invoice
// fixtures. The in-flight files start immediately before the work of interest.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { breakCrate, acknowledgeCrash } from '../src/passage/breakage.js'
import { fitEquipment, sellEquipment } from '../src/passage/fitting.js'
import { record, restore } from './drop-fixture.mjs'
import { marketAccount } from './market-career-fixture.mjs'
import { assisted, fieldRun } from './trim-fixture.mjs'
import { branch, drill } from './service-fittings-fixture.mjs'

const base = 'docs/market/trials'
const publish = process.argv.includes('--write')
if (publish) mkdirSync(base, { recursive: true })
function checkpoint(id, run, slot = 'voyage') {
  run.setCompression(1)
  const raw = record(run, slot)
  const file = base + '/' + id + '.json'
  if (publish) writeFileSync(file, raw)
  const saved = readFileSync(file, 'utf8')
  assert.ok(raw === saved, 'Check the voyage or price change before regenerating ' + file)
  const copy = restore(saved)
  assert.equal(copy.balance, run.balance)
  assert.deepEqual(copy.trades, run.trades)
  assert.deepEqual(copy.job?.terms, run.job?.terms)
  assert.deepEqual(copy.upgrades, run.upgrades)
  console.log(file, copy.receipts.length, 'invoices,', copy.trades.length, 'trades,', copy.balance, 'ℳ')
}

const captain = marketAccount(55500)
assert.equal(captain.balance, 55648)
checkpoint('yard', captain, 'port')
const install = id => assert.equal(fitEquipment(captain, id), '', id)
for (const id of ['tank-1', 'tank-2', 'engine-1', 'engine-2', 'albatross', 'governor']) install(id)
for (const id of ['governor', 'albatross']) assert.equal(sellEquipment(captain, id), '')
for (const id of ['kestrel', 'clutch', 'armour', 'lark', ...assisted, 'sight', 'helium', ...branch]) install(id)
assert.equal(captain.balance, 55648 - 48120 - 2010)
checkpoint('flagship', captain, 'port')

checkpoint('ridge', fieldRun('ridge', [...assisted, 'sight'], { lock: true }))
const split = drill(branch)
assert.ok(breakCrate(split))
assert.ok(acknowledgeCrash(split))
checkpoint('press', split)
checkpoint('meter', drill(branch, 'fuse'))
