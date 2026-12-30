// Two ordinary, flown crossings for the shoreline tour. Keep the helm
// and both holds engaged and give the player time to orbit at 1×.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { advance, prepared } from './dispatch-fixture.mjs'
import { flyDeparture } from './departure-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'

const dir = 'docs/passage/shores'
mkdirSync(dir, { recursive: true })
for (const from of ['seeburg', 'valdora']) {
  const run = prepared({ from, scenario: 'quiet', utcMs: Date.UTC(1936, 5, 1, 6, 30), skySeed: 1936 })
  flyDeparture(run)
  const range = run.to === 'seeburg' ? 4100 : 7800
  while (run.fix.range > range && run.realSeconds < 1200) advance(run, 0.1)
  run.setCompression(1)
  const save = JSON.parse(record(run))
  save.cabin.camera = 'exterior'
  const raw = JSON.stringify(save) + '\n'
  const check = restore(raw)
  assert.ok(check.fix.range <= range && check.fix.range > range - 61)
  assert.ok(check.helm && check.ship.holdHeading && check.ship.holdAltitude)
  assert.equal(check.rate, 1)
  writeFileSync(dir + '/' + run.to + '.json', raw)
  console.log(run.to, Math.round(check.fix.range), 'm', new Date(check.clock.utcMs).toISOString())
}
