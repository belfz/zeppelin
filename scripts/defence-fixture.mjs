import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { recordTrade } from '../src/passage/equipment-ledger.js'
import { fitEquipment, quote } from '../src/passage/fitting.js'
import { settle } from '../src/passage/settlement.js'
import { larkReason } from '../src/defence/lark.js'
import { advance } from './dispatch-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'
import { depart } from './lark-fixture.mjs'
import { completeAlpine, flyToMast } from './tally-fixture.mjs'

// Use the original scout account and earn the balance with ordinary drop
// receipts. No test switch in the game and no invented cash or ownership.
let account
export function defenceAccount() {
  if (!account) {
    const r = restore(readFileSync('docs/scout/freight/01-workshop.json', 'utf8'))
    for (let i = 0; i < 16; i++) {
      completeAlpine(r)
      assert.equal(settle(flyToMast(r), r.job.id).receipt.net > 0, true)
    }
    account = record(r, 'port')
  }
  return restore(account)
}

// The development yard can issue an archived, paid part that the public
// counter won't sell. The ledger still checks supply dependencies, price,
// exclusivity and funds. Released fittings go through the public counter.
export function install(r, ...ids) {
  for (const id of ids) {
    const offer = quote(r, id)
    if (offer.stocked) assert.equal(fitEquipment(r, id), '')
    else {
      assert.equal(offer.stocked, false)
      assert.ok(offer.revealed && !offer.installed && !offer.blockedBy && !r.job)
      recordTrade(r, id, 'buy', offer.price)
    }
  }
  return r
}

export const frames = ['standard', 'light-frame', 'armoured-frame']
export function trial(frame, defences = ['armour', 'helium']) {
  assert.ok(frames.includes(frame))
  const r = install(defenceAccount(), 'lark', ...defences)
  if (frame !== 'standard') install(r, frame)
  depart(r, 'optics')
  advance(r, 55)
  r.setCompression(1)
  const ready = restore(record(r))
  assert.equal(ready.pirateDue, null)
  assert.equal(larkReason(ready), '')
  return ready
}

if (import.meta.main) {
  const out = 'artifacts/lounge/defence-trials'
  mkdirSync(out, { recursive: true })
  for (const id of frames) writeFileSync(out + '/' + id + '.json', record(trial(id)))
  console.log('Use Load Game → Import JSON to fly the three builds in', out)
}
