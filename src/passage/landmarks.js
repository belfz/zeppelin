import area from './region.json' with { type: 'json' }

// The names on the chart identify real features of this fictional strip.
// Always in Seeburg chainage, regardless of which way the ship is travelling.
export const landmarks = [
  [0, 'Lake Constance'],
  [area.rosenfeld, 'Rosenfeld'],
  [74800, 'Twin Lakes'],
  [112000, 'St. Florian'],
  [151000, 'Silver Pass'],
  [182500, 'The Needles'],
  [223000, 'Lago Verde'],
  [area.bellacosta, 'Bellacosta'],
  [300000, 'Valdora'],
]
