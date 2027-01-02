import { calendarTime } from '../voyage-clock.js'
import { climbOrder, leavingLake } from './survey/physics.js'
import { brokenCase, damaged, split } from './breakage.js'
import { feeStatus, portChoices, updatePorts } from './drop/return.js'
import { fitted } from './drop/boreas.js'
import { remaining } from './drop/release.js'
import { infringement } from './drop/station.js'
import { nextStop } from './itinerary.js'
import { receivingManifest, serviceManifest } from './service-sheet.js'
import { receiving } from './receiving.js'
import { chartWatch } from './pilotage.js'
import { currentFlow, fuelCharge } from './accounts.js'
import { airKmh, clockTime, degrees, distance, duration, print, side, paceReading } from './readings.js'
import { otherPort, ports, tick, voyageRates } from './route.js'

export function button(action, label, style = '') {
  return `<button data-action="${action}" class="${style}">${label}</button>`
}
export const dateButton = '<button data-action="date-time" aria-haspopup="dialog" aria-keyshortcuts="T" title="Date &amp; time (T)">Date &amp; time</button>'
export const map = '<canvas class="strip" aria-label="North-up chart of the Alpine air routes"></canvas>'

export function training({ from, weather }, routes) {
  return `
    <div class="overline">Aurelia &nbsp; / &nbsp; Alpine express &nbsp; · &nbsp; 1936</div>
    <h2>Fly the Alps</h2>
    ${routes || '<p>Carry freight between three Alpine masts, or start airborne for a practice crossing.</p>'}
    ${routes ? '<p class="terms">A new freight log starts empty. Settling or releasing a new order replaces the port checkpoint. Your voyage save stays separate.</p>' : ''}
    <div class="map-spread training-chart">${map}
    <div class="choices"><div>
      <h3>Departure</h3>
      <div class="selector">${Object.values(ports)
        .map((port) => button(port.id, port.name, from === port.id ? 'chosen' : ''))
        .join('')}</div>
      <p>${ports[from].region} to ${ports[otherPort(from)].region}</p>
    </div><div>
      <h3><label for="practice-wind">Airborne practice wind</label></h3>
      <select id="practice-wind">
        <option value="calm"${weather === 'calm' ? ' selected' : ''}>Calm</option>
        <option value="crosswind"${weather === 'crosswind' ? ' selected' : ''}>Crosswind</option>
      </select>
      <p>Freight missions have their own forecast.</p>
    </div></div></div>
    <div class="foot">${button('close', 'Back')}${button('files', 'Saved passages')}
      ${button('start', 'Airborne practice')}
      ${button('freight', routes ? 'New freight log &nbsp; →' : 'Freight office &nbsp; →', 'gold')}</div>`
}
function feeLabel(trip) {
  const paid = trip.delivery.paidAt
  const label = paid == null ? '' : ' · ' + clockTime(calendarTime(trip.clock, paid)) + ' UTC'
  return feeStatus(trip) + label
}

function airbill(trip) {
  const job = trip.job
  const lines = trip.freight.map((f, i) => {
    const text = f.drop
      ? f.drop.failure
        ? infringement(f.drop.failure)
        : 'Delivered'
      : damaged(trip, f)
        ? f.bay + ' · Broken'
        : f.bay || 'Quay'
    const amount = f.drop?.failure ? 0 : job.lots[i].fee
    return `<li class="${f.location}"><b>${i + 1}</b><span>${text}</span><strong>${amount} ℳ</strong></li>`
  })
  const paid = trip.delivery.paidAt != null
  return `<div class="drop-tally">
    <strong>${job.id} · ${job.site.name}</strong><b class="${paid ? 'paid' : ''}">${feeLabel(trip)}</b>
    <ol>${lines.join('')}</ol></div>`
}
function routing(trip) {
  if (trip.job.key === 'survey') {
    const { site } = trip.job
    if (trip.delivery.paidAt != null) {
      const result = trip.freight[0].drop.hit ? 'Bathyscaphe deployed.' : 'Mission failed. No payment earned.'
      return result + ' Return to any airport to close the order.' +
        (trip.upgrades.lark ? ' Your Lark will be back on board when you dock.' : '')
    }
    if (trip.delivery.direct) return 'Return the bathyscaphe for 0 ℳ, or plot the lake again before docking.'
    return 'Hold ' + (site.low - site.water) + '–' + (site.high - site.water) +
      ' m above water. G sets height, Z matches wind. Press Space at the helm or E in the scout bay. One release only.'
  }
  const count = remaining(trip).length
  if (!count) return 'Choose any return airport. Fuel and repairs are billed on arrival.'
  if (trip.dropTarget && trip.phase === 'cruise' && trip.station.range < 950)
    return 'E to leave the wheel · Freight hatch → E · H to return. You can try again until you take the line.'
  return 'You can return to the field until you take the line. Undropped cargo goes back to the yard for 0 ℳ.'
}

function chartNotes(trip) {
  if (split(trip)) {
    const bay = brokenCase(trip).bay
    const action =
      trip.breakage.stage === 'inspected'
        ? trip.upgrades.spares
          ? (trip.upgrades.bench ? 'Press a patch' : 'Take the spare kit') + ' at P04 or collect tools aft.'
          : 'Collect the tools in the Aft gallery.'
        : (trip.breakage.stage === 'tools' ? 'Repair' : 'Inspect') + ' the broken crate at ' + bay + '.'
    const status = trip.port
      ? 'The yard is waiting to unload.'
      : trip.delivery && remaining(trip).length > 1
        ? 'Other cases can still go through S04.'
        : 'Payment waits for the repair.'
    return action + ' ' + status
  }
  if (trip.job?.route && trip.dropTarget)
    return 'Hold S04 over ' + trip.dropTarget.name + ' · ' + trip.dropTarget.low + '–' + trip.dropTarget.high +
      ' m ASL. Operate the freight hatch to drop medical supplies.'
  if (trip.job?.route)
    return nextStop(trip.job, trip.delivery) === trip.job.route.stops.length - 1
      ? 'Follow the solid line to the last stop. Take the line at the mast, then unload any freight due at S04.'
      : 'Follow the solid line to the next stop. The dashed line shows the rest of the service.'
  if (trip.delivery) return routing(trip)
  return 'The arrow follows the bow. The green line shows 15 voyage minutes on this track. A held heading still drifts in wind.'
}

function chartTitle(trip) {
  const from = ports[trip.from].name
  const to = ports[trip.to].name
  if (trip.dropTarget) return from + ' → ' + trip.dropTarget.name
  if (trip.delivery?.paidAt != null) return trip.job.site.name + ' → ' + to
  if (trip.from === trip.to) return 'Return to ' + to
  return from + ' → ' + to
}

function yardChart(trip, crane) {
  const action = crane
    ? button('close', 'Back to crane &nbsp; M', 'gold')
    : button('close', 'Fold chart') + button('hatch', 'Freight hatch', 'gold')
  return `<div class="overline with-clock">${crane ? 'Crane paused' : 'Receiving yard'}${dateButton}</div>
    <h2>${ports[trip.port].name} · ${trip.job.title}</h2>
    <div class="map-spread">${map}${receivingManifest(trip)}</div>
    <div class="foot">${action}</div>`
}

// Keep the hook attached. The full chart and freight office offer actions
// that would move the captain away from the crane mid-lift.
export function craneChart(trip) {
  if (receiving(trip)) return yardChart(trip, true)
  return `<div class="overline with-clock">Crane paused${dateButton}</div>
    <h2>${chartTitle(trip)}</h2>
    ${trip.job?.route ? '<div class="map-spread">' + map + serviceManifest(trip) + '</div>' : map}
    <div class="foot">${button('close', 'Back to crane &nbsp; M', 'gold')}</div>`
}

export function chartPage(trip) {
  if (receiving(trip)) return yardChart(trip, false)
  const readings = '<div class="numbers" id="chart-fix"></div>'
  return `
    <div class="overline with-clock">Navigation &nbsp; / &nbsp; ${trip.weather === 'calm' ? 'Calm air' : trip.weather === 'foehn' ? 'Föhn' : 'Crosswind passage'}${dateButton}</div>
    <h2>${chartTitle(trip)}</h2>
    <div class="map-spread live-chart"><div>${map}
    <div class="chart-line"></div>${trip.job?.route ? readings : ''}
    </div><div>
    <div id="chart-watch" class="sailing-note"><b></b><span></span></div>
    ${trip.job?.route ? '' : readings}
    ${trip.delivery || trip.job?.route ? '' : '<canvas class="profile" aria-label="Elevation profile along the plotted route, in metres above sea level"></canvas>'}
    ${trip.job?.route ? serviceManifest(trip) : trip.delivery ? airbill(trip) : trip.job ? '<p class="terms">Order ' + trip.job.id + ' · ' + trip.job.title + ' · ' + trip.job.terms.expected.net + ' ℳ estimated net</p>' : ''}
    ${trip.delivery?.direct && trip.phase === 'cruise' ? portChoices(trip, 'action') : ''}
    <p class="chart-key">${chartNotes(trip)}${trip.port ? '' : ' Travel continues while the chart is open.'}</p></div></div>
    <div class="foot">${button('close', 'Fold chart')}
      ${trip.delivery && !trip.job.route && trip.phase === 'cruise' && remaining(trip).length ? button('target', trip.dropTarget ? 'Return early' : 'Plot ' + trip.job.site.name) : ''}
      ${button('find-board', 'Forward service &nbsp; I')}
      ${button('plot', 'Set heading &nbsp; C', 'gold')}
      ${button('bridge', 'Take the helm &nbsp; H', 'gold')}</div>`
}
export function chartReadings(book, trip, nav = trip.fix, touch = false) {
  if (receiving(trip)) return
  if (trip.delivery?.direct) updatePorts(book, trip)
  if (!trip.job?.route && trip.delivery?.paidAt != null) print(book.querySelector('.drop-tally > b'), feeLabel(trip))
  const leg = book.querySelector('.chart-line')
  print(leg, nav.target.name + ' · ' + distance(nav.legRange) + ' · ' + degrees(nav.course))
  const fix = book.querySelector('#chart-fix')
  const rows = chartFix(trip, nav)
  if (!fix.childElementCount)
    fix.innerHTML = rows.map(([k]) => '<div><small>' + k + '</small><strong></strong></div>').join('')
  rows.forEach(([, v], i) => print(fix.children[i].lastChild, v))
  const status = book.querySelector('#chart-watch')
  const [title, detail] = chartWatch(trip, nav)
  const alert = contactTime(trip.warning)
  print(status.firstChild, alert || title)
  const climb = touch ? 'Take the helm · Hold + to climb' : 'H to take the helm · ↑ to climb'
  print(status.lastChild, alert ? climb : detail)
  status.classList.toggle('danger', !!alert)
  const fault = !trip.ship.gyro && trip.phase === 'cruise'
  status.classList.toggle('fault', fault)
  const manual = ['practice', 'cruise'].includes(trip.phase)
  const plot = book.querySelector('[data-action=plot]')
  plot.hidden = !trip.helm || !manual || fault
  plot.disabled = nav.steer == null
  book.querySelector('[data-action=find-board]').hidden = !fault
  book.querySelector('[data-action=bridge]').hidden = (trip.helm && !alert) || !manual
}
function chartFix(trip, nav) {
  return [
    ['Distance', distance(nav.remaining)],
    ['Bearing', degrees(nav.course)],
    ['Heading', degrees(trip.ship.heading)],
    ['Track', degrees(nav.ground.track)],
    ['Offset', side(nav.cross)],
    ['Local wind', (Math.hypot(trip.wind.s, trip.wind.t) * 3.6).toFixed(1) + ' km/h'],
    ['Steer', degrees(nav.steer)],
    ['Order', airKmh(trip.ship.order) + ' km/h'],
    ['UTC', clockTime(trip.clock.utcMs)],
    ...(trip.job
      ? [
          ['Tank', Math.round(trip.fuel) + ' kg'],
          ['Fuel rate', Math.round(currentFlow(trip)) + ' kg/h'],
          ['Fuel used', fuelCharge(trip.job.terms.fuel - trip.fuel, trip.job.terms.rates) + ' ℳ'],
        ]
      : []),
  ]
}
function contactTime(hazard) {
  if (!hazard) return ''
  const subject = hazard.wet ? 'Water' : 'Terrain'
  const when = hazard.seconds < 1 ? 'now' : 'in ~' + Math.floor(hazard.seconds) + ' s'
  return subject + ' ' + when
}

export function terrainWarning(trip, touch = false) {
  if (!trip.warning) return ''
  const action = trip.helm ? (touch ? 'Climb +' : 'Climb ↑') : touch ? 'Return to helm' : 'Helm H'
  return contactTime(trip.warning) + ' · ' + action
}

export function paceDetail(trip) {
  if (trip.raid) return '1× during the raid · ' + trip.compression + '× maximum afterwards'
  if (trip.compression === 1) return 'Real time throughout'
  if (trip.rate < trip.compression) return paceReading(trip)
  return 'Cruise up to ' + trip.compression + '×'
}

function collision(trip) {
  if (!trip.crash) return ['No crash', 'Reserve lift keeps you clear']
  if (['practice', 'cruise'].includes(trip.phase)) {
    const gap = Math.max(0, Math.floor(trip.clearance))
    if (gap < 100) return ['Crash', 'Only ' + gap + ' m clear · No rescue lift']
  }
  return ['Crash', 'No rescue lift · Contact ends flight']
}

function voyageOptions(trip) {
  const [risk, advice] = collision(trip)
  return `<div class="voyage-options">
    <div class="pace">
      <span id="pace-label">Time compression</span>
      <div role="radiogroup" aria-labelledby="pace-label" aria-describedby="pace-detail">
        ${voyageRates.map((rate) => `<label><input type="radio" name="pace" value="${rate}"${trip.compression === rate ? ' checked' : ''}><span>${rate}×</span></label>`).join('')}
      </div>
      <small id="pace-detail">${paceDetail(trip)}</small>
    </div>
    <button type="button" role="switch" data-action="collision" aria-checked="${trip.crash}"
        aria-labelledby="risk-label" aria-describedby="risk-detail">
      <span id="risk-label">Collision mode</span><strong>${risk}</strong>
      <small id="risk-detail">${advice}</small>
    </button>
  </div>`
}

// Keep native Space/Enter handling, focus and scroll position when toggled.
export function toggleCollision(button, trip) {
  trip.setCrash(!trip.crash)
  const [state, detail] = collision(trip)
  button.setAttribute('aria-checked', String(trip.crash))
  button.querySelector('strong').textContent = state
  button.querySelector('small').textContent = detail
}

export function pauseReadings(book, trip) {
  print(book.querySelector('.with-clock time'), clockTime(trip.clock.utcMs) + ' UTC')
  const fee = book.querySelector('.drop-tally > b')
  if (fee) print(fee, feeLabel(trip))
}

export function pausePage(trip) {
  const end = ['arrived', 'outside', 'stranded'].includes(trip.phase)
  const retry = trip.job && !['secured', 'hauling'].includes(trip.phase)
  // Keep the existing account when resuming business at a mast. An
  // order on the winch can only be discarded through the exit warning.
  const next =
    trip.kind !== 'freight'
      ? button('practice', 'New passage')
      : !trip.job
        ? button('dispatch', 'Freight office')
        : retry
          ? button(
              'abandon',
              end || trip.delivery?.paidAt != null || trip.job.calls?.length ? 'Recover at port' : 'Release order',
              end ? 'gold' : '',
            )
          : ''
  const underway = trip.job ? trip.realSeconds - trip.job.step / 60 : trip.realSeconds
  const away = trip.job?.timings
    ? trip.job.timings.offHelm * tick
    : trip.openDeckSeconds - (trip.job?.away || 0)
  return `<div class="overline with-clock"><span>LZ 131 &nbsp; / &nbsp; <time>${clockTime(trip.clock.utcMs)} UTC</time></span>${dateButton}</div>
    <h2>${!end ? 'Passage paused' : trip.phase === 'arrived' ? 'Over ' + ports[trip.to].name : trip.phase === 'stranded' ? 'Fuel exhausted' : 'Beyond the chart'}</h2>
    <div class="map-spread pause-chart">${map}<div>
    ${trip.phase === 'outside' ? '<p><b>' + (trip.exitedBy === 'lark' ? 'The Lark' : 'Aurelia') + ' left the charted area.</b></p>' : ''}
    <p>${distance(trip.distance)} flown in ${duration(underway)} · ${duration(away)} off the helm</p>
    ${trip.job ? '<p class="terms">' + trip.job.id + ' · ' + Math.round(trip.fuel) + ' kg fuel remaining · ' + trip.balance + ' ℳ on account</p>' : ''}
    ${trip.delivery && !trip.port && !trip.impact ? (trip.job.route ? serviceManifest(trip) : airbill(trip)) : ''}
    ${retry && end && !trip.job.calls?.length && trip.delivery?.paidAt == null ? '<p>Return to the departure mast for a fresh order and full tanks at no charge.</p>' : ''}
    ${
      end
        ? ''
        : `${voyageOptions(trip)}
      <div class="hints"><p><b>W S</b> Power · <b>A D</b> Steer · <b>↑ ↓</b> Altitude<br>
      <b>Shift+H</b> Heading hold · <b>J</b> Hold ASL<br>
      <b>V</b> Cruise · <b>X</b> Stop · <b>C</b> Wind correction<br>
      <b>&lt; / &gt;</b> Slower / faster · <b>T</b> Date &amp; time</p>
      <p><b>E</b> Leave or take helm · <b>H</b> Bridge<br>
      <b>B</b> Binoculars${trip.kind === 'freight' ? ' · <b>5</b> Quicksave' : ''}<br>
      <b>1 / 2 / 3</b> Orbit, cutaway, first person<br>
      ${trip.phase === 'berth' ? '' : '<b>M</b> Chart · '}<b>Esc / P</b> Pause · <b>Tab</b> Cursor</p></div>
      ${
        leavingLake(trip) && !trip.port
          ? '<p>' + climbOrder(trip.ship) + ' · <b>V</b> Cruise · <b>C</b> Steer for the next turn</p>'
          : trip.dropTarget?.water != null && !trip.port
            ? '<p><b>G</b> 42 m above water · <b>Z</b> Match wind' +
              (fitted(trip) ? ' · <b>U</b> Boreas' : '') +
              ' · <b>Space</b> Scout bay · <b>E</b> at winch</p>'
          : trip.dropTarget && !trip.port
          ? '<p><b>G</b> Field ASL · <b>Z</b> Match wind' +
            (fitted(trip) ? ' · <b>U</b> Boreas' : '') +
            ' · <b>E</b> Crane at Freight hatch</p>'
          : receiving(trip)
            ? '<p><b>K</b> Freight hatch · <b>E</b> Operate crane · <b>M</b> Cargo manifest</p>'
            : trip.phase === 'berth'
              ? '<p><b>M</b> Freight office · <b>O</b> Airship Equipment Market · <b>K</b> Port duties</p>'
              : trip.kind === 'freight'
                ? '<p><b>K</b> Port duties · <b>G</b> Approach ASL · <b>Z</b> Slow ahead · <b>L</b> Take line · <b>Y</b> Go around</p>'
                : ''
      }`
    }
    ${trip.gyropilot && !trip.ship.gyro ? '<p><b>N</b> Silence bell · <b>I</b> Visit Forward service · <b>E</b> Use the switchboard</p>' : ''}
    </div></div>
    <div class="foot">${button('viewer', 'Main Menu')}${trip.kind === 'freight' ? button('files', 'Save / load') : ''}${next}
      ${!end ? button('close', 'Resume', 'gold') : retry ? '' : button('start', 'Fly again', 'gold')}</div>`
}
