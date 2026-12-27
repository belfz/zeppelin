// Camera layers only. Collision, shadow casters and the removable panels retain
// their physical state. The long centre aisle remains visible from either end.
const rooms = 1,
  cockpit = 2,
  fittings = 3,
  workingDeck = 4,
  fabric = 5
const bit = (layer) => 1 << layer
const all = (1 << 6) - 1

export function assignLayers(ship) {
  for (const root of ship.children) {
    const name = root.name
    root.traverse((node) => {
      if (!node.isMesh) return
      let layer = 0
      if (root.userData.passengerDeck) {
        if (name.startsWith('Cabins_saloon')) {
          // The same mesh carries the distant trim and the public aisle.
          if (['Satin brass', 'Walnut rails'].includes(node.material.name)) layer = fittings
        } else if (/^(Passenger_switch_plates|Switch_aisle)/.test(name)) layer = fittings
        else layer = rooms
      } else if (root.userData.bridgeSwitch || /^(Rudder_elevator|Control_car_switch)/.test(name))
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

export function visibleLayers(mode, position, distance) {
  if (mode === 'cutaway') return all
  if (mode === 'exterior') {
    // At close range keep the actual rooms behind the tinted windows.
    return distance < 110 ? all : all & ~(bit(rooms) | bit(cockpit) | bit(fittings))
  }
  const station = position.x + 125
  let mask = all
  if (station > 103 || station < 55) mask &= ~bit(rooms)
  if (station > 67) mask &= ~bit(cockpit)
  // The deck is open end to end. Only the sunken control car is below
  // the sightline to the hold. Restore it before reaching the ladder rim.
  if (position.y < -18) mask &= ~(bit(workingDeck) | bit(fittings))
  // The window recesses expose the outer skin well beyond the bulkhead.
  // Skip only the middle panels from the narrow aft gallery.
  if (station >= 148) mask &= ~bit(fabric)
  return mask
}
