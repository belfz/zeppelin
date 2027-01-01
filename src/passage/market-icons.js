// The -27…27 drawings are tuned for a 52px square on dark enamel. All
// status marks sit outside these SVGs, including on the mystery tile.
import {
  artwork,
  brass,
  cast,
  copper,
  glass,
  jade,
  opposed,
  pearl,
  printArt,
  radialParts,
  repeat,
} from './market-workshop-art.js'

function engine(twin) {
  // Leave daylight between the heads of the first engine. The Mk II has
  // a close-set bank of heads, a second rim and a broad spinner cap.
  return `<circle r="${twin ? 21 : 16}" fill="${cast}"/>
    ${radialParts(
      twin ? 9 : 5,
      `<path d="M-3.5-9-5.5-20-3-23H3L5.5-20 3.5-9Z" fill="${pearl}"/>
      <path d="M-4-19H4M-4-15.5H4" stroke-width="1.5"/>
      <path d="M-2-22H2" stroke="#fff0c8" stroke-width="1"/>`,
      twin ? 20 : 0,
    )}
    <circle r="11.5" fill="${brass}"/>
    <circle r="8" fill="${cast}"/>
    ${twin ? '<circle r="6" fill="none" stroke="#fff1bc" stroke-width="1.5"/>' : ''}
    <circle r="4.3" fill="${twin ? copper : pearl}"/>
    <circle cx="-1" cy="-1" r="1.2" fill="#fff0c8" stroke="none"/>`
}

function tank(x, y, colour) {
  return `<g transform="translate(${x} ${y})">
    <rect x="-9" y="-17" width="18" height="36" rx="8" fill="${colour}" stroke="#eecc86" stroke-width="1.2"/>
    <path d="M-5-9V9" stroke="#fff0c8"/>
    <rect x="-10" y="-10" width="20" height="4" rx="1" fill="${brass}"/>
    <rect x="-10" y="6" width="20" height="4" rx="1" fill="${brass}"/>
    <rect x="-4" y="-20" width="8" height="4" rx="1" fill="${brass}"/>
    <path d="M-5-21H5" stroke="#fff0c8" stroke-width="2.1"/>
  </g>`
}

function dial(angle) {
  return `<circle r="20" fill="${brass}"/><circle r="15.8" fill="${pearl}"/>
    ${repeat(9, (i) => `<path transform="rotate(${i * 28 - 112})" d="M0-14v${i % 2 ? 2 : 4}"/>`)}
    <path transform="rotate(${angle})" d="M0 4V-12.2" stroke="#b1422b" stroke-width="2.8"/>
    <circle r="2.5" fill="${cast}" stroke-width="1"/>
    <rect x="-6" y="8" width="12" height="4" rx="1" fill="${cast}"/>`
}

function gyro(angle) {
  return `<circle r="15.5" fill="${cast}" stroke="${brass}" stroke-width="2.8"/>
    <g transform="rotate(${angle})">
      <ellipse rx="7" ry="15" fill="none" stroke="#688884"/>
      <path d="M0-17V17" stroke="#fff0c8" stroke-width="2.4"/>
      <ellipse cy="1" rx="13" ry="5" fill="${brass}"/>
      <ellipse cy="-1" rx="9" ry="2" fill="${cast}" stroke-width="1"/>
    </g>`
}

function gas(helium) {
  return `<rect x="-6" y="-19" width="12" height="6" rx="1" fill="${brass}"/>
    <rect x="-14" y="-15" width="28" height="35" rx="10" fill="${helium ? jade : cast}" stroke="#e8c88c" stroke-width="1.2"/>
    ${
      helium
        ? `<path d="M-8-21H8M-5-18H5" stroke="#fff0c8" stroke-width="2.5"/>`
        : `<rect x="-10" y="-22" width="20" height="5" rx="1" fill="${pearl}"/>`
    }
    <rect x="-15" y="-8" width="30" height="21" rx="2" fill="${helium ? '#afe4d9' : pearl}"/>
    <text y="8" text-anchor="middle" fill="#11252e" stroke="none" font-family="Georgia,serif" font-size="17" font-weight="bold">${helium ? 'He' : 'H₂'}</text>`
}

const icons = {
  'engine-1': () => engine(false),
  'engine-2': () => engine(true),
  'tank-1': () => `<g transform="rotate(41) scale(1.09)">${tank(0, 0, jade)}</g>`,
  'tank-2': () => `<g transform="rotate(30) scale(.91)">${tank(-10, 2, cast)}${tank(10, -2, jade)}</g>`,
  kestrel:
    () => `<path d="M-24-5Q-10-10 3-6L18-18 15-10 23-12 13-1 1 4-5 20-9 12-10 4-16 0-23 2-21-2Z" fill="${pearl}" stroke-width="1.1"/>
    <path d="M-9-3L3 0 13-8M-5 3l-2 7" stroke-width="2.3" fill="none"/>
    <circle cx="-16" cy="-3" r="1.3" stroke="none"/>
    <path d="M-19 9h6m-3 5h4" stroke="#e8be73" stroke-width="2.2"/>`,
  albatross: () => `<g transform="translate(0 -2)">
    ${opposed(`<path d="M0 5Q-6-12-24-12L-17-7 -22-7Q-9-1-6 7L0 12Z" fill="${pearl}" stroke-width="1.2"/>
      <path d="M0 7Q-7-6-14-6" fill="none"/>`)}
    <path d="M-2-1Q1-9 4-3L2 1 3 10 5 15 0 13-5 15-3 10Z" fill="${brass}"/>
    <path d="M-18 17H18M-7 21H7" stroke="#aae4d4" stroke-width="2"/>
  </g>`,
  clutch: () => `<g transform="translate(-4 2)">
      <circle r="17" fill="${brass}"/><circle r="12" fill="${cast}"/>
      ${radialParts(8, '<path d="M0-12v4" stroke="#fff0c8" stroke-width="2.6"/>')}
      <circle r="6" fill="${brass}"/>
    </g><path d="M-7 2 11-16 15-13-3 5Z" fill="${pearl}"/>
    <circle cx="12" cy="-13" r="6.5" fill="${copper}"/>
    <circle cx="10" cy="-15" r="1.5" fill="#ffdb8d" stroke="none"/><circle cx="-4" cy="2" r="1.5"/>`,
  governor: () => dial(46),

  rifle: () => `<g transform="translate(-1 1) rotate(-38) scale(1.06)">
    <path d="M-24-3H-9L-4-6H9V-1L-7 2-15 6-24 6Z" fill="${pearl}"/>
    <path d="M0-6h25v4H0Z" fill="${brass}" stroke="none"/><path d="M3-6h20" stroke="#fff0c8" stroke-width="1.3"/>
    <path d="M-3 2c1 6 8 6 9-2" stroke="${pearl}" stroke-width="2.4" fill="none"/>
    <rect x="17" y="-9" width="4" height="7" rx="1" fill="${brass}"/>
    <rect x="-5" y="-10" width="11" height="4" rx="1" fill="${brass}"/>
    <path d="M-21 1l8-2" stroke="#b1422b"/>
  </g>`,
  armour: () => `<path d="M0-22Q9-16 19-16V-2Q17 14 0 22Q-17 14-19-2V-16Q-9-16 0-22Z" fill="${pearl}"/>
    <path d="M0-16 13-11V-1Q12 10 0 16Q-12 10-13-1V-11Z" fill="${cast}"/>
    <path d="M-10-2H10M0-11V11" stroke="${brass}" stroke-width="2.5"/>
    <circle cy="-2" r="3" fill="#fff0c8"/>`,
  lark: () => `<g transform="rotate(-23)">
    ${opposed(`<path d="M0-6 -19-9Q-25-9-24-3L-23 3-3 5Z" fill="${copper}" stroke-width="1.2"/>
      <path d="M-19-8V3M-14-8V4" stroke="#fff0c8" stroke-width="2"/>
      <path d="M-1 13-10 17-10 21-1 19Z" fill="${brass}"/>`)}
    <path d="M-4-12Q0-17 4-12L2 19H-2Z" fill="${pearl}"/>
    <rect x="-5" y="-14" width="10" height="6" rx="2" fill="${brass}"/>
    <path d="M-12-15H12" stroke="#fff0c8" stroke-width="2.4"/>
    <ellipse cy="1" rx="2.7" ry="5" fill="${cast}" stroke-width="1"/>
    <path d="M0 10v11" stroke="#b1422b"/>
  </g>`,
  'light-frame': () => `<g transform="translate(0 2) rotate(-12)">
    <path d="M-21-6 20-16 10-3-2 1 6 1-3 8-11 10-15 16Z" fill="${pearl}"/>
    <path d="M-14 3-6-3 12-12M-15-2l10-4M-8 7l4-3" fill="none"/>
    <path d="M-23 13h8m-6 5h10" stroke="#eeb763" stroke-width="2"/>
  </g>`,
  'armoured-frame': () => `<path d="M0-20 21-10 17 10 0 22-17 10-21-10Z" fill="${brass}"/>
    <path d="M0-14 15-7 12 7 0 16-12 7-15-7Z" fill="${jade}"/>
    <path d="M-12-5l12 6 12-6M0 1v13" stroke="#fff0c8" stroke-width="2.2" fill="none"/>
    <circle cy="1" r="4" fill="${brass}"/>`,

  'boreas-1': () => `<g transform="translate(0 -2)">${gyro(25)}
    <path d="M-20 0Q-20 19 0 19T20 0M-12 22h24" stroke="${brass}" stroke-width="3.1" fill="none"/></g>`,
  'boreas-2': () => `${opposed(`<g transform="translate(11 -3) scale(.64)">${gyro(25)}</g>
    <path d="M23-4Q23 10 12 10" stroke="#ffdead" fill="none" stroke-width="2"/>`)}
    <rect x="-21" y="9" width="42" height="8" rx="1" fill="${brass}"/>
    <circle cy="13" r="5.5" fill="${jade}"/><circle cy="13" r="1.7" fill="#fff1cd" stroke-width="1"/>`,
  trim: () => `<rect x="-23" y="-13" width="46" height="29" rx="4" fill="${cast}" stroke="#efcb8d" stroke-width="1.1"/>
    ${opposed(`<rect x="10" y="-17" width="8" height="4" rx="1" fill="${brass}"/>
      <g transform="translate(10.5 0) scale(.5)">${dial(-26)}</g>`)}`,
  gauge: () => `<path d="M0-17V18M-12 19h24" stroke="${brass}" stroke-width="4"/>
    <path d="M-18-8L18-14" stroke="#fff0c8" stroke-width="3"/><circle cy="-11" r="4" fill="${brass}"/>
    ${repeat(
      2,
      (i) => `<g transform="translate(${i * 26 - 13} ${6 - i * 5})">
      <path d="M-8 0 0-15 8 0" stroke="#fff0c8" fill="none"/>
      <path d="M-10 0H10Q7 7 0 7T-10 0Z" fill="${brass}"/></g>`,
    )}`,
  'auto-trim': () => `<circle r="18" fill="${cast}"/>
    ${radialParts(8, `<rect x="-2.5" y="-23" width="5" height="7" rx="1" fill="${pearl}" stroke-width="1"/>`)}
    <circle r="15" stroke="${brass}" stroke-width="3.1" fill="none"/>
    <path d="M-12 1h24M0-12v23" stroke="#ffecbd" stroke-width="2"/>
    <circle r="6" fill="${jade}"/><circle r="2" fill="#fff0c8" stroke="none"/>`,

  sight: () => `<circle cx="4" cy="-2" r="16" fill="${brass}"/>
    <circle cx="4" cy="-2" r="13" fill="${glass}"/>
    <circle cx="4" cy="-2" r="7" stroke="#fff0c8" fill="none"/>
    <path d="M4-22v40M-16-2H23" stroke="#fff0c8"/><circle cx="4" cy="-2" r="3" fill="${copper}"/>
    <path d="M-19 10v8h14" stroke="${brass}" stroke-width="3.4" fill="none"/>`,
  winch: () => `<rect x="-15" y="-21" width="30" height="10" rx="3" fill="${jade}"/>
    <path d="M-8-20v9m5-9v9m6-9v9m5-9v9" stroke="${brass}" stroke-width="2.3"/>
    <path d="M-10-11H10L6-2H-6Z" fill="${pearl}"/>
    <path d="M0-4v7c-16 6-10 19 0 17 7-1 11-6 9-13" stroke="${brass}" stroke-width="4.6" fill="none"/>`,
  sling: () => `<g transform="rotate(16)">
    <path d="M-13 6 0-18 13 6" stroke="${pearl}" stroke-width="2.8" fill="none"/>
    <ellipse cy="7" rx="16" ry="9" fill="${copper}"/>
    <ellipse cy="6" rx="10" ry="4" fill="#172c32"/>
    <circle cy="-17" r="4" fill="${brass}"/>
    <path d="M-9 8v5M9 8v5" stroke="#fff0c8" stroke-width="3"/>
  </g>`,
  cradle: () => `<path d="M-18 0 0-18 18 0M-6 1 0-18 6 1" stroke="${pearl}" stroke-width="1.9" fill="none"/>
    <rect x="-20" y="-2" width="40" height="18" rx="4" fill="${brass}"/>
    <rect x="-22" y="-3" width="44" height="5" rx="2" fill="${copper}"/>
    <path d="M-14 3v11m7-11v11M0 3v11M7 3v11M14 3v11" stroke-width="2.1"/>
    <circle cy="-17" r="4" fill="${pearl}"/>`,
  camera:
    () => `<rect x="-22" y="-12" width="44" height="28" rx="4" fill="${cast}" stroke="#cda969" stroke-width="1.1"/>
    <rect x="-21" y="-10" width="42" height="5" rx="1" fill="${pearl}"/>
    <rect x="-15" y="-17" width="9" height="6" rx="2" fill="${brass}"/>
    <rect x="4" y="-16" width="11" height="5" rx="1" fill="${pearl}"/>
    <circle cx="2" cy="2" r="13" fill="${brass}"/><circle cx="2" cy="2" r="9.5" fill="${glass}"/>
    <circle cx="-1" cy="-1" r="2.5" fill="#fff0c8" stroke="none"/><circle cx="-15" cy="6" r="2.5" fill="${copper}"/>`,
  lens: () => `<g transform="rotate(-26)">
    <rect x="-17" y="-11" width="30" height="22" rx="3" fill="${cast}"/>
    <ellipse cx="-16" rx="4" ry="12" fill="${brass}"/><rect x="-7" y="-13" width="6" height="26" rx="1" fill="${pearl}"/>
    <path d="M0-11 13-17V17L0 11Z" fill="${brass}"/><ellipse cx="14" rx="7" ry="17" fill="${cast}" stroke="#d7bb85"/>
    <ellipse cx="14" rx="5" ry="13" fill="${glass}"/><ellipse cx="13" cy="-5" rx="2" ry="4" fill="#fff0c8" stroke="none"/>
  </g>`,

  hydrogen: () => gas(false),
  helium: () => gas(true),
  'repair-kit': () => `<rect x="-10" y="-17" width="20" height="10" rx="3" fill="${brass}"/>
    <rect x="-6" y="-14" width="12" height="7" rx="1" fill="#172c32"/>
    <rect x="-21" y="-10" width="42" height="27" rx="3" fill="${copper}" stroke="#e7b670" stroke-width="1"/>
    <path d="M-20 1h40" stroke="#fff0c8" stroke-width="2"/><rect x="-5" y="-2" width="10" height="7" rx="1" fill="${brass}"/>
    <path d="M-15-8v22M15-8v22" stroke-width="2"/>`,
  spares: () => `<g transform="translate(-6 -3)">
    ${radialParts(8, `<rect x="-3" y="-18" width="6" height="8" rx="1" fill="${brass}" stroke-width="1"/>`)}
    <circle r="14" fill="${pearl}"/><circle r="8" fill="${cast}"/><circle r="4" fill="${brass}"/>
    </g><g transform="translate(11 10) rotate(15)">
      <path d="M-6-10H6L12 0 6 10H-6L-12 0Z" fill="${brass}"/><circle r="6" fill="${cast}"/>
    </g>`,
  meter: () => `<rect x="-22" y="-16" width="44" height="31" rx="4" fill="${brass}"/>
    <rect x="-18" y="-12" width="36" height="21" rx="2" fill="${cast}"/>
    <path d="M-16 0h6l4-7 6 13 6-12 4 6h6" stroke="#9cfbda" stroke-width="2.4" fill="none"/>
    <path d="M-11 18h22" stroke="#ffedc1" stroke-width="3"/><circle cx="13" cy="12" r="1.6" fill="#b1422b" stroke-width=".6"/>`,
  bench: () => `<rect x="-21" y="-2" width="42" height="7" rx="1" fill="${pearl}"/>
    ${opposed(`<rect x="12" y="5" width="6" height="14" fill="${brass}"/>`)}
    <rect x="-8" y="6" width="17" height="8" rx="1" fill="${jade}"/>
    <path d="M-16-2V-8L-22-12V-17H-6V-12H-2V-19H4V-5H0V-2Z" fill="${brass}"/>
    <path d="M-19-12H1M-10-13v5" fill="none"/>
    <path d="M10-3v-6l5-5" stroke="#fff0c8" stroke-width="2.6" fill="none"/><circle cx="15" cy="-14" r="4" fill="${copper}"/>`,
}

export function pictogram(id) {
  return printArt(
    'pictogram',
    '-27 -27 54 54',
    `<g stroke="#11252e" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65">
    ${artwork(icons, id)}
  </g>`,
  )
}
