import {
  brass,
  cast,
  copper,
  glass,
  jade,
  line,
  opposed,
  pearl,
  radialParts,
  repeat,
  screws,
  steel,
  ticks,
  walnut,
} from './market-workshop-art.js'

function rifle() {
  return `<g transform="translate(162 89) rotate(-23)">
    <path d="M-89 16Q16 72 92 5" fill="none" stroke-width="8"/>
    <path d="M-89 16Q16 72 92 5" fill="none" stroke="#985434" stroke-width="5"/>
    <path d="M-87 16Q16 72 92 5" fill="none" stroke="#f4cb82" stroke-width="1" stroke-dasharray="3 3"/>
    <path d="M-36 4Q-37 25-26 24H-14Q-4 24-7 3M-24 8q-5 8 1 11" fill="none" stroke-width="3.5"/>
    <path d="M-145-2Q-134-6-86-8L-76-5H-56L-43-13 65-10 89-5 92 2 80 6-32 10Q-45 11-43 21L-49 23Q-56 13-65 14L-141 34Z" fill="${walnut}" stroke-width="2.1"/>
    <path d="M-137 1Q-97-6-78-2M-133 24q27-5 47-13M-133 19q17-1 35-7M-61 0l11-3 10 4 87-3" stroke="#edb46e" stroke-width="1.25" fill="none"/>
    <path d="M-67-2l14-1 7 12-15 2ZM23-5H70V2H23Z" fill="${line}" stroke-width="1"/>
    <path d="M-145-2l6-1 5 35-7 2Z" fill="${cast}"/>
    <path d="M-136-3l4 34m2-35 4 33" stroke="#e9b86d" stroke-width="2"/>
    <circle cx="-106" cy="8" r="8" fill="${brass}"/>
    <path d="M-106 0l2 6 5 2-5 2-2 6-2-6-5-2 5-2Z" fill="#222f30" stroke="none"/>
    <path d="M-4-16H147V-8H20L14-5H-5Z" fill="${cast}"/>
    <path d="M13-14H144" stroke="#b3c4b8" stroke-width="1.8"/>
    <path d="M-47-10V-22H18V-7L5 0H-37Z" fill="${steel}"/>
    <path d="M-46-21h41v9h-41Z" fill="${cast}"/>
    <path d="M-54-18H-11V-12H-54Z" fill="${steel}"/>
    <rect x="-51" y="-20" width="8" height="10" rx="1" fill="${brass}"/>
    <path d="M-33-15V-30H-10V-21H-24M31-15V-21H52V-16" fill="${cast}"/>
    <path d="M-27-27h13M34-19h15" stroke="#e1ae65" stroke-width="2"/>
    <path d="M129-15v-7l5-3 2 10M141-17h6v10h-6Z" fill="${steel}"/>
    <path d="M132-23v-5" stroke="#c13e25" stroke-width="3"/>
    <path d="M-31-13L-41 0" stroke-width="6"/><path d="M-31-13L-41 0" stroke="#dcddc3" stroke-width="3.2"/>
    <circle cx="-42" cy="2" r="6" fill="${cast}"/><circle cx="-44" r="1.7" fill="#fff3c9" stroke="none"/>
    <rect x="76" y="-16" width="7" height="23" rx="1" fill="${brass}"/>
    <rect x="-94" y="19" width="10" height="6" rx="1" fill="${brass}"/>
    <rect x="76" y="9" width="10" height="7" rx="1" fill="${brass}"/>
    ${screws([-12, -6], [8, -13], [79, 1])}
  </g>`
}

function armour() {
  const panel = `<path d="M39-1L116-4 131 68H39Z" fill="${glass}" stroke-width="5"/>
    <path d="M43 32h79M82-3l6 70" stroke-width="4"/>
    <path d="M49 29L70 3M61 27L78 7M88 18l16-18M55 60l17-21" stroke="#b9e8d9" stroke-width="3.5" opacity=".7"/>
    <path d="M119-3l12 69h-9L109-3Z" fill="${steel}"/>
    <path d="M39-6V69H30V-6Z" fill="${brass}"/>
    <path d="M30 71H133L112 113 91 135H30Z" fill="${cast}"/>
    <path d="M38 129V98L121 88 93 129Z" fill="${line}" stroke="none"/>
    <path d="M70 74L65 133M106 78L88 132" fill="none" stroke="#d4ab69" stroke-width="3"/>
    <path d="M36 124H83L92 116H37" stroke="#67938d" fill="none" stroke-width="2"/>
    ${screws([45, 92], [76, 93], [106, 92], [56, 113], [74, 113], [34, 9], [34, 53], [115, 12])}`
  return `<g transform="translate(160 31)">
    <path d="M-105-9H105L122 1H-122Z" fill="${pearl}"/>
    <path d="M-41 0H41V82H-41Z" fill="${cast}"/>
    <path d="M-34 61L-21 39H21L34 61Z" fill="${walnut}"/>
    <g transform="translate(0 42)">
      <circle r="16" stroke="#e3b46b" stroke-width="3" fill="none"/>
      ${radialParts(8, '<path d="M0-22V0" stroke="#efc271" stroke-width="2.5"/>')}
      <circle r="5.5" fill="${brass}"/>
    </g>
    ${opposed(panel)}
    <path d="M-34 0L-46-12H46L34 0Z" fill="${glass}"/>
    <path d="M-12-9v5H12v-5" stroke="#f1bf74" stroke-width="3" fill="none"/>
    <rect x="-133" y="64" width="266" height="14" rx="3" fill="${copper}"/>
    <path d="M-126 68H126" stroke="#ffd398" stroke-width="1.8"/>
    <path d="M-110 112l23 18H87L110 112 90 140H-90Z" fill="${steel}"/>
    <path d="M0 56Q19 68 45 67L40 113Q34 134 0 148Q-34 134-40 113L-45 67Q-19 68 0 56Z" fill="${brass}" stroke-width="2.4"/>
    <path d="M0 65Q18 76 36 76L32 112Q28 127 0 139Q-28 127-32 112L-36 76Q-18 76 0 65Z" fill="${cast}"/>
    <path d="M0 68L32 80 28 110Q25 123 0 135Z" fill="${line}" stroke="none"/>
    <path d="M0 68V133M-32 95H32" stroke="#f8cc7f" stroke-width="5"/>
    <circle cy="95" r="11" fill="${brass}"/>${screws([0, 95], [-28, 82], [28, 82], [-23, 111], [23, 111])}
  </g>`
}

// Same Lark wing tip on both drawings. The plan exposes the spruce ribs
// or overlapping skin, the profile below shows the spar at the root.
function frame(plated) {
  const skin = plated
    ? `<path d="M-119-26H52V37H-119Z" fill="${steel}"/>
      ${repeat(
        4,
        (i) => `<g transform="translate(${i * 40 - 118})">
        <path d="M0-22H38V33H0Z" fill="${i % 2 ? cast : jade}"/>
        <path d="M4-17H34V26H4Z" fill="none" stroke="#fbd496" stroke-width="2.6" stroke-dasharray="1 6" stroke-linecap="round"/>
        <path d="M6 17L22-11H29L13 17Z" fill="#f3f0ca" opacity=".14" stroke="none"/>
      </g>`,
      )}
      <path d="M-109-3H33V5H-109Z" fill="${brass}"/>`
    : `<path d="M-119-19H48V30H-119Z" fill="#593720"/>
      <path d="M-117-13L-79 24-41-13-3 24 35-13M-117 24L-79-13-41 24-3-13 35 24" fill="none" stroke="#f2bc77" stroke-width="3"/>
      <path d="M-117-3H43V5H-117Z" fill="${walnut}"/>
      ${repeat(9, (i) => `<path transform="translate(${i * 19 - 118})" d="M0-24Q11-5 5 33H-1Q4-1-6-24Z" fill="${pearl}" stroke-width="1.2"/>`)}
      <path d="M-117 26H42V35H-117Z" fill="${pearl}"/>`
  return `<g transform="translate(160 74) rotate(-11)">
    <path d="M-130-25H83Q135-25 135 3V16Q135 42 79 42H-130Z" fill="${plated ? cast : walnut}" stroke-width="2.5"/>
    <path d="M-130-30H88Q136-30 135 2T81 36H-130Z" fill="${plated ? steel : pearl}" stroke-width="2.3"/>
    ${skin}
    <path d="M45-29H88Q136-29 135 2T81 36H45Z" fill="${copper}"/>
    <path d="M48-28H59V35H48ZM106-26H113Q125-4 113 30L106 32Q118 0 106-26Z" fill="#ffeeba" stroke="none"/>
    <path d="M119-22Q130 0 119 27" fill="none" stroke-width="4"/>
    <path d="M-120-26H39M-128 36H87" stroke="#fed492" stroke-width="2.7"/>
    <g transform="translate(85 3)">
      <circle r="21" fill="${cast}"/><circle r="17" stroke="#ffedbf" stroke-width="2" fill="none"/>
      <path d="M-15 0l11-4 4-11 4 11 11 4-11 4-4 11-4-11Z" fill="${brass}"/>
    </g>
    <path d="M-134-31H-119L-114 42H-130Z" fill="${brass}"/>
    ${screws([-126, -20], [-123, 1], [-122, 30])}
  </g>
  <g transform="translate(92 158)">
    <path d="M-36 10C-43-4-26-22 14-22Q65-22 183 8Q55 18-21 16Q-34 16-36 10Z" fill="${plated ? steel : pearl}" stroke-width="2.1"/>
    <path d="M-24 9Q-31-19 25-16L128 6Z" fill="${plated ? cast : walnut}"/>
    ${
      plated
        ? `<path d="M-16 4L34-9 92 5M10 6V-17M51 5V-12" fill="none" stroke="#c8d6bf" stroke-width="4"/>
        ${screws([-15, 0], [10, -7], [35, -4], [52, 0], [78, 1], [142, 6])}`
        : `${repeat(4, (i) => `<circle cx="${i * 24 - 8}" cy="${i - 3}" r="${8 - i}" fill="#f7ebce"/>`)}
        <path d="M100 8L155 7" stroke-width="2.2"/>`
    }
  </g>`
}

function gauge() {
  return `<g transform="translate(160 54)">
    <path d="M-89 111L-11 0H11L89 111Z" fill="${cast}"/>
    <path d="M-72 104L-9 13M72 104L9 13" stroke="#f2bc78" stroke-width="2.5"/>
    <path d="M-102 110H102L110 124H-110Z" fill="${brass}" stroke-width="2.5"/>
    <path d="M-102 119H102" stroke-width="3"/>
    <rect x="-7" y="-35" width="14" height="62" rx="3" fill="${brass}"/>
    <circle cy="-34" r="8" fill="${brass}"/>${screws([0, -34], [-90, 115], [90, 115])}
    <g transform="rotate(-8)">
      <path d="M-94-10Q-9 0 0-13Q9 0 94-10V5Q30 4 0 12Q-30 4-94 5Z" fill="${brass}"/>
      <path d="M-80-4H80" stroke="#fff1bc" stroke-width="1.8"/>
      ${repeat(
        2,
        (i) => `<g transform="translate(${i * 180 - 90}) rotate(8)">
        <path d="M-31 63L0 0 31 63" fill="none" stroke-width="3"/>
        <circle r="7" fill="${brass}"/>${screws([0, 0])}
        <g transform="translate(0 ${i ? 40 : 30})">
          <rect x="-17" width="34" height="${i ? 23 : 33}" rx="2" fill="${walnut}"/>
          <path d="M-13 3H13M-13 4l26 ${i ? 16 : 26}M-12 0v30M12 0v30" stroke="#f0c376" stroke-width="3"/>
        </g>
        <path d="M-38 62H38Q32 78 0 78T-38 62Z" fill="${brass}"/>
        <path d="M-32 66H32" stroke="#fff1bc" stroke-width="2.3"/>
      </g>`,
      )}
    </g>
    <circle r="14" fill="${cast}"/><circle r="9" fill="${brass}"/>${screws([0, 0])}
    <g transform="translate(0 70)">
      <circle r="40" fill="${brass}"/><circle r="36" fill="${cast}"/><circle r="32" fill="#ffefc5"/>
      ${ticks(25, 234, 30, 6)}
      <path d="M-7-21Q0-24 7-21" fill="none" stroke="#318474" stroke-width="3.5"/>
      <path d="M-22 8h44M0-15V21" stroke-dasharray="3 2" stroke-width="1"/>
      <path d="M-13-24L1-2 6 9 2 11-2 0Z" fill="${copper}"/>${screws([0, 0])}
    </g>
  </g>`
}

function automatic() {
  return `<g transform="translate(123 93)">
    <path d="M-70 66L-47-21 75-58 152-26 157 74H-70Z" fill="${cast}" stroke-width="2.5"/>
    <path d="M52-40L140-20V56H55Z" fill="${line}" stroke="#cb9955"/>
    <path d="M-78 71H161L170 86H-86Z" fill="${brass}"/><path d="M-79 80H162" stroke-width="3"/>
    <g transform="translate(108 9)">
      ${radialParts(16, `<path d="M-5-45H5L7-34H-7Z" fill="${brass}"/>`)}
      <circle r="38" fill="${brass}"/><circle r="31" fill="${cast}"/>
      <circle r="25" fill="${jade}"/>
      ${radialParts(5, screws([0, -20]))}
      <circle r="10" fill="${brass}"/>${screws([0, 0])}
    </g>
    <path d="M108 9L63-51" stroke-width="12"/><path d="M108 9L63-51" stroke="#c3ccbb" stroke-width="8"/>
    <path d="M60-68H148V-54L62-44Z" fill="${brass}"/>
    ${repeat(14, (i) => `<path d="M${66 + i * 6}-67v${i % 3 ? 5 : 10}" stroke-width="1.2"/>`)}
    <path d="M102-72h12v17l-6 7-6-7Z" fill="${copper}"/>
    ${screws([108, 9], [64, -54], [145, 60])}
    <g transform="rotate(22.5)">
      ${radialParts(
        8,
        `<path d="M-5-19L-4-56Q-10-63-4-72Q-9-83 0-84T4-72Q10-63 4-56L5-19Z" fill="${walnut}"/>
        <path d="M-3-69V-63M-2-45V-29" stroke="#ffca77" stroke-width="1.8"/>
        <rect x="-7" y="-71" width="14" height="5" rx="1" fill="${brass}"/>`,
      )}
      <circle r="55" fill="none" stroke-width="15"/>
      <circle r="55" fill="none" stroke="${brass}" stroke-width="10"/>
      ${radialParts(8, screws([0, -55]))}
    </g>
    <circle r="35" fill="${brass}"/><circle r="29" fill="${cast}"/>
    <circle r="25" fill="${jade}"/><path d="M-24-3L24 3A24 24 0 0 1-24-3Z" fill="#99512e"/>
    <path d="M-24-3L24 3" stroke="#fdf2d1" stroke-width="2"/>
    <path d="M-18 0H-6L0 5 6 0H18M0-19v6" stroke="#142c2f" fill="none" stroke-width="4.7"/>
    <path d="M-18 0H-6L0 5 6 0H18M0-19v6" stroke="#ffd368" fill="none" stroke-width="2.5"/>
  </g>`
}

export const bridge = {
  rifle,
  armour,
  'light-frame': () => frame(false),
  'armoured-frame': () => frame(true),
  gauge,
  'auto-trim': automatic,
}
