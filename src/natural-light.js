function ramp(low, high, value) {
  const x = Math.max(0, Math.min(1, (value - low) / (high - low)))
  return x * x * (3 - 2 * x)
}

// The two bodies can also line up under the horizon. Fade out their
// influence as the upper limb sets, without cutting off a sunset in progress.
export function solarShadow(sun) {
  return sun.eclipse ? sun.eclipse.obscuration * ramp(-sun.angularRadius, 0, sun.elevation) : 0
}

// Scattered light falls off more gently than the beam. Even under the
// umbra, sunlight scattered from outside the shadow reaches the observer.
export function skyFill(blocked) {
  return blocked ? 0.065 + 0.935 * Math.sqrt(1 - blocked) : 1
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
  const lunar =
    moon.fraction ** 2.5 * ramp(0, 14, moon.elevation) * (1 - civil) * (moon.shadow?.transmission ?? 1)
  const diffuse = 0.02 * twilight + 0.07 * nautical + 0.29 * civil + 0.62 * daylight
  // The direct beam tracks the uncovered area. Keep the colour of
  // direct sunlight tied to its elevation even at midday.
  const blocked = solarShadow(sun)
  const fill = skyFill(blocked)
  return {
    daylight,
    civil,
    nautical,
    twilight,
    sunset: sunset * fill,
    solar: solar * (1 - blocked),
    lunar,
    diffuse: diffuse * fill,
  }
}
