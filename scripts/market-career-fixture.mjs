import assert from 'node:assert/strict'
import { consume } from '../src/passage/accounts.js'
import { equip } from '../src/passage/airship.js'
import { pointAlong, voyagePath } from '../src/passage/airway.js'
import { slowAhead } from '../src/passage/approach.js'
import { castTime, FreightRun } from '../src/passage/freight.js'
import { record as timePassage } from '../src/passage/journey.js'
import { alongside, fromYard, masts, pin } from '../src/passage/mooring.js'
import { otherPort, route } from '../src/passage/route.js'
import { settle } from '../src/passage/settlement.js'
import { commitPlacement } from '../src/passage/stowage.js'
import { advance, checks, plan, terrain, unloadDue } from './dispatch-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'

// A short accounting fixture. Load and cast off normally, meter a steady
// cruise over the chart distance, then put the bow in reach of the winch.
// The yard checks the manifest, bills fuel and credits every delivery.
function bearings(run, to) {
  assert.equal(run.book('machinery', plan, to), '')
  const { id, manifest } = run.job
  for (const [i, lot] of manifest.entries())
    assert.equal(commitPlacement(plan, run, lot, i ? 'S05' : 'P03', 0), '')
  run.helm = run.sealed = true
  assert.equal(run.leave(checks), '')
  advance(run, castTime)
  assert.equal(run.phase, 'cruise')

  const path = voyagePath(run)
  run.ship = equip({ ...run.ship, ...pointAlong(path, path.length / 2) })
  run.rate = run.effectiveRate()
  run.advance(path.length / route.cruise / run.rate, (_, voyage) => {
    timePassage(run)
    consume(run, voyage)
    run.distance += route.cruise * voyage
  })

  run.ship = equip({ ...alongside(to), ...fromYard(masts[to], -pin - 39) }, slowAhead)
  run.rate = run.effectiveRate()
  assert.equal(run.order('line'), '')
  advance(run, 17)
  unloadDue(run)
  const { receipt, error } = settle(run, id)
  assert.ok(receipt?.complete && receipt.net > 0, error)
}

// Cache only validated checkpoint data. Each caller gets a separate ship.
const checkpoints = new Map()
export function marketAccount(minimum = 30000, destination = 'seeburg') {
  assert.ok(Number.isSafeInteger(minimum) && minimum >= 0)
  assert.ok(Object.hasOwn(masts, destination))
  const key = destination + '-' + minimum
  if (checkpoints.has(key)) return restore(checkpoints.get(key))
  // An evening departure brings the default accounts home in daylight.
  const run = new FreightRun(
    { from: destination, skySeed: 1647, utcMs: Date.UTC(1936, 5, 1, 20) },
    terrain,
  )
  while (run.balance < minimum) {
    bearings(run, otherPort(destination))
    bearings(run, destination)
  }
  const port = record(run, 'port')
  const ready = restore(port)
  checkpoints.set(key, port)
  return ready
}
