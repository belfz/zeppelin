// node scripts/settlement-report.mjs --pictures | --film | --timings
// Feed the same two immutable builds to the existing scenery tools.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { settlementReel, settlements } from './settlement-paths.mjs'

const source = 'artifacts/lounge/scenery/'
const docs = 'docs/passage/scenery/settlements/'
const tags = ['oldtown', 'towns']
const views = [
  ...settlementReel,
  'hill-farms',
  'homesteads-7',
  'west-bank',
  'west-bank-7',
  'hotel-7',
  'florian-7',
]
mkdirSync(docs, { recursive: true })
const action = process.argv[2]
assert.ok(['--pictures', '--film', '--timings'].includes(action))
if (action === '--pictures') {
  for (const id of views)
    for (const tag of tags) {
      const original = source + tag + '/stills/' + id + '-mid.jpg'
      execFileSync('ffmpeg', [
        '-v',
        'error',
        '-y',
        '-i',
        original,
        '-c:v',
        'libwebp',
        '-quality',
        '86',
        docs + tag + '-' + id + '.webp',
      ])
    }
}
if (action === '--film') {
  execFileSync(process.execPath, ['scripts/alpine-frames.mjs', '--settlements'], {
    stdio: 'inherit',
  })
  execFileSync(
    process.execPath,
    ['scripts/scenery-cut.mjs', ...tags, 'settlements', 'film', ...settlementReel],
    { stdio: 'inherit' },
  )
}
if (action === '--timings') {
  const output = {}
  for (const tag of tags) {
    const root = source + tag + '/'
    const commit = readFileSync(root + 'commit.txt', 'utf8').trim()
    const result = { commit, bytes: statSync(root + 'Aurelia.html').size, profiles: {}, timers: {} }
    function read(path) {
      const run = JSON.parse(readFileSync(root + path + '.json', 'utf8'))
      assert.equal(run.commit, commit)
      assert.deepEqual(run.viewport, { width: 1440, height: 900 })
      return run
    }
    for (const id of [
      'native-2-district',
      'auto-2-district',
      'economy-2-district',
      'native-2-flight',
    ]) {
      const data = read('time/' + id)
      result.profiles[id] = data
      assert.equal(data.laps.length, 2)
      const rows = data.laps.flatMap((l) => l.ranges)
      for (const row of rows) assert.equal(row.frames, settlements[row.id] * 60)
      const peak = (key) => Math.max(...rows.map((r) => r.ms[key]))
      console.log(
        tag,
        id,
        rows.reduce((n, r) => n + r.frames, 0),
        'frames, slowest p50/p95/p99/max',
        ...[0, 1, 2, 3].map(peak),
        'above 50 ms',
        rows.reduce((n, r) => n + r.over50, 0),
      )
    }
    // A block of redraws is timed separately from the interactive runs.
    // Pool individual timer readings, never percentiles.
    for (const label of ['pair-1', 'pair-2']) {
      const run = read('gpu/' + label)
      const native = result.profiles['native-2-district']
      assert.equal(run.draws, 4)
      assert.equal(run.version, native.version)
      assert.equal(run.gpu, native.gpu)
      assert.deepEqual(
        Object.keys(run.runs),
        native.laps[0].ranges.map((row) => row.id),
      )
      for (const [id, r] of Object.entries(run.runs)) {
        assert.deepEqual(r.size, [2880, 1800])
        assert.equal(r.times.length, 72)
        assert.ok(r.times.every((ms) => Number.isFinite(ms) && ms > 0))
        result.timers[id] ??= []
        result.timers[id].push(r.times)
      }
    }
    for (const [id, pairs] of Object.entries(result.timers)) {
      const times = pairs.flat().sort((a, b) => a - b)
      const pct = (q) => times[Math.ceil(times.length * q) - 1].toFixed(2)
      console.log(tag, id, 'GPU ms p50/p95', pct(0.5), pct(0.95))
    }
    output[tag] = result
  }
  for (const [id, run] of Object.entries(output.towns.profiles)) {
    const old = output.oldtown.profiles[id]
    assert.equal(old.gpu, run.gpu)
    assert.equal(old.version, run.version)
    for (const [i, lap] of run.laps.entries()) {
      assert.deepEqual(
        lap.ranges.map((r) => [r.id, r.buffer]),
        old.laps[i].ranges.map((r) => [r.id, r.buffer]),
      )
    }
  }
  writeFileSync(docs + 'measurements.json', JSON.stringify(output) + '\n')
}
