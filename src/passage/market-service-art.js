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

// Separate supply and line-pressure gauges share a porcelain dial.
function manometer(x, y, angle) {
  return `<g transform="translate(${x} ${y})">
    <circle r="24" fill="${cast}"/><circle r="21" fill="${brass}"/>
    <circle r="17" fill="#fff3cd"/>${ticks(17, 230, 15, 4)}
    <path d="M-1 6V-12H1V6Z" fill="#af492a" transform="rotate(${angle})"/>
    ${screws([0, 0])}
  </g>`
}

function bottle(helium) {
  return `<rect x="-16" y="-75" width="32" height="27" rx="4" fill="${brass}"/>
    <rect x="-26" y="-78" width="52" height="11" rx="4" fill="${helium ? steel : copper}"/>
    ${repeat(8, (i) => `<path d="M${i * 6 - 21}-77v6" stroke-width="2"/>`)}
    <rect x="-40" y="-58" width="80" height="133" rx="28" fill="${helium ? jade : cast}" stroke-width="2.3"/>
    <path d="M-30-31q0-20 21-20M-30-28v77" stroke="#adcdc1" stroke-width="3" fill="none"/>
    <path d="M16-54Q40-48 38-20V46Q38 58 26 65H8Q24 47 16-54Z" fill="${line}" stroke="none"/>
    <rect x="-38" y="52" width="76" height="23" rx="6" fill="${cast}"/>
    <path d="M-37 65H37V73H-37Z" fill="${brass}"/>
    <path d="M-40-26Q0-21 40-26V31Q0 37-40 31Z" fill="${helium ? '#afe4d9' : pearl}"/>
    <path d="M-39-21Q0-16 39-21M-39 26Q0 32 39 26" stroke="#533f30" fill="none" stroke-width="1.2"/>
    <text y="15" font-size="36" text-anchor="middle" fill="#183336" stroke="none" font-family="Georgia,serif" font-weight="bold">${helium ? 'He' : 'H₂'}</text>
    ${screws([-31, 56], [31, 56])}`
}

function gas(helium) {
  return `<g transform="translate(183 102)">
    <path d="M25-50C105-49 133 47 101 69Q62 89 51 59" stroke-width="10" fill="none"/>
    <path d="M25-50C105-49 133 47 101 69Q62 89 51 59" stroke="#a5804c" stroke-width="3" fill="none" stroke-dasharray="4 3"/>
    <path d="M-98-44H65V-53H-98Z" fill="${steel}"/>
    <rect x="53" y="-59" width="17" height="20" rx="3" fill="${brass}"/>
    <path d="M-143 66H79L91 75H-143Z" fill="${cast}"/>
    ${
      helium
        ? `${repeat(2, (i) => `<g transform="translate(${i * 86 - 43})">${bottle(true)}</g>`)}
        <path d="M-83 40H83V51H-83Z" fill="${steel}"/><rect x="-13" y="36" width="26" height="19" rx="3" fill="${brass}"/>
        ${screws([-7, 45], [7, 45])}`
        : `<g transform="scale(1.16 1)">${bottle(false)}</g>
        <rect x="42" y="46" width="16" height="18" rx="3" fill="${brass}"/>
        <path d="M-94-48H-55V59H-94Z" fill="${cast}"/>
        <path d="M-86-44H-63V51H-86Z" fill="${glass}" stroke="#caa36c"/>
        ${repeat(11, (i) => `<path d="M-83 ${i * 8 - 38}h${i % 2 ? 9 : 16}" stroke="#fbdfab"/>`)}
        <path d="M-95 10l15 5-15 5Z" fill="${copper}"/>`
    }
    <rect x="-139" y="-61" width="40" height="134" rx="6" fill="${cast}"/>
    <path d="M-134-56V68H-104V-56Z" fill="${line}" stroke="#cf955c"/>
    <rect x="-126" y="-70" width="14" height="120" rx="4" fill="${brass}"/>
    ${manometer(-119, -59, helium ? -28 : 43)}
    ${manometer(-119, -7, helium ? 34 : -36)}
    <g transform="translate(-119 44)">
      <circle r="19" fill="${cast}" stroke="#c88a56" stroke-width="3"/>
      ${radialParts(6, '<path d="M0-17V0" stroke="#e7784c" stroke-width="4"/>')}
      <circle r="9" fill="${copper}"/>${screws([0, 0])}
    </g>
  </g>`
}

function repairKit() {
  const wrench = `<path d="M-7 58V11Q-29-2-9-21V-6L1-2 10-7V-21Q29 0 7 11V58Z" fill="${steel}" stroke-width="2"/>
    <path d="M-2 14V54" stroke="#dee3c6" stroke-width="3"/>`
  return `<g transform="translate(160 94)">
    <path d="M-36-48V-69Q-36-78-26-78H26Q36-78 36-69V-48H22V-64H-22V-48Z" fill="${walnut}" stroke-width="2.5"/>
    <path d="M-18-73H18" stroke="#ffc37e" stroke-width="2"/>
    <rect x="-101" y="-53" width="202" height="70" rx="8" fill="${copper}" stroke-width="2.5"/>
    <rect x="-94" y="-46" width="188" height="62" rx="4" fill="${cast}"/>
    <rect x="-90" y="-42" width="180" height="54" rx="2" fill="${line}" stroke="#e8aa64"/>
    ${opposed(`<rect x="17" y="-59" width="24" height="13" rx="3" fill="${brass}"/>
      <path d="M97-21L119 18H83Z" fill="${brass}"/>${screws([29, -53], [94, -10])}`)}
    <path d="M-117 10L-98-7H98L117 10V30H-117Z" fill="${cast}"/>
    <g transform="translate(-68 -39) rotate(-18)">${wrench}</g>
    <g transform="translate(-33 -21) rotate(8) scale(.8)">${wrench}</g>
    <g transform="translate(13 -21) rotate(-18)">
      <path d="M-5 50V-17H5V50Z" fill="${walnut}"/>
      <path d="M-21-26H13Q27-26 30-10L10-13H-21Z" fill="${steel}"/>
      <path d="M-22-27h8v15h-8Z" fill="${cast}"/>
    </g>
    <g transform="translate(67 -42) rotate(17)">
      <path d="M-4 0H4V70H-4Z" fill="${steel}"/>
      <rect x="-13" y="-22" width="26" height="48" rx="9" fill="${walnut}"/>
      <path d="M-7-15V17M6-15V17" stroke="#efaf61" stroke-width="2"/>
      <rect x="-10" y="19" width="20" height="9" rx="2" fill="${brass}"/>
    </g>
    <rect x="-117" y="9" width="234" height="73" rx="6" fill="${copper}" stroke-width="2.4"/>
    <rect x="-120" y="6" width="240" height="20" rx="4" fill="${copper}"/>
    <path d="M-115 12H115M-109 74H109" stroke="#ffcf82" stroke-width="2"/>
    <path d="M-112 35H113V72H-112Z" fill="${line}" stroke="none" opacity=".37"/>
    ${opposed(`<rect x="80" y="5" width="17" height="78" rx="2" fill="${cast}"/>
      <rect x="78" y="19" width="21" height="15" rx="2" fill="${brass}"/>
      ${screws([88, 26], [88, 73], [110, 42])}`)}
    <rect x="-32" y="20" width="64" height="43" rx="6" fill="${brass}"/>
    <rect x="-24" y="27" width="48" height="29" rx="4" fill="${cast}"/>
    <rect x="-16" y="24" width="32" height="20" rx="3" fill="${pearl}"/>
    <path d="M-8 39H8" stroke-width="4"/>
  </g>`
}

function spares() {
  const fuse = `<rect x="-12" y="-48" width="24" height="96" rx="4" fill="${glass}"/>
    <path d="M-8-30V30" stroke="#acf9e1" stroke-width="2.6"/>
    <path d="M0-30V-18L5-7-4 4 3 13 0 30" fill="none" stroke="#ffe0a2" stroke-width="2.6"/>
    ${repeat(
      2,
      (i) => `<g transform="translate(0 ${i * 78 - 39})">
      <rect x="-14" y="-12" width="28" height="24" rx="2" fill="${brass}"/>
      <path d="M-13-7H13M-13 7H13" stroke-width="1.2"/>
    </g>`,
    )}`
  return `<g transform="translate(160 99) rotate(-4)">
    <path d="M-121-62H121L131 59V69H-131V59Z" fill="${walnut}" stroke-width="2.5"/>
    <path d="M-112-54H112L121 57H-121Z" fill="${cast}" stroke="#f4b76f" stroke-width="2"/>
    <path d="M-108-49H109L116 53H-116Z" fill="${line}" stroke="#f5d490"/>
    <path d="M29-58H40V61H29Z" fill="${walnut}"/>
    <g transform="translate(61)">${fuse}</g><g transform="translate(95)">${fuse}</g>
    <path d="M42 14H115V27H42Z" fill="${walnut}"/>${screws([47, 20], [109, 20])}
    <g transform="translate(-56 -10)">
      ${radialParts(14, `<path d="M-7-57H7L9-42H-9Z" fill="${brass}"/>`)}
      <circle r="46" fill="${brass}"/><circle r="38" fill="${cast}"/>
      ${radialParts(
        6,
        `<path d="M-4-38H4L8-10H-8Z" fill="${pearl}"/>
        <path d="M0-33V-20" stroke="#995429" stroke-width="2"/>`,
      )}
      <circle r="18" fill="${brass}"/><circle r="11" fill="${cast}"/>
      <path d="M-5-7V-14H5V-7" fill="${cast}" stroke="none"/>
    </g>
    <g transform="translate(-7 23) rotate(15)">
      <path d="M-16-21H16L31 7 16 32H-16L-31 7Z" fill="${steel}"/>
      <path d="M-16-26H16L31 0 16 26H-16L-31 0Z" fill="${brass}"/>
      <circle r="18" fill="${cast}"/><circle r="14" fill="${line}" stroke="#c89554"/>
      <path d="M-11-3Q0-12 11-3M-11 3Q0-6 11 3M-11 9Q0 0 11 9" stroke="#799691" fill="none"/>
    </g>
    ${opposed(`<rect x="102" y="55" width="23" height="15" rx="2" fill="${brass}"/>
      ${screws([114, 62], [116, -56])}`)}
  </g>`
}

function meter() {
  return `<g transform="translate(143 96)">
    <path d="M37 67Q111 106 139 57Q180-20 142-58T88-8" fill="none" stroke-width="8"/>
    <path d="M37 67Q111 106 139 57Q180-20 142-58T88-8" fill="none" stroke="#ad4930" stroke-width="4"/>
    <path d="M-104-58L-87-72H111Q122-72 122-61V53L104 73Z" fill="${walnut}" stroke-width="2.4"/>
    <path d="M105-56L120-69V50L105 70Z" fill="${line}"/>
    <path d="M-85-66H105" stroke="#fdd58b" stroke-width="2"/>
    <rect x="-107" y="-60" width="213" height="136" rx="8" fill="${brass}" stroke-width="2.4"/>
    <rect x="-100" y="-54" width="199" height="122" rx="4" fill="${cast}"/>
    <rect x="-96" y="-50" width="191" height="114" rx="3" fill="${line}" stroke="#e0b376"/>
    <path d="M-85-29Q-4-66 85-29L63 24H-63Z" fill="${brass}" stroke-width="2.3"/>
    <path d="M-78-26Q-1-57 78-26L59 19H-59Z" fill="${glass}"/>
    <g transform="translate(0 90)">
      <path d="M-66-112Q0-136 66-112" stroke="#fbe8b6" stroke-width="12" fill="none"/>
      ${ticks(33, 58, 124, 9)}
    </g>
    <path d="M-61 0H-39L-28-14-13 12 1-13 11 0H60" fill="none" stroke="#abffe2" stroke-width="3.1"/>
    <path d="M-3 17L45-26 5 17Z" fill="#f66b38" stroke-width="1"/>
    <circle cy="17" r="7" fill="${brass}"/>${screws([0, 17])}
    ${repeat(
      2,
      (i) => `<g transform="translate(${i * 112 - 56} 45)">
      <circle r="16" fill="${brass}"/><circle r="11" fill="${i ? copper : cast}"/>
      <circle r="6" fill="${steel}"/><circle r="3" fill="${cast}"/>
    </g>`,
    )}
    <g transform="translate(0 46)">
      <circle r="19" fill="${cast}" stroke="#dbac69"/>
      ${radialParts(12, '<path d="M0-15v5" stroke="#fae6b6"/>')}
      <circle r="11" fill="${brass}"/><path d="M-5 8L6-8" stroke-width="3"/>
    </g>
    ${screws([-90, -43], [89, -43], [-90, 58], [89, 58])}
    <g transform="translate(135 4) rotate(6)">
      <path d="M-3-31L0-69 3-31Z" fill="${steel}"/>
      <rect x="-10" y="-33" width="20" height="80" rx="6" fill="${copper}"/>
      <rect x="-14" y="-26" width="28" height="9" rx="2" fill="${brass}"/>
      <path d="M-5-12V38" stroke="#f5ba70" stroke-width="2"/>
    </g>
  </g>`
}

function bench() {
  return `<g transform="translate(160 101)">
    <path d="M-102 5H102V65H-102Z" fill="${cast}"/>
    <path d="M-97 11H97V62H-97Z" fill="${line}" stroke="#d19b54"/>
    <rect x="-94" y="52" width="188" height="16" rx="2" fill="${walnut}"/>
    <path d="M-81 61H85" stroke="#daa065" stroke-width="2"/>
    ${opposed(`<path d="M85 2H108L115 78H92Z" fill="${walnut}"/>
      <path d="M93 9L99 72" stroke="#dba465" stroke-width="3"/>
      <path d="M89 66H114L117 80H89Z" fill="${cast}"/>
      <rect x="3" y="8" width="77" height="36" rx="2" fill="${jade}"/>
      <path d="M9 14H73V38H9Z" fill="none" stroke="#f3d9a1" stroke-width="1"/>
      <rect x="26" y="19" width="31" height="10" rx="2" fill="${brass}"/>
      <path d="M20 24H64" stroke-width="3"/>
      ${screws([100, 17], [103, 73])}`)}
    <path d="M-130-12L-110-28H113L131-12V6H-130Z" fill="${pearl}" stroke-width="2.5"/>
    <path d="M-130-12H130V5H-130Z" fill="${walnut}"/>
    <path d="M-121-6H121" stroke="#f7bb75" stroke-width="2"/>
    <g transform="translate(-69 -21)">
      <rect x="-35" y="-8" width="72" height="10" rx="2" fill="${brass}"/>
      <path d="M-20-10L-31-47H-41V-61H-12V-44H27V-61H46V-36L20-10Z" fill="${jade}" stroke-width="2.4"/>
      <path d="M-40-58H-13M28-58H46" stroke="#e6c591" stroke-width="5"/>
      <path d="M-55-41H29V-24H-55Z" fill="${steel}"/>
      ${repeat(7, (i) => `<path d="M${i * 6 - 18}-39l-6 13" stroke-width="2"/>`)}
      <rect x="-61" y="-45" width="15" height="25" rx="3" fill="${brass}"/>
      <path d="M-55-54l4 43" stroke-width="5"/><path d="M-55-54l4 43" stroke="#dce6c7" stroke-width="2.5"/>
      <circle cx="-55" cy="-54" r="5" fill="${brass}"/><circle cx="-51" cy="-11" r="5" fill="${brass}"/>
    </g>
    <g transform="translate(87 -21)">
      <path d="M0 0L18-54-29-61" fill="none" stroke-width="11"/>
      <path d="M0 0L18-54-29-61" fill="none" stroke="#f8d387" stroke-width="6"/>
      <circle cx="18" cy="-54" r="9" fill="${copper}"/>${screws([18, -54])}
      <rect x="-19" y="-10" width="44" height="11" rx="3" fill="${cast}"/>
      <g transform="translate(-36 -54) rotate(21)">
        <path d="M-9-9H9L27 12H-27Z" fill="${jade}"/>
        <ellipse cy="12" rx="27" ry="7" fill="${pearl}"/>
        <circle cy="15" r="7" fill="#fff4c2"/>
        <rect x="-7" y="-14" width="14" height="7" rx="2" fill="${brass}"/>
      </g>
    </g>
    <path d="M-12-36H42V-19H-12Z" fill="${copper}"/>
    <path d="M-5-40V-72H3V-40M19-36L7-63M26-36L36-61" stroke-width="5"/>
    <path d="M-1-45V-73M19-36L7-63M26-36L36-61" stroke="#e2b46d" stroke-width="3"/>
    <path d="M-17-44H46V-33H-17Z" fill="${brass}"/>${screws([-8, -38], [36, -38])}
  </g>`
}

export const service = {
  hydrogen: () => gas(false),
  helium: () => gas(true),
  'repair-kit': repairKit,
  spares,
  meter,
  bench,
}
