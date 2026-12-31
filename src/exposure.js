import { MathUtils as M } from 'three'
import { naturalLight } from './natural-light.js'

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
    return night + 0.19 * (1 - lit) - 0.17 * diffuse * Math.max(0, Math.cos(pitch))
  }
  const passenger = M.smoothstep(x, 61, 67) * (1 - M.smoothstep(x, 91, 97))
  const window = M.smoothstep(Math.abs(y), 5.5, 12)
  const facing = M.smoothstep(Math.sign(y) * Math.cos(yaw) * Math.cos(pitch), -0.35, 0.85)
  const glazing = window * (0.41 + 0.59 * facing)
  const room = 0.23 + night - diffuse * (0.11 + glazing * 0.57)
  const hold = circuits.powered ? circuits.litRows / circuits.cargoRows.length : 0
  const power =
    x < 64 ? circuits.level('forward') : M.lerp(circuits.level('keel'), hold, M.smoothstep(x, 100, 108))
  // Bound dark adaptation even on a total loss of ordinary lighting.
  const enclosed = 0.58 + (1 - power) * 0.23
  return M.lerp(M.lerp(enclosed, room, passenger), outside, openAir)
}

export class Eyes {
  mode = 'adaptive'
  offset = 0
  ev = 0
  update(target, seconds, jump = false) {
    const goal = this.mode === 'fixed' ? 0 : target * (this.mode === 'reduced' ? 0.4 : 1)
    if (jump || this.mode === 'fixed') this.ev = goal
    else {
      const dt = M.clamp(seconds, 0, 0.1)
      this.ev = M.damp(this.ev, goal, goal < this.ev ? 2.15 : 0.79, dt)
    }
    return 2 ** (this.ev + M.clamp(this.offset, -0.5, 0.5))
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
