import { Vector3 } from 'three'

// The two facets immediately forward of station 44, between the elevator
// console and chart table. Z is positive to port in ship-local space.
// See coachwork.py and the hinged panes in car_lining.casements().
export const station = 43.24
// Feet stay on the bridge floor beside the chart table. Brace at the
// sill, with the eye just past the glass and the barrel in free air.
export const stance = 0.96
export const lean = 1.89
export const sweep = (72 * Math.PI) / 180
const tangent = Math.tan(sweep)
export const sideName = (side) => (side > 0 ? 'Port' : 'Starboard')
export const normalYaw = (side) => (side > 0 ? Math.PI : 0)
export const eye = (nav, side) => new Vector3(station - 125, nav.bridge.floor + 1.6, side * lean)

export function atWindow(walk) {
  if (!walk.active || !walk.onBridge || walk.climb || walk.air || walk.level) return 0
  if (walk.x < 41.2 || walk.x > 45.48 || Math.abs(walk.y) < 0.4) return 0
  return -Math.sign(walk.y)
}

const cant = Math.PI / 12
const middle = -81
const base = -19.86
const height = 1.34
const front = (t) => middle - (5.74 + 0.26 * t) * Math.sin(cant)
const width = (t) => 1.8 + 0.15 * t

// Check the line of the shouldered rifle through the canted opening.
// At full lean the stock crosses that plane just behind the eye, so
// the intersection can be negative. Return the muzzle distance, or zero
// if the stock, sight line or barrel would catch on the frame.
export function aperture(side, origin, ray) {
  const out = ray.z * side
  const z = origin.z * side
  if (out <= 0 || z < 0.85 || z > lean + 0.01 || Math.abs(ray.x) > out * tangent + 1e-8) return 0
  let d = 0
  for (let i = 0; i < 4; i++) {
    const t = (origin.y + d * ray.y - base) / height
    const u = (origin.x + d * ray.x - middle) / (front(t) - middle)
    d = (width(t) * (1 - u * (1 - Math.cos(cant))) - z) / out
  }
  const x = origin.x + d * ray.x
  const t = (origin.y + d * ray.y - base) / height
  if (t <= 0.064 || t >= 0.93 || x <= front(t) + 0.066 || x >= middle - 0.066) return 0

  // The lifted pane is almost horizontal. The bottom pane folds down
  // and away. Check the outside edges and brass grips of both leaves.
  const edge = ray.x < 0 ? -82.53 : -81.03
  const along = ray.x ? (edge - origin.x) / ray.x : Infinity
  // Both pivots follow the taper of the car. Measure out from the eye
  // station normal to that facet so a diagonal can clear the nearer corner.
  const slope = (width(1) * (1 - Math.cos(cant))) / (middle - front(1))
  const offset = z - slope * (origin.x - (station - 125))
  const travel = out - slope * ray.x
  const top = Math.min(along, (2.62 - offset) / travel)
  const bottom = Math.min(along, (2.45 - offset) / travel)
  const underside = -19.78 - Math.max(0, offset + bottom * travel - 2) * 1.17
  if (origin.y + top * ray.y > -18.695 || origin.y + bottom * ray.y < underside) return 0
  return Math.max(d, 0.84)
}
