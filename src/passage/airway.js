import area from './region.json' with { type: 'json' }
import bends from './valleys.json' with { type: 'json' }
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

// Preserve the old distances and fuel quotes on signed bills. The live
// navigator always uses the new survey, even on a voyage resumed mid-leg.
export const originalAirway = (from, to) => airway(from, to, {})

export function airway(from, to, survey = bends) {
  const points = [from]
  if (from.id === basin.id || to.id === basin.id) {
    const outbound = from.id === basin.id
    const branch = outbound ? to : from
    const junction = branch.via ?? joins[branch.id]
    const valley = junction?.valley ?? (junction ?? branch).name
    const via = [bergtor, ...(survey[valley] ?? [])]
    if (junction) via.push(junction)
    points.push(...(outbound ? via : via.reverse()))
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
function turnLead(a, b, ship, rate) {
  const dot = clamp(a.s * b.s + a.t * b.t, -0.98, 1)
  const radius = (Math.max(0, ship.airspeed) * rate) / (4.25 * deg)
  return Math.min(8500, radius * (Math.sqrt((1 - dot) / (1 + dot)) + 0.06)) * (1 + dot)
}

// Seconds of play to the same turn line used by the helm. Don't promise
// an arrival time at the far mast across an unflown series of turns.
export function turnEstimate({ ship, rate, compression }, { leg: a, next: b, ground, turn }) {
  if (rate !== compression || Math.abs(ship.order - ship.airspeed) > 0.75) return null
  if (!b || turn == null || Math.abs(turn) > 1.2 || Math.abs(ship.turn) > 0.35) return null
  const s = a.s + b.s,
    t = a.t + b.t
  const speed = ground.s * s + ground.t * t
  if (speed < 0.1) return null
  const distance = (a.end.s - ship.s) * s + (a.end.t - ship.t) * t - turnLead(a, b, ship, rate)
  return Math.max(0, distance) / speed / rate
}

export function currentLeg(path, ship, rate) {
  const start = path.points[0],
    end = path.points.at(-1)
  for (let i = 0; i < path.legs.length - 1; i++) {
    const a = path.legs[i],
      b = path.legs[i + 1]
    const ds = a.end.s - ship.s,
      dt = a.end.t - ship.t
    const inbound = ds * a.s + dt * a.t
    const outbound = ds * b.s + dt * b.t
    // A captain over the ridge may pass a turn well to one side. Retire
    // it once astern on either arm or on the direct port-to-port track.
    const direct = ds * (end.s - start.s) + dt * (end.t - start.t)
    if (inbound <= 0 || outbound <= 0 || direct <= 0) continue
    if (inbound + outbound > turnLead(a, b, ship, rate)) return a
  }
  return path.legs.at(-1)
}
