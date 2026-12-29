import { chartEdge } from './navigation.js'
import { route, tick } from './route.js'

// Select the same chart and wind on either leg. The test fuse opens one
// voyage-hour after release, deferred until the ship is safely in cruise.
export const passages = {
  quiet: { name: 'Calm', weather: 'calm' },
  wind: { name: 'Crosswind', weather: 'crosswind' },
  fuse: { name: 'Crosswind + fuse', weather: 'crosswind', tripAfter: 3600 },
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
  const delay = passages[run.scenario].tripAfter
  if (!delay || part.state !== 'healthy' || run.phase !== 'cruise') return
  if (run.clock.utcMs - run.job.departed < delay * 1000) return
  const leg = Math.abs(a.s - (run.from === 'seeburg' ? 0 : route.length))
  if (
    leg < 65000 ||
    leg > route.length - 65000 ||
    chartEdge(a) < 12000 ||
    run.assisting ||
    a.altitude < 1450 ||
    a.airspeed < 14 ||
    Math.abs(a.turn) > 2.5
  )
    return
  part.state = 'blown'
  part.failedStep = run.steps
  part.failedAt = run.clock.utcMs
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
    part.restoredAt = run.clock.utcMs
    run.ship.gyro = true
    // Deliberately do not resume old targets. The ship may have moved
    // many kilometres while the captain was down in the service alley.
  }
}

export function dockService(run) {
  run.gyropilot = fuse()
  run.ship.gyro = true
}
