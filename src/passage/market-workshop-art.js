// Both sizes use the catalogue's original inks. The tiles need a brighter
// highlight against dark enamel. The large plates get a second pass of hatch.
export const brass = 'url(#works-brass)'
export const cast = 'url(#works-iron)'
export const line = 'url(#works-hatch)'
export const pearl = 'url(#pearl)'
export const copper = 'url(#copper)'
export const jade = 'url(#jade)'
export const glass = 'url(#glass)'
export const steel = 'url(#steel)'
export const walnut = 'url(#walnut)'

const inks = {
  'works-brass': `<linearGradient id="works-brass" x2="95%" y2="22%">
    <stop stop-color="#aa6429"/><stop offset=".18" stop-color="#dfae5b"/>
    <stop offset=".31" stop-color="#ffedb2"/><stop offset=".5" stop-color="#dda450"/>
    <stop offset=".82" stop-color="#a76433"/><stop offset="1" stop-color="#f8d48c"/>
  </linearGradient>`,
  'works-iron': `<linearGradient id="works-iron" x2="25%" y2="96%">
    <stop stop-color="#54706c"/><stop offset=".26" stop-color="#315358"/>
    <stop offset=".76" stop-color="#223c42"/><stop offset="1" stop-color="#122629"/>
  </linearGradient>`,
  'works-hatch': `<pattern id="works-hatch" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
    <path d="M0 0v3" stroke="#1b2728" stroke-width="1.25"/>
  </pattern>`,
  'works-screw': `<g id="works-screw">
    <circle r="3.1" fill="#e1ae65"/><path d="M-1.6 1.6l3.2-3.2"/>
  </g>`,
  pearl: `<linearGradient id="pearl" x2="20%" y2="100%">
    <stop stop-color="#e0c58d"/><stop offset=".3" stop-color="#ffefbe"/>
    <stop offset=".7" stop-color="#e7c186"/><stop offset="1" stop-color="#996234"/>
  </linearGradient>`,
  copper: `<linearGradient id="copper" x2="22%" y2="100%">
    <stop stop-color="#ffbc78"/><stop offset=".35" stop-color="#de623c"/>
    <stop offset=".64" stop-color="#ba412b"/><stop offset="1" stop-color="#73291d"/>
  </linearGradient>`,
  jade: `<linearGradient id="jade" x2="22%" y2="100%">
    <stop stop-color="#b9e6d7"/><stop offset=".3" stop-color="#509b90"/>
    <stop offset="1" stop-color="#194649"/>
  </linearGradient>`,
  glass: `<radialGradient id="glass" cx="30%" cy="20%" r="80%">
    <stop stop-color="#8ecdd0"/><stop offset=".32" stop-color="#397a83"/>
    <stop offset=".63" stop-color="#153441"/><stop offset="1" stop-color="#081924"/>
  </radialGradient>`,
  steel: `<linearGradient id="steel" x2="0" y2="100%">
    <stop stop-color="#5a736e"/><stop offset=".26" stop-color="#dbe4c8"/>
    <stop offset=".5" stop-color="#93a6a0"/><stop offset=".81" stop-color="#465b5c"/>
    <stop offset="1" stop-color="#abbfb7"/>
  </linearGradient>`,
  walnut: `<linearGradient id="walnut" x2="7%" y2="100%">
    <stop stop-color="#dd995d"/><stop offset=".36" stop-color="#b86535"/>
    <stop offset=".78" stop-color="#864326"/><stop offset="1" stop-color="#482b21"/>
  </linearGradient>`,
}

// An inspection and a second copy of the same item can coexist. Include
// only the inks the drawing uses, and scope all paint and <use> references
// to this impression, even when the previous panel is still in the DOM.
let impression = 0
export function printArt(style, viewBox, drawing) {
  const prefix = 'plate-' + ++impression + '-'
  const defs = Object.keys(inks)
    .filter((id) => drawing.includes('#' + id))
    .map((id) => inks[id])
    .join('')
  const content = (defs ? '<defs>' + defs + '</defs>' : '') + drawing
  const scoped = content.replace(/id="|href="#|url\(#/g, '$&' + prefix)
  return `<svg class="${style}" viewBox="${viewBox}" aria-hidden="true" focusable="false">${scoped}</svg>`
}

export const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('')

export function opposed(side) {
  return `<g>${side}</g><g transform="scale(-1 1)">${side}</g>`
}

export function radialParts(count, part, start = 0) {
  return repeat(count, (i) => `<g transform="rotate(${start + (i * 360) / count})">${part}</g>`)
}

export function ticks(count, angle, radius, length) {
  return repeat(
    count,
    (i) =>
      `<path transform="rotate(${(i / (count - 1) - 0.5) * angle})" d="M0 -${radius}v${i % 4 ? length / 2 : length}" stroke-width="${i % 4 ? 1 : 1.65}"/>`,
  )
}

export function screws(...positions) {
  return positions.map(([x, y]) => `<use href="#works-screw" x="${x}" y="${y}"/>`).join('')
}

export function artwork(collection, id) {
  if (id == null || id === '?') {
    return '<text y="13" text-anchor="middle" fill="currentColor" stroke="none" font-family="Georgia,serif" font-size="38" font-weight="bold">?</text>'
  }
  if (!Object.hasOwn(collection, id)) throw new RangeError('Missing market artwork for ' + id)
  return collection[id]()
}
