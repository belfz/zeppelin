// Camera layers only. Collision, shadow casters and the removable panels retain
// their physical state. The long centre aisle remains visible from either end.
const rooms = 1,
  cockpit = 2,
  fittings = 3,
  freight = 4,
  forward = 5,
  aft = 6,
  fabric = 7,
  machinery = 8
const bit = (layer) => 1 << layer
const all = (1 << 9) - 1

export function assignLayers(ship) {
  for (const root of ship.children) {
    const name = root.name
    root.traverse((node) => {
      if (!node.isMesh) return
      let layer = 0
      if (root.userData.passengerDeck) {
        if (!name.startsWith('Cabins_saloon')) layer = rooms
        // Keep walls, openings and diffusers at the ends of the long aisle.
        else if (['Satin brass', 'Walnut rails'].includes(node.material.name)) layer = fittings
      } else if (root.userData.switchCircuit) {
        layer = root.userData.bridgeSwitch ? cockpit : name.includes('cargo') ? freight : 0
      } else if (/^(Rudder_elevator|Control_car_switch)/.test(name)) layer = cockpit
      else if (/^(Removable|Bow|Stern)_(Port|Starboard)$/.test(name)) layer = fabric
      else if (
        /^(Diesel|Rotor|Mooring|Lower_rudder|Upper_rudder|Port_stabilizer|Starboard_stabilizer)/.test(name)
      )
        layer = machinery
      else if (/^(Ring|Cell)_/.test(name)) {
        const station = Number(name.split('_')[1])
        const x = name.startsWith('Ring') ? station : 247.5 - station * 15
        layer = x < 75 ? forward : x > 105 ? aft : 0
      } else if (
        root.userData.consignment ||
        /^Cargo_(bay|guarded|independent|cable|frame|inspection|Inspection|Tool|cell)/.test(name)
      )
        layer = freight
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
  if (station > 111 || station < 48) mask &= ~bit(fittings)
  if (station > 67) mask &= ~bit(cockpit)
  if (station < 62) mask &= ~(bit(freight) | bit(aft))
  if (station > 107) mask &= ~bit(forward)
  // Inside the closed working envelope the linen backing hides the outer
  // fabric and engines. Keep them around both the glazing and the ladder.
  if (station > 100) mask &= ~(bit(fabric) | bit(machinery))
  return mask
}
