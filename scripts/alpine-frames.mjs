// Compare the submitted cameras, including the damped chase view. This
// checks both sides of the films and the start, middle and end of each
// still path. The image review itself uses the middle pose.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { stops } from './scenery-paths.mjs'
import { settlementReel } from './settlement-paths.mjs'

const source = 'artifacts/lounge/scenery/'
const villages = process.argv.includes('--settlements')
const folder = villages ? 'settlements' : 'alps/banks'
const docs = 'docs/passage/scenery/' + folder + '/'
const tags = villages ? ['oldtown', 'towns'] : ['survey', 'corridors', 'banks']
const commit = (tag) => readFileSync(source + tag + '/commit.txt', 'utf8').trim()
const builds = Object.fromEntries(tags.map((tag) => [tag, commit(tag)]))
const tracks = []
function compare(before, mode, id) {
  const count = mode === 'film' ? Math.round(stops[id] * 30) : 3
  const load = (tag) => {
    const path = [tag, mode, id + '.camera.json'].join('/')
    const rows = JSON.parse(readFileSync(source + path, 'utf8'))
    assert.equal(rows.length, count, path)
    for (const row of rows) assert.ok(row.length === 32 && row.every(Number.isFinite), path)
    return rows
  }
  const a = load(before),
    b = load(tags.at(-1))
  let metres = 0,
    basis = 0,
    projection = 0
  for (let i = 0; i < count; i++) {
    // Three.js stores matrix elements column-major with position at 12..14.
    const delta = a[i].map((v, j) => Math.abs(v - b[i][j]))
    metres = Math.max(metres, Math.hypot(...delta.slice(12, 15)))
    basis = Math.max(basis, ...delta.slice(0, 12))
    projection = Math.max(projection, ...delta.slice(16))
  }
  tracks.push({ before, mode, id, count, metres, basis, projection })
}

const films = villages
  ? settlementReel
  : readdirSync(docs + 'clips')
      .filter((file) => file.endsWith('.mp4'))
      .map((file) => file.slice(0, -4))
      .sort()
for (const id of films) compare(tags[0], 'film', id)
for (const file of readdirSync(docs).sort()) {
  const m = /^(survey|corridors|oldtown)-(.+)\.webp$/.exec(file)
  if (m) compare(m[1], 'stills', m[2])
}
for (const mode of ['film', 'stills']) {
  const rows = tracks.filter((t) => t.mode === mode)
  assert.ok(rows.length)
  const peak = (key) => Math.max(...rows.map((t) => t[key]))
  console.log(
    mode,
    rows.length,
    'paths,',
    rows.reduce((n, t) => n + t.count, 0),
    'frames',
    peak('metres'),
    peak('basis'),
    peak('projection'),
  )
}
for (const row of tracks) {
  assert.ok(row.metres < 1e-4 && row.basis < 1e-6 && row.projection < 1e-8, JSON.stringify(row))
}
writeFileSync(docs + 'alignment.json', JSON.stringify({ builds, tracks }, null, 2) + '\n')
