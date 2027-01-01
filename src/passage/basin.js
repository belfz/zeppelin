import * as T from 'three'
import { ports } from './route.js'
import { bergtor, highlands, joins } from './airway.js'

// Generate the original valley first so its seed, down to individual firs,
// is unchanged. The northern branches meet at a common pass. One settlement
// sector covers roughly the same area as one southern sector.
export function districts() {
  const regions = []
  for (let s = 0; s <= 300000; s += 12000) regions.push({ s, t: 0 })
  regions.push({ ...ports.falkenau, capital: true }, bergtor, ...highlands)
  for (const join of Object.values(joins)) {
    const n = Math.ceil(Math.hypot(bergtor.s - join.s, bergtor.t - join.t) / 15000)
    for (let i = 1; i < n; i++)
      regions.push({ s: join.s + ((bergtor.s - join.s) * i) / n, t: (bergtor.t * i) / n })
  }
  regions.push({ s: bergtor.s, t: bergtor.t - 12400 })
  for (const { s, t } of highlands) {
    for (const delta of [-12500, 12500]) regions.push({ s: s + delta, t })
  }
  // The headland and the two reaches above Valdora are beyond the
  // original valley districts. Append them to preserve the village seed.
  regions.push({ s: -11900, t: 9200 }, { s: 301000, t: -10100 }, { s: 312000, t: -16500 })
  return regions
}

// Districts follow a common street plan, rotated block by block about a
// market square. Metres east and south of the pin. Leave both the approach
// lane and the overrun entirely open. No static prop on the mooring yard.
const plan = [
  [-625, -458, 5, 4, 0.13],
  [-565, 410, 4, 4, -0.23],
  [-1020, 678, 3, 3, 0.14],
  [476, 253, 3, 4, 0.064],
  [482, -504, 3, 4, -0.17],
  [1625, -456, 3, 5, -0.33],
  [-691, -1165, 5, 2, 0.05],
  [426, -1232, 3, 2, 0.17],
  [-1124, -225, 2, 4, 0.04],
]
const roof = [0x903a2b, 0x535756, 0xb15b3e, 0x6a453b, 0x884331, 0xc17b4f, 0x404c51]
const stone = '#c32d00'

export function capital(uniforms, plant, rand, sites) {
  const map = document.createElement('canvas')
  map.width = map.height = 1024
  const p = map.getContext('2d')
  p.fillStyle = 'black'
  p.fillRect(0, 0, 1024, 1024)
  p.translate(512, 512)
  p.scale(0.2, 0.2)
  function lane(x0, y0, x1, y1, span = 14) {
    // The paint cursor is also the placement transform for rotated blocks.
    const { a, b, c, d, e, f: y } = p.getTransform()
    const s = f.s + 5 * (e - 512),
      t = f.t + 5 * (y - 512)
    sites.street(
      s + 5 * (a * x0 + c * y0),
      t + 5 * (b * x0 + d * y0),
      s + 5 * (a * x1 + c * y1),
      t + 5 * (b * x1 + d * y1),
      span,
    )
    p.strokeStyle = stone
    p.lineWidth = span
    p.beginPath()
    p.moveTo(x0, y0)
    p.lineTo(x1, y1)
    p.stroke()
    p.fillStyle = '#ffef00'
    const n = Math.ceil(Math.hypot(x0 - x1, y0 - y1) / 46)
    for (let i = 0; i < n; i++)
      p.fillRect(x0 + ((x1 - x0) * i) / n - 3, y0 + ((y1 - y0) * i) / n - 3, 6, 6)
  }
  const f = ports.falkenau
  for (const [x, y, cols, rows, theta] of plan) {
    const c = Math.cos(theta),
      k = Math.sin(theta)
    p.save()
    p.translate(x, y)
    p.rotate(theta)
    const w = cols * 92,
      h = rows * 78
    p.fillStyle = '#701200'
    p.fillRect(-w, -h, 2 * w, 2 * h)
    // Continuous perimeter blocks with internal courts, alleyways,
    // small parks and variation in the eaves and ridge direction.
    for (let i = -cols; i < cols; i++)
      for (let j = -rows; j < rows; j++) {
        const court = rand() < 0.076
        for (const [a, b] of [
          [22, 20],
          [61, 20],
          [22, 55],
          [61, 55],
        ]) {
          const u = 92 * i + a + rand() * 5,
            v = 78 * j + b + rand() * 4
          const s = x + u * c - v * k,
            t = y + v * c + u * k
          if (
            Math.abs(s) < 214 ||
            Math.hypot(s + 625, t + 458) < 116 ||
            Math.hypot(s - 476, t - 253) < 96 ||
            (Math.abs(s - 1055) < 435 && Math.abs(t + 94) < 45)
          )
            continue
          // Taper the outer blocks into lower houses and orchards. Open
          // strips leave the river and cathedral square visible from aloft.
          const edge = Math.max(Math.abs(u) / w, Math.abs(v) / h)
          if (court || rand() < 0.08 + 0.39 * Math.max(0, edge * 3 - 2)) {
            for (let l = 0; l < 4; l++)
              plant(
                2,
                f.s + s + rand() * 18 - 9,
                f.t + t + rand() * 22 - 11,
                9,
                16 + rand() * 8,
                9,
                0,
                0x385237,
              )
            continue
          }
          const colour = roof[Math.floor(rand() * roof.length)]
          const taller = Math.max(0, 1 - Math.hypot(u, v) / 460)
          if (edge > 0.72 && rand() < 0.62) {
            plant(0, f.s + s, f.t + t, 18 + rand() * 9, 11 + rand() * 7, 11 + rand() * 5, -theta, colour)
            plant(2, f.s + s - 12, f.t + t + 10, 9, 16 + rand() * 6, 9, theta, 0x354835)
          } else {
            const gable = rand() < 0.18
            plant(
              3,
              f.s + s,
              f.t + t,
              24 + rand() * 7,
              15 + rand() * 11 + 16 * taller,
              19 + rand() * 5,
              -theta + (gable ? Math.PI / 2 : 0),
              colour,
            )
          }
        }
      }
    for (let i = -cols; i <= cols; i++) lane(i * 92, -h, i * 92, h, i === 0 ? 19 : 11)
    for (let i = -rows; i <= rows; i++) lane(-w, i * 78, w, i * 78, i === 0 ? 20 : 11)
    p.restore()
  }
  lane(-672, -1091, -559, 747, 22)
  lane(490, -1180, 491, 498, 20)
  lane(-692, -48, -133, -48, 19)
  lane(119, -94, 1650, -94, 20)
  lane(394, -94, 394, 257, 14)
  // Promenades on the two sides of the landing lane, away from
  // both the mast and the cathedral square.
  for (const side of [-1, 1]) {
    const x = side * 202
    lane(x, -1050, x, 730, 18)
    for (let i = 0; i < 75; i++) {
      const y = 712 - i * 23.5
      if (Math.abs(y + 94) < 38) continue
      plant(2, f.s + x + side * 11, f.t + y, 9, 14 + rand() * 6, 9, 0, 0x344c31)
    }
  }
  const texture = new T.CanvasTexture(map)
  texture.flipY = false
  uniforms.basin.value = texture
}

export const townSurface = /*glsl*/ `
  uniform sampler2D basin;
  uniform vec2 city;
`
export const streets = /*glsl*/ `
  vec2 town = (p-city)/5120.;
  float streetLight=0.;
  if(max(abs(town.x),abs(town.y))<.5){
    vec2 blocks=texture2D(basin,town+.5).rg;
    ground=mix(ground,vec3(.49,.43,.365)*(.76+.31*speck.g),blocks.r);
    streetLight = max(0.,blocks.g-blocks.r*.21)*2.6;
  }
`
