import { Vector3 } from 'three'

// The two facets immediately forward of station 44, between the elevator
// console and chart table. Z is positive to port in ship-local space.
// See car() in airship.py and the hinged panes in car_lining.casements().
export const station = 43.24
export const stance = 0.96
export const sideName = (side) => (side > 0 ? 'Port' : 'Starboard')
export const normalYaw = (side) => (side > 0 ? Math.PI : 0)
export const eye = (nav, side) => new Vector3(station - 125, nav.bridge.floor + 1.66, side * stance)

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

// Intersect the actual canted aperture. Both panes and the meeting
// rails swing away. Only the jambs, the sill and the raised leaf remain.
// Return the range to free air, or zero when steel or joinery intervenes.
export function aperture(side, origin, ray) {
  if (!side || ray.z * side <= 0 || origin.z * side < 0.85) return 0
  let d = 0
  for (let i = 0; i < 4; i++) {
    const t = (origin.y + d * ray.y - base) / height
    const u = (origin.x + d * ray.x - middle) / (front(t) - middle)
    d = (width(t) * (1 - u * (1 - Math.cos(cant))) - side * origin.z) / (side * ray.z)
  }
  const x = origin.x + d * ray.x
  const t = (origin.y + d * ray.y - base) / height
  // Clear the raised upper leaf and its handle.
  const reach = (2.51 - side * origin.z) / (side * ray.z)
  if (origin.y + reach * ray.y > -18.7) return 0
  return d > 0 && t > 0.064 && t < 0.93 && x > front(t) + 0.066 && x < middle - 0.066 ? d : 0
}
