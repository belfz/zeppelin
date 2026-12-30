import { mkdirSync, writeFileSync } from 'node:fs'
import { terrain, advance } from './dispatch-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'
import { outbound, ahead, atCase, rack, atFace, spill, pair } from './breakage-fixture.mjs'
import { useCase } from '../src/passage/breakage.js'
import { flyToMast } from './tally-fixture.mjs'
import { inbound, release } from './field-pilot.mjs'
import { FreightRun } from '../src/passage/freight.js'

const root = 'artifacts/lounge/repair/'
mkdirSync(root, { recursive: true })
function bookmark(label, r, pose) {
  if (pose) r.helm = false
  const p = JSON.parse(record(r))
  if (pose) {
    const { x, y, yaw, pitch } = pose
    p.cabin.mode = 'interior'
    p.cabin.walk = { x, y, yaw, pitch, level: null, onBridge: false }
  }
  const data = JSON.stringify(p) + '\n'
  restore(data)
  writeFileSync(root + label + '.json', data)
}
const helm = ahead(outbound(), 5)
bookmark('helm', helm)
bookmark('manual', outbound({ skySeed: 1 }))
bookmark('fuse', pair())
bookmark('walking', helm, { x: 112.4, y: -0.74, yaw: 1.55, pitch: -0.025 })
const r = spill(outbound())
bookmark('bearing', r, atCase(r))
useCase(r, atCase(r), rack)
useCase(r, atFace(rack), rack)
advance(r, 2.1, { repair: atCase(r), onDeck: true })
bookmark('tools', r, atCase(r))
const turned = spill(outbound({ skySeed: 99, key: 'optics', pads: ['P02'], crash: false }))
bookmark('optics', turned, atCase(turned))
flyToMast(turned, 84)
bookmark('short', turned)
flyToMast(turned)
bookmark('yard', turned, atCase(turned))
const field = inbound({
  carrier: new FreightRun({ skySeed: 40 }, terrain),
  scenario: 'calm',
  onCruise: spill,
})
release(field, 0)
release(field, 1)
bookmark('two-down', field, atCase(field))
for (const [i, key] of ['alpine', 'ridge', 'valley'].entries()) {
  const a = spill(outbound({ key, skySeed: [2, 8, 34][i] }))
  bookmark(key, a, atCase(a))
}
