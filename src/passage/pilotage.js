import { basinApproach, radioRange, ridgeTurn } from './approach.js'
import { climbOrder, departureLevel, leavingLake } from './survey/physics.js'
import { stationLimits } from './drop/station.js'
import { faultReading } from './gyropilot.js'
import { chartEdge } from './navigation.js'
import { turnEstimate } from './airway.js'
import { landmarks } from './landmarks.js'
import { vector } from './route.js'
import { degrees, distance, duration } from './readings.js'

// The chart is live. Intersect the actual ground track with the 35 km
// radio circle. Dividing range by closing speed would give an ETA even
// when the wind will carry us clear of the field altogether.
export function arrivalEstimate(run, nav) {
  const { ground, closing, range } = nav
  if (nav.target && nav.target !== nav.destination) return null
  if (range <= radioRange) return 0
  if (closing <= 0 || ground.speed < 0.1) return null
  const forward = (range * closing) / ground.speed
  const reach = radioRange ** 2 - (range ** 2 - forward ** 2)
  if (reach < 0) return null
  const seconds = (forward - Math.sqrt(reach)) / ground.speed
  if (chartEdge({ s: run.ship.s + ground.s * seconds, t: run.ship.t + ground.t * seconds }) <= 0)
    return null
  return seconds / run.compression
}

// Each viewing point belongs to a feature of the relief, in metres in
// the Seeburg frame. Find the side it will pass on at the present track.
// A feature right beneath the keel isn't visible through either window.
const sights = [
  [1, 36900, 1900, 'the stone railway arches'],
  [2, 71600, -1800, 'the two reservoirs'],
  [3, 105400, 1100, 'the steel railway bridge'],
  [4, 151000, 6100, 'the snowy shoulder of the pass'],
  [5, 183000, -7500, 'the high peaks'],
  [6, 223000, 1600, 'the lake steamer'],
  [7, 251700, -300, 'the southern viaduct'],
]
export function lookout(run, nav) {
  const { ship } = run,
    v = nav.ground
  if (v.speed < 1 || Math.abs(ship.turn) > 0.35) return null
  const axis = vector(ship.heading)
  if (nav.leg && axis.s * nav.leg.s + axis.t * nav.leg.t < 0.7) return null
  let nearest = Infinity,
    sight
  for (const [index, s, t, detail] of sights) {
    const ahead = ((s - ship.s) * v.s + (t - ship.t) * v.t) / v.speed
    if (ahead < -700 || ahead > 47500 || ahead > nearest) continue
    const cross = ((t - ship.t) * v.s - (s - ship.s) * v.t) / v.speed
    if (Math.abs(cross) > 11000) continue
    const side = Math.abs(cross) < 450 ? 'below' : cross > 0 ? 'to starboard' : 'to port'
    nearest = ahead
    sight = { name: landmarks[index][1], detail, side, ahead }
  }
  return sight
}

// The gyropilot holds a heading. Each turn and the correction after it
// still need the captain at the wheel, including when leaving the ridge.
export function legHint(run, nav) {
  if (!['practice', 'cruise'].includes(run.phase)) return ''
  const a = run.ship
  if (run.delivery?.direct) {
    const distance = run.station.range
    if (leavingLake(run) && a.altitude < departureLevel - 20) {
      if (!run.helm) return 'H · Return to the helm and climb to 2,050 m ASL'
      if (!(a.holdAltitude && a.setAltitude >= departureLevel))
        return climbOrder(a) + ' before crossing the shore'
      return 'Climbing to 2,050 m ASL · V to cruise · C to steer for ' + nav.target.name
    }
    if (distance < stationLimits.approach)
      return a.order <= run.job.site.wind + 1
        ? (run.job.route ? 'Continue' : 'Return') + ' · V to cruise · Climb to 2,050 m · C to steer'
        : 'Leaving the field wind · Check heading again at 8.2 km'
    if (distance < 18000 && nav.steer != null && Math.abs(nav.turn) > 0.35 && Math.abs(a.turn) < 0.35)
      return (
        'Clear of the field wind · ' +
        (run.helm
          ? (a.gyro ? 'C · Steer ' : 'Steer by hand · ') + degrees(nav.steer)
          : 'Return to the helm')
      )
  }
  // Leave the first ten kilometres to the climb and handover cues.
  if (!nav.regional || nav.steer == null || (run.kind === 'freight' && run.distance < 10000)) return ''
  if (Math.abs(nav.turn) > 1.2 && Math.abs(a.turn) < 0.35) {
    if (!run.helm) return 'Return to the helm · Turn for ' + nav.target.name
    const action = a.gyro ? 'C · Steer ' : 'Steer by hand · '
    return action + degrees(nav.steer) + ' to ' + nav.target.name + ' · Check again after turning'
  }
  if (nav.next && nav.legRange < 15000)
    return (
      nav.target.name + ' ahead · Next turn for ' + nav.next.end.name + ' · ' + degrees(nav.next.course)
    )
  return ''
}

export function chartWatch(run, nav) {
  const a = run.ship
  if (run.phase === 'casting')
    return [
      'Clearing the mast',
      'The yard will hand over at low speed. Order power, climb to 2,050 m ASL and turn for ' +
        nav.target.name +
        '.',
    ]
  if (run.phase === 'circuit')
    return [
      'Going around',
      distance(Math.max(0, run.loop.length - run.loop.at)) +
        ' to handover. Take the line by hand on final.',
    ]
  if (run.phase === 'secured') return ['Docked', 'Aurelia is secure at the mast.']
  if (run.phase === 'hauling')
    return ['Line fast', 'The winch is bringing the bow onto the pin.']
  if (!a.gyro) {
    const reading = faultReading(run)
    return [
      'Gyropilot fuse',
      reading
        ? reading.status + '. ' + reading.instruction + ' in Forward service or steer by hand.'
        : 'Both holds are out. Steer by hand or visit the switchboard in Forward service.',
    ]
  }
  if (run.delivery?.direct && run.station.range < 12000 && legHint(run, nav))
    return ['Next stop · ' + nav.target.name, legHint(run, nav)]
  if (nav.target !== nav.destination && nav.next) {
    const eta = turnEstimate(run, nav)
    return [
      'Next turn · ' + nav.target.name + (eta == null ? '' : ' · ~' + duration(eta)),
      legHint(run, nav) ||
        'Hold the course to ' +
          nav.target.name +
          '. When the bearing changes, set a new heading for ' +
          nav.next.end.name +
          '.',
    ]
  }
  if (run.dropTarget) {
    const site = run.dropTarget
    return [
      (site.water != null ? 'Survey site · ' : 'Parachute field · ') + site.name,
      site.radius +
        ' m radius · ' +
        (site.low - (site.water ?? 0)) +
        '–' +
        (site.high - (site.water ?? 0)) +
        (site.water != null ? ' m above water' : ' m ASL') +
        ' · Wind from ' +
        site.from +
        '° at ' +
        site.wind +
        ' m/s, gusts to ' +
        site.gust,
    ]
  }
  if (run.delivery && run.station.range < 1200 && a.order <= run.job.site.wind + 1)
    return [
      'Next stop · ' + nav.destination.name + ' mast',
      'Resume cruise with V, steer with C and climb to 2,050 m ASL. Check the wind again clear of the field.',
    ]
  if (run.kind === 'freight' && (run.miss || nav.past))
    return ['Mast astern', 'Return to the helm and order a go-around for another pass.']
  if (run.kind !== 'freight' && nav.past)
    return ['Mast astern', 'Compare bearing and track, then turn back toward the destination.']
  if (run.kind === 'freight' && basinApproach(run) && nav.range <= radioRange)
    return nav.range > ridgeTurn
      ? [
          'Hochgrat · 000° approach',
          'Hold 1,940 m ASL. Brake to 68 km/h by the ridge. Start down at 6.7 km.',
        ]
      : [
          'Falkenau · 000° final',
          'Descend to 1,090 m ASL. Set circuit height at 1.55 km. Go straight over the mast for a second pass.',
        ]
  if (run.kind === 'freight' && nav.range <= radioRange)
    return ['Inside the 35 km beacon', 'Return to the helm for the descent and manual capture.']
  if (run.assisting)
    return ['Rising ground', 'Reserve lift is helping to clear the terrain. Check your height.']
  if (Math.abs(a.turn) > 0.35 || Math.abs(a.order - a.airspeed) > 0.75)
    return [
      'Changing course or speed',
      'Wait for the ship to settle, then compare the track and destination bearing.',
    ]
  const eta = arrivalEstimate(run, nav)
  if (nav.ground.speed < 0.1) return ['Engines stopped', 'Order power at the helm to make way.']
  if (eta === null)
    return [
      'Check your course',
      'The current track will miss the field. Check airspeed and plot a new heading.',
    ]
  const view = lookout(run, nav)
  const title =
    run.kind === 'freight' && run.rate === run.compression
      ? 'Approach bell · ~' + duration(eta) + ' in real time'
      : 'On this track'
  const note = view
    ? view.name +
      ' · Look for ' +
      view.detail +
      ' ' +
      (view.ahead < 1300 ? 'now' : 'in ' + distance(view.ahead)) +
      ', ' +
      view.side +
      '.'
    : 'Recheck steering after a change of heading, wind or speed.'
  return [title, note]
}
