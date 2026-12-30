import assert from 'node:assert/strict'
import { advance } from './dispatch-fixture.mjs'
import { atField, staged } from './drop-fixture.mjs'
import { chartPosition, metresPerPixel } from '../src/passage/chart.js'
import { vector, route, tick } from '../src/passage/route.js'
import {
  forecast,
  bulletin,
  rotation,
  pin,
  tape,
  centre,
  radius,
  edge,
} from '../src/passage/drop/plot.js'
import { riskSeconds, requestRelease } from '../src/passage/drop/release.js'
import { traceOf } from '../src/passage/drop/station.js'

const code = (r) => bulletin(r, forecast(r))[0]
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-8, x + ' ≠ ' + y)
for (const from of ['seeburg', 'valdora']) {
  const r = atField({ from, key: 'ridge', ds: 13 })
  const site = r.job.site
  const chart = chartPosition(site)
  const seen = new Set()
  for (let i = 0; i < 240; i++) {
    const info = forecast(r)
    const { hatch, wind, ground, direction, altitude } = info.fix
    const here = pin(hatch, site),
      map = chartPosition({ ...hatch, heading: r.ship.heading })
    seen.add(code(r))
    near(rotation(r.ship.heading), map.angle)
    near(info.estimate.s, hatch.s + riskSeconds * ground.s)
    near(info.estimate.t, hatch.t + riskSeconds * ground.t)
    const air = vector(direction, -Math.hypot(wind.s, wind.t))
    near(air.s, wind.s)
    near(air.t, wind.t)
    if (!here.off) {
      near(((here.x - centre) * site.radius) / radius, (map.x - chart.x) * metresPerPixel)
      near(((here.y - centre) * site.radius) / radius, (map.y - chart.y) * metresPerPixel)
    } else {
      near(Math.max(Math.abs(here.x - centre), Math.abs(here.y - centre)), edge)
    }
    assert.ok(tape(site, site.high) < tape(site, altitude))
    assert.ok(tape(site, site.low) > tape(site, altitude))
    advance(r, 0.125)
  }
  for (const key of ['settling', 'ready', 'caution', 'outside']) assert.ok(seen.has(key))
  assert.equal(traceOf(r).length, 96)
  assert.ok(pin(r.station.hatch, site).off)
  // Re-enter at walking speed, without resetting the map or switching jobs.
  r.ship.order = site.wind + 3
  for (let i = 0; i < 380 && r.station.error; i++) advance(r, 0.1)
  assert.ok(!pin(r.station.hatch, site).off)
  assert.equal(r.station.error, null)
}

for (const [limit, sign] of [
  ['low', -1],
  ['high', 1],
]) {
  const r = atField()
  const a = r.ship
  a.altitude = r.job.site[limit] - sign * 2
  a.climb = sign
  assert.equal(bulletin(r, forecast(r))[0], 'caution')
  assert.equal(forecast(r).caution.limit, limit)
  a.altitude += sign * 2.3
  assert.match(bulletin(r, forecast(r))[2], limit === 'low' ? /Too low/ : /Too high/)
}
for (const ds of [-30, 0]) {
  const r = atField({ key: 'ridge', ds })
  const item = staged(r)
  advance(r, 3.2)
  assert.equal(requestRelease(r), '')
  advance(r, tick)
  near(forecast(r).seconds, riskSeconds)
  assert.equal(code(r), 'active')
  advance(r, 4)
  near(forecast(r).seconds, riskSeconds - 4)
  if (ds) assert.equal(code(r), 'lost')
  advance(r, riskSeconds - 4)
  assert.equal(code(r), ds ? 'lost' : 'won')
  assert.match(bulletin(r, forecast(r))[2], new RegExp('Case ' + item.id.slice(-1)))
}
assert.equal(rotation(route.course), 0)
console.log(
  'Matched S04 to the bridge projection and compared crosswind, track, off-map recovery, both altitude limits, warning and release ticks.',
)
