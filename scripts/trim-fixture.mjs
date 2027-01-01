import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { catalogue, releases } from '../src/passage/catalogue.js'
import { recordTrade } from '../src/passage/equipment-ledger.js'
import { commitTrade, inventory, quotation } from '../src/passage/fitting.js'
import { atField, restore } from './drop-fixture.mjs'
import { advance } from './dispatch-fixture.mjs'

// Start with an earned workshop balance and the same weather clock on
// every run. No voyage, price override or unvalidated receipt is needed.
const workshop = readFileSync('docs/scout/freight/01-workshop.json', 'utf8')
export const yard = () => restore(workshop)
export const gaugeParts = ['trim', 'gauge']
export const boreasParts = ['boreas-1', 'boreas-2']
export const assisted = [...gaugeParts, ...boreasParts, 'auto-trim']

export function buy(r, id) {
  const state = inventory(r.upgrades, catalogue, { ...releases, controls: true }).get(id)
  const offer = quotation(r, state, 'buy')
  assert.equal(offer.error, '')
  if (!releases.controls && state.item.release === 'controls')
    recordTrade(r, id, 'buy', offer.price)
  else assert.equal(commitTrade(r, offer).error, '')
  assert.equal(r.balance, offer.after)
}

export function fieldRun(key, parts, { lock = false, ...options } = {}) {
  const carrier = yard()
  for (const id of parts) buy(carrier, id)
  const r = atField({ carrier, key, phase: 19, ...options })
  advance(r, 3.2)
  assert.ok(r.station.parked)
  if (lock) assert.equal(r.order('boreas'), '')
  return r
}
