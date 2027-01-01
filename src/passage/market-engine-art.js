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

// The radial drive is shown with its cowling removed. Give the cooling
// fins and rocker covers a common vanishing direction on the two banks.
function engine(second) {
  const count = second ? 9 : 5
  const head = `<path d="M-11-29L-15-65H15L11-29Z" fill="${steel}"/>
    ${repeat(6, (i) => `<rect x="-15" y="${i * 4 - 63}" width="30" height="2" rx="1" fill="#73928b"/>`)}
    <rect x="-18" y="-75" width="36" height="11" rx="3" fill="${brass}"/>
    <path d="M-16-75v-7l5-3h6l5 4 5-4h6l5 3v7Z" fill="${second ? copper : cast}"/>
    <path d="M-12-79h6m12 0h6M-14-73h28" stroke="#ffe0a2" stroke-width="1.7"/>
    <path d="M-8-70-5-30H5L8-70" stroke-width="4" fill="none"/>
    <path d="M-8-70-5-30H5L8-70" stroke="#fce4a2" stroke-width="2.2" fill="none"/>
    ${screws([-12, -70], [12, -70])}
    <path d="M12-64Q26-53 21-32" fill="none" stroke-width="6"/>
    <path d="M12-64Q26-53 21-32" fill="none" stroke="#d08a50" stroke-width="3"/>`
  return `<g transform="translate(137 98)">
    <path d="M78-29h55l9 9v40l-9 10H78Z" fill="${steel}"/>
    <path d="M106-21h32v39h-32Z" fill="${line}" stroke="none"/>
    <rect x="116" y="-34" width="11" height="68" rx="3" fill="${brass}"/>
    <rect x="85" y="-49" width="25" height="98" rx="4" fill="${cast}"/>
    <path d="M45-67Q100-70 105-45V45Q99 65 45 67Z" fill="${second ? copper : cast}"/>
    ${repeat(
      2,
      (i) => `<g transform="scale(1 ${i ? -1 : 1})">
      <path d="M10 60H100Q126 60 124 31" fill="none" stroke-width="10"/>
      <path d="M10 60H100Q126 60 124 31" fill="none" stroke="#ba7338" stroke-width="6"/>
      <rect x="77" y="52" width="9" height="17" rx="2" fill="${brass}"/>
      <path d="M86 10v32m6-32v31m6-30v26" stroke="#efcc8c" stroke-width="2.5"/>
      ${screws([102, 3], [121, 21])}</g>`,
    )}
    <g transform="translate(23) scale(.93 1)">
      <circle r="63" fill="${cast}"/><circle r="59" stroke="#a66c3f" fill="none" stroke-width="6"/>
      ${second ? radialParts(count, '<rect x="-11" y="-77" width="22" height="34" rx="4" fill="#465f5f"/><path d="M-8-72H8M-8-67H8M-8-62H8"/>') : ''}
    </g>
    <g transform="scale(.93 1)">
      <circle r="54" fill="${cast}"/><circle r="53" fill="${line}"/>
      <circle r="60" fill="none" stroke-width="8"/><circle r="60" fill="none" stroke="#c88748" stroke-width="4.6"/>
      ${radialParts(count, head, second ? 20 : 0)}
      <circle r="37" fill="${brass}" stroke-width="2.6"/><circle r="28" fill="${cast}"/>
      ${radialParts(12, screws([0, -32]))}
      <circle r="21" fill="${second ? copper : steel}"/>
      <path d="M-1-15Q13-13 13 0T-1 15H-30V-15Z" fill="${steel}"/>
      <circle cx="-24" r="20" fill="${brass}"/><circle cx="-25" r="15" fill="${cast}"/>
      <g transform="translate(-25)">${radialParts(6, '<circle cy="-11" r="1.5" stroke="none" fill="#ffd888"/>')}</g>
      <circle cx="-26" r="7" fill="${second ? copper : pearl}"/>
    </g>
  </g>`
}

function reservoir() {
  return `<path d="M-73 26h31l6 27h-44Zm121 0h31l7 27H43Z" fill="${cast}"/>
    <rect x="-86" y="51" width="177" height="7" rx="2" fill="${brass}"/>
    <rect x="-95" y="-39" width="211" height="79" rx="35" fill="${jade}" stroke-width="2.3"/>
    <path d="M-76 21H106Q101 41 72 40H-74Z" fill="${line}" opacity=".68" stroke="none"/>
    <path d="M-77-27H87M-47-21h56" stroke="#dce8c8" stroke-width="2.2"/>
    <ellipse cx="-85" rx="25" ry="38" fill="${cast}"/>
    <ellipse cx="-85" rx="21" ry="33" fill="${jade}" stroke="#d9b677"/>
    <ellipse cx="-85" rx="11" ry="17" fill="${brass}"/><ellipse cx="-86" rx="6" ry="10" fill="${cast}"/>
    <path d="M-85 0h-24q-15 0-15 14v23" stroke-width="13" fill="none"/>
    <path d="M-85 0h-24q-15 0-15 14v23" stroke-width="8" fill="none" stroke="#c27f46"/>
    <rect x="-133" y="27" width="18" height="8" rx="1" fill="${brass}"/>
    ${repeat(
      2,
      (i) => `<g transform="translate(${127 * i - 52})">
      <path d="M0-40Q17-3 0 41H-13Q5-3-13-40Z" fill="${brass}"/>
      <path d="M-10-37Q6-4-10 38" stroke="#ffecb7" fill="none"/>
      <rect x="-9" y="-9" width="22" height="16" rx="2" fill="${cast}"/>
      ${screws([-4, -1], [8, -1], [-3, 47])}
    </g>`,
    )}
    <rect x="-22" y="-52" width="37" height="14" rx="2" fill="${cast}"/>
    <rect x="-25" y="-55" width="43" height="10" rx="3" fill="${brass}"/>
    <ellipse cx="-3.5" cy="-55" rx="21" ry="4" fill="${pearl}"/>
    ${repeat(9, (i) => `<path d="M${i * 4 - 19}-51v4" stroke-width=".95"/>`)}
    <rect x="33" y="-29" width="18" height="58" rx="6" fill="${brass}"/>
    <rect x="38" y="-24" width="8" height="48" rx="3" fill="#fff2c6"/>
    <path d="M40-4h4v26h-4Z" fill="#b74724" stroke="none"/>
    ${repeat(7, (i) => `<path d="M35 ${i * 6 - 18}h6" stroke-width="1.2"/>`)}
    <path d="M-15-11Q-2 2-2 8a13 13 0 0 1-26 0q0-6 13-19Z" fill="#f3d9a1"/>
    <path d="M-23 6q-1 7 6 9" stroke="#8a6138" fill="none"/>`
}

function tanks(pair) {
  if (!pair) return `<g transform="translate(166 107) scale(1.09)">${reservoir()}</g>`
  return `<path d="M72 51H53V148H72M217 30h43v133h-43" fill="none" stroke-width="12"/>
    <path d="M72 51H53V148H72M217 30h43v133h-43" fill="none" stroke-width="8" stroke="#b8773b"/>
    <defs><g id="reservoir">${reservoir()}</g></defs>
    <use href="#reservoir" transform="translate(158 58) scale(.78 .72)"/>
    <use href="#reservoir" transform="translate(158 141) scale(.78 .72)"/>
    <g transform="translate(259 97)">
      <circle r="24" fill="${cast}"/><circle r="20" fill="${brass}"/>
      <circle r="16" fill="#fff0c8"/>${ticks(17, 220, 14, 4)}
      <path d="M-3 5L8-11" stroke="#b64a27" stroke-width="2.6"/><circle r="2.4"/>
    </g>
    <path d="M48 89h22v13H48Z" fill="${brass}"/>
    <circle cx="53" cy="96" r="10" fill="${copper}"/>${screws([53, 96])}`
}

// In profile, retain Aurelia's crossed stays, three inspection windows,
// aft louvres and four-bladed pusher. The two cowls carry enamel bird marks.
function nacelle(swift) {
  const bird = swift
    ? `<path d="M-25-5Q-10-10 3-6L21-21 17-11 24-13 13-1 1 4-5 20-9 12-10 4-16 0-23 2-21-2Z"/>
        <path d="M-9-3L3 0 15-10M-5 3l-2 7" fill="none" stroke-width="2.4"/><circle cx="-16" cy="-3" r="1.3"/>`
    : `${opposed(`<path d="M0 5Q-6-12-24-12L-17-7 -22-7Q-9-1-6 7L0 12Z"/>
        <path d="M0 7Q-7-6-14-6" fill="none"/>`)}
        <path d="M-2-1Q1-9 4-3L2 1 3 10 5 15 0 13-5 15-3 10Z" fill="${brass}"/>`
  return `<g transform="translate(0 3)">
    <path d="M92 75L182 20M79 20L177 73" fill="none" stroke-width="3"/>
    <path d="M70 18h14l14 55H86Zm109 0h14l-11 55h-13Z" fill="${steel}"/>
    <path d="M65 19h25m84 0h24" stroke-width="7"/>
    <path d="M205 72L239 36H261V47H243L218 83" fill="${steel}"/>
    <path d="M223 66L267 106 224 134M202 110h75" fill="none" stroke-width="6"/>
    <path d="M223 66L267 106 224 134M202 110h75" fill="none" stroke="#bccabe" stroke-width="2.5"/>
    <g transform="translate(273 108) scale(.3 .94) rotate(25)">
      ${radialParts(
        4,
        `<path d="M-7 0C-17-35-20-61-4-86Q7-94 9-70L7 0Z" fill="${walnut}" stroke-width="3"/>
        <path d="M-10-72L-4-86Q6-93 8-72Z" fill="${pearl}"/>`,
      )}
    </g>
    <rect x="262" y="95" width="21" height="26" rx="4" fill="${brass}"/>
    <rect x="266" y="95" width="6" height="26" fill="${cast}"/>
    <ellipse cx="284" cy="108" rx="6" ry="12" fill="${steel}"/>
    <path d="M27 81Q49 52 95 51L169 52Q197 52 227 68V130Q198 142 154 143H101Q46 141 27 115Z" fill="${swift ? copper : pearl}" stroke-width="2.2"/>
    <path d="M34 79Q65 57 101 57H167Q195 58 221 70" fill="none" stroke="#fff1ba" stroke-width="2.2"/>
    <path d="M32 105Q112 129 226 103V130Q198 142 154 143H101Q46 141 27 115Z" fill="${swift ? cast : jade}"/>
    <path d="M34 118Q140 147 226 118L226 130Q198 142 154 143H101Q46 141 34 118Z" fill="${line}" stroke="none"/>
    <path d="M61 60Q71 91 61 133M156 53Q167 100 156 143M219 66v67" stroke="#543328" fill="none" stroke-width="3.5"/>
    <path d="M61 60Q71 91 61 133M156 53Q167 100 156 143M219 66v67" stroke="#fddc97" fill="none" stroke-dasharray="1.3 4"/>
    <path d="M26 79H39V117H26Z" fill="${brass}"/>
    <ellipse cx="26" cy="98" rx="8" ry="19" fill="${cast}"/>
    <path d="M23 84v28m5-28v28" stroke="#d3bb90" stroke-width="1.5"/>
    ${repeat(
      3,
      (i) => `<g transform="translate(${85 + 25 * i} 74)">
      <circle r="10.5" fill="${brass}"/><circle r="7.5" fill="${glass}"/>
      <path d="M-5 0l6-5" stroke="#f5f4ce" stroke-width="2"/></g>`,
    )}
    ${
      swift
        ? `<path d="M42 93L77 98 150 88 122 103 179 97 91 121Z" fill="${pearl}"/>
      <path d="M67 100L106 101 90 107 130 103" fill="none" stroke="#ad3628" stroke-width="3"/>
      ${repeat(3, (i) => `<path transform="translate(${i * 21})" d="M53 127L79 148H89L72 130Z" fill="${steel}"/>`)}`
        : `<path d="M46 96Q103 115 189 94L163 123H76Z" fill="${jade}"/>
      <path d="M52 97Q116 122 195 96" stroke="#fbe8b6" fill="none" stroke-width="3"/>
      <rect x="66" y="128" width="125" height="27" rx="13" fill="${cast}"/>
      <path d="M75 135h104" stroke="#7ea194" stroke-width="3"/>
      ${repeat(2, (i) => `<rect x="${89 + i * 67}" y="128" width="9" height="27" fill="${brass}"/>`)}`
    }
    ${repeat(6, (i) => `<path d="M${164 + 8 * i} 107l5-12h5l-5 12Z" fill="${steel}"/>`)}
    <circle cx="188" cy="74" r="20" fill="${cast}" stroke="#eac88a" stroke-width="2.5"/>
    <g transform="translate(188 74) scale(.69)" fill="${pearl}">${bird}</g>
    ${screws([47, 86], [47, 108], [168, 121], [210, 119])}
  </g>`
}

function clutch() {
  return `<g transform="translate(119 104)">
    <path d="M-71 65L-61 48H85L108 65V75H-71Z" fill="${cast}"/>
    <path d="M-67 68H101" stroke="#e5b467" stroke-width="3"/>
    <rect x="53" y="-25" width="95" height="51" rx="5" fill="${steel}"/>
    <path d="M102-7h43m-47 8h47m-47 9h47" stroke-width="2"/>
    <rect x="108" y="-32" width="15" height="62" rx="3" fill="${brass}"/>
    ${repeat(
      4,
      (i) => `<g transform="translate(${52 - i * 14})">
      <circle r="63" fill="${cast}" stroke-width="5"/><circle r="61" fill="none" stroke="#d4954d" stroke-width="4"/>
      <circle r="61" stroke="#ffedb9" stroke-dasharray="1.5 4" stroke-width="3" fill="none"/>
    </g>`,
    )}
    <circle r="71" fill="${brass}" stroke-width="2.2"/><circle r="65" fill="${cast}"/>
    <circle r="60" fill="${line}" stroke="#eeb762"/>
    ${radialParts(
      8,
      `<path d="M-12-31-7-58H7L12-31Z" fill="${steel}"/>
      <rect x="-7" y="-55" width="14" height="22" rx="5" fill="${cast}"/>
      ${repeat(4, (i) => `<path d="M-6 ${i * 4 - 49}l12-3" stroke="#ffe0a2" stroke-width="2"/>`)}
      ${screws([0, -68])}`,
    )}
    <circle r="32" fill="${brass}"/><circle r="23" fill="${cast}"/>
    ${radialParts(8, screws([0, -27]))}
    <path d="M-8-10L111-76 120-65 9 10Z" fill="${steel}" stroke-width="2.5"/>
    <path d="M16-12L113-70" stroke="#fff7d4" stroke-width="2"/>
    <circle r="16" fill="${brass}"/><path d="M-9 0-5-8H5L9 0 5 8H-5Z" fill="${cast}"/>${screws([0, 0])}
    <g transform="translate(121 -76)">
      <circle r="18" fill="${copper}" stroke-width="2.5"/>
      <path d="M-13 0Q-12-10-2-13" stroke="#ffc384" stroke-width="3" fill="none"/>
      <circle cx="-7" cy="-7" r="3" fill="#fff0b6" stroke="none"/>
    </g>
  </g>`
}

function governor() {
  const weight = `<path d="M0-57L40-9 0 28" stroke-width="9" fill="none"/>
    <path d="M0-57L40-9 0 28" stroke="#da9c52" stroke-width="5" fill="none"/>
    <circle cx="40" cy="-9" r="16" fill="${brass}" stroke-width="2.4"/>
    <path d="M27-9Q29-20 41-21" fill="none" stroke="#fff2b0" stroke-width="2.7"/>
    ${screws([40, -9])}`
  return `<g transform="translate(226 101)">
    <path d="M-7-73H7V63H-7Z" fill="${steel}"/><circle cy="-73" r="8" fill="${brass}"/>
    ${opposed(weight)}
    <rect x="-14" y="-61" width="28" height="11" rx="3" fill="${cast}"/>
    <rect x="-13" y="23" width="26" height="14" rx="3" fill="${cast}"/>
    <path d="M-12 30H12" stroke="#f1c577" stroke-width="2"/>
    <path d="M-122 71v-15H-22l9-13H13l11 12h16l8 13v8H-122Z" fill="${cast}"/>
    <path d="M-96 67H42" stroke="#f3bf62" stroke-width="3"/>
    ${screws([31, 61], [0, -55])}
  </g>
  <g transform="translate(108 98)">
    <circle cx="10" cy="3" r="78" fill="${cast}"/>
    <circle r="78" fill="${brass}" stroke-width="2.6"/><circle r="73" fill="${cast}"/>
    <circle r="68" fill="${brass}"/><circle r="63" fill="#fff2cf"/>
    ${ticks(41, 250, 59, 11)}
    <path d="M9-42Q25-40 36-25" stroke="#32836f" stroke-width="6" fill="none"/>
    <path d="M-39 15Q-45-2-40-16M40-16Q45-3 39 15" fill="none" stroke-width="2"/>
    <g transform="rotate(39)">
      <path d="M0-54L-3 10-6 21H6L3 10Z" fill="${copper}"/>
      <circle r="7" fill="${brass}"/>${screws([0, 0])}
    </g>
    <rect x="-23" y="28" width="46" height="15" rx="3" fill="${cast}"/>
    <text y="39" text-anchor="middle" fill="#ffe2a9" stroke="none" font-family="Georgia,serif" font-size="10">km/h</text>
    ${radialParts(8, screws([0, -71]))}
  </g>`
}

export const propulsion = {
  'engine-1': () => engine(false),
  'engine-2': () => engine(true),
  'tank-1': () => tanks(false),
  'tank-2': () => tanks(true),
  kestrel: () => nacelle(true),
  albatross: () => nacelle(false),
  clutch,
  governor,
}
