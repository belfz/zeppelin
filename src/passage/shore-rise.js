import { crossings } from './crossings.js'
import { outposts } from './drop/outposts.js'
import { clamp, ports, ramp } from './route.js'

// Only the dry side of the water survey can gain height. One bank
// sample is an unsigned byte in 1/64 m steps. The ship, the scout and
// the local GPU chart use the same post, even at the edge of a cell.
export const shelfLimit = 255 / 64
// The first tree is 34 chart metres inland. Keep a second diagonal
// of undisturbed ground before any registered root or foundation.
export const shelfEnd = 26.5
const sites = Object.values(outposts).map((o) => o.site)
const masts = Object.values(ports)

// Keep the rockwork outside masonry footings, the three sockets and
// the drop clearings. The towpath and railway start much farther inland.
function reservation(s, t) {
  let k = 1
  for (const [x, y, skew, , a, b] of crossings) {
    if (Math.abs(s - x) > 1200) continue
    const v = t - y
    k = Math.min(k, ramp(24, 52, Math.max(Math.abs(s - x - skew * v), a - v, v - b)))
  }
  for (const p of sites) {
    const r = p.radius + 42
    k = Math.min(k, ramp(r * r, (r + 96) ** 2, (s - p.s) ** 2 + (t - p.t) ** 2))
  }
  for (const p of masts) k = Math.min(k, ramp(780 ** 2, 1160 ** 2, (s - p.s) ** 2 + (t - p.t) ** 2))
  return k
}

// Use the same signed gradient, inland distances and rise as lake.scarp.
// A dry shelf and the coloured, submerged part of the bank therefore
// change character together as a gravel beach becomes a rocky cut.
export function bankScarp({ waterline, elevation }, s, t) {
  const u = waterline(s + 86, t) - waterline(s - 86, t)
  const v = waterline(s, t + 86) - waterline(s, t - 86)
  const scale = 1 / Math.max(0.02, Math.sqrt(u * u + v * v))
  const h = elevation(s, t)
  const rise = elevation(s + u * scale * 614, t + v * scale * 614) - h
  const wall = elevation(s + u * scale * 1080, t + v * scale * 1080) - h
  return ramp(7, 132, Math.max(rise, wall * 0.51))
}

// The largest signed gradient in a shoreline chart square is 1.663.
// At 3 m spacing a triangle can reach at most 7.06 m farther into
// the water than a vertex. Reserve that span under the wet material.
export function shelfByte(survey, s, t) {
  const d = survey.waterline(s, t)
  if (d <= 7.5 || d >= shelfEnd) return 0
  const reserved = reservation(s, t)
  if (!reserved) return 0
  const scarp = bankScarp(survey, s, t)
  const bend = Math.sin(s * 0.023 + t * 0.032) + 0.7 * Math.sin(s * 0.054 - t * 0.009)
  const breakage = Math.sin(s * 0.107 - t * 0.169 + bend) + 0.62 * Math.sin(s * 0.212 + t * 0.296)
  const ledge =
    ramp(0.05, 0.95, scarp + 0.24 * bend + 0.11 * breakage) *
    (0.165 + 0.835 * ramp(0.04, 0.77, scarp))
  const lip = ramp(7.5, 15 + 1.6 * bend, d) * (0.38 + 0.06 * breakage)
  const shoulder = ramp(11.9 + 1.5 * bend, 19.8 + 1.8 * bend, d) * (0.49 + 0.12 * bend)
  const gouge = 1 - ramp(18.9 + 1.33 * breakage, shelfEnd, d)
  const low = ramp(11 + 1.1 * bend, 16.3 + 1.2 * breakage, d)
  const crown = ramp(15.8 + breakage, 19.2 + breakage, d)
  const cut = (low * 1.41 + crown * 1.1) * (0.93 + 0.084 * breakage)
  const metres = (lip + shoulder + ledge * cut) * gouge * reserved
  return clamp(Math.round(metres * 64), 0, 255)
}

export function withShelves(relief) {
  const { survey, elevation, ceiling } = relief
  const bank = (s, t) => shelfByte(survey, s, t)
  return {
    ...relief,
    bank,
    inlandElevation: elevation,
    elevation: (s, t) => elevation(s, t) + bank(s, t) / 64,
    ceiling: (s0, t0, s1, t1) =>
      ceiling(s0, t0, s1, t1) + (survey.nearShore(s0, t0, s1, t1) ? shelfLimit : 0),
  }
}
