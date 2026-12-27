function ramp(low, high, value) {
  const x = Math.max(0, Math.min(1, (value - low) / (high - low)))
  return x * x * (3 - 2 * x)
}

// Artistic exposure for a fixed display. Direction and phase come from the
// observer. Direct lunar light is zero whenever its centre is below the horizon.
export function naturalLight({ sun, moon }) {
  const elevation = sun.geometric
  const daylight = ramp(-7, 17, elevation)
  const civil = ramp(-6, 1, elevation)
  const nautical = ramp(-12, -4, elevation)
  const twilight = ramp(-18, -9, elevation)
  const sunset = nautical * (1 - ramp(1, 16, elevation))
  const solar = ramp(-sun.angularRadius, 1, sun.elevation) * (0.34 + 0.66 * ramp(0, 24, elevation))
  const lunar = moon.fraction ** 2.5 * ramp(0, 14, moon.elevation) * (1 - civil)
  const diffuse = 0.02 * twilight + 0.07 * nautical + 0.29 * civil + 0.62 * daylight
  return { daylight, civil, nautical, twilight, sunset, solar, lunar, diffuse }
}
