import centres from './parishes.json' with { type: 'json' }
import { districts } from './basin.js'
import { hamlet } from './hamlets.js'
import { crossings } from './crossings.js'
import { outposts } from './drop/outposts.js'
import { clearBank, fieldEdge } from './field-edges.js'
import { besideCustomsRoad } from './roadbed.js'
import { ports } from './route.js'

// A parish records the old village centres to the nearest metre, with
// independent starting seeds for the lanes and the surrounding stands.
// Changing a farm in one valley cannot move the next town or forest.
export function randomStream(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

const fields = Object.values(outposts).map(({ site }) => site)
const city = ports.falkenau

export function rightOfWay(s, t, r) {
  const ds = Math.min(Math.abs(s), Math.abs(s - ports.valdora.s))
  if (ds < 900 + r && Math.abs(t) < (ds < 405 + r ? 505 : 124) + r) return false
  if (Math.abs(s - city.s) < 190 + r && Math.abs(t - city.t) < 3400 + r) return false
  for (const p of fields)
    if ((s - p.s) ** 2 + (t - p.t) ** 2 < (p.radius + 22 + r) ** 2) return false
  for (const [x, z, k, , left, right] of crossings) {
    const v = t - z
    if (v > left - 60 && v < right + 60 && Math.abs(s - x - k * v) < 46 + 1.3 * r) return false
  }
  return !besideCustomsRoad(s, t, r)
}

// Check opposite corners too. The change along only one diagonal of a
// roof can be zero even on a steep slope. The coarse survey controls
// the far foundation, the 16 m displacements control the Lark pass.
export function buildable(terrain, grain, city, s, t, w, h, d, yaw) {
  const survey = terrain.survey ?? terrain
  const radius = 0.56 * Math.sqrt(w * w + d * d) + 0.1
  if (!rightOfWay(s, t, radius)) return false
  const bank = survey.waterline(s, t)
  const y = survey.elevation(s, t)
  if (bank < 34 || y > 1930) return false
  if (bank < 190 && !clearBank(survey, s, t, radius, 27)) return false
  // The city owns its continuous paved surface. In the countryside
  // preserve the farm tracks that run between the kitchen gardens.
  if (!city && y < 1750 && fieldEdge(grain, s, t, radius) < 0) return false
  const ground = terrain.inlandElevation ?? survey.elevation
  const base = ground(s, t)
  const a = Math.cos(yaw),
    b = Math.sin(yaw)
  const limit = Math.min(h * 0.29, 4)
  for (let i = -1; i <= 1; i += 2) {
    for (let j = -1; j <= 1; j += 2) {
      const x = s + (i * w * a + j * d * b) * 0.5
      const z = t + (j * d * a - i * w * b) * 0.5
      if (Math.abs(survey.elevation(x, z) - y) > limit || Math.abs(ground(x, z) - base) > limit)
        return false
    }
  }
  return true
}

export function parishes(survey, sites) {
  // Register all streets before awarding any lots, including places
  // that straddle the join between two independently drawn sectors.
  return districts().map((region) => {
    const { woods, towns = [], hamlets = [] } = centres[region.s + ',' + region.t]
    const plans = []
    function plan([s, t, seed], big) {
      const rand = randomStream(seed)
      const village = hamlet(s, t, big, rand() * 2 - 1, survey, rand)
      for (const road of village.roads) sites.street(...road)
      for (const square of village.squares) sites.square(...square)
      plans.push({ ...village, s, t, big })
    }
    for (const pin of towns) plan(pin, true)
    for (const pin of hamlets) plan(pin, false)
    return { ...region, woods, plans }
  })
}
