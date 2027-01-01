import lines from '../../model/lines.json' with { type: 'json' }

// The chine-to-belt span of coachwork.plated_bottom, in ship metres.
// Aim at the actual broadside below the sill, even with no armour fitted.
// The same section carries the plates, their edges and the two rivet rows.
const [sole, chine, belt, waist] = lines.gondola
export function beltPoint(angle, t, standOff = 0) {
  const u = 1 - t
  function section(i) {
    const a = chine[i] ?? 0, b = belt[i] ?? 0
    const start = (b - (sole[i] ?? 0)) * 0.5
    const end = ((waist[i] ?? 0) - a) * 0.46
    return a + (b - a) * t * t * (3 - 2 * t) + t * u * (u * start - t * end)
  }
  return [
    -81 + section(3) + (section(1) + standOff) * Math.cos(angle),
    section(0),
    (section(2) + standOff) * Math.sin(angle),
  ]
}
