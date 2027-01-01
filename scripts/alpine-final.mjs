// Summarise the complete Alpine replay from the committed, unrounded
// scene records. For each percentile take the worst scene. Never mix
// percentiles into a made-up percentile for a longer run.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'

const directory = 'docs/passage/scenery/alps/'
const builds = []
const median = (values) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)]
for (const [number, tag] of [
  [266, 'contours'],
  [268, 'altitude'],
  [269, 'strata'],
  [270, 'timber'],
  [271, 'corridors'],
  [272, 'banks'],
]) {
  const { base, candidate } = JSON.parse(
    readFileSync(directory + tag + '/measurements.json', 'utf8'),
  )
  if (!builds.length) builds.push(['Before', base])
  assert.equal(base.commit, builds[0][1].commit)
  assert.equal(candidate.entry.version, base.entry.version)
  assert.equal(candidate.entry.runs[0].gpu, base.entry.runs[0].gpu)
  assert.deepEqual(candidate.locations, base.locations)
  assert.deepEqual(candidate.locations, builds[0][1].locations)
  builds.push(['[#' + number + '](../' + tag + '/performance.md)', candidate])
}

const table = [
  '# Cumulative performance',
  '',
  'Each row covers the same sixteen short paths. Both laps contribute. Each entry in a time column takes the highest per-scene percentile, in ms. Calls and triangles are the largest scene medians. The [protocol](../README.md) lists the machine, flight conditions and camera scripts. Follow a row to compare the first visit and return, or [compare the two ends of the series](performance.md).',
  '',
  '[#267](../folds/README.md) added a height source and tests. The shipped game remained byte-identical to #266 until #268.',
  '',
  '## Startup and Full resolution resources',
  '',
  'First is the median first interior in fresh documents. Yard is the median time from selecting freight to submission of the first voyage frame. Heap and backing columns show the largest sample between scenes and largest settled sample after garbage collection. All sizes are MiB. Mesh and texture estimates can overlap these numbers and exclude driver memory.',
  '',
  'Build | Game commit | First | Yard | Heap | Backing | Mesh | RGBA with mips | Portable',
  '---|---|---:|---:|---:|---:|---:|---:|---:',
]
for (const [label, { entry, samples, commit, portableBytes }] of builds) {
  const pages = Object.values(samples.native)
  const memory = pages.flatMap((p) => [
    p.start,
    ...p.laps.flatMap((l) => l.ranges.map((r) => r.memory)),
  ])
  const peak = (k) => Math.max(...memory.map((m) => m[k]))
  const settled = (k) => Math.max(...pages.map((p) => p.settled[k]))
  const start = (k) => median(entry.runs.map((r) => r[k])).toFixed(1)
  const url =
    '[`' + commit.slice(0, 7) + '`](https://github.com/belfz/zeppelin/commit/' + commit + ')'
  table.push(
    [
      label,
      url,
      start('firstView'),
      start('freight'),
      ...['heapMiB', 'buffersMiB'].map((k) => peak(k) + ' / ' + settled(k)),
      peak('meshMiB'),
      peak('rgbaMipMiB'),
      (portableBytes / 1048576).toFixed(2),
    ].join(' | '),
  )
}

for (const [mode, title] of [
  ['native', 'Full'],
  ['auto', 'Automatic'],
  ['economy', 'Economy'],
]) {
  table.push(
    '',
    '## ' + title,
    '',
    'Build | Intervals | Median / p95 / p99 / max | Over 50 ms | Submission median / p95 / p99 | Calls | Triangles | Buffer pixels and counts',
    '---|---:|---:|---:|---:|---:|---:|---',
  )
  for (const [label, { samples }] of builds) {
    const paths = Object.values(samples[mode]).flatMap((p) => p.laps.flatMap((l) => l.ranges))
    const count = (k) => paths.reduce((sum, p) => sum + p[k], 0)
    const peak = (key, i) => Math.max(...paths.map((p) => p[key][i]))
    const times = (key, n) => Array.from({ length: n }, (_, i) => peak(key, i)).join(' / ')
    const sizes = {}
    for (const p of paths)
      for (const [size, n] of Object.entries(p.buffer)) sizes[size] = (sizes[size] ?? 0) + n
    assert.equal(paths.length, 32)
    assert.equal(count('frames'), 6240)
    assert.equal(
      Object.values(sizes).reduce((a, b) => a + b, 0),
      6240,
    )
    if (mode === 'native') assert.deepEqual(sizes, { '2880x1800': 6240 })
    const buffers = Object.entries(sizes)
      .map(([s, n]) => s.replace('x', ' × ') + ' (' + n + ')')
      .join(', ')
    table.push(
      [
        label,
        count('frames'),
        times('ms', 4),
        count('over50'),
        times('submit', 3),
        peak('calls', 0),
        peak('triangles', 0),
        buffers,
      ].join(' | '),
    )
  }
}
table.push(
  '',
  '## Each path at Full resolution',
  '',
  'Read each pair from the pre-series build to the final one. Each cell takes the higher of the first visit and return. Display and submission times are in milliseconds. Program counts include the first visit in a fresh document. A zero in the return column means the same pass needed no new programs.',
  '',
  'Path | Display p99 | Submission median | Submission p99 | Median calls | Median triangles | New programs on first visit | On return',
  '---|---:|---:|---:|---:|---:|---:|---:',
)
const both = [builds[0][1].samples.native, builds.at(-1)[1].samples.native]
for (const rig of Object.keys(both[0])) {
  const rows = both.map((b) => b[rig].laps.map((l) => l.ranges))
  const names = rows[0][0].map((r) => r.id)
  for (const group of rows)
    for (const lap of group)
      assert.deepEqual(
        lap.map((r) => r.id),
        names,
      )
  function pair(j, f) {
    const entries = rows.map((l) => f(l[0][j], l[1][j]))
    return entries[0] === entries[1] ? entries[0] : entries.join(' → ')
  }
  for (const [i, name] of names.entries()) {
    const worst = (k, j) => pair(i, (a, b) => Math.max(a[k][j], b[k][j]))
    table.push(
      [
        '\x60' + name + '\x60',
        worst('ms', 2),
        worst('submit', 0),
        worst('submit', 2),
        worst('calls', 0),
        worst('triangles', 0),
        pair(i, (a) => a.addedPrograms),
        pair(i, (_, b) => b.addedPrograms),
      ].join(' | '),
    )
  }
}
table.push(
  '',
  '[WebGL timer queries](gpu.md) measure the drawing work separately from the display schedule. [Sustained draws](README.md#sustained-rendering) repeat the same scene without an intervening display wait.',
  '',
)
writeFileSync(directory + 'banks/series.md', table.join('\n'))
