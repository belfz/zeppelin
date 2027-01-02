import { clamp } from './route.js'

// Kilograms, metres and kg·m. Static stores and the moored ballast are in
// the tare. The full stock tank balances its aft and port moments. These values
// are game tuning for Aurelia, not operating limits for a real aircraft.
export const balance = Object.freeze({
  station: 125.5,
  tare: 184900,
  fuel: 4100,
  fuelStation: 125,
  fuelSide: 0.12,
  maxMass: 192000,
  foreAft: 4700,
  athwart: 3600,
})

export function weigh(freight, fuel = balance.fuel, water = [], tuning = balance) {
  const { station, tare, fuelStation, fuelSide, maxMass, foreAft, athwart } = tuning
  let mass = tare + fuel
  // Draw from the centred auxiliary tanks first. They add weight at the
  // reference station, leaving the stock tank's trim unchanged until empty.
  const stockChange = Math.min(fuel, tuning.fuel) - tuning.fuel
  let longitudinal = stockChange * (fuelStation - station)
  let lateral = stockChange * fuelSide
  let payload = 0
  function include(item) {
    mass += item.mass
    const point = item.location === 'hook' ? item.suspension : item
    longitudinal += (point.x - station) * item.mass
    lateral += point.y * item.mass
  }
  for (const tank of water) include(tank)
  for (const item of freight) {
    if (item.location !== 'secured' && item.location !== 'hook') continue
    include(item)
    // With the research cradle the shipyard transfers 300 kg of trim
    // water 72 m forward. It stays in the tare and returns to the aft
    // tank at separation. The full payload still affects fuel and lift.
    if (item.form === 'bathyscaphe') longitudinal -= 300 * 72
    payload += item.mass
  }
  // Quantize at a gram·metre so an exact decimal limit (e.g. 4.7 m
  // with 1000 kg) remains legal after floating-point subtraction.
  longitudinal = Math.round(longitudinal * 1000) / 1000 || 0
  lateral = Math.round(lateral * 1000) / 1000 || 0
  const margin = maxMass - mass
  const fore = longitudinal / foreAft
  const side = lateral / athwart
  const safe = margin >= 0 && Math.abs(fore) <= 1 && Math.abs(side) <= 1
  return { mass, margin, longitudinal, lateral, fore, side, payload, safe }
}

export function imbalance(trim) {
  if (trim.margin < 0) return 'Overweight by ' + Math.ceil(-trim.margin) + ' kg. Reduce the load.'
  if (Math.abs(trim.fore) > 1)
    return trim.fore > 0
      ? 'Stern heavy. Move a case toward the bow.'
      : 'Bow heavy. Move a case toward the stern.'
  if (Math.abs(trim.side) > 1)
    return trim.side > 0
      ? 'Starboard heavy. Move a case to port.'
      : 'Port heavy. Move a case to starboard.'
  return ''
}

// Percent of the rated envelope. Even the heaviest legal pair retains
// more than 85% of response. No hidden turn, wind or autopilot correction.
export function response(trim) {
  const load = clamp(trim.payload / (balance.maxMass - balance.tare - balance.fuel), 0, 1)
  return {
    drive: 1 - 0.12 * load,
    rudder: 1 - 0.095 * load,
    lift: 1 - 0.14 * load,
    list: clamp(trim.side, -1, 1) * 1.25,
    pitch: clamp(trim.fore, -1, 1) * 0.84,
  }
}
