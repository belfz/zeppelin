import { relativeToShip, vector } from '../route.js'
import { remaining } from './release.js'
import { rangeTo, stationLimits } from './station.js'

// Entry follows the same local wind clock as advanceStation. Once inside,
// both the optics and the parking test are referenced to S04, not the helm.
export function sightLine(run) {
  if (
    !run?.upgrades?.sight ||
    !run.helm ||
    run.paused ||
    run.impact ||
    run.airCrane ||
    run.phase !== 'cruise' ||
    !run.dropTarget ||
    rangeTo(run.ship, run.dropTarget) > stationLimits.local ||
    !remaining(run).length
  )
    return null

  const { ship } = run
  const { site, hatch, range } = run.station
  const bow = vector(ship.heading)
  // Smoothly open the field of view on the way out. Even the widest
  // setting stays well within the innermost 768 m of the relief.
  const radius = Math.min(650, Math.hypot(site.radius * 1.55, range * 1.12))
  const { x, z } = relativeToShip({ ...hatch, heading: ship.heading }, site.s, site.t)
  return {
    hatch,
    bow,
    radius,
    // Glass coordinates in radii. +x is starboard and +y is aft.
    right: -z / radius,
    down: x / radius,
  }
}

// A plumb line in the terrain's unbanked chart frame. The camera rides
// under the same world-to-ship transform as the ground, independent of
// the pilot's view. Parallel rays preserve the survey on sloping terrain.
export function alignSight(camera, ship, { hatch, bow, radius }) {
  camera.position.set(ship.s - hatch.s, hatch.altitude - ship.altitude, ship.t - hatch.t)
  camera.rotation.set(-Math.PI / 2, Math.atan2(bow.s, bow.t), 0, 'YXZ')
  camera.zoom = 1 / radius
  camera.updateProjectionMatrix()
}
