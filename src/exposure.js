import { MathUtils as M } from 'three'
import { naturalLight } from './natural-light.js'

// Fade the daylight meter into a separate shadow response at dusk. Changing
// a cabin switch in darkness must leave the terrain beyond the glass alone.
export const bridgeDay = (diffuse) => M.smoothstep(diffuse, 0.02, 0.3)

// A Deck has two independent lamp circuits beside the windows. The
// serving pantry is just inboard of the starboard dining room.
const cabins = Array.from({ length: 12 }, (_, i) => 'cabin-' + String(i + 1).padStart(2, '0'))
const cabinIndex = (x, y) => 2 * Math.floor(((x - 68) * 6) / 22) + Number(y > 0)
function localCircuit(walk) {
  if (walk.level === 'galley') return 'galley'
  if (walk.level === 'stair' || walk.level === 'landing' || walk.level === 'boarding') return 'aisle'
  if (walk.level) return null
  if (walk.x < 64) return 'forward'
  if (walk.x >= 94) return walk.x < 100 ? 'keel' : 'cargo'
  if (Math.abs(walk.y) >= 5.7) return walk.y < 0 ? 'lounge' : 'dining'
  if (walk.x > 90.4 && walk.y >= 2) return 'dining'
  if (walk.x >= 68 && walk.x < 90 && Math.abs(walk.y) > 1.58) return cabins[cabinIndex(walk.x, walk.y)]
  return 'aisle'
}

// Begin recovering before stepping all the way into a lit aisle. Only
// blend at an opening the walker can actually see through. The whole
// corridor must not pulse as we pass a succession of dark cabins.
function nearbyLight(walk, room, circuits) {
  const { x, y } = walk
  const side = Math.abs(y)
  if (room === 'cargo')
    return M.lerp(circuits.level('keel'), circuits.cargoLightAt(x), M.smoothstep(x, 100, 107))
  const here = circuits.level(room)
  if (walk.level) return here
  if (side < 1.55 && x > 62 && x < 66)
    return M.lerp(circuits.level('forward'), circuits.level('aisle'), M.smoothstep(x, 62, 66))
  if (side < 1.55 && x > 92 && x < 96)
    return M.lerp(circuits.level('aisle'), circuits.level('keel'), M.smoothstep(x, 92, 96))
  if (x >= 68 && x < 90 && side > 0.65 && side < 2.45) {
    const i = cabinIndex(x, y)
    const door = walk.nav?.doors?.[i]
    if (door?.open > 0) {
      // The clear half-width is 64 cm. Beside the jamb the bright
      // patch falling into a dark room is a local light, not the aisle.
      const gap =
        M.smoothstep(door.open, 0.08, 0.85) * (1 - M.smoothstep(Math.abs(x - door.station), 0.22, 0.64))
      const between = M.lerp(
        circuits.level('aisle'),
        circuits.level(cabins[i]),
        M.smoothstep(side, 0.65, 2.45),
      )
      return M.lerp(here, between, gap)
    }
  }
  return here
}

// Estimate the broad field of view from the deck plan. A bulb, passing
// mullion or the crosshair never becomes a metering sample. Positive EV
// brightens. The HUD is DOM and never passes through this transform.
export function meter(mode, walk, sky, circuits, openAir = 0) {
  const { diffuse, lunar } = naturalLight(sky)
  const night = 0.26 * (1 - diffuse) * (1 - 0.5 * lunar)
  const outside = night - 0.08 * diffuse
  if (mode !== 'interior') return outside
  const { x, y, yaw, pitch, onBridge } = walk
  if (onBridge) {
    const lit = Math.max(circuits.level('bridge'), circuits.level('instruments'))
    return night + 0.19 * bridgeDay(diffuse) * (1 - lit) - 0.17 * diffuse * Math.max(0, Math.cos(pitch))
  }
  const passenger = M.smoothstep(x, 61, 67) * (1 - M.smoothstep(x, 91, 97))
  const window = M.smoothstep(Math.abs(y), 5.5, 12)
  const facing = M.smoothstep(Math.sign(y) * Math.cos(yaw) * Math.cos(pitch), -0.35, 0.85)
  const glazing = window * (0.41 + 0.59 * facing)
  const daylightEV = 0.23 + night - diffuse * (0.11 + glazing * 0.57)
  // Hold the view outside the windows at the same brightness as from
  // the wheel. The slower response below belongs to shaded interiors.
  const room = M.lerp(outside, daylightEV, bridgeDay(diffuse))
  const hold = circuits.powered ? circuits.litRows / circuits.cargoRows.length : 0
  const power =
    x < 64 ? circuits.level('forward') : M.lerp(circuits.level('keel'), hold, M.smoothstep(x, 100, 108))
  // Bound dark adaptation even on a total loss of ordinary lighting.
  const ceiling = 0.58 + (1 - power) * 0.23
  const enclosed = M.lerp(outside, ceiling, bridgeDay(diffuse))
  return M.lerp(M.lerp(enclosed, room, passenger), outside, openAir)
}

export class Eyes {
  mode = 'adaptive'
  offset = 0
  ev = 0
  bridgeEV = 0

  get response() {
    return this.mode === 'fixed' ? 0 : this.mode === 'reduced' ? 0.4 : 1
  }

  update(target, seconds, jump = false) {
    const goal = target * this.response
    if (jump || this.mode === 'fixed') this.ev = goal
    else {
      const dt = M.clamp(seconds, 0, 0.1)
      this.ev = M.damp(this.ev, goal, goal < this.ev ? 2.15 : 0.79, dt)
    }
    return 2 ** (this.ev + M.clamp(this.offset, -0.5, 0.5))
  }

  bridgeGain(onBridge, sky, circuits, seconds) {
    return this.watchGain(onBridge ? { onBridge } : null, sky, circuits, seconds)
  }

  // One running value follows the player between rooms. Small bright
  // objects, glances at the windows and clock compression don't drive it.
  watchGain(walk, sky, circuits, seconds) {
    const room = walk && !walk.onBridge && localCircuit(walk)
    const aboard = walk?.onBridge || room
    const dt = M.clamp(seconds, 0, 0.1)
    if (this.mode === 'fixed' || (!aboard && this.bridgeEV < 0.0001)) {
      this.bridgeEV = 0
      return 1
    }
    if (!aboard) {
      // A glance outside preserves some adaptation. A longer absence clears
      // it. Never apply that gain to the world outside.
      this.bridgeEV = M.damp(this.bridgeEV, 0, 0.7, dt)
      return 1
    }
    const { diffuse, lunar } = naturalLight(sky)
    const dark = 1 - bridgeDay(diffuse)
    const level = room ? nearbyLight(walk, room, circuits) : 0
    const available = walk.onBridge
      ? (1 - circuits.level('bridge')) * (1 - 0.8 * circuits.level('instruments'))
      : 1 - level
    const window =
      walk.onBridge || room === 'lounge' || room === 'dining' || (room === 'cargo' && walk.x >= 162)
    let availableDark = (window ? 1 - 0.42 * lunar : 1) * available
    if (walk.level === 'boarding') {
      // The shore supply stays on. Recover over the seven metres of
      // treads from the B Deck door to the lit platform, in either direction.
      const { threshold, foot } = walk.nav.access
      availableDark *= M.smoothstep(walk.y, foot, threshold[1])
    }
    if (walk.climb) {
      // Match the eased vertical part of Walk.climbFrame in both directions.
      const rise = M.smoothstep(walk.climb.time, 0.68, 2.85)
      const cabin = (1 - circuits.level('bridge')) * (1 - 0.8 * circuits.level('instruments'))
      availableDark = M.lerp(
        cabin * (1 - 0.42 * lunar),
        1 - circuits.level('forward'),
        walk.onBridge ? rise : 1 - rise,
      )
    }
    const target = 2 * dark * availableDark
    // One stop after four real seconds in full darkness, nearly two by
    // twenty seconds. Restoring the lamps takes about a second to settle.
    const rate = target < this.bridgeEV ? 2.8 : Math.LN2 / 4
    this.bridgeEV = Math.min(2 * dark, M.damp(this.bridgeEV, target, rate, dt))
    return 2 ** (this.bridgeEV * this.response)
  }
}

// Keep linear highlights below the display ceiling as eyes adapt. At
// unity gain the fixed baseline retains Three's standard linear mapping.
// Cube cameras and shadow maps have no TONE_MAPPING define.
export const mapDisplay = `
#ifdef TONE_MAPPING
  vec3 exposed = gl_FragColor.rgb * toneMappingExposure;
  float knee = 1. - .32 * smoothstep(1.,1.4,toneMappingExposure);
  vec3 peak = max(exposed - knee, 0.);
  gl_FragColor.rgb = min(exposed,vec3(knee)) + peak / (1. + peak/max(.0001,1.-knee));
#endif
`
