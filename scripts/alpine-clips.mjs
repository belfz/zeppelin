// Run after scenery-cut with the same sequence of scene names. Small
// individual clips make a single pass easy to loop during review.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { stops } from './scenery-paths.mjs'

const root = 'docs/passage/scenery/alps/banks'
const source = root + '/comparison.mp4'
const target = root + '/clips'
const sequence = process.argv.slice(2)
assert.ok(sequence.length && sequence.every((id) => Object.hasOwn(stops, id)))
function info(path) {
  const argv = [
    '-v',
    'error',
    '-select_streams',
    'v:0',
    '-show_entries',
    'stream=nb_frames,avg_frame_rate,width,height',
    '-of',
    'json',
    path,
  ]
  return JSON.parse(execFileSync('ffprobe', argv)).streams[0]
}
const movie = info(source)
assert.equal(movie.avg_frame_rate, '30/1')
assert.equal(
  +movie.nb_frames,
  sequence.reduce((sum, id) => sum + Math.round(stops[id] * 30), 0),
)
mkdirSync(target, { recursive: true })
const encode = (args) =>
  execFileSync('ffmpeg', ['-hide_banner', '-y', '-loglevel', 'error', '-xerror', ...args])
let start = 0
const ranges = []
for (const id of sequence) {
  const file = target + '/' + id + '.mp4'
  const frames = Math.round(30 * stops[id])
  const offset = (start / 30).toFixed(4)
  encode([
    '-ss',
    offset,
    '-i',
    source,
    '-vf',
    'scale=1200:384:flags=lanczos',
    '-frames:v',
    String(frames),
    '-c:v',
    'libx264',
    '-preset',
    'slow',
    '-crf',
    '20',
    '-maxrate',
    '1850k',
    '-bufsize',
    '3600k',
    '-an',
    '-movflags',
    '+faststart',
    file,
  ])
  const clip = info(file)
  assert.equal(+clip.nb_frames, frames)
  assert.equal(clip.avg_frame_rate, movie.avg_frame_rate)
  assert.equal(clip.width * movie.height, clip.height * movie.width)
  encode(['-i', file, '-f', 'null', '-'])
  const t0 = (start + frames / 2) / 30 - 0.55
  ranges.push('gte(t,' + t0.toFixed(2) + ')*lt(t,' + (t0 + 1.1).toFixed(2) + ')')
  console.log(id, offset, frames)
  start += frames
}
encode([
  '-i',
  source,
  '-vf',
  "fps=10,select='" +
    ranges.join('+') +
    "',setpts=N/10/TB,scale=900:288:flags=lanczos,format=yuv420p",
  '-c:v',
  'libwebp_anim',
  '-compression_level',
  '5',
  '-quality',
  '76',
  '-lossless',
  '0',
  '-loop',
  '0',
  '-an',
  root + '/preview.webp',
])
