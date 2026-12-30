import { stationLimits, brakingRange } from './station.js'
import { degrees, distance, print } from '../readings.js'
import { angle } from '../route.js'
import './inbound.css'

function advice(r, obs) {
  const { range, site, status, parked, slow, ground, error } = obs
  const a = r.ship,
    h = (site.low + site.high) / 2
  const brake = brakingRange(r, obs)
  const target = Math.abs(a.order - site.wind) < 0.1
  const aligned = Math.abs(angle(a.heading - site.from)) < 4
  if (range > 700 && !(a.holdAltitude && a.setAltitude === h) && Math.abs(a.altitude - h) > 15)
    return a.gyro ? 'G · Set field altitude, then C to check course' : 'Set ' + h + ' m ASL by hand'
  if (range > 750 && Math.abs(r.fix.turn) > 0.35 && !target)
    return a.gyro ? 'C · Correct for the new wind' : 'Steer ' + degrees(r.fix.steer)
  if (parked) return 'Parked · E to walk aft to S04'
  if (!target && !slow && r.fix.closing > 0 && range <= brake + ground.speed * 1.1 + 4)
    return 'Z · Match wind now'
  if (
    range > site.radius &&
    (!target || range > brake + site.radius) &&
    r.fix.closing > 1.5 &&
    brake > 5
  )
    return 'Close on the field · Match wind at about ' + Math.round(brake) + ' m'
  if (error?.limit === 'radius') return status + ' · Steer back to the circle'
  if (error) return status + ' · Aim for ' + h + ' m ASL'
  if (!slow) {
    if (!target || !aligned) return 'Passing through · Match ' + site.wind + ' m/s at ' + site.from + '°'
    return 'Drifting · Wait for a lull below ' + stationLimits.speed + ' m/s'
  }
  return status
}

// These bridge orders supplement the ordinary engine and heading controls.
// They do not consume the mast approach panel or change the gyropilot.
export function inbound(parent, command) {
  const el = document.createElement('section')
  el.id = 'drop-inbound'
  el.hidden = true
  el.innerHTML = `<div><b></b><span></span><span></span></div>
    <div><button data-field="pattern"></button><button data-field="slow"></button></div>
    <strong role="status"></strong>`
  parent.append(el)
  const [name, band, drift, altitude, wind, note] = el.querySelectorAll('b,span,button,strong')
  el.onclick = (e) => {
    const action = e.target.closest('button')?.dataset.field
    if (action) command(action)
  }
  return (r) => {
    el.hidden = !(
      r.helm &&
      r.dropTarget &&
      r.phase === 'cruise' &&
      r.fix.range <= stationLimits.approach
    )
    if (el.hidden) return
    const obs = r.station
    const { site } = obs
    const level = (site.low + site.high) * 0.5
    print(name, site.name + ' · ' + distance(obs.range))
    print(band, site.radius + ' m radius · ' + site.low + '–' + site.high + ' m ASL')
    print(drift, 'Ground ' + obs.ground.speed.toFixed(1) + ' m/s · ' + (obs.wind.trend || 'En route'))
    print(altitude, 'G · ' + level + ' m ASL')
    altitude.disabled = !r.ship.gyro
    print(wind, 'Z · Match ' + site.wind + ' m/s from ' + site.from + '°')
    print(note, advice(r, obs))
    el.classList.toggle('made', obs.parked)
  }
}
