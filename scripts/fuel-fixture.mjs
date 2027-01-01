import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fuelCharge } from '../src/passage/accounts.js'
import { releases } from '../src/passage/catalogue.js'
import { recordTrade } from '../src/passage/equipment-ledger.js'
import { commitTrade, quote, specification } from '../src/passage/fitting.js'
import { alongside, fromYard, masts, pin } from '../src/passage/mooring.js'
import { settle } from '../src/passage/settlement.js'
import { advance } from './dispatch-fixture.mjs'
import { restore } from './drop-fixture.mjs'

// Eight paid passages, enough for both grades without a cash injection.
const workshop = readFileSync('docs/scout/freight/01-workshop.json', 'utf8')
export function tradeFitting(r, id, action = 'buy') {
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
  for (let i = 1; i <= grade; i++) tradeFitting(r, 'tank-' + i)
  return r
}

// Short final for the receiving office. The yard must actually capture
// the ship and invoice the previous order before the next one is legal.
export function dock(r) {
  Object.assign(r.ship, alongside(r.to), fromYard(masts[r.to], -pin - 32), {
    airspeed: 3,
    climb: 0,
    turn: 0,
    pitchRate: 0,
  })
  r.setCompression(1)
  assert.equal(r.order('line'), '')
  advance(r, 17)
  assert.equal(r.phase, 'secured')
  const kg = Math.round(r.job.terms.fuel - r.fuel)
  const { receipt } = settle(r, r.job.id)
  assert.equal(receipt.kg, kg)
  assert.equal(receipt.bunker, fuelCharge(kg))
  assert.equal(r.fuel, specification(r.upgrades).capacity)
  return receipt
}
