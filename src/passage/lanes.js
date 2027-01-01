import * as T from 'three'
import { clearBank } from './field-edges.js'
import { rightOfWay } from './parishes.js'
import { railway, towpath } from './relief.js'

// Print directly on the terrain, including the moving seams between mesh
// resolutions. Keep vector originals for the whole region but only rasterise
// occupied pages within sight. One guard texel duplicates the adjacent page.
const span = 192,
  pixels = 128,
  step = span / pixels
const size = pixels + 2,
  stride = size * size * 4
const reach = 24
const bin = (x) => Math.floor(x / span)
const key = (i, j) => i * 8192 + j
const address = (i, j) => (i & 63) + (j & 63) * 64

// A plan is in chart metres. Lane segments have round ends, so two widths
// can meet at a hairpin without a crack. Gardens carry their own bearing.
function index(pages, s, t, w, d, a, type, tint = 0) {
  const c = Math.cos(a),
    k = Math.sin(a)
  // Both the round road caps and lamp pools extend their full
  // radius in each direction. Allow for the kerb and guard texel.
  const round = type === 0 || type === 3
  const dx = Math.abs(c) * w + (round ? d : Math.abs(k) * d) + 6
  const dz = Math.abs(k) * w + (round ? d : Math.abs(c) * d) + 6
  if (!rightOfWay(s, t, Math.max(dx, dz))) {
    // At an airport fence keep the portion of a lane serving the last
    // few cottages. Its endpoints and round caps must still be clear.
    if (type === 0 && w > 6) {
      const half = w / 2
      index(pages, s - c * half, t + k * half, half, d, a, type)
      index(pages, s + c * half, t - k * half, half, d, a, type)
    }
    return
  }
  const mark = { s, t, w, d, c, k, dx, dz, type, tint }
  for (let i = bin(s - dx); i <= bin(s + dx); i++) {
    for (let j = bin(t - dz); j <= bin(t + dz); j++) {
      const id = key(i, j)
      if (!pages.has(id)) pages.set(id, { i, j, items: [], slot: -1 })
      pages.get(id).items.push(mark)
    }
  }
}

// A field can leave one or two bends without front doors. Preserve a
// short link between occupied streets, but don't extend a dead end into
// a distant field, a cliff, the railway or the river.
function inhabitedLanes(roads, houses, survey) {
  const kept = new Set(),
    served = new Set(),
    gaps = new Map()
  function edge(a, b, road) {
    if (!gaps.has(a)) gaps.set(a, [])
    gaps.get(a).push([b, road])
  }
  for (const road of roads) {
    const [x, z, u, v, width] = road
    const s = (x + u) / 2,
      t = (z + v) / 2
    const a = x + ',' + z,
      b = u + ',' + v
    if (houses.some((h) => (h[1] - s) ** 2 + (h[2] - t) ** 2 < 72 ** 2)) {
      kept.add(road)
      served.add(a)
      served.add(b)
      continue
    }
    const length = Math.hypot(u - x, v - z)
    if (Math.abs(survey.elevation(x, z) - survey.elevation(u, v)) > 0.18 * length) continue
    const radius = (length + width) / 2
    if (!rightOfWay(s, t, radius) || !clearBank(survey, s, t, radius, 42)) continue
    edge(a, b, road)
    edge(b, a, road)
  }
  function link(start, at, path) {
    if (path.length && served.has(at)) {
      if (at !== start) for (const road of path) kept.add(road)
      return
    }
    if (path.length === 3) return
    for (const [next, road] of gaps.get(at) ?? [])
      if (!path.includes(road)) link(start, next, [...path, road])
  }
  for (const node of gaps.keys()) if (served.has(node)) link(node, node, [])
  return kept
}

function layOut(pages, { roads, squares, big }, houses, survey) {
  // A rear garden should yield to its neighbour's farmyard. A path
  // leads back to the exact bend that supplied the house's frontage.
  for (const [, s, t, , , , , , bed] of houses) {
    if (!bed) continue
    const tint = Math.abs(Math.sin(s * 3.71 + t * 7.03))
    index(pages, bed[0], bed[1], bed[2] * 0.49, bed[3] * 0.5, bed[4], 2, tint)
  }
  for (const [kind, s, t, w, , d, a, , , gate] of houses) {
    if (gate) {
      const [x, z] = gate
      const length = Math.hypot(s - x, t - z)
      if (length > d * 0.5 + 6) {
        index(pages, (s + x) / 2, (t + z) / 2, length / 2, 1.24, Math.atan2(t - z, x - s), 1, 0.81)
      }
    }
    index(pages, s, t, w * 0.55 + 1, d * 0.56 + 3, a, 1, kind === 4 ? 0.66 : 0.88)
  }
  if (houses.length === 1) return
  for (const [x, z, u, v, width] of inhabitedLanes(roads, houses, survey)) {
    const s = (x + u) / 2,
      t = (z + v) / 2
    index(pages, s, t, Math.hypot(u - x, v - z) / 2, width / 2, Math.atan2(z - v, u - x), 0)
    if (big && width >= 6) index(pages, x, z, 0, 9, 0, 3)
  }
  for (const [s, t, r] of squares) {
    if (!houses.some((h) => (h[1] - s) ** 2 + (h[2] - t) ** 2 < 70 ** 2)) continue
    index(pages, s, t, 0, r, 0, 0)
    index(pages, s, t, 0, 11, 0, 3)
  }
}

function drawPage(page, data) {
  const start = page.slot * stride
  data.fill(0, start, start + stride)
  const x = page.i * span - step * 0.5,
    z = page.j * span - step * 0.5
  for (const { s, t, c, k, w, d, dx, dz, type, tint } of page.items) {
    const right = Math.min(size, 1 + Math.floor((s - x + dx) / step))
    const bottom = Math.min(size, 1 + Math.floor((t - z + dz) / step))
    const left = Math.max(0, Math.ceil((s - x - dx) / step))
    for (let j = Math.max(0, Math.ceil((t - z - dz) / step)); j < bottom; j++) {
      const b = z - t + j * step
      for (let i = left; i < right; i++) {
        const a = x - s + i * step
        const at = start + 4 * (j * size + i)
        if (type === 3) {
          const lamp = Math.max(0, 1 - Math.sqrt(a * a + b * b) / d)
          data[at + 3] = Math.max(data[at + 3], Math.round(255 * lamp ** 3))
          continue
        }
        const u = Math.abs(a * c - b * k) - w,
          v = a * k + b * c
        if (type === 0) {
          const end = Math.max(0, u)
          // Signed distance to the kerb, clamped four metres either side.
          const q = d - Math.sqrt(end * end + v * v)
          if (q > -4) data[at] = Math.max(data[at], Math.min(255, Math.round((q + 4) * 31.875)))
        } else {
          const edge = Math.max(u, Math.abs(v) - d)
          if (edge > 2) continue
          const amount = Math.min(255, Math.round(85 * (2 - edge)))
          if (amount < data[at + 1]) continue
          data[at + 1] = amount
          // Crop rows are broad enough to survive a low oblique pass.
          let colour = tint
          if (type === 2) {
            const beds = tint > 0.7 ? 0.59 + 0.12 * Math.cos((v + d) * 1.41) : 0.15 + 0.4 * tint
            colour = edge > -1.7 ? 0.045 : beds
          }
          // Premultiply the palette coordinate. Filtering a gravel edge
          // against an empty texel must not turn it into green grass.
          data[at + 2] = Math.round(amount * colour)
        }
      }
    }
  }
}

// Bound storage by the most populated neighbourhood. Grouping camera
// addresses four across includes every possible position between updates.
function capacity(pages) {
  const n = new Map()
  let max = 1
  for (const { i, j } of pages.values()) {
    for (let x = Math.floor((i - reach) / 4); x <= Math.floor((i + reach) / 4); x++) {
      for (let z = Math.floor((j - reach) / 4); z <= Math.floor((j + reach) / 4); z++) {
        const id = key(x, z),
          count = (n.get(id) ?? 0) + 1
        max = Math.max(max, count)
        n.set(id, count)
      }
    }
  }
  return max
}

export function lanes(survey) {
  const pages = new Map()
  const uniforms = { villageIndex: { value: null }, villageLots: { value: null } }
  function finish(renderer) {
    const count = capacity(pages)
    if (count > 255) throw new Error('Village page index exhausted')
    const lookup = new Uint8Array(64 * 64),
      data = new Uint8Array(count * stride)
    const index = new T.DataTexture(lookup, 64, 64, T.RedFormat)
    const lots = new T.DataArrayTexture(data, size, size, count)
    lots.minFilter = lots.magFilter = T.LinearFilter
    lots.name = 'Lanes and gardens'
    index.name = 'Village pages'
    uniforms.villageIndex.value = index
    uniforms.villageLots.value = lots
    const free = Array.from({ length: count }, (_, i) => count - i - 1)
    let lastX, lastY, lastInfo
    const active = (p, i, j) => Math.abs(p.i - i) <= reach && Math.abs(p.j - j) <= reach
    return ({ s, t }) => {
      const i = bin(s),
        j = bin(t)
      const restore = lastInfo !== renderer?.info
      if (lastX === i && lastY === j && !restore) return
      let changed = lastX === undefined || restore,
        upload = changed
      lastX = i
      lastY = j
      lastInfo = renderer?.info
      for (const p of pages.values()) {
        if (p.slot < 0 || active(p, i, j)) continue
        free.push(p.slot)
        p.slot = -1
        lookup[address(p.i, p.j)] = 0
        changed = true
      }
      for (const p of pages.values()) {
        if (p.slot >= 0 || !active(p, i, j)) continue
        p.slot = free.pop()
        lookup[address(p.i, p.j)] = p.slot + 1
        drawPage(p, data)
        lots.addLayerUpdate(p.slot)
        changed = upload = true
      }
      // A replacement context also needs every still-resident layer.
      if (restore) lots.clearLayerUpdates()
      if (changed) index.needsUpdate = true
      if (upload) lots.needsUpdate = true
    }
  }
  return { uniforms, village: (plan, houses) => layOut(pages, plan, houses, survey), finish }
}

export const laneSurface = /* glsl */ `
  uniform sampler2D villageIndex;
  uniform highp sampler2DArray villageLots;
  float ruralPlots(inout vec3 ground, vec2 st, float bank, float height, float extent,
                   vec4 detail, vec4 speck) {
    float distanceM=max(abs(st.x-here.x),abs(st.y-here.z));
    if(distanceM>=${reach * span}. || bank<29. || height>1980.) return 0.;
    vec2 cell=floor(st/${span}.);
    float slot=round(texelFetch(villageIndex,ivec2(cell)&63,0).r*255.);
    if(slot<1.)return 0.;
    vec2 uv=((st-cell*${span}.)/${step}+1.)/${size}.;
    vec4 ink=textureLod(villageLots,vec3(uv,slot-1.),0.);
    if(max(ink.r,ink.g)<=0.)return 0.;
    float fade=(1.-smoothstep(3240.,${reach * span}.,distanceM))*smoothstep(29.,42.,bank);
    fade*=smoothstep(8.,16.,min(abs(bank-${railway}.),abs(bank-${towpath}.)));
    fade*=1.-smoothstep(1930.,1980.,height);
    float m=ink.b/max(ink.g,.00392);
    vec3 turf=mix(vec3(.119,.228,.101),vec3(.476,.541,.243),smoothstep(.0,.48,m));
    vec3 soil=mix(vec3(.382,.254,.143),vec3(.607,.514,.345),smoothstep(.48,.91,m));
    vec3 plot=mix(turf,soil,smoothstep(.417,.578,m));
    float stone=.856+.212*speck.g+.084*detail.a;
    plot*=stone*(.916+.144*detail.b);
    ground=mix(ground,plot,.84*ink.g*fade);
    float halfPixel=clamp(.47*extent,.37,3.);
    float kerb=8.*ink.r-4.+(speck.a-.5)*.49;
    float lane=smoothstep(-halfPixel,halfPixel,kerb);
    float verge=smoothstep(-2.-halfPixel,-.31+halfPixel,kerb);
    vec3 paving=vec3(.594,.526,.42)*stone;
    paving*=.93+.09*smoothstep(.46,2.,kerb);
    ground=mix(ground,ground*.67,verge*fade);
    ground=mix(ground,paving,lane*fade);
    return ink.a*fade;
  }
`
