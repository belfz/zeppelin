import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { releases } from '../src/passage/catalogue.js'
import { recordTrade } from '../src/passage/equipment-ledger.js'
import { commitTrade, quote, specification } from '../src/passage/fitting.js'
import { restore } from './drop-fixture.mjs'

// Eight paid passages, enough for both grades without a cash injection.
const workshop = readFileSync('docs/scout/freight/01-workshop.json', 'utf8')
export function tradeTank(r, id, action) {
  const offer = quote(r, id, action)
  if (releases.propulsion) assert.equal(commitTrade(r, offer).error, '')
  else {
    // Exercise the real receipts before these parts go on sale. The yard
    // services the empty ship before writing its port checkpoint.
    recordTrade(r, id, action, offer.price, offer.refund)
    r.fuel = specification(r.upgrades).capacity
  }
}

export function fuelWorkshop(grade) {
  const r = restore(workshop)
  for (let i = 1; i <= grade; i++) tradeTank(r, 'tank-' + i, 'buy')
  return r
}
