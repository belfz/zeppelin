import { larkReason } from '../defence/lark.js'

// The same logbook and dismissal controls handle both interruptions.
export function flightAlert(kind, symbol, title, message, options = '') {
  return `<section class="flight-alert ${kind}-alarm">
    <div class="overline"><i></i> Flight paused</div>
    ${symbol}
    <h2>${title}</h2>
    <p>${message}</p>
    ${options}
    <button class="gold" data-action="close" autofocus>Resume flight</button>
  </section>`
}

const insignia = `<svg viewBox="0 0 100 48" aria-hidden="true" fill="none" stroke="currentColor"
  stroke-linejoin="round" stroke-linecap="round" stroke-width="2">
  <path d="M29 15H3l6 6h19m1 5H15l5 5h11M71 15h26l-6 6H72m-1 5h14l-5 5H69"/>
  <g stroke="#ff9a82">
    <path d="M42 35v-4l-6-3v-6a14 14 0 0 1 28 0v6l-6 3v4l-5 2h-6zM47 36v-4m6 4v-4"/>
    <path fill="#ff9a82" d="M41 20q0 10 6 3zm18 0q0 10-6 3zM50 26l-1 2h2z"/>
  </g>
  <path d="M37 9a20 20 0 0 1 26 0m-26 30a20 20 0 0 0 26 0" opacity=".65"/>
</svg>`

// Each entry checks the current voyage, so the alert only offers
// equipment the captain can actually use in this encounter.
const defences = [
  {
    name: 'Rifle',
    available: (trip) => trip.raid.rifle,
    hint: 'Shoot from either side window in the pilots’ cabin.',
  },
  {
    name: 'Lark',
    available: (trip) => !larkReason(trip),
    hint: 'Go to the scout bay. Press E beside the plane to launch.',
  },
]

export function raidSheet(trip) {
  const incoming = trip.raid.remaining === 1 ? 'A pirate plane is' : 'Two pirate planes are'
  const options = defences
    .filter((option) => option.available(trip))
    .map(({ name, hint }) => `<div><dt>${name}</dt><dd>${hint}</dd></div>`)
    .join('')
  return flightAlert(
    'pirate',
    insignia,
    'Pirate attack',
    incoming + ' closing in on Aurelia.',
    options ? `<dl aria-label="Available defenses">${options}</dl>` : '',
  )
}
