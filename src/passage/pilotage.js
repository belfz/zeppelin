import { radioRange } from './approach.js'
import { chartEdge } from './navigation.js'
import { landmarks } from './landmarks.js'
import { ports, vector } from './route.js'
import { distance, duration } from './readings.js'

// The chart is live. Intersect the actual ground track with the 35 km
// radio circle. Dividing range by closing speed would give an ETA even
// when the wind will carry us clear of the field altogether.
export function arrivalEstimate(run, nav) {
  const { ground, closing, range } = nav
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
  const dir = run.dropTarget ? -ports[run.from].dir : ports[run.to].dir
  if (v.s * dir < 1 || Math.abs(ship.turn) > 0.35) return null
  const axis = vector(ship.heading)
  if (axis.s * dir < 0.7) return null
  let nearest = Infinity,
    sight
  for (const [index, s, t, detail] of sights) {
    const ahead = (s - ship.s) * dir
    if (ahead < -700 || ahead > 47500 || ahead > nearest) continue
    const cross = (t - ship.t - (v.t * (s - ship.s)) / v.s) * axis.s
    if (Math.abs(cross) > 11000) continue
    const side = Math.abs(cross) < 450 ? 'below' : cross > 0 ? 'to starboard' : 'to port'
    nearest = ahead
    sight = { name: landmarks[index][1], detail, side, ahead }
  }
  return sight
}

export function chartWatch(run, nav) {
  const a = run.ship
  if (run.phase === 'casting')
    return [
      'Clearing the mast',
      'The yard will hand over at low speed. Order power, climb to 2,050 m ASL and turn for ' +
        nav.destination.name +
        '.',
    ]
  if (run.phase === 'circuit')
    return [
      'Going around',
      distance(Math.max(0, run.loop.length - run.loop.at)) +
        ' to handover. Take the line by hand on final.',
    ]
  if (['hauling', 'secured'].includes(run.phase))
    return ['Line fast', 'The winch is bringing the bow onto the pin.']
  if (!a.gyro)
    return [
      'Gyropilot fuse',
      'Both holds are out. Steer by hand or visit the switchboard in Forward service.',
    ]
  if (run.dropTarget) {
    const site = run.dropTarget
    return [
      'Parachute field · ' + site.name,
      site.radius +
        ' m radius · ' +
        site.low +
        '–' +
        site.high +
        ' m ASL · Wind from ' +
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
