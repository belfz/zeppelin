// Compare the complete #356 and #366 production profiles. Run from the repository root.
// node scripts/night-results.mjs [--baseline=file --candidate=file]
//   [--baseline-extra=file --candidate-extra=file --out=directory]
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'

const directory = 'artifacts/lounge/night-telemetry'
const path = (name) => ({ type: 'string', default: join(directory, name) })
const { values } = parseArgs({
  options: {
    baseline: path('baseline.json'),
    candidate: path('layer366.json'),
    'baseline-extra': path('baseline-extra.json'),
    'candidate-extra': path('rollout-extra.json'),
    out: path('report'),
  },
})
const formats = ['hosted', 'standalone']
const counts = { route: 43, stairs: 4, ladder: 7, approach: 3 }
const transitions = Object.keys(counts).filter((area) => area !== 'route')
const channels = { global: 'exposure', local: 'watchLight', bridge: 'bridgeGain' }
const titles = {
  'Fuse board pan': 'Forward ladder pan',
  Reboard: 'Return to apron camera',
  'Cutaway from apron': 'Boarding platform to cutaway',
  'Cutaway to apron': 'Cutaway to boarding platform',
  'Open cabin aisle': 'Walk the open cabin aisle',
}
const load = (key) => JSON.parse(readFileSync(values[key], 'utf8'))
const reference = load('baseline')
const extra = load('baseline-extra')
const { browser, system, viewport, utc, saveSha256, sun, moon, fraction, areas } = reference
const gpu = reference.runs[0]?.gpu
const { fixtures } = extra
assert.ok(browser && system?.length && gpu && viewport?.width && viewport?.height, 'Missing runtime')
assert.ok(
  Number.isFinite(Date.parse(utc)) && [sun, moon, fraction].every(Number.isFinite),
  'Missing sky',
)
assert.match(saveSha256, /^[a-f0-9]{64}$/, 'Missing main save hash')
for (const area of transitions)
  assert.match(fixtures[area]?.sha, /^[a-f0-9]{64}$/, 'Missing save hash for ' + area)

// Only fixed camera positions are identical between runs. Real time walking,
// orbital drag and ladder animations can end on different animation frames.
function checkBuild(side, main, other) {
  const check = (actual, expected, field) => assert.deepEqual(actual, expected, side + ' · ' + field)
  assert.match(main.htmlSha256, /^[a-f0-9]{64}$/, side + ' · missing build hash')
  check(other.sha, main.htmlSha256, 'route and transitions must use the same build')
  check(main.pilot, false, 'pilot profiles are abbreviated')
  check(main.areas, ['saloon', 'cabins', 'service', 'hold', 'apron'], 'full route')
  check(main.saveSha256, saveSha256, 'route save SHA-256')
  check([main.sun, main.moon, main.fraction], [sun, moon, fraction], 'route sky')
  check(other.areas, transitions, 'transition order')
  for (const area of transitions) check(other.fixtures[area], fixtures[area], area + ' save and sky')
  const runs = {}
  for (const [report, routes] of [
    [main, ['route']],
    [other, transitions],
  ]) {
    const suite = routes[0] === 'route' ? 'route' : 'transitions'
    for (const [key, expected] of Object.entries({ browser, system, viewport, utc }))
      check(report[key], expected, suite + ' · ' + key)
    const expectedRuns = formats.flatMap((format) => routes.map((area) => format + '/' + area))
    check(
      report.runs.map((r) => r.format + '/' + (r.area ?? 'route')),
      expectedRuns,
      suite + ' runs',
    )
    for (const { format, area = 'route', samples, width, height, gpu: renderer } of report.runs) {
      const id = format + '/' + area
      check({ width, height }, viewport, id + ' viewport')
      check(renderer, gpu, id + ' GPU')
      const base = area === 'route' ? reference.runs[0] : extra.runs[transitions.indexOf(area)]
      check(samples.length, counts[area], id + ' sample count')
      check(new Set(samples.map((s) => s.name)).size, samples.length, id + ' unique views')
      for (const [i, sample] of samples.entries()) {
        const key = id + ' #' + (i + 1)
        check(sample.name, base.samples[i].name, key + ' scenario order')
        if (i === 0) check(sample.from, base.samples[0].from, id + ' initial camera')
        if (sample.name.startsWith('Enter ')) check(sample.to, base.samples[i].to, key + ' camera')
      }
      runs[id] = samples
    }
  }
  return runs
}

const corrections = []
function metrics(sample, id, transition) {
  const { frames, intervals, calls, median, p95, max, draws } = sample
  assert.ok(frames > 0 && intervals.length === frames && calls.length === frames, id + ' frame count')
  assert.ok(
    intervals.every((t) => t > 0 && Number.isFinite(t)),
    id + ' frame intervals',
  )
  assert.ok(
    calls.every((v) => v > 0 && Number.isInteger(v)),
    id + ' draw calls',
  )
  const times = intervals.toSorted((a, b) => a - b)
  const drawCounts = calls.toSorted((a, b) => a - b)
  const round = (v) => Math.round(v * 100) / 100
  const q = (sorted, p) => round(sorted[Math.ceil(sorted.length * p) - 1])
  assert.deepEqual(
    [median, p95, max, draws],
    [q(times, 0.5), q(times, 0.95), q(times, 1), q(drawCounts, 0.5)],
    id + ' recorded statistics disagree with frame data',
  )
  // Apply the same strict threshold on both sides, including the first
  // archived profile, whose counter used unrounded rAF differences.
  const over50 = times.filter((t) => round(t) > 50.1).length
  if (over50 !== sample.over50) {
    assert.equal(sample.over50, times.filter((t) => t > 50.1).length, id + ' invalid hitch count')
    corrections.push({ id, recorded: sample.over50, over50 })
  }
  const result = { frames, median, p95, max, draws, over50 }
  if (transition) {
    result.maxStepEV = {}
    for (const [channel, series] of Object.entries(channels)) {
      const v = sample[series]
      assert.ok(
        v.length === frames || (channel !== 'global' && !v.length),
        id + ' ' + channel + ' frames',
      )
      assert.ok(
        v.every((x) => x > 0 && Number.isFinite(x)),
        id + ' ' + channel + ' gain',
      )
      const steps = v.slice(1).map((x, i) => Math.abs(Math.log2(x / v[i])))
      result.maxStepEV[channel] = v.length ? +Math.max(0, ...steps).toFixed(4) : null
    }
  }
  return result
}

const candidate = load('candidate')
const candidateExtra = load('candidate-extra')
const before = checkBuild('baseline', reference, extra)
const after = checkBuild('candidate', candidate, candidateExtra)
function source(main, other) {
  return {
    htmlSha256: main.htmlSha256,
    route: main.label,
    transitions: other.label,
    started: [main.started, other.started],
  }
}
const report = {
  baseline: source(reference, extra),
  candidate: source(candidate, candidateExtra),
  conditions: { browser, system, gpu, viewport, utc, scale: 'native', aurora: 0, compression: 1 },
  timing: { unit: 'ms', percentiles: 'nearest rank', rounding: 0.01, over50: '>50.1 after rounding' },
  route: { areas, saveSha256, sun, moon, fraction },
  fixtures,
  scenariosPerFormat: counts,
  corrections,
  formats: {},
}
const lines = [
  '# Night performance · #356 → candidate',
  '',
  `${utc} · ${viewport.width} × ${viewport.height} native · ${browser} · ${system.join(' ')} · aurora off`,
  '',
  'Each cell shows #356 → candidate. Median and p95 use nearest ranks. Draw calls include all passes per frame. ' +
    'Hitches count intervals strictly above 50.1 ms after rounding to 0.01 ms. “Enter” includes the destination picker click and first frames.',
]
for (const format of formats) {
  const rows = Object.keys(counts).flatMap((area) => {
    const id = format + '/' + area
    return before[id].map(({ name: key }, i) => ({
      area,
      key,
      name: titles[key] ?? key,
      baseline: metrics(before[id][i], 'baseline ' + id + ' ' + key, area !== 'route'),
      candidate: metrics(after[id][i], 'candidate ' + id + ' ' + key, area !== 'route'),
    }))
  })
  function totals(side) {
    const sum = (field) => rows.reduce((n, row) => n + row[side][field], 0)
    const maxStepEV = {}
    for (const channel of Object.keys(channels)) {
      const peaks = rows.map((r) => r[side].maxStepEV?.[channel]).filter(Number.isFinite)
      maxStepEV[channel] = peaks.length ? Math.max(...peaks) : null
    }
    return {
      frames: sum('frames'),
      over50: sum('over50'),
      max: Math.max(...rows.map((r) => r[side].max)),
      maxStepEV,
    }
  }
  const baseline = totals('baseline'),
    revised = totals('candidate')
  report.formats[format] = { scenarios: rows.length, baseline, candidate: revised, rows }
  const pair = (a, b) => (a ?? '—') + ' → ' + (b ?? '—')
  lines.push(
    '',
    format === 'hosted' ? '## Served' : '## Offline · network disabled',
    '',
    `${rows.length} scenarios · ${pair(baseline.frames, revised.frames)} frames · ${pair(baseline.over50, revised.over50)} hitches`,
    '',
    '| Scenario | Median ms | p95 ms | Peak ms | Median draws | >50.1 ms |',
    '|---|---:|---:|---:|---:|---:|',
  )
  for (const { name, baseline: a, candidate: b } of rows) {
    const cells = ['median', 'p95', 'max', 'draws', 'over50'].map((k) => pair(a[k], b[k]))
    lines.push('| ' + [name, ...cells].join(' | ') + ' |')
  }
  lines.push(
    '',
    '### Largest adjacent-frame step in each transition (EV)',
    '',
    'These are separate exposure and gain controls. A dash means the uniform was unavailable.',
    '',
    '| Scenario | Global exposure | Local gain | Bridge gain |',
    '|---|---:|---:|---:|',
  )
  for (const { name, baseline: a, candidate: b } of rows.filter((r) => r.area !== 'route')) {
    const cells = Object.keys(channels).map((k) => pair(a.maxStepEV[k], b.maxStepEV[k]))
    lines.push('| ' + [name, ...cells].join(' | ') + ' |')
  }
}
if (corrections.length) {
  lines.push('', '### Rounding corrections', '')
  for (const { id, recorded, over50 } of corrections)
    lines.push(
      `- ${id} recorded ${recorded} above the cutoff before rounding. The table counts ${over50}.`,
    )
}
mkdirSync(values.out, { recursive: true })
writeFileSync(join(values.out, 'night-results.md'), lines.join('\n') + '\n')
writeFileSync(join(values.out, 'night-results.json'), JSON.stringify(report) + '\n')
console.log('Verified both formats and wrote night-results.md and night-results.json in', values.out)
