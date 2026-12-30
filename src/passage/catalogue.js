// The prices also validate historical purchases. Keep the tuning and the
// figures on the maker's plates together, independent of the shop UI.
export const equipment = Object.freeze({ trim: 280 })
// Each differential limits changes to engine order (m/s), heading (°)
// and climb (m/s). Neither drive overrides position or scoring.
export const instruments = [
  { name: 'Mk I', price: 300, motor: 1.55, helm: 8, lift: 0.82, servo: 0.66, feedback: 0.084 },
  { name: 'Mk II', price: 900, motor: 4.7, helm: 18, lift: 1.94, servo: 2.18, feedback: 0.16 },
]

function gyrostat(grade, benefit) {
  const part = instruments[grade - 1]
  return {
    id: 'boreas-' + grade,
    family: 'boreas',
    grade,
    requires: grade > 1 ? 'boreas-' + (grade - 1) : null,
    name: 'Boreas Gyrostat ' + part.name,
    model: part.name,
    price: part.price,
    benefit,
    notes: `Park into the wind at a drop site. Press U at the helm to hold the hatch in place. Steer to take over. Limits are ±${part.motor} m/s engine order, ±${part.helm}° heading and ±${part.lift} m/s climb.`,
  }
}

export const catalogue = [
  {
    id: 'trim',
    family: 'trim',
    name: 'Trim assist',
    price: equipment.trim,
    benefit: 'Suggests balanced cargo positions.',
    notes:
      'At the freight hatch, a star marks a balanced placement. Press F for alternatives. Move the hook to the suggested bay, turn the case if needed and lower it.',
  },
  gyrostat(1, 'Holds the hatch over a drop site.'),
  gyrostat(2, 'Counters stronger gusts during drops.'),
]
