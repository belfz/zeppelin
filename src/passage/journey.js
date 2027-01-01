import { radioRange } from './approach.js'
import { ports, rangeToPort, tick } from './route.js'

// All counters are active 60 Hz ticks. They describe what happened during
// a consignment, not elapsed calendar time or time spent reading a menu.
export const stages = {
  berth: 'Loading',
  casting: 'Undocking',
  cruise: 'Cruise',
  approach: 'Approach',
  circuit: 'Extra circuit',
  hauling: 'Winch',
  secured: 'Unload',
}
export function chronometer() {
  return Object.fromEntries([...Object.keys(stages), 'offHelm', 'onDeck', 'outage'].map((k) => [k, 0]))
}

export function record(run, input) {
  const log = run.job?.timings
  if (!log) return
  let phase = run.phase
  if (
    phase === 'cruise' &&
    ((!run.job.route && (log.approach || log.circuit)) ||
      rangeToPort(run.ship, ports[run.to]) <= radioRange)
  ) {
    phase = 'approach'
  }
  if (!Object.hasOwn(stages, phase)) return
  log[phase]++
  if (!run.port) {
    if (!run.helm) {
      log.offHelm++
      if (input?.onDeck) log.onDeck++
    }
    if (!run.ship.gyro) log.outage++
  }
}

// A save made before trip timers were added still restores without
// inventing the missing breakdown. Totals never take part in billing.
export function validTimes(times, ticks) {
  const keys = Object.keys(chronometer())
  if (
    !times ||
    typeof times !== 'object' ||
    Object.keys(times).length !== keys.length ||
    !keys.every((key) => Number.isSafeInteger(times[key]) && times[key] >= 0)
  )
    return false
  const sum = Object.keys(stages).reduce((n, k) => n + times[k], 0)
  const flight = ticks - times.berth - times.secured
  return (
    sum === ticks && times.onDeck <= times.offHelm && times.offHelm <= flight && times.outage <= flight
  )
}

export function breakdown(times) {
  const entries = [
    ...Object.entries(stages),
    ['offHelm', 'Off helm in flight'],
    ['onDeck', 'On foot beyond bridge'],
    ['outage', 'Gyropilot out'],
  ]
  return entries
    .filter(([k]) => times[k] || ['offHelm', 'onDeck'].includes(k))
    .map(([k, label]) => [label, times[k] * tick])
}
