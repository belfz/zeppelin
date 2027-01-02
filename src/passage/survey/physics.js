import { fieldClearance } from '../approach.js'
import { project, rangeTo, stationLimits, waterLimits } from '../drop/station.js'
import { clearance } from '../navigation.js'
import { deg, mix, ramp } from '../route.js'

// The surveyed, flat middle of Lago Verde, inside the packet steamer's
// circuit. From Bergtor the central valley allows a broad turn to the
// east. Bellacosta would require a hairpin that bypasses the final leg.
const water = 1088
export const surveySite = Object.freeze({
  name: 'Lago Verde',
  via: Object.freeze({ name: 'Talblick', valley: 'Lindenpass', s: 141500, t: 0 }),
  s: 222000,
  t: 1024,
  radius: 48,
  water,
  low: water + waterLimits.minimum,
  high: water + 45,
  wind: 4,
  gust: 5.2,
  seed: 68,
  grade: 'Precision',
  advice: 'One release · No parachute',
})

// The fully lowered skid sits 33.8 m below the bridge altitude datum.
// Both the steering reference and release use the scout bay.
export const surveyHatch = Object.freeze([142.25, 0, -12.45])
export const surveyTravel = 20
export const separationTime = 6
const lowered = [surveyHatch[0], surveyHatch[1], surveyHatch[2] - surveyTravel]
const skid = 1.35
const gravity = 9.81

export const departureLevel = 2050

// G is the local height order. On the way home it must clear the banks,
// even if the captain selected a mast while BV-1 was still aboard.
export const leavingLake = (run) =>
  run.delivery?.direct && run.job?.site?.water != null && run.station.range < stationLimits.approach

export function climbOrder(ship) {
  return (ship.gyro ? 'G' : '↑') + ' · Climb to 2,050 m ASL'
}

// The usual reserve lift holds 88 m above the landscape. Ease it down
// inside the open-water disc, with both banks and all masts outside.
export function surveyClearance(ship, ground, elevation, voyage) {
  const range = rangeTo(ship, surveySite)
  if (range >= 1900) return fieldClearance(ship, ground, elevation, voyage)
  const floor = mix(waterLimits.reserve, 88, ramp(stationLimits.local, 1900, range))
  return clearance(ship, ground, elevation, voyage, floor)
}

// Called both before moving the gear and at the instant of separation.
// The check deliberately does not require the projected splash to score.
export function releaseProblem(run) {
  if (run.phase !== 'cruise' || run.dropTarget?.water == null)
    return 'Plot the survey site and fly to the buoys.'
  const obs = run.station
  const { site, error, ground } = obs
  if (error?.limit === 'radius') return 'Move the scout bay inside the buoy circle.'
  if (error) {
    const level = site.low - site.water + '–' + (site.high - site.water)
    return (error.limit === 'low' ? 'Climb' : 'Descend') + ' to ' + level + ' m above water.'
  }
  if (ground.speed > stationLimits.speed)
    return 'Match the wind. Keep drift below ' + stationLimits.speed + ' m/s.'
  return obs.parked ? '' : obs.status
}

// Gravity acts on the body centre. During the short free fall the heavy
// capsule retains the bay's velocity over ground, including wind drift.
export function waterPosition(origin, velocity, seconds) {
  return {
    s: origin.s + velocity.s * seconds,
    t: origin.t + velocity.t * seconds,
    altitude: origin.altitude + (velocity.up - (gravity * seconds) / 2) * seconds,
  }
}

export function waterContact(site, origin, velocity) {
  const height = origin.altitude - skid - site.water
  const seconds = (velocity.up + Math.sqrt(velocity.up ** 2 + 2 * gravity * height)) / gravity
  const { s, t } = waterPosition(origin, velocity, seconds)
  const range = rangeTo({ s, t }, site)
  return { s, t, altitude: site.water, seconds, range, hit: range <= site.radius + 1e-7 }
}

export function splash(run) {
  const {
    ship,
    station: { ground, site },
  } = run
  const origin = project(ship, lowered)
  // The aft bay also sweeps sideways as the bow turns. Store release
  // data so reload and the chase camera can reproduce the same contact.
  const yaw = ship.turn * deg
  const velocity = {
    s: ground.s - (origin.t - ship.t) * yaw,
    t: ground.t + (origin.s - ship.s) * yaw,
    up: ship.climb,
  }
  return { origin, velocity, heading: ship.heading, ...waterContact(site, origin, velocity) }
}
