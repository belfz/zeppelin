import area from './region.json' with { type: 'json' }
import { bearing, clamp, deg, geographic, mix, ports, rangeToPort } from './route.js'

// The survey stops inside the post grid, with room for the visible
// terrain rings beyond the turn-back warning at every edge.
export const sheet = { west: -26000, east: 326000, south: -79000, north: 140000 }
export function chartEdge(ship) {
  const { north, east } = geographic(ship)
  return Math.min(sheet.north - north, north - sheet.south, east - sheet.west, sheet.east - east)
}

const basin = ports.falkenau
export const saddle = { name: 'Hochgrat', s: basin.s, t: basin.t + area.saddle }
export const bergtor = { name: 'Bergtor', s: basin.s, t: basin.t + area.bergtor }
export const joins = {
  seeburg: { name: 'Rosenfeld', s: area.rosenfeld, t: 0 },
  valdora: { name: 'Bellacosta', s: area.bellacosta, t: 0 },
}
export const highlands = [
  { ...area.brunnsee, name: 'Brunnsee' },
  { ...area.sonnenjoch, name: 'Sonnenjoch' },
  { ...area.kronsee, name: 'Kronsee' },
]

// Drop fields join the southern end of the saddle directly. The old
// through line remains a single 300 km leg in either direction.
export function airway(from, to) {
  const points = [from]
  if (from.id === basin.id) {
    points.push(bergtor)
    if (joins[to.id]) points.push(joins[to.id])
  } else if (to.id === basin.id) {
    if (joins[from.id]) points.push(joins[from.id])
    points.push(bergtor)
  }
  points.push(to)
  let length = 0
  const legs = []
  for (let i = 1; i < points.length; i++) {
    const start = points[i - 1],
      end = points[i]
    const distance = rangeToPort(start, end)
    if (!distance) continue
    const s = (end.s - start.s) / distance,
      t = (end.t - start.t) / distance
    legs.push({ start, end, s, t, distance, at: length, course: bearing(s, t) })
    length += distance
  }
  return { points, legs, length }
}

export function voyagePath(run) {
  const start = run.delivery?.direct ? run.job.site : ports[run.from]
  return airway(start, run.dropTarget || ports[run.to])
}

export function pointAlong(path, metres) {
  const leg = path.legs.find((l) => metres < l.at + l.distance) || path.legs.at(-1)
  const u = clamp((metres - leg.at) / leg.distance, 0, 1)
  return { s: mix(leg.start.s, leg.end.s, u), t: mix(leg.start.t, leg.end.t, u) }
}

// Fly-by turn lead at the captain's selected clock rate. A fixed bisector
// through each junction makes the active leg recoverable from position
// alone, including after a reload or a change of destination.
export function currentLeg(path, ship, rate) {
  for (let i = 0; i < path.legs.length - 1; i++) {
    const a = path.legs[i],
      b = path.legs[i + 1]
    const dot = clamp(a.s * b.s + a.t * b.t, -0.98, 1)
    const distance = ((a.end.s - ship.s) * (a.s + b.s) + (a.end.t - ship.t) * (a.t + b.t)) / (1 + dot)
    const radius = (Math.max(0, ship.airspeed) * rate) / (4.25 * deg)
    const lead = Math.min(8500, radius * (Math.sqrt((1 - dot) / (1 + dot)) + 0.06))
    if (distance > lead) return a
  }
  return path.legs.at(-1)
}
