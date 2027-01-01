import { clamp } from '../route.js'
import { response } from '../trim.js'

// The S04 compensator takes a share of the excess lift (m/s) and
// load-induced list (degrees). The crew still has to trim the remainder.
// Neither the rudder nor the captain's altitude order is a trim input.
export const trimStops = Object.freeze({ lift: 1.5, list: 0.65 })
const share = 0.7
export const trimPowered = (r) =>
  !!(r.upgrades?.['auto-trim'] && r.ship.gyro && r.delivery && r.phase === 'cruise')
export const liftCorrection = (heave) => clamp(heave * share, 0, trimStops.lift)

// Read the actual suspension and raw buoyancy every tick. No latched
// target to survive an abort, a blown fuse or a change of save file.
export function trimOutput(r, list = response(r.trim).list, changed = loadChanged(r)) {
  const active = changed && trimPowered(r)
  const lift = active ? liftCorrection(r.delivery.heave) : 0
  const roll = active ? clamp(-list * share, -trimStops.list, trimStops.list) : 0
  return {
    lift, roll,
    liftLimited: lift === trimStops.lift,
    rollLimited: Math.abs(roll) === trimStops.list,
  }
}

export const loadChanged = (r) => r.freight.some((f) => f.location !== 'secured')
