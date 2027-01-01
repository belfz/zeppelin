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
  walnut,
} from './market-workshop-art.js'

// Rescue gear uses one size of forged eye and the same vermilion webbing
// on the two attachments. The load paths stay visible on the cream plate.
function eye() {
  return `<circle r="13" fill="${brass}" stroke-width="2.3"/>
    <circle r="6.5" fill="#faefd3"/>
    <path d="M-10-2Q-8-10 0-10" fill="none" stroke="#ffe8aa" stroke-width="2"/>
    <path d="M-6 10H6L10 20H-10Z" fill="${steel}"/>`
}

function winch() {
  return `<g transform="translate(101 98)">
    <path d="M-23-54V-86H74V-70H23V-53Z" fill="${cast}"/>
    <path d="M12-78L164-8M41-80L176-13" stroke-width="5"/>
    <path d="M12-78L164-8M41-80L176-13" stroke-width="2.2" stroke="#90a497"/>
    <path d="M-83-24H-30V23H-83Z" fill="${jade}"/>
    <ellipse cx="-81" rx="8" ry="24" fill="${cast}"/>
    <ellipse cx="-84" rx="7" ry="13" fill="${brass}"/>
    ${repeat(4, (i) => `<path transform="translate(${i * 11 - 76})" d="M0-24Q-10 0 0 24H6Q-4 0 6-24Z" fill="${brass}"/>`)}
    <rect x="-76" y="-11" width="38" height="22" rx="3" fill="${brass}"/>
    ${repeat(4, (i) => `<path d="M${i * 8 - 67}-6l-4 12" stroke-width="3"/>`)}
    <path d="M-32-53H33V55H-32Z" fill="${steel}"/>
    ${repeat(
      12,
      (i) => `<g transform="translate(0 ${i * 6 - 35})">
      <path d="M-30-4Q0 3 30-4" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M-30-4Q0 3 30-4" stroke-width="5" stroke="#bcae8c" fill="none" stroke-linecap="round"/>
      <path d="M-28-5Q0 1 28-5" stroke="#f9edc3" fill="none"/>
    </g>`,
    )}
    <path d="M-37-64H37V63H-37Z" stroke-width="6" fill="none"/>
    ${repeat(
      2,
      (i) => `<g transform="translate(0 ${i * 90 - 48})">
      <rect x="-44" y="-9" width="88" height="19" rx="4" fill="${jade}"/>
      <path d="M-43-6H43" stroke="#f4bb69" stroke-width="3"/>
      ${screws([-35, 2], [35, 2])}
    </g>`,
    )}
    <rect x="-47" y="-69" width="94" height="14" rx="4" fill="${cast}"/>
    <path d="M-45-65H45" stroke="#e8b05f" stroke-width="2.5"/>
    <path d="M-37 52H37V73L20 82H-20L-37 73Z" fill="${cast}"/>
    <rect x="-43" y="58" width="86" height="9" rx="3" fill="${brass}"/>
    <circle cy="59" r="13" fill="${jade}"/>
    <path d="M-60 39L4 54V63L-60 51Z" fill="${brass}"/>
    <g transform="translate(-59 45) rotate(12)">
      <rect x="-23" y="-10" width="36" height="20" rx="9" fill="${copper}"/>
      <path d="M-15-5H5" stroke="#ffc693" stroke-width="2"/>
    </g>
    ${screws([0, 59], [29, -62], [-29, -62])}
    <path d="M26-30H156Q176-30 176-8V29" stroke-width="6" fill="none"/>
    <path d="M26-30H156Q176-30 176-8V29" stroke-width="3" stroke="#c3b699" fill="none"/>
    <circle cx="158" cy="-11" r="17" fill="${brass}"/>
    <circle cx="158" cy="-11" r="10" fill="${cast}"/>${screws([158, -11])}
    <path d="M59-15V-36H76V-15M124-15V-36H141V-15" stroke-width="4" fill="none"/>
    <rect x="36" y="-15" width="140" height="35" rx="2" fill="${jade}"/>
    <path d="M38-11H174M38 16H174" stroke="#f4bd6d" stroke-width="2.7"/>
    <rect x="77" y="-17" width="48" height="39" rx="2" fill="${cast}" stroke="#daa15e"/>
    <text x="101" y="7" text-anchor="middle" fill="#ffe1a0" stroke="none" font-family="Georgia,serif" font-size="16">S 04</text>
    ${repeat(2, (i) => `<path transform="translate(${i * 80})" d="M52-5l-5 14M61-5l-5 14M70-5l-5 14" stroke="#ffdf9f" stroke-width="4"/>`)}
    ${screws([163, 3])}
    <g transform="translate(176 8)">
      <rect x="-12" y="11" width="24" height="13" rx="3" fill="${copper}"/>
      <path d="M-6 24V29C-57 48-18 91 15 71Q34 61 24 33L16 43C22 66-15 68-14 52Q-13 43 7 37V24Z" fill="${brass}" stroke-width="2.3"/>
      <path d="M-2 32Q-35 45-18 64" fill="none" stroke="#fff1ba" stroke-width="2.7"/>
      <path d="M2 32L19 43" stroke-width="6"/><path d="M2 32L19 43" stroke="#bfddd1" stroke-width="3"/>
      ${screws([2, 32])}
    </g>
  </g>`
}

function sling() {
  return `<g transform="translate(162 25) rotate(7)">
    <path d="M-65 115Q-9 183 49 121L46 102H-58Z" fill="${cast}"/>
    <path d="M-58 116Q-8 177 47 120" stroke="#fdd794" stroke-width="2.7" fill="none"/>
    <path d="M-75 102C-61 66 64 66 74 105L62 119Q0 90-64 121Z" fill="${copper}" stroke-width="2.4"/>
    <path d="M-66 100Q-12 68 66 99L60 112Q0 84-60 114Z" fill="${line}" stroke="none"/>
    <path d="M-63 95Q-4 68 61 94" stroke="#ffda9d" stroke-width="1.7" fill="none" stroke-dasharray="4 3"/>
    ${opposed(`<g transform="rotate(-35)">
      <rect x="-7" y="7" width="14" height="128" rx="4" fill="${pearl}"/>
      <rect x="-5" y="24" width="10" height="105" fill="${line}" stroke="none" opacity=".8"/>
      <path d="M-4 20v105M4 20v105" stroke="#67361f" stroke-dasharray="2 2" stroke-width="1"/>
      <path d="M-11 38H11V59H-11ZM-6 43V54H6V43Z" fill="${brass}" fill-rule="evenodd"/>
      <path d="M0 39V51" stroke-width="3"/>
      <rect x="-9" y="58" width="18" height="9" rx="1" fill="${walnut}"/>
      <rect x="-10" y="108" width="20" height="16" rx="2" fill="${brass}"/>
      ${screws([0, 115])}
    </g>`)}
    ${eye()}
    <rect x="-13" y="15" width="26" height="8" rx="2" fill="${brass}"/>
    <path d="M-83 103Q-86 145-1 149T81 101Q62 121 0 119T-83 103Z" fill="${copper}" stroke-width="2.6"/>
    <path d="M-78 111Q-56 126 0 124T77 110M-70 129Q0 162 71 127" fill="none" stroke="#ffdfa7" stroke-width="1.8" stroke-dasharray="4 3"/>
    ${opposed(`<path d="M43 115L59 111 53 141 37 146Z" fill="${pearl}"/>
      <path d="M45 121l8 13m0-14-10 18" fill="none" stroke="#855632" stroke-width="1.3"/>
      <path d="M62 112L76 103 80 114 66 120Z" fill="${brass}"/>${screws([71, 112])}`)}
    <rect x="-18" y="119" width="36" height="30" rx="5" fill="${cast}"/>
    <rect x="-12" y="125" width="24" height="18" rx="3" fill="${brass}"/>
    <path d="M-6 130H6v8H-6Z" fill="${cast}"/>
  </g>`
}

function cradle() {
  return `<g transform="translate(160 24)">
    ${opposed(`<path d="M0 14L110 77M0 16L74 57" fill="none" stroke-width="5.6"/>
      <path d="M0 14L110 77M0 16L74 57" fill="none" stroke-width="2.5" stroke="#e0b573"/>
      <path d="M3 19L34 73" fill="none" stroke-width="3"/>
      <path d="M77 55l-5 9 15 9 6-9Z" fill="${brass}"/>`)}
    ${eye()}
    <rect x="-88" y="55" width="176" height="56" rx="7" fill="${walnut}"/>
    ${opposed(`<rect x="5" y="44" width="64" height="65" rx="8" fill="${cast}"/>
      <rect x="9" y="48" width="56" height="61" rx="5" fill="${jade}"/>
      <path d="M16 46L37 78 57 46" stroke="#f7db99" stroke-width="6" fill="none"/>`)}
    <path d="M-117 79L-89 56H-74L-92 82H92L74 56H89L117 79Z" fill="${brass}"/>
    <path d="M-117 80H117L99 143Q96 153 85 153H-85Q-96 153-99 143Z" fill="${cast}" stroke-width="3"/>
    <path d="M-110 87H110L95 137H-95Z" fill="${line}" stroke="#cd995a"/>
    <path d="M-108 117H108" stroke="#ab6433" stroke-width="6"/>
    ${repeat(
      8,
      (i) => `<path transform="translate(${i * 22 - 88})"
      d="M0 91L22 118 0 143M22 91L0 118 22 143" stroke="#dfae67" fill="none" stroke-width="2.4"/>`,
    )}
    <path d="M-99 143H99L95 151H-95Z" fill="${brass}"/>
    <rect x="-121" y="74" width="242" height="18" rx="5" fill="${copper}" stroke-width="2.3"/>
    <path d="M-110 79H110" stroke="#ffcc94" stroke-width="2" stroke-dasharray="4 3"/>
    ${opposed(`<path d="M97 75H114L98 147H81Z" fill="${brass}"/>
      <rect x="27" y="70" width="13" height="81" rx="2" fill="${cast}"/>
      ${screws([33, 82], [33, 142], [104, 83], [91, 140])}`)}
    <rect x="-30" y="96" width="60" height="40" rx="2" fill="${cast}" stroke="#e9b56c" stroke-width="2.4"/>
    <path d="M0 100L4 110 14 114 4 118 0 128-4 118-14 114-4 110Z" fill="${pearl}"/>
  </g>`
}

// A bayonet rim, iris and off-centre reflections are shared by the two
// optics. Foreshorten the wide objective to expose its flared barrel.
function objective(model) {
  return `<circle r="63" fill="${cast}" stroke-width="2.8"/>
    <circle r="60" fill="${brass}"/>
    <circle r="57" fill="#16292d"/>
    <defs>
      <path id="maker" d="M-48-13A50 50 0 0 1 48-13"/>
      <path id="model" d="M-52 12A54 54 0 0 0 52 12"/>
    </defs>
    <g fill="#f3cf86" stroke="none" font-family="Georgia,serif" text-anchor="middle" font-size="8" letter-spacing="2">
      <text><textPath href="#maker" startOffset="50%">AURELIA</textPath></text>
      <text><textPath href="#model" startOffset="50%">${model}</textPath></text>
    </g>
    <circle r="46" stroke="#fdde91" stroke-width="1.8" fill="#13222b"/>
    <circle r="40" fill="${glass}" stroke="#689794" stroke-width="1.8"/>
    <g opacity=".7">
      ${radialParts(8, '<path d="M-21-26Q-1-36 19-26L-8-12-17-6Z" fill="#16383e" stroke="#54817c" stroke-width="1.1"/>')}
    </g>
    <circle r="17" fill="#071c28" stroke="#428588"/>
    <path d="M-33-2Q-22-35 9-33Q30-31 34-11Q2-25-33-2Z" fill="#a2e3dd" stroke="none" opacity=".6"/>
    <path d="M-31 17Q0 41 30 10" stroke="#56acac" stroke-width="3" fill="none"/>
    <ellipse cx="-18" cy="-19" rx="8" ry="5" transform="rotate(-35 -18 -19)" fill="#fff5ce" stroke="none"/>
    <circle cx="-8" cy="-13" r="3" fill="#ebfbdd" stroke="none"/>
    ${screws([-52, 0], [52, 0])}`
}

function camera() {
  return `<g transform="translate(154 105)">
    <path d="M-94-40C-147-28-145 60-99 66Q28 79 120 62C151 49 142-18 105-37" fill="none" stroke-width="13"/>
    <path d="M-94-40C-147-28-145 60-99 66Q28 79 120 62C151 49 142-18 105-37" fill="none" stroke="#995430" stroke-width="9"/>
    <path d="M-94-40C-147-28-145 60-99 66Q28 79 120 62C151 49 142-18 105-37" fill="none" stroke="#f6c27a" stroke-dasharray="3 3"/>
    <path d="M-108-54L-89-68H114Q125-68 125-56V39L108 56Z" fill="${walnut}" stroke-width="2.3"/>
    <path d="M-104-52L-88-67H122L105-52Z" fill="${steel}"/>
    <path d="M108-52L124-65V40L108 53Z" fill="${line}"/>
    <path d="M117-55V44" stroke="#efbc7c" stroke-width="2.5"/>
    <rect x="-108" y="-55" width="216" height="114" rx="9" fill="${cast}" stroke-width="2.4"/>
    <rect x="-102" y="-50" width="204" height="102" rx="6" fill="${line}" stroke="#d09c52"/>
    <rect x="-106" y="-53" width="212" height="5" rx="2" fill="${brass}"/>
    <path d="M-104 44H105V55H-104Z" fill="${brass}"/>
    ${opposed(`<rect x="73" y="-68" width="22" height="12" rx="2" fill="${cast}"/>
      <rect x="65" y="-79" width="38" height="15" rx="3" fill="${brass}"/>
      <ellipse cx="84" cy="-79" rx="19" ry="4" fill="${pearl}"/>
      ${repeat(8, (i) => `<path d="M${70 + i * 4}-75v8" stroke-width="1.1"/>`)}
      <rect x="87" y="-22" width="13" height="54" rx="4" fill="${walnut}"/>
      <rect x="93" y="-36" width="11" height="18" rx="2" fill="${brass}"/>
      ${screws([84, -42], [93, 24], [96, 50])}`)}
    <rect x="-30" y="-90" width="59" height="34" rx="5" fill="${cast}" stroke="#dcae70" stroke-width="3"/>
    <circle cy="-73" r="12" fill="${glass}" stroke="#dcae70" stroke-width="2.5"/>
    <path d="M-8-72l8-8" stroke="#dbf2d5" stroke-width="2.2"/>
    <rect x="40" y="-65" width="16" height="10" rx="2" fill="${copper}"/>
    <rect x="-60" y="-33" width="117" height="78" rx="5" fill="${cast}" stroke="#cc9d55" stroke-width="2"/>
    <circle cx="-70" cy="12" r="11" fill="${brass}"/>
    <circle cx="-70" cy="12" r="7" fill="${copper}"/>
    <path d="M77-29V30H55" stroke="#f3c375" stroke-width="5" fill="none"/>
    <path d="M77-14L54 20" stroke="#cdd8c2" stroke-width="3"/>
    <circle cx="77" cy="-29" r="7" fill="${cast}" stroke="#d9a65a" stroke-width="3"/>
    ${screws([77, -14], [77, 21])}
    <g transform="translate(-2 9)">${objective('ANASTIGMAT')}</g>
  </g>`
}

function lens() {
  return `<g transform="translate(160 104) rotate(-14)">
    <path d="M-111-44H-10L60-69V69L-10 44H-111Z" fill="${cast}"/>
    <path d="M-105-36H-9L42-50V-26H-105Z" fill="${steel}"/>
    <path d="M-108 18H20L52 52-56 44H-108Z" fill="${line}" stroke="none"/>
    ${repeat(
      3,
      (i) => `<g transform="translate(${i * 9 - 106})">
      <path d="M0-46Q-22 0 0 46H8Q-12 0 8-46Z" fill="${brass}"/></g>`,
    )}
    <path d="M-63-51Q-91 0-63 51H-33Q-61 0-33-51Z" fill="${brass}" stroke-width="2.2"/>
    ${repeat(17, (i) => `<path d="M${(i - 8) ** 2 * 0.18 - 72} ${i * 5.5 - 44}h20" stroke-width="2.3"/>`)}
    <path d="M-26-45Q-48 0-26 45H-10Q-32 0-10-45Z" fill="${steel}"/>
    <path d="M10-55Q-29 0 10 55L68 71V-71Z" fill="${brass}"/>
    <path d="M10-43L66-60V-45L4-29Z" fill="#fff0b3" stroke="none"/>
    <path d="M3 32L64 47V66L11 51Z" fill="${line}" stroke="none"/>
    <path d="M35-63Q-8 0 35 64H52Q2 0 52-67Z" fill="${cast}"/>
    <ellipse cx="53" rx="43" ry="73" fill="${cast}" stroke-width="2.2"/>
    <g transform="translate(66) scale(.71 1.15)">${objective('WEITWINKEL')}</g>
    <path d="M-27-6L-35 6H-20Z" fill="${copper}"/>
  </g>`
}

export const missions = { winch, sling, cradle, camera, lens }
