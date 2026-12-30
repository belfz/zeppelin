import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { equipped } from './boreas-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'
import { inbound, measure, round } from './field-pilot.mjs'
import { outposts } from '../src/passage/drop/outposts.js'

// Factorial panel, fixed before running. A different approach changes
// the gust phase. Neither the weather nor starting position is patched.
// A slow cargo crew takes a detour and reads the plot for longer.
const files = 'artifacts/lounge/parachute/trials'
mkdirSync(files, { recursive: true })
const rows = [],
  traces = {}
const changes = [-7, -3, 0, 2]
const reactions = [0.45, 1.1, 1.85]
const crews = [
  { walk: 37, rest: 2 },
  { walk: 66, rest: 6 },
]
const results = [],
  averages = [],
  bias = []
const mean = (a, key) => round(a.reduce((sum, o) => sum + o[key], 0) / a.length)
const save = (name, data) => writeFileSync(files + '/' + name, JSON.stringify(data, null, 2) + '\n')
for (const key of Object.keys(outposts)) {
  for (const [j, change] of changes.entries()) {
    for (const [k, reaction] of reactions.entries()) {
      const schedule = j * reactions.length + k
      let initial
      for (const grade of [0, 1, 2]) {
        const carrier = equipped(grade)
        const r = inbound({ key, change, reaction, carrier })
        const signature = [
          r.ship,
          r.freight,
          r.skySeed,
          r.fuel,
          r.delivery,
          r.wind,
          r.clock.utcMs,
          r.job.site,
        ]
        if (!grade) initial = structuredClone(signature)
        else assert.deepEqual(signature, initial)
        const saveFile = record(r)
        const { rows: path, ...watch } = measure(restore(saveFile), { grade, watch: 180 })
        traces[key + '-' + schedule + '-' + grade] = path
        for (const crew of crews) {
          for (const reverse of [false, true]) {
            const { metrics, rows: flight } = measure(restore(saveFile), { ...crew, grade, reverse })
            const id = [key, schedule, grade, crew.walk, reverse ? '321' : '123'].join('-')
            rows.push({ id, key, schedule, change, reaction, ...metrics, watch })
            if (key === 'ridge' && !grade) {
              // A separate challenge to the stock results. Bias the
              // telegraph just under the 1.35 m/s parking speed. Let
              // every resulting miss stand, including an early return.
              for (const power of [7, 8, 9, 10, 11]) {
                const { metrics: m } = measure(restore(saveFile), { ...crew, power, reverse })
                bias.push({
                  id,
                  power,
                  grade,
                  walk: crew.walk,
                  schedule,
                  change,
                  reaction,
                  reverse,
                  arrived: m.arrived,
                  delivered: m.delivered,
                  lost: m.lost,
                  net: m.net,
                  inside: m.inside,
                  away: m.away,
                  firstExit: m.firstExit,
                  releases: m.closures.map((c) => c.release ?? '-').join(' / '),
                })
              }
            }
            if (!reverse && crew.walk === 37 && schedule === 7) traces[id] = flight
            assert.equal(
              metrics.fee,
              metrics.closures.reduce(
                (sum, c) => sum + (c.location === 'delivered' ? r.job.lots[c.case - 1].fee : 0),
                0,
              ),
            )
          }
        }
      }
    }
    console.log(key, change, rows.length, 'arrivals')
    save('arrivals.json', rows)
  }
  for (const grade of [0, 1, 2]) {
    const a = rows.filter((r) => r.key === key && r.grade === grade)
    const control = a.filter((r) => r.walk === 37 && !r.reverse).map((r) => r.watch)
    for (const order of ['all', '123', '321', 37, 66]) {
      const group = a.filter((r) => order === 'all' || r.walk === order || r.id.endsWith('-' + order))
      const c = group.flatMap((r) => r.closures)
      results.push({
        key,
        grade,
        order,
        n: group.length,
        parked: group.filter((r) => r.arrived).length,
        full: group.filter((r) => r.delivered === 3).length,
        won: group.filter((r) => r.delivered > 0).length,
        cases: group.reduce((n, r) => n + r.delivered, 0),
        radius: c.filter((d) => d.cause === 'radius').length,
        height: c.filter((d) => ['low', 'high'].includes(d.cause)).length,
        aboard: 3 * group.length - c.filter((d) => d.release).length,
        averageNet: mean(group, 'net'),
        away: mean(group, 'away'),
        maxRise: Math.max(...group.map((r) => r.rise)),
        maxSink: Math.max(...group.map((r) => r.sink)),
      })
    }
    const restored = control.filter((r) => r.recovery > 0)
    averages.push({
      key,
      grade,
      tracks: changes.length * reactions.length,
      meanInside: mean(control, 'inside'),
      meanReady: mean(control, 'eligible'),
      meanPeak: mean(control, 'maxDrift'),
      meanStops: mean(control, 'limit'),
      pending: control.filter((r) => r.pending).length,
      recovered: restored.length ? mean(restored, 'recovery') : null,
    })
  }
  console.table(results.filter((o) => o.key === key && o.order === 'all'))
  console.table(averages.filter((o) => o.key === key))
}
// Sanity checks on fixed inputs, never a claim about human players.
const all = (key, g) => results.find((r) => r.key === key && r.grade === g && r.order === 'all')
for (const r of results) assert.equal(r.cases + r.radius + r.height + r.aboard, 3 * r.n)
assert.equal(all('valley', 0).full, all('valley', 0).n)
assert.ok(all('alpine', 1).full > all('alpine', 0).full)
assert.ok(all('ridge', 0).full < all('ridge', 0).n / 10)
assert.ok(all('ridge', 2).full > all('ridge', 2).n / 2)
assert.ok(all('ridge', 2).full < all('ridge', 2).n)
assert.ok(bias.some((r) => r.delivered === 3))
save('summary.json', { jobs: results, watch: averages })
save('tracks.json', traces)
function csv(name, a) {
  const lines = [Object.keys(a[0]).join(','), ...a.map((r) => Object.values(r).join(','))]
  writeFileSync(files + '/' + name + '.csv', lines.join('\n') + '\n')
}
csv(
  'deliveries',
  rows.map(
    ({
      id,
      key,
      schedule,
      grade,
      reverse,
      walk,
      rest,
      windTick,
      skySeed,
      change,
      reaction,
      fuel,
      arrived,
      initial,
      away,
      inside,
      eligible,
      maxDrift,
      maxRange,
      rise,
      sink,
      limit,
      recovery,
      firstExit,
      delivered,
      lost,
      fee,
      net,
      closures,
    }) => ({
      id,
      key,
      schedule,
      grade,
      order: reverse ? '321' : '123',
      walk,
      rest,
      windTick,
      skySeed,
      change,
      reaction,
      fuel,
      arrived,
      initial,
      away,
      inside,
      eligible,
      maxDrift,
      maxRange,
      rise,
      sink,
      limit,
      recovery,
      firstExit,
      delivered,
      lost,
      fee,
      net,
      ...Object.fromEntries(
        [1, 2, 3].map((i) => {
          const c = closures.find((c) => c.case === i)
          return ['case' + i, c?.cause ?? (c?.location === 'delivered' ? 'paid' : 'aboard')]
        }),
      ),
    }),
  ),
)
csv('manual', bias)
csv(
  'watches',
  rows
    .filter((r) => r.walk === 37 && !r.reverse)
    .map(({ key, schedule, grade, watch }) => ({ key, schedule, grade, ...watch })),
)
