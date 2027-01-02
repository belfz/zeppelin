import { Body, GeoMoon, GeoVector, KM_PER_AU } from 'astronomy-engine'

export const sunKm = 695700
export const moonKm = 1737.4
// Astronomy Engine's eclipse model uses 88 km of effective atmosphere.
const earthKm = 6371 + 88
const rad = Math.PI / 180

// Fraction of the first disc's area hidden by the second. Resolve containment
// before constructing the common chord (including concentric annular discs).
export function obscuration(source, mask, separation) {
  if (separation >= source + mask) return 0
  if (separation <= Math.abs(source - mask)) return Math.min(1, (mask / source) ** 2)
  const r = mask / source
  const d = separation / source
  const x = (d * d + (1 - r) * (1 + r)) / (2 * d)
  const height = Math.sqrt(Math.max(0, 1 - x * x))
  const area = Math.atan2(height, x) + r * r * Math.atan2(height, d - x) - d * height
  return Math.max(0, Math.min(1, r * r, area / Math.PI))
}

// Integrate the same soft edge used on the Moon over the whole lunar disc.
// Each concentric circle contributes its area times the change in smoothstep
// across that band. This also handles a penumbral graze or full immersion.
function moonlight(distance, umbra, penumbra) {
  if (distance + 1 <= umbra) return 0
  let blocked = 0,
    previous = 0
  // Sample both boundaries. A midpoint-only sum would remove the last
  // illuminated segment a couple of minutes ahead of full immersion.
  const steps = 32
  for (let i = 0; i <= steps; i++) {
    const t = Math.min(1, (i + 0.5) / steps)
    const weight = t * t * (3 - 2 * t)
    const radius = umbra + (penumbra - umbra) * (i / steps)
    blocked += (weight - previous) * obscuration(1, radius, distance)
    previous = weight
  }
  return 1 - blocked
}

// Intersect the Sun–Earth shadow cone with the plane through the Moon.
// Parallax moves the Moon and its shadow together. Comparing the apparent
// Moon with the observer's antisolar point would displace it by up to 1°.
export function lunarShadow(time, horizon, moon) {
  const sun = GeoVector(Body.Sun, time, true)
  const m = GeoMoon(time)
  const ratio = -(m.x * sun.x + m.y * sun.y + m.z * sun.z) / sun.Length() ** 2
  const scale = KM_PER_AU / moonKm
  const dx = -(m.x + ratio * sun.x) * scale
  const dy = -(m.y + ratio * sun.y) * scale
  const dz = -(m.z + ratio * sun.z) * scale
  const distance = Math.hypot(dx, dy, dz)
  const penumbra = (earthKm + ratio * (earthKm + sunKm)) / moonKm
  if (distance >= penumbra + 1) return null
  const umbra = (earthKm + ratio * (earthKm - sunKm)) / moonKm

  // J2000 → local north, west, up → right and up in the exact tangent
  // frame used to texture the lunar disc. All lengths are in lunar radii.
  const [north, west, up] = [0, 1, 2].map(
    (i) => dx * horizon[0][i] + dy * horizon[1][i] + dz * horizon[2][i],
  )
  const az = moon.azimuth * rad
  const el = moon.geometric * rad
  return {
    x: -north * Math.sin(az) - west * Math.cos(az),
    y: up * Math.cos(el) - (north * Math.cos(az) - west * Math.sin(az)) * Math.sin(el),
    umbra,
    penumbra,
    transmission: moonlight(distance, umbra, penumbra),
  }
}
