// Prices also validate historical purchases. The drive settings stay
// independent of the instructions shown in the market.
export const equipment = Object.freeze({ trim: 280, sight: 240, lark: 4200 })
// Each differential limits changes to engine order (m/s), heading (°)
// and climb (m/s). Neither drive overrides position or scoring.
export const instruments = [
  { name: 'Mk I', price: 300, motor: 1.55, helm: 8, lift: 0.82, servo: 0.66, feedback: 0.084 },
  { name: 'Mk II', price: 900, motor: 4.7, helm: 18, lift: 1.94, servo: 2.18, feedback: 0.16 },
]

function gyrostat(grade, benefit, notes) {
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
    notes,
  }
}

export const catalogue = [
  {
    id: 'trim',
    family: 'trim',
    name: 'Trim assist',
    price: equipment.trim,
    benefit: 'Helps balance your cargo.',
    notes: 'A star shows where to lower each crate. Press F to see another spot.',
  },
  gyrostat(
    1,
    'Keeps the hatch over the drop site.',
    'Face the wind and stop over the target. Press U at the helm to hold position.',
  ),
  gyrostat(
    2,
    'Holds steady in stronger winds.',
    'Face the wind, stop and press U. This upgrade corrects drift faster than Mk I.',
  ),
  {
    id: 'sight',
    family: 'sight',
    name: 'S04 Drop Sight',
    price: equipment.sight,
    benefit: 'Look down from the cargo hatch.',
    notes: 'At the helm, line up the field centre with the crosshair on approach.',
  },
  {
    id: 'lark',
    family: 'lark',
    name: 'Lark scout',
    price: equipment.lark,
    benefit: 'Scout ahead. Defend Aurelia.',
    notes: 'Press E in Scout bay. Guns work only in raids. R guides you to the hook. Launch gear included.',
  },
]
