// node scripts/alpine-stats.mjs survey contours [deck lark ground]
// node scripts/alpine-stats.mjs altitude strata --focus close-deck close-lark
// Assemble the frozen measurements. Never combine percentiles as if they were
// frame samples. Keep each range and show the slowest range in the summary.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { sample } from './scenery-paths.mjs'

const [, , from, to, ...selected] = process.argv
const focus = selected[0] === '--focus'
if (focus) selected.shift()
const prefix = focus ? 'close-' : ''
const rigs = selected.length ? selected : ['deck', 'lark', 'ground']
const scales = { native: 'Full', auto: 'Automatic', economy: 'Economy' }
const root = 'artifacts/lounge/scenery/'
const docs = 'docs/passage/scenery/alps/'
const read = (file) => JSON.parse(readFileSync(file, 'utf8'))
const peak = (rows, get) => Math.max(...rows.map(get))
const mid = (rows, get) => rows.map(get).sort((a, b) => a - b)[Math.floor(rows.length / 2)]
const series = (values) => values.join(' / ')
const mib = (bytes) => +(bytes / 1048576).toFixed(2)
const url = (sha) =>
  '[`' + sha.slice(0, 7) + '`](https://github.com/belfz/zeppelin/commit/' + sha + ')'
function data(tag) {
  const box = root + tag + '/'
  const entry = read(box + 'entry/first.json')
  const commit = readFileSync(box + 'commit.txt', 'utf8').trim()
  assert.equal(entry.commit, commit)
  const info = {
    commit,
    portableBytes: statSync(box + 'Aurelia.html').size,
    entry,
    samples: {},
    locations: {},
  }
  for (const name of ['regional', 'masts', 'lenses/seeburg', 'detail/optics']) {
    if (existsSync(box + name + '.json')) info[name] = read(box + name + '.json')
  }
  for (const mode in scales) {
    const sets = (info.samples[mode] = {})
    for (const group of rigs) {
      const row = read(box + 'time/' + mode + '-2-' + group + '.json')
      assert.equal(row.commit, commit)
      assert.equal(row.mode, mode)
      assert.equal(row.version, entry.version)
      assert.equal(row.density, 2)
      assert.deepEqual(row.viewport, { width: 1440, height: 900 })
      assert.equal(row.laps.length, 2)
      for (const lap of row.laps) {
        for (const part of lap.ranges) {
          const start = sample(part.id, 0)
          info.locations[part.id] = {
            utc: new Date(start.utcMs).toISOString(),
            s: start.ship.s,
            t: start.ship.t,
            asl: start.ship.altitude,
            plane: start.plane,
          }
          assert.equal(
            Object.values(part.buffer).reduce((a, b) => a + b, 0),
            part.frames,
          )
          if (mode === 'native') assert.deepEqual(part.buffer, { '2880x1800': part.frames })
          assert.ok(part.memory && row.settled)
        }
      }
      sets[group] = row
    }
  }
  return info
}
function summarize(sets, i) {
  const streams = Object.values(sets)
  const shots = streams.flatMap((set) => set.laps[i].ranges)
  const sizes = {}
  let count = 0,
    slow = 0
  for (const row of shots) {
    count += row.frames
    slow += row.over50
    for (const [size, n] of Object.entries(row.buffer)) sizes[size] = (sizes[size] ?? 0) + n
  }
  return {
    count,
    slow,
    sizes,
    ids: shots.map((q) => q.id),
    ms: [0, 1, 2, 3].map((p) => peak(shots, (q) => q.ms[p])),
    submit: [0, 1, 2].map((p) => peak(shots, (q) => q.submit[p])),
    calls: peak(shots, (q) => q.calls[0]),
    triangles: peak(shots, (q) => q.triangles[0]),
  }
}
function footprint(sets) {
  const streams = Object.values(sets)
  const snapshots = streams.flatMap((set) => [
    set.start,
    ...set.laps.flatMap((l) => l.ranges.map((q) => q.memory)),
  ])
  return ['heapMiB', 'buffersMiB', 'meshMiB', 'rgbaMipMiB', 'geometries', 'textures'].map((key) =>
    [peak(snapshots, (r) => r[key]), peak(streams, (r) => r.settled[key])].join(' / '),
  )
}
const base = data(from),
  candidate = data(to)
assert.equal(base.entry.version, candidate.entry.version)
const target = docs + to + '/'
mkdirSync(target, { recursive: true })
const lines = [
  focus ? '# Close passes' : '# Matched rendering samples',
  '',
  'Before ' +
    url(base.commit) +
    ' and after ' +
    url(candidate.commit) +
    '. Chromium ' +
    base.entry.version +
    ', ' +
    base.entry.runs[0].gpu +
    `. See the [protocol and camera paths](../README.md) and [all measurements](${prefix}measurements.json).`,
  '',
  'Scenes in running order — ' + Object.keys(candidate.locations).join(', ') + '.',
  '',
  'Each row takes the largest per-scene value for each percentile. Draws and triangles are the largest scene medians. Intervals above 50 ms and displayed frames are counts across scenes. Timings are in milliseconds. Full must stay at 2880 × 1800 on every frame.',
  '',
  'Quality | Visit | Build | Median / p95 / p99 / max | Over 50 ms | Frames | Calls | Triangles | Submission median / p95 / p99',
  '---|---|---|---|---:|---:|---:|---:|---',
]
const sizes = [],
  memory = []
const builds = [
  ['Before', base],
  ['After', candidate],
]
for (const [mode, quality] of Object.entries(scales)) {
  for (const lap of [0, 1]) {
    let before
    for (const [label, build] of builds) {
      const q = summarize(build.samples[mode], lap)
      if (before) {
        assert.deepEqual(q.ids, before.ids)
        assert.equal(q.count, before.count)
      }
      before = q
      const pose = [quality, lap ? 'Repeat' : 'First', label]
      lines.push(
        [...pose, series(q.ms), q.slow, q.count, q.calls, q.triangles, series(q.submit)].join(
          ' | ',
        ),
      )
      const pixels = Object.entries(q.sizes).map(
        ([size, n]) => size.replace('x', ' × ') + ' (' + n + ')',
      )
      sizes.push([...pose, pixels.join(', ')].join(' | '))
    }
  }
  for (const [label, build] of builds)
    memory.push([quality, label, ...footprint(build.samples[mode])].join(' | '))
}
lines.push(
  '',
  '## Entry',
  '',
  'Medians of fresh documents in a separate process, in milliseconds. Yard is the interval from the freight click through the first submitted voyage frame. The final column measures the single-file build.',
  '',
  'Build | Runs | First interior | Select flight | Yard | Stairs | Key to movement | Portable MiB',
  '---|---:|---:|---:|---:|---:|---:|---:',
)
for (const [label, build] of builds) {
  const r = build.entry.runs
  lines.push(
    [
      label,
      r.length,
      ...['firstView', 'entry', 'freight', 'apron', 'key'].map(
        (k) => +mid(r, (x) => x[k]).toFixed(1),
      ),
      mib(build.portableBytes),
    ].join(' | '),
  )
}
lines.push(
  '',
  '## Working set',
  '',
  'Peak sample / settled sample after garbage collection, taking the highest reading across the replay pages. Measurements are taken between scenes. The first four columns use MiB. The mesh and image estimates can overlap browser memory. Driver allocations, transient peaks within a scene and physical GPU memory are outside these counters.',
  '',
  'Quality | Build | JS heap | Backing storage | Mesh arrays | RGBA with mips | Geometries | Textures',
  '---|---|---|---|---|---|---|---',
  ...memory,
  '',
  '## Actual drawing buffers',
  '',
  'Quality | Visit | Build | Pixels (displayed frames)',
  '---|---|---|---',
  ...sizes,
  '',
)
writeFileSync(target + prefix + 'measurements.json', JSON.stringify({ base, candidate }) + '\n')
writeFileSync(target + prefix + 'performance.md', lines.join('\n'))
console.log(lines.slice(8, 20).join('\n'))
