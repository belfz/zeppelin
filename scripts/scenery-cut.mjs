// node scripts/scenery-cut.mjs <base> <candidate> <title> <film|stills> [scene ...]
// Stitch two runs of scenery-review.mjs. ffmpeg needs libx264 and drawtext.
// Keep both views intact, with all captions outside the image.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { reel, stops } from './scenery-paths.mjs'

const [, , before, after, cut, format, ...ids] = process.argv
const frames = format === 'film'
assert.ok(['film', 'stills'].includes(format))
const scratch = (tag) => 'artifacts/lounge/scenery/' + tag
const short = (tag) => readFileSync(scratch(tag) + '/commit.txt', 'utf8').slice(0, 7)
const output = 'docs/passage/scenery/' + cut
mkdirSync(output, { recursive: true })
const chapters = {
  homesteads: 'A valley hamlet',
  'lark-farms': 'Lark · The last farm',
  'rosenfeld-plan': 'Rosenfeld · From above',
  'rosenfeld-7': 'Rosenfeld · Main street at 7×',
  'belfry-7': 'The parish church · 7×',
  'lark-church': 'Lark · Through Rosenfeld',
  falkenau: 'Falkenau · The river basin',
  'towers-7': 'Falkenau · Cathedral close at 7×',
  'lark-city': 'Lark · Over the market',
  'hall-night': 'The cathedral after dark · 7×',
  'cathedral-night': 'Falkenau · Night streets',
  window: 'Silver Pass · Passenger window',
  'window-7': 'Silver Pass · Binoculars 7×',
  'village-7': 'Silver Pass · Hillside 7×',
  'pass-20': 'Silver Pass · Cruise at 20×',
  folds: 'Silver Pass · Folded ridge',
  'north-dusk': 'Falkenau · Dusk',
  hayfield: 'Valley floor · Harvest',
  crops: 'Rosenfeld · Pasture',
  orchard7: 'Rosenfeld · Binoculars 7×',
  'field-pan': 'Rosenfeld · From 638 to 110 m',
  'grove-7': 'Forest · Binoculars 7×',
  'grove-orbit': 'Forest · Reverse view',
  'dense-stand': 'Valdora · Mixed forest',
  'dense-7': 'Forest floor · Binoculars 7×',
  'forest-floor': 'Beneath the spruce',
  'forest-return': 'Turning between crowns',
  'lark-glade': 'Lark · Over the meadow',
  'rail-bed': 'Parallel to the rails',
  'rail-head': 'Along the sleepers',
  'east-rail': 'East of Valdora',
  'customs-road': 'Seeburg · Customs road',
  'rail-7': 'The railway · Binoculars 7×',
  'rail-crossing': 'Beneath the viaduct',
  'wheel-track': 'Along the towpath',
  shoreline: 'Over the shingle',
  'rocky-cut': 'Valdora · Rock shelves',
  'rocky-ledges': 'Valdora · At the waterline',
  'west-ledges': 'Seeburg · Stone ledges',
  'rocky-moon': 'Valdora · Moonlight',
  'shingle-close': 'Seeburg · Shingle',
  'lark-shore': 'Lark · 34 m over the water',
  'lark-rail': 'Lark · Trackside',
  'lark-bend': 'Lark · In the bend',
  'lark-river': 'Lark · 31 m over the river',
  'lark-grass': 'Lark · Along the towpath',
  'lark-forest': 'Lark · Forest edge',
  'lark-face': 'Lark · Below the snowline',
  'east-rim': 'Silver Pass · First light on limestone',
  'east-moon': 'Silver Pass · Moonlight',
  'east-high': 'Silver Pass · Across the bedding',
  'rock-turn': 'Silver Pass · Limestone',
  'seam-close': 'Limestone shelf',
  'lark-rise': 'Bank and climb',
  'lark-snow': 'Lark · Snow cornice',
  'lark-water': 'Lark · Lake Constance',
  truck: 'Seeburg · Workshop lorry',
  cart: 'Seeburg · Luggage cart',
  tanker: 'Sidings · Tank wagons',
  windows: 'Goods yard · Dusk',
  saloon: 'Upper deck',
  paddle: 'Paddle box',
  stern: 'Stern and wake',
  'scope-boat': 'Steamer · Binoculars',
  'boat-night': 'Saloon after dark',
  coaches: 'Coaches · Evening',
  express: 'Mountain express',
  portal: 'Valley tunnel',
  'scope-train': 'Express · Binoculars',
  abutment: 'River piers',
  voussoirs: 'Ring stones',
  'outer-pier': 'Stonework · Upstream pier',
  'arch-shadow': 'Morning light through stone arches',
  'steel-shadow': 'First light across the trusses',
  girders: 'Steel lattice',
  'train-fast': 'Rail crossing · 20×',
  'bend-fast': 'Lake turn · 20×',
  stairs: 'Seeburg · Boarding stairs',
  return: 'Back to the ship',
  landing: 'Oak landing',
  rail: 'Port rail · Sunrise',
  night: 'Boarding lights',
  concrete: 'Apron lights',
  grass: 'Perimeter joints',
  yard: 'Freight yard',
  customs: 'Customs · Dusk',
  office: 'Customs · Noon',
  station: 'Watch room',
  'night-hall': 'Customs · Night',
  towers: 'Watch tower',
  inbound: 'On approach',
  outbound: 'Departure',
  scope: 'Across the apron · 7×',
  swivel: 'First turn',
  hangar: 'Assembly shed',
  sheds: 'Loading bays',
  meadows: 'Valley farms',
  silver: 'Silver Pass',
  trees: 'Forest margin',
  verge: 'Grass strip',
  crown: 'At the tree line',
  thicket: 'Riverside scrub',
  evening: 'Pass at dusk',
  orchard: 'Valley orchards',
  bank: 'Lakeshore',
  moon: 'Lake · Night',
  'moon-path': 'Moonlight',
  'valley-bay': 'Approach to Valdora',
  jetty: 'Pier and current',
  rising: 'Sunrise',
  pool: 'Open water',
  'crag-bay': 'Steep shore',
  shoal: 'Seeburg shoals',
  speedwell: 'Calm shallows',
  shingle: 'Waterline',
  outlet: 'On the east shore',
  inshore: 'Across the shallows',
  'turn-wake': 'Turning wake',
  'paddle-wake': 'Water astern',
  glint: 'Sun on the water',
  channel: 'River channel',
  packet: 'Lake steamer',
  viaduct: 'The viaduct',
  steel: 'Steel crossing',
  wheels: 'Driving wheels',
}
const font = 'node_modules/@fontsource/cinzel/files/cinzel-latin-600-normal.woff2'
const sans = 'node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2'
const verify = (file, n, width, height) => {
  const data = execFileSync('ffprobe', [
    '-loglevel',
    'error',
    '-select_streams',
    'v:0',
    '-show_streams',
    '-of',
    'json',
    file,
  ])
  const [video] = JSON.parse(data).streams
  assert.deepEqual(
    [video.width, video.height, video.r_frame_rate, video.avg_frame_rate, Number(video.nb_frames)],
    [width, height, '30/1', '30/1', n],
    file,
  )
  assert.ok(Math.abs(Number(video.duration) - n / 30) < 0.00001, file)
}

function render(shots) {
  const args = ['-loglevel', 'error', '-y', '-filter_complex_threads', '3']
  const graph = []
  const w = frames ? 800 : 1280,
    h = (w * 9) / 16,
    top = frames ? 62 : 82
  const label = (typeface, text, size, colour, x) =>
    'drawtext=fontfile=' +
    typeface +
    ":text='" +
    text +
    "':fontcolor=0x" +
    colour +
    ':fontsize=' +
    size +
    ':x=' +
    x +
    ':y=(' +
    top +
    '-text_h)/2'
  let total = 0
  for (const [i, id] of shots.entries()) {
    const stop = id.replace(/^(valdora|falkenau)-/, '').replace(/-(mid|end)$/, '')
    const station = id.startsWith('valdora-')
      ? 'Valdora · '
      : id.startsWith('falkenau-')
        ? 'Falkenau · '
        : ''
    const chapter = station + (chapters[stop] || stop)
    const n = Math.round(stops[stop] * 30)
    total += n
    const inputs = [before, after].map((tag, j) => {
      const file = scratch(tag) + '/' + format + '/' + id + (frames ? '.mp4' : '.jpg')
      if (frames) verify(file, n, 1600, 900)
      args.push('-threads', '2', '-i', file)
      const idx = i * 2 + j
      graph.push(
        '[' +
          idx +
          ':v]scale=' +
          w +
          ':' +
          h +
          ':flags=lanczos,setsar=1,format=yuv420p,setpts=PTS-STARTPTS[v' +
          idx +
          ']',
      )
      return '[v' + idx + ']'
    })
    graph.push(
      inputs.join('') +
        [
          'hstack=inputs=2',
          'pad=iw:ih+' + top + ':0:' + top + ':color=0x0d1d2b',
          'drawbox=0:' + (top - 2) + ':iw:2:0xbda577:t=fill',
          'drawbox=' + (w - 1) + ':' + top + ':2:ih:0x122336:t=fill',
          label(font, 'Before', frames ? 20 : 28, 'efcea3', frames ? '31' : '42'),
          label(sans, short(before), frames ? 20 : 27, 'cfdae5', frames ? '136' : '188'),
          label(font, chapter, frames ? 24 : 32, 'fff4de', '(w-text_w)/2'),
          label(font, 'After', frames ? 20 : 28, '8fe6d6', frames ? 'w-209' : 'w-286'),
          label(sans, short(after), frames ? 20 : 27, 'cfdae5', frames ? 'w-110' : 'w-155'),
        ].join(',') +
        '[s' +
        i +
        ']',
    )
  }
  const file = output + '/' + (frames ? 'comparison.mp4' : shots[0] + '.jpg')
  graph.push(
    shots.map((_, i) => '[s' + i + ']').join('') + 'concat=n=' + shots.length + ':v=1:a=0[reel]',
  )
  args.push('-filter_complex', graph.join(';'), '-map', '[reel]', '-an')
  if (frames)
    // concat uses a variable time base. Give the last frame its full
    // duration too, including when seeking in a browser.
    args.push(
      '-r',
      '30',
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-crf',
      '18',
      '-maxrate',
      '4000k',
      '-bufsize',
      '6000k',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
    )
  else args.push('-frames:v', '1', '-q:v', '2', '-pix_fmt', 'yuvj420p', '-update', '1')
  execFileSync('ffmpeg', [...args, file])
  if (frames) {
    verify(file, total, w * 2, h + top)
    execFileSync('ffmpeg', ['-v', 'error', '-xerror', '-i', file, '-f', 'null', '-'])
  }
  console.log(file, frames ? total + ' frames' : '')
}
if (frames) render(ids.length ? ids : reel)
else for (const id of ids) render([id])
