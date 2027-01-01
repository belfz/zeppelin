// Run after the three fixed GPU timer passes for each tag. Keep the
// individual samples for spotting outliers and within-session drift.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const tags = process.argv.slice(2)
assert.ok(tags.length >= 2)
const labels = {
  'window-7': 'Passenger window at 7×',
  hayfield: 'Grazing pasture',
  folds: 'Silver Pass escarpment',
  cliff: 'Snow line',
  'lark-river': 'Lark over the river',
  'lark-grass': 'Lark over the meadow',
  'lark-face': 'Lark by the cliff',
  'lark-forest': 'Lark at crown height',
  'lark-water': 'Lark at the lake',
  trees: 'Forest margin',
  crown: 'Nearby crowns',
  bank: 'Lakeside',
  channel: 'Channel',
  viaduct: 'Viaduct',
}
const rigs = ['deck', 'lark', 'ground']
const output = 'docs/passage/scenery/alps/' + tags.at(-1)
const builds = {}
let counter
let machine
let browser
for (const tag of tags) {
  const root = 'artifacts/lounge/scenery/' + tag
  const commit = readFileSync(root + '/commit.txt', 'utf8').trim()
  const shots = {}
  for (const rig of rigs) {
    const file = root + '/gpu/frozen-' + rig + '.json'
    const result = JSON.parse(readFileSync(file, 'utf8'))
    machine ??= result.gpu
    browser ??= result.version
    assert.equal(result.commit, commit)
    assert.equal(result.gpu, machine)
    assert.equal(result.version, browser)
    assert.equal(result.mode, 'native')
    assert.equal(result.draws, 1)
    for (const [id, q] of Object.entries(result.runs)) {
      assert.deepEqual(q.size, [2880, 1800])
      assert.equal(q.times.length, 60)
      counter ??= q.bits
      assert.equal(q.bits, counter)
      assert.ok(labels[id])
      assert.equal(shots[id], undefined)
      const ordered = q.times.slice().sort((a, b) => a - b)
      assert.equal(+ordered[29].toFixed(3), q.milliseconds[1])
      shots[id] = {
        rig,
        milliseconds: q.milliseconds,
        samples: q.times,
        calls: [Math.min(...q.work.map((row) => row[0])), Math.max(...q.work.map((row) => row[0]))],
        triangles: [
          Math.min(...q.work.map((row) => row[1])),
          Math.max(...q.work.map((row) => row[1])),
        ],
      }
    }
  }
  assert.equal(Object.keys(shots).length, Object.keys(labels).length)
  builds[tag] = { commit, shots }
}
const link = (tag) => {
  const sha = builds[tag].commit
  return (
    '[' + tag + ' · ' + sha.slice(0, 7) + '](https://github.com/belfz/zeppelin/commit/' + sha + ')'
  )
}
const outputLines = [
  '# GPU time along each camera path',
  '',
  'Elapsed time for **one** rendered frame at 2880 × 1800, in milliseconds. Each cell gives the median and p95 of 60 queries centred on the path. Separate pages for the deck, Lark and ground. Chromium ' +
    browser +
    ', ' +
    machine +
    '.',
  '',
  'These WebGL 2 timer queries measure the work between the start and end of a render. They exclude the display wait. The [displayed intervals and CPU measurements](performance.md) use separate runs. Dynamic GPU clock speeds and thermal state can affect the relative order of close readings.',
  '',
  'View | ' + tags.map(link).join(' | '),
  '---' + tags.map(() => '|---:').join(''),
  ...Object.entries(labels).map(
    ([id, label]) =>
      label +
      ' | ' +
      tags
        .map((tag) =>
          builds[tag].shots[id].milliseconds
            .slice(1, 3)
            .map((n) => n.toFixed(2))
            .join(' / '),
        )
        .join(' | '),
  ),
  '',
  '[Raw samples](gpu.json) include p10, median, p95, p99 and maximum, followed by every reading and the submitted draw and triangle ranges.',
  '',
  'Use the [frozen game directories](../README.md) and run these in sequence with no other rendering workloads.',
  '',
  '```sh',
  'for tag in ' + tags.join(' ') + '; do',
  ...rigs.map(
    (rig) =>
      '  COUNT=60 RUN=frozen-' +
      rig +
      ' node scripts/scenery-review.mjs "$tag" gpu ' +
      Object.keys(labels)
        .filter((id) => builds[tags[0]].shots[id].rig === rig)
        .join(' '),
  ),
  'done',
  'node scripts/alpine-gpu.mjs ' + tags.join(' '),
  '```',
  '',
]
mkdirSync(output, { recursive: true })
writeFileSync(output + '/gpu.md', outputLines.join('\n'))
writeFileSync(
  output + '/gpu.json',
  JSON.stringify({ machine, browser, counter, size: [2880, 1800], builds }) + '\n',
)
