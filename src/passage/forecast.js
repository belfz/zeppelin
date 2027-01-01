import { missionTime } from '../voyage-clock.js'
import { motion, winds } from './airship.js'
import { airway, currentLeg } from './airway.js'
import { stationLimits } from './drop/station.js'
import { pin, zone } from './mooring.js'
import { ramp, rangeToPort, route } from './route.js'
import { allowances, fareBasisPoints, ridgeMinutes, stopMinutes, stopPosition } from './timetable.js'

// Use the measured ground track while leaving a sheltered mast or gusty
// field. Further out, assume the captain corrects course for the route wind.
function sailing(path, stop, speed, wind, run) {
  const active = run ? currentLeg(path, run.ship, run.rate) : path.legs[0]
  let seconds = 0
  let remaining = 0
  for (const leg of path.legs) {
    if (leg.at < active.at) continue
    let { s, t, distance } = leg
    if (run && leg === active) {
      const { ship } = run
      distance = rangeToPort(ship, leg.end)
      if (distance < 1) continue
      s = (leg.end.s - ship.s) / distance
      t = (leg.end.t - ship.t) / distance
      const ground = motion(ship, run.wind)
      const closing = ground.s * s + ground.t * t
      if (closing < 0.1 || closing < ground.speed * 0.5) return null
      const local = Math.min(stationLimits.approach, distance)
      seconds += local / closing
      distance -= local
      remaining += local
    }
    if (!distance) continue
    const cross = s * wind.t - t * wind.s
    if (speed <= Math.abs(cross)) return null
    const along = Math.sqrt(speed ** 2 - cross ** 2) + s * wind.s + t * wind.t
    if (along <= 0) return null
    seconds += distance / along
    remaining += distance
  }
  return seconds / 60 + ridgeMinutes(stop, remaining, speed)
}

function remainingMinutes(run, stops, next, to) {
  const stop = stops[next]
  const wind = winds[run.weather]
  const underway = run.phase === 'cruise'
  const range = rangeToPort(run.ship, stopPosition(stop))
  const local = range < stationLimits.local
  const atField = underway && stop.site && local && (run.airCrane || run.station?.parked)
  let speed = route.cruise
  let minutes = 0
  let first = next
  if (atField) {
    // As each canopy clears remove its work allowance. The clock keeps
    // advancing through the walk, handling and any voluntary extra passes.
    minutes = run.freight.filter((f) => f.rig && f.drop?.end == null).length * allowances.lift
    first++
  } else if (run.phase === 'hauling' || run.phase === 'secured') {
    if (run.phase === 'hauling') minutes = Math.max(0, run.line.until - run.phaseTime) / 60
    minutes += stopMinutes(stop, next < to) - allowances.approach
    first++
  } else if (underway) {
    // A speed order on final is for that manoeuvre only.
    const { airspeed, order } = run.ship
    if (run.miss || airspeed < 0.1 || (!local && (airspeed < 6 || Math.abs(order - airspeed) > 2)))
      return null
    if (!local) speed = airspeed
    // Retire the approach allowance as the actual manoeuvre takes place.
    minutes -= stop.site
      ? allowances.field * (1 - ramp(stationLimits.local, stationLimits.approach, range))
      : allowances.approach * (1 - ramp(pin, zone.cruise, range))
  } else if (run.phase === 'berth' || run.phase === 'casting') {
    minutes = allowances.castOff
    if (run.phase === 'berth')
      minutes += run.freight.filter((f) => f.location !== 'secured').length * allowances.lift
  } else return null

  for (let i = first; i <= to; i++) {
    const path = airway(stopPosition(stops[i - 1]), stopPosition(stops[i]))
    const live = underway && i === next
    // Assume normal cruise after a mandatory stop. A slow approach here
    // says very little about the captain's orders on the next leg.
    const travel = sailing(path, stops[i], live ? speed : route.cruise, wind, live ? run : null)
    if (travel == null) return null
    minutes += travel + stopMinutes(stops[i], i < to)
  }
  return minutes
}

// The previous reading belongs to the HUD only. Use a short dead band at
// minute boundaries, except when the estimated fare reduction changes.
export function scheduleForecast(run, stops, next, group, prior = null) {
  if (!group || next <= group.from || next > group.to) return null
  if (run.phase === 'secured' && next === group.to) return null
  if (group.departed == null) return { text: 'Schedule starts at cast-off' }
  if (run.phase === 'circuit') return { text: 'Schedule · Going around' }
  const remaining = remainingMinutes(run, stops, next, group.to)
  if (remaining == null) {
    if (run.ship.airspeed < 6 || Math.abs(run.ship.order - run.ship.airspeed) > 2)
      return { text: 'Schedule · Awaiting cruise' }
    return { text: 'Schedule resumes on course' }
  }
  const elapsed = missionTime(run.clock) - group.departed
  const predicted = group.minutes - (elapsed + Math.round(remaining * 60_000)) / 60_000
  let margin = Math.trunc(predicted) || 0
  const reduction = Math.max(0, -fareBasisPoints(-margin)) / 100
  if (
    prior?.next === next &&
    prior.reduction === reduction &&
    Math.abs(prior.margin - margin) === 1 &&
    Math.abs(Math.abs(predicted) - Math.max(Math.abs(margin), Math.abs(prior.margin))) < 0.12
  )
    margin = prior.margin
  const status = margin > 0 ? 'ahead of' : 'behind'
  const message = margin ? Math.abs(margin) + ' min ' + status + ' schedule' : 'On schedule'
  const text = reduction ? message + ' · est. −' + reduction + '% fare' : message
  return { text, next, margin, reduction }
}
