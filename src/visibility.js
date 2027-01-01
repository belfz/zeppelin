import { Box3 } from 'three'

// Camera layers only. Collision, shadow casters and the removable panels retain
// their physical state. The long centre aisle remains visible from either end.
const rooms = 1,
  cockpit = 2,
  fittings = 3,
  workingDeck = 4,
  fabric = 5,
  port = 7,
  starboard = 8,
  inboard = 9,
  // Leave 10–21 for the individual passenger room reflections.
  aisleDoors = 22,
  galleyGear = 23
const bit = (layer) => 1 << layer
// Layer 6 belongs to the washstand reflection.
const occupied = bit(port) | bit(starboard) | bit(inboard)
const all = ((1 << 6) - 1) | occupied | bit(aisleDoors) | bit(galleyGear)
const accommodation = occupied | bit(rooms)
export { cockpit as cockpitLayer }
// The main view gets all the scenery. Reflection cubes only need the
// mountain silhouette and colour beneath the sky, at 64 or 128 px per face.
export const countrysideLayer = 24, horizonLayer = 25, sightLayer = 26
export function distantExterior(position, distance) {
  return distance >= 110 || position.y <= -24
}

// The two unbroken walls at ±5.7 m run from station 68 to 90. When the
// viewer and the whole object lie between the end planes, every ray to an
// object on the other side crosses a wall. Keep anything spanning an edge.
function compartment(root) {
  const { min, max } = new Box3().setFromObject(root)
  if (min.x < 68 - 125 || max.x > 90 - 125 || min.y < -16 || max.y > -13) return rooms
  if (min.z > 5.77) return port
  if (max.z < -5.77) return starboard
  if (min.z > -5.63 && max.z < 5.63) return inboard
  return rooms
}

export function assignLayers(ship) {
  for (const root of ship.children) {
    const name = root.name
    const room = root.userData.passengerDeck ? compartment(root) : rooms
    root.traverse((node) => {
      if (!node.isMesh) return
      let layer = 0
      if (root.userData.passengerDeck) {
        if (name.startsWith('Cabins_saloon')) {
          // The same mesh carries the distant trim and the public aisle.
          if (['Satin brass', 'Walnut rails'].includes(node.material.name)) layer = fittings
        } else if (/^(Passenger_switch_plates|Switch_aisle)/.test(name)) layer = fittings
        // An open or closed leaf is visible down the aisle from the cargo hold.
        else if (root.userData.slidingDoor || /^Room_\d+_aisle_plate/.test(name)) layer = aisleDoors
        else layer = room
      } else if (root.userData.galley && !/^Galley_(lining|dumbwaiter|lift|order|switch)/.test(name))
        layer = galleyGear
      else if (root.userData.bridgeSwitch || /^(Helm_|Control_car_switch)/.test(name))
        layer = cockpit
      else if (/^Removable_(Port|Starboard)$/.test(name)) layer = fabric
      else if (
        root.userData.consignment ||
        name.startsWith('Switch_cargo') ||
        /^Cargo_(bay|guarded|independent|cable|frame|inspection|Inspection|Tool|cell)/.test(name) ||
        (name.startsWith('Ring_') && Number(name.slice(5)) > 105) ||
        (name.startsWith('Cell_') && Number(name.slice(5)) <= 9)
      )
        layer = workingDeck
      node.layers.set(layer)
    })
  }
}

// The removable fabric exposes the envelope, but leaves A Deck's walls
// and roof intact. A broadside view between the end partitions cannot see
// through the near wall. Keep the floor openings and end-on aisle visible.
function cutawayLayers({ x, y, z }) {
  const beyond = Math.max(0, Math.abs(x + 46) - 11) // stations 68–90
  const inner = bit(inboard) | bit(aisleDoors)
  if (!beyond && y >= -16 && Math.abs(z) > 10)
    return all & ~(inner | bit(z > 0 ? starboard : port))
  // The roof extends four metres past both ends and over eight metres
  // past both walls. Even a ray to the floor rises less than 3.25 m to
  // reach it. Retain a margin for the orbit camera's near plane.
  const rise = y + 12.77
  if (rise > 4 && rise > beyond && 2 * rise > Math.abs(z) - 5.7) return all & ~inner
  // An oblique ray into a room must pass the aisle mouth (±1.33 m)
  // and then a doorway at least 1.2 m farther in. At that slope it can't
  // reach a side window in the 4 m lobby. The end opening is ±1.55 m,
  // so a sight line through both openings moves < 0.8 m sideways per
  // metre forward. Leave the plates and sliding leaves in the aisle.
  if (y >= -16 && Math.abs(z) > Math.max(12, 0.8 * beyond)) return all & ~bit(inboard)
  return all
}

export function visibleLayers(mode, position, distance) {
  if (mode === 'cutaway') return cutawayLayers(position)
  if (mode === 'exterior') {
    // At close range keep the actual rooms behind the tinted windows.
    return distantExterior(position, distance) ? all & ~(accommodation | bit(cockpit) | bit(fittings) | bit(aisleDoors)) : all
  }
  const station = position.x + 125
  let mask = all
  if (station > 103 || station < 55) mask &= ~accommodation
  if (station >= 68 && station <= 90 && position.y > -16 && position.y < -13) {
    if (position.z < 5.63) mask &= ~bit(port)
    if (position.z > -5.63) mask &= ~bit(starboard)
    if (Math.abs(position.z) > 5.77) mask &= ~(bit(inboard) | bit(aisleDoors))
  }
  // B Deck equipment can only be seen through the port stairwell. Keep
  // both shaft hatches, the carriage, the walls and the whole stair approach.
  // From forward of station 81 even the aftmost worktop projects onto the
  // solid floor ahead of the opening. The opposite bank has no line through it.
  if (station >= 64 && station <= 94 && position.y > -16 && position.y < -13 &&
      (station < 81 || position.z < 1.6)) mask &= ~bit(galleyGear)
  if (station > 67) mask &= ~bit(cockpit)
  // The deck is open end to end. Only the sunken control car is below
  // the sightline to the hold. Restore it before reaching the ladder rim.
  if (position.y < -18) mask &= ~(bit(workingDeck) | bit(fittings) | bit(aisleDoors))
  // The window recesses expose the outer skin well beyond the bulkhead.
  // Skip only the middle panels from the narrow aft gallery.
  if (station >= 148) mask &= ~bit(fabric)
  return mask
}
