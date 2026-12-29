import { clockTime, degrees, distance, duration, kmh, side } from './readings.js'
import { otherPort, ports } from './route.js'

export function button(action, label, style = '') {
  return `<button data-action="${action}" class="${style}">${label}</button>`
}
export const map =
  '<canvas class="strip" aria-label="Alpine strip chart from Seeburg through Silver Pass to Valdora"></canvas>'

export function training({ from, weather }) {
  return `
    <div class="overline">Aurelia &nbsp; / &nbsp; Alpine express &nbsp; · &nbsp; 1936</div>
    <h2>Fly the Alps</h2>
    <p>Carry freight between two Alpine masts, or start airborne for a practice crossing.</p>
    ${map}
    <div class="choices"><div>
      <h3>Departure</h3>
      <div class="selector">${Object.values(ports)
        .map((port) => button(port.id, port.name, from === port.id ? 'chosen' : ''))
        .join('')}</div>
      <p>${ports[from].region} to ${ports[otherPort(from)].region}</p>
    </div><div>
      <h3>Conditions</h3>
      <div class="selector">${button('calm', 'Calm', weather === 'calm' ? 'chosen' : '')}
        ${button('crosswind', 'Crosswind', weather === 'crosswind' ? 'chosen' : '')}</div>
      <p>${weather === 'calm' ? 'A quiet passage at first light.' : 'Wind shifts the track. Use C to correct it.'}</p>
    </div></div>
    <div class="foot">${button('close', 'Back to viewer')}
      ${button('start', 'Airborne practice')}
      ${button('freight', 'Freight office &nbsp; →', 'gold')}</div>`
}
export function chartPage(trip) {
  return `
    <div class="overline">Navigation &nbsp; / &nbsp; ${trip.weather === 'calm' ? 'Calm air' : 'Crosswind passage'}</div>
    <h2>${ports[trip.from].name} → ${ports[trip.to].name}</h2>
    ${map}
    <div class="numbers" id="chart-fix"></div>
    <p>${trip.ship.gyro ? 'The gyropilot holds the bow steady. Wind still moves the ship sideways. Plot again after a turn or a change of speed.' : 'The gyropilot has lost power. Steer by hand toward the suggested heading, or visit Forward service to repair it.'}</p>
    <div class="foot">${button('close', 'Fold chart')}
      ${trip.helm ? (trip.ship.gyro ? button('plot', 'Set heading &nbsp; C', 'gold') : button('close', 'Steer by hand', 'gold')) : button('bridge', 'Take the helm &nbsp; B', 'gold')}</div>`
}
export function chartFix(trip) {
  const nav = trip.fix
  return [
    ['Distance', distance(nav.range)],
    ['Bearing', degrees(nav.course)],
    ['Heading', degrees(trip.ship.heading)],
    ['Track', degrees(nav.ground.track)],
    ['Offset', side(nav.cross)],
    ['Local wind', (Math.hypot(trip.wind.s, trip.wind.t) * 3.6).toFixed(1) + ' km/h'],
    ['Steer', degrees(nav.steer)],
    ['Order', kmh(trip.ship.order) + ' km/h'],
    ['UTC', clockTime(trip.clock.utcMs)],
  ]
    .map(([k, v]) => '<div><small>' + k + '</small><strong>' + v + '</strong></div>')
    .join('')
}
export function pausePage(trip) {
  const end = ['arrived', 'outside'].includes(trip.phase)
  return `<div class="overline">LZ 131 &nbsp; / &nbsp; ${clockTime(trip.clock.utcMs)} UTC</div>
    <h2>${!end ? 'Passage paused' : trip.phase === 'arrived' ? 'Over ' + ports[trip.to].name : 'Beyond the chart'}</h2>
    ${map}
    <p>${distance(trip.distance)} flown in ${duration(trip.realSeconds)} · ${duration(trip.openDeckSeconds)} off the helm</p>
    ${
      end
        ? ''
        : `<div class="hints"><p><b>W S</b> Power · <b>A D</b> Steer · <b>↑ ↓</b> Altitude<br>
      <b>H</b> Heading hold · <b>J</b> Altitude hold<br>
      <b>V</b> Cruise · <b>X</b> Stop · <b>C</b> Wind correction</p>
      <p><b>E</b> Leave or take helm · <b>B</b> Bridge<br>
      <b>1 / 2 / 3</b> Orbit, cutaway, walk<br>
      <b>T</b> Chart · <b>P</b> Pause · <b>Esc</b> Cursor</p></div>
      ${trip.kind === 'freight' ? '<p><b>K</b> Port duties · <b>G</b> Approach height · <b>Z</b> Slow ahead · <b>L</b> Take line · <b>Y</b> Go around</p>' : ''}`
    }
    ${trip.gyropilot && !trip.ship.gyro ? '<p><b>N</b> Silence bell · <b>I</b> Visit Forward service · <b>E</b> Use the switchboard</p>' : ''}
    <div class="foot">${button('viewer', 'Exit to viewer')}${button('practice', 'New passage')}
      ${!end ? button('close', 'Resume', 'gold') : button('start', 'Fly again', 'gold')}</div>`
}
