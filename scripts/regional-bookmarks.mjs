// Capture a continuous pair of flown heavy arrivals for replay using the
// normal importer. No synthetic poses or writable viewer interface.
import { mkdirSync, writeFileSync } from 'node:fs'
import { flyRoute } from './regional-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'
import { chartEdge } from '../src/passage/airway.js'
import assert from 'node:assert/strict'
const dir = 'artifacts/lounge/region/'
mkdirSync(dir, { recursive: true })
const saved = new Set()
function keep(name, r, view = 'exterior') {
  if (saved.has(name)) return
  saved.add(name)
  const packet = JSON.parse(record(r, r.port ? 'port' : 'voyage'))
  if (view === 'exterior' && !r.port) packet.cabin.camera = 'exterior'
  const raw = JSON.stringify(packet)
  const copy = restore(raw)
  assert.ok(chartEdge(copy.ship) > 0)
  assert.equal(copy.job?.destination, r.job?.destination)
  writeFileSync(dir + name + '.json', raw + '\n')
}
for (const [hour, prefix] of [
  [11, ''],
  [20, 'night-'],
]) {
  flyRoute('seeburg', 'falkenau', {
    utcMs: Date.UTC(1936, 5, 1, hour),
    visit(label, r) {
      const f = r.approach
      if (label === 'Birchau') keep(prefix + 'inland', r)
      if (label === 'brake') keep(prefix + 'foothills', r)
      if (label === 'saddle' && f.along < 10400) keep(prefix + 'beacons', r)
      if (label === 'saddle' && f.along < 8850) keep(prefix + 'ridge', r)
      if (label === 'down' && f.along < 7000) keep(prefix + 'descent', r)
      if (label === 'correct' && f.along < 2200) keep(prefix + 'basin', r)
      if (label === 'correct' && f.along < 1200) keep(prefix + 'approach', r, 'helm')
      if (label === 'correct' && f.along < 640) keep(prefix + 'short', r)
      if (label === 'slow') keep(prefix + 'final', r, 'helm')
      if (label === 'line') keep(prefix + 'capture', r, 'helm')
      if (label === 'berthed') keep(prefix + 'office', r)
    },
  })
}
assert.equal(saved.size, 22)
console.log('Verified and exported', saved.size, 'flight checkpoints.')
