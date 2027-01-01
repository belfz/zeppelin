import { missionTime } from '../voyage-clock.js'
import { sample } from '../seed.js'
import { rangeTo, stationLimits } from './drop/station.js'
import { chartEdge } from './navigation.js'
import { tick } from './route.js'
import { portRange } from './mooring.js'

// New bookings use a wind forecast. Keep the three original profiles for
// signed orders, historical accounts and deterministic practice flights.
export const passages = {
  calm: { name: 'Calm', weather: 'calm', incidents: true },
  crosswind: { name: 'Crosswind', weather: 'crosswind', incidents: true },
  foehn: { name: 'Föhn', weather: 'foehn', incidents: true },
  quiet: { name: 'Calm', weather: 'calm' },
  wind: { name: 'Crosswind', weather: 'crosswind' },
  fuse: { name: 'Crosswind', weather: 'crosswind', tripAfter: 3600 },
}

// Once per order, independently of wind, cargo and destination. Use the
// voyage seed and order number already stored on both sides of a reload.
// Channels 1–4 belong to the sky. The clock here is voyage time in seconds.
export function fuseDelay(scenario, seed, serial) {
  const profile = passages[scenario]
  if (!profile.incidents) return profile.tripAfter
  if (sample(seed, serial, 5) >= 0.25) return
  return 45 * 60 + Math.floor(45 * 60 * sample(seed, serial, 6))
}

export const operations = Object.freeze({
  isolate: { before: 'blown', after: 'isolated', duration: 0.73, label: 'Isolate gyropilot' },
  replace: { before: 'isolated', after: 'replaced', duration: 2.08, label: 'Fit spare fuse' },
  restore: { before: 'replaced', after: 'powered', duration: 0.83, label: 'Restore power' },
})

export function fuse() {
  return {
    state: 'healthy',
    spares: 1,
    used: 0,
    failedAt: null,
    failedStep: null,
    restoredAt: null,
    acknowledged: false,
    action: null,
  }
}

export function changePassage(run, key) {
  if (run.phase !== 'berth' || run.job || !Object.hasOwn(passages, key)) return false
  run.scenario = key
  run.weather = passages[key].weather
  return true
}

export function watch(run) {
  const part = run.gyropilot,
    a = run.ship
  if (part.state !== 'healthy' || run.phase !== 'cruise') return
  if (run.job.calls?.some((call) => call.fuse !== 'healthy')) return
  const delay = fuseDelay(run.scenario, run.skySeed, run.serial)
  if (!delay || missionTime(run.clock) - run.job.departed < delay * 1000) return
  if (
    (run.job.site && rangeTo(a, run.job.site) < stationLimits.approach) ||
    portRange(a) < 65000 ||
    chartEdge(a) < 12000 ||
    run.assisting ||
    a.altitude < 1450 ||
    a.airspeed < 14 ||
    Math.abs(a.turn) > 2.5
  )
    return
  part.state = 'blown'
  part.failedStep = run.steps
  part.failedAt = missionTime(run.clock)
  // Only release the actuators. Preserve orders, trim, actual rudder,
  // variometer and heading. The captain still has all manual authority.
  a.gyro = a.holdHeading = a.holdAltitude = false
}

export function acknowledge(run) {
  const part = run.gyropilot
  if (!run.ship.gyro) part.acknowledged = true
}

export function nextOperation(part) {
  return Object.keys(operations).find((k) => operations[k].before === part.state)
}

// Report the existing interlock, including a stroke started before the
// captain returned to the helm. Never infer a fault from a future roll.
export function faultReading(run) {
  const part = run.gyropilot
  if (!run.upgrades?.meter || !part || part.state === 'healthy') return
  const moving = part.action?.key
  const open = part.state === 'isolated' || part.state === 'replaced'
  const contact =
    moving === 'isolate' ? 'opening' : moving === 'restore' ? 'closing' : open ? 'open' : 'closed'
  const supply = run.ship.gyro ? '24 V' : '0 V'
  const status = supply + ' · Isolator ' + contact + (part.spares ? ' · 1 spare' : ' · No spare')
  const next = nextOperation(part)
  const instruction = moving ? 'Wait for mechanism' : next ? operations[next].label : 'Power restored'
  return { status, instruction }
}

export function service(run, key) {
  const part = run.gyropilot
  if (part.action) return 'Wait for the mechanism to stop.'
  if (run.phase !== 'cruise') return 'The yard has the watch.'
  if (run.ship.gyro) return 'Gyropilot supply is healthy.'
  if (key === 'replace' && part.state === 'blown') return 'Live contacts. Open the isolator first.'
  if (key === 'restore' && part.state !== 'replaced') return 'The fuse is open. Fit the spare first.'
  if (key === 'replace' && !part.spares) return 'The spare has already been fitted.'
  if (!Object.hasOwn(operations, key) || operations[key].before !== part.state)
    return 'Next step · ' + operations[nextOperation(part)].label
  acknowledge(run)
  part.action = { key, step: run.steps }
  return ''
}

export function progress(run) {
  const act = run.gyropilot.action
  if (!act) return 0
  return Math.min(1, ((run.steps - act.step) * tick) / operations[act.key].duration)
}

export function finishAction(run) {
  const part = run.gyropilot
  if (!part.action || progress(run) < 1) return
  const { key } = part.action
  part.state = operations[key].after
  part.action = null
  if (key === 'replace') {
    part.spares--
    part.used++
  }
  if (key === 'restore') {
    part.restoredAt = missionTime(run.clock)
    run.ship.gyro = true
    // Deliberately do not resume old targets. The ship may have moved
    // many kilometres while the captain was down in the service alley.
  }
}

export function dockService(run) {
  run.gyropilot = fuse()
  run.ship.gyro = true
}
