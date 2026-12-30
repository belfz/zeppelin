import assert from 'node:assert/strict'
import { outposts } from '../src/passage/drop/outposts.js'
import { quotation, stowageProblem } from '../src/passage/logistics.js'
import { chartPosition } from '../src/passage/chart.js'
import { bearing } from '../src/passage/route.js'
import { advice } from '../src/passage/trim-assist.js'
import { commitPlacement } from '../src/passage/stowage.js'
import { FreightRun } from '../src/passage/freight.js'
import { checks, plan, terrain } from './dispatch-fixture.mjs'
import { consignment, record, restore, tamper } from './drop-fixture.mjs'

const keys = Object.keys(outposts)
assert.deepEqual(
  quotation('valley', 'seeburg').lots.map((l) => l.fee),
  [180, 220, 260],
)
for (const key of keys) {
  for (const from of ['seeburg', 'valdora']) {
    const r = consignment({ from, key, docked: true })
    const { site, manifest, lots, fee } = r.job
    assert.equal(r.fix.destination, site)
    const { hatch, range } = r.station
    assert.equal(r.fix.course, bearing(site.s - hatch.s, site.t - hatch.t))
    assert.equal(r.fix.range, range)
    assert.ok(Math.abs(site.bearing - r.fix.course) < 0.01)
    assert.equal(new Set(manifest).size, 3)
    assert.equal(
      fee,
      lots.reduce((t, l) => t + l.fee, 0),
    )
    assert.equal(fee, quotation(key, from).fee)
    assert.notEqual(site, outposts[key].site)
    assert.equal(r.trim.payload, r.job.mass)
    assert.equal(stowageProblem(r), '')
    const point = chartPosition({ ...site, heading: 3 })
    for (const heading of [0, 90, 120, 302]) {
      const next = chartPosition({ ...site, heading })
      assert.equal(point.x, next.x)
      assert.equal(point.y, next.y)
    }
    for (const [i, f] of r.freight.entries()) {
      assert.equal(f.rig.mass, 40)
      assert.equal(f.mass, lots[i].mass)
      assert.equal(f.height, plan.sources[f.asset].height + f.rig.height)
      assert.ok(f.height < 1.94)
    }
    for (let x = -site.radius - 150; x < site.radius + 150; x += 12)
      for (let y = -site.radius - 150; y < site.radius + 150; y += 12) {
        assert.ok(terrain.elevation(site.s + x, site.t + y) + 120 < site.low)
      }
    assert.ok(terrain.waterline(site.s, site.t) > 80)
    assert.deepEqual(restore(record(r)).job, r.job)
    tamper(r, (s) => s.job.site.seed++)
    tamper(r, (s) => s.job.lots[0].fee++)
    tamper(r, (s) => (s.freight[1].height -= 0.3))
    r.sealed = true
    assert.equal(r.leave(checks), '')
  }
}
const r = new FreightRun({}, terrain)
r.upgrades.trim = {}
r.book('ridge', plan)
for (const id of r.job.manifest) {
  const best = advice(plan, r, id, 0).best
  assert.ok(best?.final.safe)
  assert.equal(commitPlacement(plan, r, id, best.bay, best.rotation), '')
}
assert.equal(stowageProblem(r), '')
console.log(
  'Verified six outpost routes, air waybills, terrain, pack clearance and three-case trim advice.',
)
