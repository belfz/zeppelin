import assert from 'node:assert/strict'
import { terrain } from './dispatch-fixture.mjs'
import { hamlet } from '../src/passage/hamlets.js'
import { parishes, randomStream } from '../src/passage/parishes.js'
import { settlementSites } from '../src/passage/woodlots.js'

// The same survey is used for distant and nearby villages. Register
// every road before checking the church sites, including neighbours.
const survey = terrain.survey ?? terrain
const sites = settlementSites()
const villages = parishes(survey, sites).flatMap((region) => region.plans)
const styles = new Set()
for (const { style, big, roads, houses, squares } of villages) {
  styles.add(style)
  const [[s, t]] = squares
  const connected = new Set([[s, t].join()])
  // A road may be drawn before the lane that connects it to the green.
  const links = roads.map(([x, y, a, b, width]) => {
    assert.ok(width > 0 && Math.hypot(x - a, y - b) > 0)
    return [[x, y].join(), [a, b].join()]
  })
  let count
  do {
    count = connected.size
    for (const [a, b] of links) {
      if (connected.has(a)) connected.add(b)
      if (connected.has(b)) connected.add(a)
    }
  } while (connected.size > count)
  assert.ok(links.every(([a, b]) => connected.has(a) && connected.has(b)))
  if (big) {
    assert.equal(houses[0][0], 1)
    assert.equal(houses[1][0], 5)
    for (const [, x, y, w, , d, a] of houses.slice(0, 2)) {
      assert.ok(sites.available(x, y, w, d, a), 'street crosses the village church')
    }
  }
  for (const [, x, y, , , , , , garden] of houses) {
    if (!garden) continue
    const [u, v, w, d, a] = garden
    assert.ok(w > 0 && d > 0 && (u - x) * Math.sin(a) + (v - y) * Math.cos(a) > d / 2)
  }
}
assert.deepEqual(styles, new Set(['valley', 'fork', 'terraces']))

// Turn an artificial slope independently of the supplied street yaw.
// The climbing lanes link longer streets with very little rise.
const elevation = (s, t) => 100 + 0.29 * s - 0.21 * t
const hillside = () => hamlet(0, 0, true, 0, { elevation }, randomStream(1379))
const plan = hillside()
assert.deepEqual(hillside(), plan)
assert.equal(plan.style, 'terraces')
let length = 0,
  level = 0
for (const [x, y, a, b] of plan.roads) {
  const run = Math.hypot(x - a, y - b)
  length += run
  if (Math.abs(elevation(x, y) - elevation(a, b)) < run * 0.08) level += run
}
assert.ok(level > length * 0.6)
console.log('Verified connected streets, church sites, gardens and repeatable contour roads.')
