import * as T from 'three'
import { ports, ramp } from './route.js'
import { avenues } from './city-streets.js'
import { bergtor, highlands, joins } from './airway.js'

// The northern branches meet at a common pass. One settlement sector
// covers roughly the same area as one southern sector.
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
  // original valley districts.
  regions.push({ s: -11900, t: 9200 }, { s: 301000, t: -10100 }, { s: 312000, t: -16500 })
  return regions
}

// Civic launch grounds at the west gate, the southern crossroads,
// the station square, the far bank and the two northern roads. Use
// permanent addresses so adding a facade doesn't retime the display.
export const civicSquares = [
  [-897, -450],
  [-647, 432],
  [338, 109],
  [1501, -530],
  [-874, -1441],
  [460, -1302],
].map(([x, y]) => ({ s: ports.falkenau.s + x, t: ports.falkenau.t + y, city: true }))

const roof = [0x913e2f, 0x535756, 0xae5033, 0x734738, 0x914932, 0xbe6945, 0x404c51]
const markets = [
  [-625, -458, 96, 108],
  [476, 253, 87, 102],
]
const print = { width: 2048, height: 1536, metres: 2.5 }

// Fall off from the cathedral, the hotel and the smaller centres along
// the two quays and the saddle road. The same gradient opens the gaps
// between houses, lowers their cornices and brings the gardens forward.
function density(x, y) {
  const d = Math.min(
    Math.hypot((x + 625) / 742, (y + 458) / 637),
    Math.hypot((x + 696) / 489, (y + 1067) / 458),
    Math.hypot((x + 724) / 589, (y - 348) / 559),
    Math.hypot((x - 472) / 478, (y - 78) / 787),
    Math.hypot((x - 394) / 299, (y + 691) / 618),
    Math.hypot((x - 1490) / 424, (y + 398) / 584),
  )
  return 1 - ramp(0.28, 1, d)
}

export function capital(uniforms, plant, rand, sites) {
  const f = ports.falkenau
  const roads = [],
    lots = []
  // Claim the whole network first, even the side streets laid out after
  // the boulevards. Otherwise a junction can cut through a corner house.
  for (const [span, ...points] of avenues) {
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1],
        [a, b] = points[i]
      const mass = density((x + a) / 2, (y + b) / 2)
      const width = span * (0.54 + 0.46 * ramp(0, 0.45, mass))
      sites.street(f.s + x, f.t + y, f.s + a, f.t + b, width)
      const length = Math.hypot(a - x, b - y)
      const u = (a - x) / length,
        v = (b - y) / length
      roads.push({ x, y, a, b, u, v, width, length, mass })
    }
  }
  for (const [x, y, w, d] of markets) sites.plaza(f.s + x, f.t + y, w, d)
  // The iron arches and their approaches stay visible from the river.
  sites.plaza(f.s + 1000, f.t - 94, 300, 32)

  function house(x, y, w, h, d, yaw, urban, away) {
    const colour = roof[Math.floor(rand() * roof.length)]
    const depth = 0.56 * d + 8 + rand() * (urban ? 16 : 29)
    if (plant(urban ? 3 : 0, f.s + x, f.t + y, w, h, d, yaw, colour))
      lots.push({ x, y, w, d, yaw, urban, away, depth })
  }
  // Walk each frontage in order. Fit the eaves side by side, including
  // the overhang, then turn the entrance back towards the kerb.
  for (const { x, y, u, v, width, length, mass } of roads) {
    for (const side of [-1, 1]) {
      const yaw = -Math.atan2(v, u) + (side < 0 ? Math.PI : 0)
      const line = 1.4 + rand() * 2.8
      const storey = 13 + 8.5 * mass + rand() * 8
      let start = 6 + rand() * 4
      while (start + 18 < length) {
        const urban = rand() < ramp(0.11, 0.78, mass)
        const w = urban ? 18 + rand() * 15 : 13 + rand() * 10
        const d = urban ? 15 + rand() * 8 : 10 + rand() * 6
        const along = start + 0.56 * w
        start += 1.12 * w + (urban ? 1.4 + 3.2 * rand() : 7 + rand() * 23)
        if (along + 0.56 * w > length || rand() > 0.16 + 0.82 * mass) continue
        const away = width / 2 + 0.56 * d + line + rand() * (urban ? 1.2 : 13)
        const s = x + u * along - side * v * away,
          t = y + v * along + side * u * away
        const h = urban ? Math.max(15, storey + rand() * 12 - 5) : 10 + rand() * 7
        house(s, t, w, h, d, yaw, urban, away)
      }
    }
  }
  // Where a lane runs beyond the last village house, end it at a farm
  // gate. A branch already serving a house or a junction needs no cap.
  for (const road of roads) {
    if (road.mass > 0.15) continue
    for (const sign of [-1, 1]) {
      const x = sign < 0 ? road.x : road.a,
        y = sign < 0 ? road.y : road.b
      if (roads.some((r) => r !== road && ((r.x === x && r.y === y) || (r.a === x && r.b === y))))
        continue
      if (lots.some((lot) => (lot.x - x) ** 2 + (lot.y - y) ** 2 < 48 ** 2)) continue
      const yaw = Math.atan2(sign * road.u, sign * road.v)
      const away = 15 + rand() * 6
      house(
        x + sign * road.u * away,
        y + sign * road.v * away,
        20,
        12 + rand() * 5,
        14,
        yaw,
        false,
        away,
      )
    }
  }
  // Fill the rear courts last. A shed must yield to the next street's
  // houses. A tree in a garden may stand beside a shed but never in it.
  for (const { x, y, yaw, urban, depth } of lots) {
    if (depth < 28 || rand() > (urban ? 0.09 : 0.29)) continue
    const a = x + (depth - 5) * Math.sin(yaw),
      b = y + (depth - 5) * Math.cos(yaw)
    plant(4, f.s + a, f.t + b, 8 + rand() * 7, 6 + rand() * 4, 8, yaw, 0x734538)
  }
  function tree(x, y, h, colour) {
    const w = h * 0.74
    plant(2, f.s + x, f.t + y, w, h, w, rand() * 6.28, colour)
  }
  // Plant a shared court only where two rows enclose a large enough
  // green. Keep the whole walk from the rear door clear of outbuildings.
  const courts = []
  for (const lot of lots) {
    const { x, y, w, d, yaw, urban, depth } = lot
    const c = Math.cos(yaw),
      k = Math.sin(yaw)
    if (urban && w > 22) {
      const back = 0.56 * d + 24
      const a = x + back * k,
        b = y + back * c
      if (
        sites.available(f.s + a, f.t + b, 38, 39, yaw) &&
        !courts.some(([u, v]) => (u - a) ** 2 + (v - b) ** 2 < 110 ** 2) &&
        lots.some(
          ({ x: u, y: v, urban }) =>
            urban && (u - a) ** 2 + (v - b) ** 2 < 82 ** 2 && (u - a) * k + (v - b) * c > 30,
        )
      ) {
        courts.push([a, b])
        lot.court = Math.min(20, w * 0.65)
        for (const u of [-12, 12])
          for (const v of depth > 25 ? [-10, 10] : [-6])
            tree(a + u * c + v * k, b + v * c - u * k, 14 + rand() * 5, 0x42602e)
        continue
      }
    }
    if (urban && rand() < 0.56) continue
    for (let b = 0.56 * d + 7; b < depth; b += 12)
      for (let a = -w * 0.32; a < w * 0.49; a += 12)
        tree(
          x + a * c + b * k,
          y + b * c - a * k,
          8 + rand() * 6,
          rand() < 0.5 ? 0x607632 : 0x456331,
        )
  }
  for (const { x, y, u, v, width, length } of roads) {
    if (width < 13) continue
    for (const side of [-1, 1])
      for (let a = 14; a < length; a += 23) {
        const b = side * (0.5 * width + 10)
        tree(x + a * u - b * v, y + a * v + b * u, 14 + rand() * 5, 0x365534)
      }
  }
  uniforms.basin.value = surface(lots, roads)
}

// A single filtered print holds stone in red, lamplight in green and
// planted ground in blue. Paint gardens first, then the house platforms
// and roads, so a long rear garden cannot bleed across the next street.
function surface(lots, roads) {
  const map = document.createElement('canvas')
  map.width = print.width
  map.height = print.height
  const p = map.getContext('2d')
  p.fillStyle = 'black'
  p.fillRect(0, 0, map.width, map.height)
  p.translate(map.width / 2, map.height / 2)
  p.scale(1 / print.metres, 1 / print.metres)
  p.lineCap = 'round'
  function stripe(x, y, a, b, width, colour) {
    p.strokeStyle = colour
    p.lineWidth = width
    p.beginPath()
    p.moveTo(x, y)
    p.lineTo(a, b)
    p.stroke()
  }
  for (const front of [false, true]) {
    for (const { x, y, w, d, yaw, urban, away, depth, court } of lots) {
      p.save()
      p.translate(x, y)
      p.rotate(-yaw)
      const half = w * 0.56 + (urban ? 1.6 : 4.5)
      if (front) {
        if (court) {
          const back = 0.56 * d + 24
          p.fillStyle = '#1000ec'
          p.fillRect(-court, back - 18, court * 2, 36)
          p.fillStyle = '#cb0026'
          p.fillRect(-2, back - 24, 4, 42)
          if (depth > 25) p.fillRect(-court, back - 2, court * 2, 4)
          else p.fillRect(-court, back + 6, court * 2, 12)
        }
        p.fillStyle = urban ? '#c90036' : '#690096'
        p.fillRect(-half, -away, half * 2, away + 0.56 * d + 2)
        if (!urban) {
          p.fillStyle = '#d90019'
          p.fillRect(-2, -away, 4, away)
        }
      } else {
        if (urban) {
          // A mix of pale service yards and shared inner gardens.
          p.fillStyle = '#370072'
          p.fillRect(-half - 2, 0, half * 2 + 4, depth + 21)
          p.fillStyle = w > 26 && depth > 25 ? '#ac0048' : '#3200c8'
          p.fillRect(-half, 0, half * 2, depth + 5)
          p.fillStyle = '#0800ec'
          p.fillRect(-half, 0, 3, depth + 5)
        } else {
          p.fillStyle = '#0900b8'
          p.fillRect(-half, 0, half * 2, depth)
        }
        // Vegetable beds and a strip of grass behind the villa.
        if (!urban && depth > 26) {
          p.fillStyle = '#6e007a'
          for (let a = -half + 3; a < half - 4; a += 6) p.fillRect(a, depth - 13, 3.5, 10)
        }
      }
      p.restore()
    }
  }
  for (const [x, y, w, d] of markets) {
    p.fillStyle = '#fa0000'
    p.fillRect(x - w, y - d, 2 * w, 2 * d)
    p.fillStyle = '#da0000'
    p.fillRect(x - w + 14, y - d + 14, 2 * w - 28, 2 * d - 28)
  }
  // Draw all the curbs together to leave junctions open.
  for (const { x, y, a, b, width, mass } of roads)
    stripe(x, y, a, b, width, mass < 0.15 ? '#99002e' : '#ff0000')
  for (const { x, y, a, b, width, mass } of roads)
    stripe(x, y, a, b, width * 0.77, mass < 0.15 ? '#bb0018' : '#cd0000')
  p.globalCompositeOperation = 'lighter'
  for (const { x, y, u, v, width, length, mass } of roads) {
    if (mass < 0.12 && width < 15) continue
    const n = Math.round(length / ((width > 12 ? 43 : 69) * (1.67 - mass * 0.67)))
    for (let i = 0; i < n; i++) {
      const along = ((i + 0.5) * length) / n,
        across = width * (i % 2 ? -0.29 : 0.29)
      const a = x + u * along - v * across,
        b = y + v * along + u * across
      stripe(a, b, a + 0.5, b, 23, '#000a00')
      stripe(a, b, a + 0.5, b, 12, '#002600')
      stripe(a, b, a + 0.5, b, 4, '#00a500')
    }
  }
  const texture = new T.CanvasTexture(map)
  texture.flipY = false
  return texture
}

export const townSurface = /*glsl*/ `
  uniform sampler2D basin;
  uniform vec2 city;
`
export const streets = /*glsl*/ `
  vec2 townSize=vec2(${print.width * print.metres}.,${print.height * print.metres}.);
  vec2 town=(p-city)/townSize;
  float streetLight=0.;
  if(max(abs(town.x),abs(town.y))<.5){
    vec3 blocks=textureGrad(basin,town+.5,px.xz/townSize,py.xz/townSize).rgb;
    // Keep the towpath and the railway visible below the bridge.
    blocks*=smoothstep(127.,138.,water);
    vec3 paving=vec3(.554,.498,.421)*(.77+.27*smoothstep(.78,1.,blocks.r)+.2*speck.g);
    if(footprint<.53 && blocks.r>.5){
      vec2 course=(mod(here.xz,8.)+vChartOffset)*vec2(.875,1.5);
      course.x+=.5*mod(floor(course.y),2.);
      vec2 joint=abs(fract(course)-.5);
      float edge=smoothstep(.39,.5,max(joint.x,joint.y));
      paving*=1.-edge*.15*(1.-smoothstep(.12,.53,footprint));
    }
    vec3 gardens=mix(vec3(.193,.304,.15),vec3(.447,.507,.212),detail.g)*(.83+.31*speck.a);
    ground=ground*max(0.,1.-blocks.r-blocks.b)+blocks.r*paving+blocks.b*gardens;
    streetLight=blocks.g*2.;
  }
`
