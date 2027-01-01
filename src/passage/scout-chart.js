import { chartEdge, voyagePath } from './airway.js'
import { chartPosition, height, metresPerPixel, width } from './chart.js'
import { altitudeASL, degrees, distance } from './readings.js'
import { chartService } from './itinerary.js'
import { bearing, vector } from './route.js'
import './scout-chart.css'

const stamps = {
  Lark: {
    ink: '#ac2f1e',
    outline:
      'M-5-10Q-4-25 0-25Q4-25 5-10L22-9Q27-8 26-1L22 1V5H4L2 15L11 17V21H2L0 25L-2 21H-11V17L-2 15L-4 5H-22V1L-26-1Q-27-8-22-9Z',
    trim: 'M-17-8V1M17-8V1M-9-20H9M0-5V3',
  },
  Aurelia: {
    ink: '#10475b',
    outline: 'M0-27C-9-27-14-10-7 11L-15 17V22L-4 20L0 27L4 20L15 22V17L7 11C14-10 9-27 0-27Z',
    trim: 'M0-22V19M-6-10Q-8-1-3 11',
  },
}

function marker(name, heading, x, y, scale = 1) {
  const { ink, outline, trim } = stamps[name]
  return `<g transform="translate(${x} ${y}) rotate(${heading}) scale(${scale})">
    <path d="${outline}" stroke="#fff4d9" stroke-width="6" stroke-linejoin="round" fill="${ink}" paint-order="stroke"/>
    <path d="${trim}" fill="none" stroke="#ffda92" stroke-width="2.8"/>
  </g>`
}

// When the silhouettes would overlap, plot both fixes inside one ring.
function plot(scout, ship, close) {
  const a = chartPosition(scout)
  const b = chartPosition(ship)
  if (close) {
    return `<g transform="translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2})">
      <circle r="35" fill="#fff2d6ca" stroke="#fff2d6" stroke-width="7"/>
      <circle r="35" fill="none" stroke="#163a43" stroke-width="3"/>
      <path d="M0-42v12M0 42V30M-42 0h12M42 0H30" stroke="#163a43" stroke-width="3"/>
    </g>
    <circle cx="${b.x}" cy="${b.y}" r="9" fill="${stamps.Aurelia.ink}"/>
    <circle cx="${a.x}" cy="${a.y}" r="6" fill="${stamps.Lark.ink}" stroke="#fff2d6" stroke-width="2"/>`
  }
  return `<path d="M${a.x} ${a.y}L${b.x} ${b.y}" stroke="#163a43" stroke-dasharray="8 6" stroke-width="3"/>
    ${marker('Lark', scout.heading, a.x, a.y)}
    ${marker('Aurelia', ship.heading, b.x, b.y)}`
}

// The compass shows the same north-up bearings at a fixed separation,
// even when both aircraft occupy a single pixel on the survey.
function compass(scout, ship, home) {
  const { s, t } = vector(home, 48)
  const ticks = Array.from(
    { length: 72 },
    (_, i) =>
      `<path transform="rotate(${i * 5})" d="M0-99v${i % 6 ? 4 : 9}" stroke-width="${i % 6 ? 1 : 2}"/>`,
  ).join('')
  return `<svg class="scout-compass" viewBox="-110 -110 220 220" aria-hidden="true">
    <circle r="108" fill="#102b37" stroke="#dbb375" stroke-width="2"/>
    <circle r="102" fill="#f3e5c4" stroke="#ba8a50" stroke-width="3"/>
    <g stroke="#2b4549">${ticks}</g>
    <g stroke="#987d54" fill="none">
      <circle r="73" stroke-dasharray="1 4"/>
      <circle r="38" stroke-opacity=".5"/>
      <path d="M0-72V72M-72 0H72M-51-51L51 51M51-51L-51 51" stroke-opacity=".48"/>
    </g>
    <g text-anchor="middle" fill="#233e46" font-family="Georgia, serif" font-size="15" font-weight="bold">
      <text y="-76" fill="#ac2f1e">N</text><text x="82" y="5">E</text>
      <text y="87">S</text><text x="-82" y="5">W</text>
    </g>
    <g transform="rotate(${home})">
      <path d="M0-32V32" stroke="#1c424b" stroke-width="2.5" stroke-dasharray="4 3"/>
      <path d="M0-12L8 7 0 3-8 7Z" stroke="#263b40" stroke-width="1.5" fill="#d39a47"/>
    </g>
    ${marker('Lark', scout.heading, -s, -t, 0.79)}
    ${marker('Aurelia', ship.heading, s, t, 0.79)}
  </svg>`
}

function readings(name, craft) {
  const edge = chartEdge(craft)
  return `<div class="scout-reading">
    <svg viewBox="-33 -33 66 66" aria-hidden="true">${marker(name, craft.heading, 0, 0)}</svg>
    <div><strong>${name}</strong><span>${altitudeASL(craft.altitude)}</span></div>
    <div>Heading<b>${degrees(craft.heading)}</b></div>
    ${edge <= 4000 ? `<div class="scout-edge">Chart edge · ${distance(Math.max(0, edge))}</div>` : ''}
  </div>`
}

export function drawScoutChart(root, run, chart) {
  const { ship, sortie } = run
  const scout = { ...sortie.carrier.observer, heading: sortie.indicators.heading }
  const range = Math.hypot(ship.s - scout.s, ship.t - scout.t)
  const home = range < 0.5 ? null : bearing(ship.s - scout.s, ship.t - scout.t)
  const close = range < 56 * metresPerPixel
  root.innerHTML = `<div class="scout-chart">
    <div class="scout-paper"><canvas aria-label="North-up chart of the Alpine air routes"></canvas>
      <svg viewBox="0 0 ${width} ${height}" aria-hidden="true">${plot(scout, ship, close)}</svg>
    </div>
    <div class="scout-fixes">
      <div class="scout-bearing"><span>Bearing to Aurelia</span><strong>${degrees(home)} · ${distance(range)}</strong></div>
      ${home == null ? '' : compass(scout, ship, home)}
      ${close ? '<div class="scout-near">Both craft are in the map ring.</div>' : ''}
      ${readings('Lark', scout)}
      ${readings('Aurelia', ship)}
    </div>
  </div>`
  chart(root.querySelector('canvas'), voyagePath(run), {
    site: run.job?.site,
    ...chartService(run),
    returning: run.delivery?.direct,
    wind: run.windAt(scout),
  })
}
