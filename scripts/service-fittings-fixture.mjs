import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { advance } from './dispatch-fixture.mjs'
import { consignment, restore } from './drop-fixture.mjs'
import { flyDeparture } from './departure-fixture.mjs'
import { itemById, releases } from '../src/passage/catalogue.js'
import { recordTrade } from '../src/passage/equipment-ledger.js'
import { fitEquipment } from '../src/passage/fitting.js'

const saved = readFileSync('docs/scout/freight/01-workshop.json', 'utf8')
export const branch = ['spares', 'meter', 'bench']

// A real workshop checkpoint with eight paid orders. Exercise the
// historical account even in a build where new sales are still disabled.
export function workshop(ids = branch) {
  const r = restore(saved)
  for (const id of ids) {
    if (releases.maintenance) assert.equal(fitEquipment(r, id), '')
    else recordTrade(r, id, 'buy', itemById(id).price)
  }
  return r
}

export function drill(ids, scenario = 'quiet', key = 'machinery') {
  const r = consignment({ key, scenario, carrier: workshop(ids) })
  flyDeparture(r)
  if (scenario === 'fuse') {
    advance(r, 170)
    assert.equal(r.gyropilot.state, 'blown')
  }
  return r
}
