// The workshop catalogue is drawn in plate coordinates. Shared inks and
// mechanical parts keep the engravings sharp in the standalone file too.
const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('')
const brass = 'url(#works-brass)'
const cast = 'url(#works-iron)'
const line = 'url(#works-hatch)'

export const wings = `<svg class="works-seal" viewBox="0 0 116 68" aria-hidden="true" fill="currentColor">
  <defs>
    <linearGradient id="works-brass" x2="95%" y2="22%">
      <stop stop-color="#aa6429"/><stop offset=".18" stop-color="#dfae5b"/>
      <stop offset=".31" stop-color="#ffedb2"/><stop offset=".5" stop-color="#dda450"/>
      <stop offset=".82" stop-color="#a76433"/><stop offset="1" stop-color="#f8d48c"/>
    </linearGradient>
    <linearGradient id="works-iron" x2="25%" y2="96%">
      <stop stop-color="#54706c"/><stop offset=".26" stop-color="#315358"/>
      <stop offset=".76" stop-color="#223c42"/><stop offset="1" stop-color="#122629"/>
    </linearGradient>
    <pattern id="works-hatch" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
      <path d="M0 0v3" stroke="#1b2728" stroke-width="1.25"/>
    </pattern>
    <g id="works-screw">
      <circle r="3.1" fill="#e1ae65"/><path d="M-1.6 1.6l3.2-3.2"/>
    </g>
    <path id="works-vanes" d="M1 15h34l-4 6H8zm10 9h19l-1 6H18zm10 9h8l1 6h-3z"/>
  </defs>
  <use href="#works-vanes"/><use href="#works-vanes" transform="translate(116 0) scale(-1 1)"/>
  <g transform="translate(58 31)" stroke="currentColor" fill="none">
    <circle r="25" stroke-width="1"/><circle r="21.5" stroke-width="2.5"/>
    <path d="M0 -30l4 26L21 0 4 4 0 33-4 4-21 0-4-4Z" fill="currentColor" stroke="none"/>
    <circle r="5" fill="#233d48"/>
  </g></svg>`

function ticks(count, angle, radius, length) {
  return repeat(
    count,
    (i) =>
      `<path transform="rotate(${(i / (count - 1) - 0.5) * angle})" d="M0 -${radius}v${i % 4 ? length / 2 : length}" stroke-width="${i % 4 ? 1 : 1.65}"/>`,
  )
}
function opposed(side) {
  return `<g>${side}</g><g transform="scale(-1 1)">${side}</g>`
}
function indicator(x, name, angle) {
  return `<g transform="translate(${x} 3)">
    <circle cy="3" r="52" fill="#132628"/>
    <circle r="52" fill="${brass}" stroke-width="2"/>
    <circle r="49" fill="none" stroke="#664321"/>
    <circle r="46" fill="#1e3436"/>
    <circle r="42.5" fill="#fff2cf"/>
    <path d="M-41 0a41 41 0 0 1 82 0q-7-33-41-34T-41 0" fill="#675435" opacity=".19" stroke="none"/>
    ${ticks(33, 248, 40, 8)}
    <path d="M-11-27Q0-32 11-27" fill="none" stroke="#327766" stroke-width="3.5"/>
    <path d="M-34 2h68M0-29v46" stroke-dasharray="2 2" stroke-width=".8"/>
    <g font-family="Georgia,serif" text-anchor="middle" fill="#1e3134" stroke="none" font-size="8">
      <text x="-25" y="-7">10</text><text x="25" y="-7">10</text>
      <text y="-18">0</text><text y="26" font-size="9" font-weight="bold" letter-spacing="1.2">${name}</text>
    </g>
    <g class="trim-arm" style="--bearing:${angle}deg">
      <path d="M0-36L-2 0L-1 9L-3 14Q0 17 3 14L1 9L2 0Z" fill="#ae3726" stroke="#5d2b1f" stroke-width=".95"/>
      <circle r="4.3" fill="${brass}"/><circle r="1.4"/>
    </g>
  </g>`
}
function trim() {
  return `<g transform="translate(155 100)">
    <path d="M-116-50l15-14q3-3 12-3H117q12 0 12 12V50l-15 14Z" fill="${brass}"/>
    <path d="M117-50l9-10V49l-9 10Z" fill="${line}"/>
    ${repeat(12, (i) => `<path d="M${i * 7 - 35}-58l6-6" stroke-width="3"/>`)}
    ${opposed(`<g transform="translate(75 -66)">
      <rect x="-14" y="-3" width="28" height="7" rx="2" fill="${brass}"/>
      <path d="M-10-4v-9h20v9Z" fill="${brass}"/>
      <ellipse cy="-13" rx="10" ry="2.5" fill="#f3d996"/>
      ${repeat(7, (i) => `<path d="M${i * 2.7 - 8}-10v5" stroke-width=".9"/>`)}
    </g><rect x="76" y="61" width="27" height="10" rx="2" fill="${cast}"/>`)}
    <rect x="-119" y="-55" width="238" height="121" rx="11" fill="${cast}" stroke-width="2.5"/>
    <rect x="-117" y="-53" width="234" height="117" rx="10" fill="${line}" opacity=".72"/>
    <rect x="-114" y="-50" width="228" height="111" rx="7" fill="none" stroke="#daaf70" stroke-width="1"/>
    ${indicator(-56, 'PITCH', 20)}${indicator(56, 'LIST', -16)}
    ${[-107, 0, 107].map((x) => `<use href="#works-screw" x="${x}" y="-42"/><use href="#works-screw" x="${x}" y="53"/>`).join('')}
  </g>`
}

// A flywheel in a pivoted brass gimbal. The heavy drive pairs two
// counter-rotating assemblies on a common reduction box.
function gyro(tilt) {
  return `<g>
    <circle r="71" fill="none" stroke="#1b2c2d" stroke-width="8"/>
    <circle r="71" fill="none" stroke="${brass}" stroke-width="4.8"/>
    <g transform="rotate(${tilt})">
      <g class="gimbal" style="--swing:${tilt * -1.5}deg">
        <ellipse rx="39" ry="64" fill="none" stroke-width="7"/>
        <ellipse rx="39" ry="64" fill="none" stroke="${brass}" stroke-width="4"/>
        <path d="M-4-70H4V70H-4Z" fill="${brass}"/>
        ${[-72, -59, -36, 31, 53, 66].map((y) => `<rect x="-8" y="${y}" width="16" height="6" rx="1.5" fill="${cast}"/>`).join('')}
        <path d="M-54-9v17a54 20 0 0 0 108 0V-9" fill="${brass}" stroke-width="2.4"/>
        <path d="M-54-6v15a54 19 0 0 0 108 0V-6" fill="${line}"/>
        <path d="M-53 2a53 19 0 0 0 106 0" fill="none" stroke="#fddc8e"/>
        <ellipse cy="-9" rx="54" ry="20" fill="${brass}" stroke-width="2.2"/>
        <ellipse cy="-9" rx="45" ry="15" fill="${cast}"/>
        <ellipse cy="-6" rx="36" ry="12" fill="none" stroke="#e0b26c" stroke-width="1"/>
        <path d="M-18-15v7q18 9 36 0v-7Z" fill="${brass}"/>
        <ellipse cy="-15" rx="18" ry="6" fill="#edc47c"/>
        <path d="M-4-54H4V-14Q0-10-4-14Z" fill="${brass}"/>
        <rect x="-9" y="-25" width="18" height="9" rx="2" fill="${cast}"/>
        <path d="M-9-20h18" stroke="#edc47c"/>
        <path d="M0-65a39 65 0 0 0 0 130" fill="none" stroke-width="7"/>
        <path d="M0-65a39 65 0 0 0 0 130" fill="none" stroke="${brass}" stroke-width="4"/>
        ${[-65, 65].map((y) => `<circle cy="${y}" r="6.5" fill="${brass}"/><use href="#works-screw" y="${y}"/>`).join('')}
      </g>
    </g>
    ${opposed(`<path d="M63-5H90V6H63Z" fill="${brass}"/><rect x="65" y="-9" width="11" height="18" rx="3" fill="${cast}"/>`)}
  </g>`
}

function standard() {
  return `<g transform="translate(160 89)">
    <path d="M-79 84l11-8H68l11 8v7H-79Z" fill="${cast}"/>
    <path d="M-76 85h152" stroke="#e4b575" stroke-width="2"/>
    <path d="M-35 77v-9h70v9Z" fill="${brass}"/>
    <path d="M-89 2V40Q-89 78-36 78H36Q89 78 89 40V2" fill="none" stroke-width="16"/>
    <path d="M-89 2V40Q-89 78-36 78H36Q89 78 89 40V2" fill="none" stroke="${brass}" stroke-width="12"/>
    <path d="M-91 2V40Q-91 80-36 80H36Q91 80 91 40V2" fill="none" stroke="#82512c" stroke-width="2"/>
    ${gyro(26)}
    ${opposed(`<path d="M81 7h15v27H81Z" fill="${cast}"/><path d="M81 20h15v5H81Z" fill="${brass}"/>
      <rect x="88" y="-7" width="19" height="14" rx="2" fill="${brass}"/><circle cx="89" r="13" fill="${cast}"/>
      <circle cx="89" r="9" fill="${brass}"/><use href="#works-screw" x="89"/>
      <path d="M104-11h7V11h-7Z" fill="${line}"/>`)}
    <rect x="-16" y="73" width="32" height="10" rx="2" fill="${cast}"/>
    <use href="#works-screw" y="78"/>
  </g>`
}

function heavy() {
  return `<g transform="translate(160 89)">
    ${opposed(`<path d="M115 58Q141 56 135 9T121-40" fill="none" stroke-width="7"/>
      <path d="M115 58Q141 56 135 9T121-40" fill="none" stroke="#bf723b" stroke-width="4"/>
      <path d="M106 52V-54L114-62H120V54Z" fill="${cast}"/>
      <rect x="106" y="-41" width="16" height="11" fill="${brass}"/>
      <path d="M72-54h47m-26 5h26" stroke-width="4"/>
      <path d="M55-36V-64H71V-36" fill="${brass}"/>
      <rect x="50" y="-69" width="26" height="10" rx="3" fill="${cast}"/>
      <path d="M55-64h16" stroke="#deb373"/>
      <g transform="translate(61 0) scale(.72)">${gyro(-24)}</g>
      <rect x="105" y="-11" width="22" height="22" rx="4" fill="${brass}"/>
      <circle cx="116" r="8" fill="${cast}"/><use href="#works-screw" x="116"/>
      <path d="M55 45H70V60H55Z" fill="${brass}"/>`)}
    <path d="M-12 52L-8-35L-4-40H4L8-35L12 52Z" fill="${cast}"/>
    ${repeat(7, (i) => `<rect x="-10" y="${i * 8 - 30}" width="20" height="4" rx="1" fill="${brass}"/>`)}
    <path d="M-130 58l12-10H118l12 10V81L119 87H-120L-130 81Z" fill="${brass}" stroke-width="2.4"/>
    <rect x="-129" y="56" width="258" height="28" rx="4" fill="${cast}"/>
    ${opposed(`<path d="M69 84h41l4 7H64Z" fill="${cast}"/><path d="M32 80h88M32 60h88" stroke="#b89054"/>
      ${repeat(12, (i) => `<path d="M${i * 6 + 30} 76l5-12" stroke="#0f2120" stroke-width="3"/>`)}
      <use href="#works-screw" x="114" y="70"/>`)}
    <circle cy="58" r="27" fill="${cast}"/><circle cy="58" r="22.5" fill="${brass}"/>
    <circle cy="58" r="18" fill="#f3e7c7"/>
    <g transform="translate(0 58)">${ticks(17, 220, 16, 5)}<path d="M-3 5L8-11" stroke="#a13722" stroke-width="2.7"/>
      <circle r="2.6"/></g>
  </g>`
}

// Side elevation with an enlarged view through the graduated eyecup.
function sight() {
  return `<g transform="translate(96 35)">
    <path d="M-59 132v9q59 12 118 0v-9Z" fill="${cast}"/>
    <ellipse cy="132" rx="59" ry="9" fill="${brass}"/>
    <path d="M-28 132l9-27h38l9 27q-28 6-56 0Z" fill="${cast}"/>
    <path d="M-17 19h34v91q-17 4-34 0Z" fill="${cast}"/>
    <path d="M-17 46h13v64h-13Z" fill="${line}" stroke="none"/>
    <path d="M8 46v60" stroke="#698978" stroke-width="4"/>
    ${opposed(`<path d="M22 131v-13l18 13Z" fill="${brass}"/>
      <use href="#works-screw" x="48" y="133"/>
      <path d="M22 59v37" stroke-width="3"/><use href="#works-screw" x="22" y="75"/>`)}
    ${[36, 48, 96, 108].map((y) => `<rect x="-21" y="${y}" width="42" height="7" rx="2" fill="${brass}"/>`).join('')}
    <g transform="translate(8 19) rotate(-23)">
      <path d="M0-15h45l17 4v22l-17 4H0Z" fill="${brass}"/>
      <path d="M43-12h14v24H43Z" fill="${cast}"/>
      <rect x="33" y="-18" width="11" height="36" rx="2" fill="${brass}"/>
      ${repeat(8, (i) => `<path d="M34 ${i * 4 - 14}h9" stroke-width="1"/>`)}
      <path d="M55-13q11 0 15-8h8v42h-8q-4-8-15-8Z" fill="${cast}"/>
      <ellipse cx="78" rx="6" ry="21" fill="#192628"/><ellipse cx="79" rx="3" ry="13" fill="#7fa7a3"/>
    </g>
    <path d="M-25 16L-8-6H16L28 21 18 37H-25Z" fill="${cast}" stroke-width="2.2"/>
    <path d="M-19 20L-5 1h16" fill="none" stroke="#c58e45"/>
    <circle cy="19" r="13" fill="${brass}"/><circle cy="19" r="8" fill="${cast}"/>
    <use href="#works-screw" y="19"/>
  </g>
  <g transform="translate(234 115)">
    <circle r="58" fill="${cast}" stroke-width="2.5"/><circle r="54" fill="${brass}"/>
    <circle r="48" fill="#ffefc6"/><circle r="44" fill="none" stroke="#ad915c"/>
    <g class="sight-target">
      <circle r="30" fill="none" stroke-dasharray="4.7 3.15" stroke="#b65c2d" stroke-width="3"/>
      <circle r="13" fill="#c14e27" stroke="none"/>
      <path d="M0-10V10M-10 0H10" stroke="#fff4d2" stroke-width="5"/>
    </g>
    ${repeat(
      4,
      (i) => `<g transform="rotate(${90 * i})">
      <path d="M0-45V0M-5-21h10m-8 9h6m-6-18h6"/>
      <path d="M-3-47h6L0-39Z"/></g>`,
    )}
  </g>`
}

// Lay out the rib tapes and compass roundels in plan before foreshortening
// the two wings. The lower plane has a shorter span and a narrower chord.
function wing() {
  return `<g id="lark-wing">
    <path d="M-145 0Q-145-23-122-24H122Q145-23 145 0T120 24H-120Q-145 24-145 0Z" fill="url(#lark-red)" stroke-width="3"/>
    ${opposed(`<g stroke="none">
      <path d="M29-23h22v46H29Z" fill="#d79248"/>
      <path d="M33-23h14v46H33ZM118-23h9q5 23 0 46h-9Z" fill="#fff0c1"/>
      <path d="M128-22l6 2q6 20 0 40l-6 2q5-22 0-44Z" fill="#183335"/>
      <path d="M53-10h85" stroke="#351f21" stroke-width="2.8"/>
      ${repeat(5, (i) => `<path d="M${57 + i * 7}-22V20" stroke="#782c24" opacity=".6"/>`)}
      <g transform="translate(101 5) skewX(15)">
        <circle r="16" fill="#172f35"/><circle r="13" fill="none" stroke="#ffedbf" stroke-width="2"/>
        <path d="M-11 0l8-3 3-8 3 8 8 3-8 3-3 8-3-8Z" fill="#efb85b"/>
      </g>
    </g>`)}
    <path d="M-140 14Q-134 24-113 24H113Q134 24 140 14" stroke-width="4" fill="none"/>
    <path d="M-125 21H125" stroke="#ffc574" stroke-width="2.5"/>
  </g>`
}

function radial() {
  return `<g transform="translate(105 122) rotate(-13) scale(.8 1)">
    <circle r="31" fill="${brass}" stroke-width="2"/>
    <circle r="26" fill="#172529"/>
    ${repeat(
      9,
      (i) => `<g transform="rotate(${i * 40})">
      <path d="M-5-23h10V-9H-5Z" fill="#97aaa6"/>
      <path d="M-6-20h12m-12 4h12m-12 4h12"/>
      <path d="M-3-23L-1-8M3-23L1-8" stroke="#ffcf7e" stroke-width="1.25"/>
      <circle cy="-29" r="1" fill="#362b27" stroke="none"/>
    </g>`,
    )}
    <circle r="11" fill="${cast}"/>
  </g>
  <g transform="translate(94 126) rotate(-13) scale(.8 1)">
    <g class="lark-propeller">
      ${repeat(
        2,
        (i) => `<g transform="rotate(${51 + i * 180})">
        <path d="M-2 0Q-8-44-3-52H3Q6-38 2 0Z" fill="${cast}"/>
        <path d="M-4-47Q-3-66 3-52V-47Z" fill="#ffebbf"/>
      </g>`,
      )}
    </g>
    <circle r="8" fill="${brass}"/>
  </g>`
}

function lark() {
  return `<defs>
    <linearGradient id="lark-red" x2="0" y2="100%">
      <stop stop-color="#9f2d22"/><stop offset=".35" stop-color="#df5d34"/>
      <stop offset=".64" stop-color="#bc3826"/><stop offset="1" stop-color="#702424"/>
    </linearGradient>
    ${wing()}
    <g id="lark-wheel" transform="rotate(13) scale(.8 1)">
      <circle r="13" fill="#19282a"/><circle r="9" fill="#aa3725" stroke="#d7bb8d" stroke-width=".9"/>
      <circle r="6" fill="${cast}"/><use href="#works-screw"/>
    </g>
    <g id="lark-gun">
      <path d="M19-4Q28-8 49-3V3Q28 8 19 4Z" fill="${cast}"/>
      <path d="M0-2.5H22V2.5H0Z" fill="#455959"/>
      <path d="M5-2V2M9-2V2M13-2V2M17-2V2M27-5V5"/>
      <ellipse rx="2.9" ry="3.7" fill="#172529" stroke="#d9a14d"/>
    </g>
  </defs>
  <use href="#lark-wheel" x="111" y="149"/>
  <path d="M113 149L169 165M127 130L169 165 186 112" fill="none" stroke-width="5"/>
  <path d="M114 148L170 164" stroke="#a1b5b1" stroke-width="2.4"/>
  <use href="#lark-wheel" x="169" y="165"/>
  <use href="#lark-gun" transform="translate(48 125) rotate(-22)"/>
  <use href="#lark-gun" transform="translate(186 159) rotate(-25)"/>
  <use href="#lark-wing" transform="matrix(.86 .16 -.55 .3 160 119)"/>
  <path d="M55 104L32 43M72 102L53 45M105 54L129 95M130 58L149 91" stroke-width="4"/>
  <path d="M32 43L72 102" stroke-width="2.4"/>
  <path d="M33 44L119 115M56 102L134 56" stroke-width="1.2"/>
  <path d="M100 97Q162 76 246 49L255 64 132 145 106 151Z" fill="url(#lark-red)"/>
  <path d="M123 126L249 58 242 66 124 141Z" stroke="#e1a34d" stroke-width="2.6" fill="#ffe5ae"/>
  <path d="M122 146L238 74 133 146Z" fill="${cast}"/>
  <path d="M151 132L236 75 153 126Z" fill="${line}" stroke="none"/>
  <path d="M202 50Q184 37 215 40L292 54Q315 63 282 68Z" fill="url(#lark-red)"/>
  <path d="M210 42L289 57" stroke="#ffca77"/>
  <path d="M236 55Q237 19 252 14Q271 5 262 59Z" fill="url(#lark-red)"/>
  <path d="M243 24L264 19" stroke="#fff1cd" stroke-width="4"/>
  <path d="M255 14L252 56M207 43L249 24 281 63" fill="none" stroke-width="1.2"/>
  <path d="M155 79Q161 57 178 79L194 75 174 86Z" fill="#7fa7a3"/>
  <path d="M163 73L161 80M168 74L166 81" stroke="#e2ecdc"/>
  <path d="M147 92L151 65M166 85L170 69" stroke-width="3.5"/>
  <path d="M168 63L240 140M236 82L153 122" stroke-width="1.2"/>
  <path d="M240 140L234 84M258 139L258 84" stroke-width="4"/>
  <path d="M234 84L258 139" stroke-width="2.4"/>
  <path d="M239 135L240 139M258 134V138M53 99L55 103M70 97L72 101" stroke="#efb85b"/>
  <use href="#lark-wing" transform="matrix(1 .185 -.63 .35 154 60)"/>
  <circle cx="27" cy="29" r="2" fill="#39a98f"/><circle cx="301" cy="86" r="2.5" fill="#dc452a"/>
  <path d="M125 58L167 26 162 65M143 55L167 26 183 66" stroke-width="4.3" fill="none"/>
  <path d="M125 58L167 26 162 65" stroke="#b8c2ac" stroke-width="1.8" fill="none"/>
  <path d="M162 26L169 18V14H155V8H171L176 13V20L166 30Z" fill="${brass}"/>
  ${repeat(4, (i) => `<path d="M${145 + i * 4} ${131 - i * 2.5}l4 4 3-2-4-5Z" fill="#b06739"/>`)}
  <path d="M99 92L119 85C152 80 165 131 137 144L114 152Z" fill="url(#lark-red)" stroke-width="2"/>
  <path d="M102 95L121 88Q131 87 139 95" stroke="#f59d63" fill="none"/>
  <path d="M117 149Q134 140 130 127L150 121Q147 145 117 149Z" fill="${line}" stroke="none"/>
  <path d="M116 88C147 87 155 130 134 144" fill="none" stroke="#ffbd72" stroke-dasharray="1.5 4"/>
  ${radial()}`
}

const drawings = { trim, 'boreas-1': standard, 'boreas-2': heavy, sight, lark }
export function sketch(id) {
  return `<svg class="etching" aria-hidden="true" viewBox="0 0 320 198">
    <g stroke="#192e32" stroke-width="1.6" stroke-linejoin="round">
      <g opacity=".48" fill="none" stroke="#806241" stroke-width=".8">
        <path d="M10 89h300M160 4v186" stroke-dasharray="9 3 2 3"/>
        <path d="M23 77v24M297 77v24M113 12h94M27 187h266M15 81l8 8-8 8m290-16-8 8 8 8"/>
        <circle cx="160" cy="91" r="80" stroke-dasharray="2 3"/>
      </g>
      <ellipse cx="160" cy="180" rx="125" ry="6" stroke="none" fill="${line}" opacity=".72"/>
      ${drawings[id]()}
    </g></svg>`
}
