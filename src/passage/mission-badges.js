// Strong silhouettes carry the 30 px strip. On larger tickets the
// fastenings and linework come through in the same cut.
const ink = '#183d49'
const rust = '#a04426'
const paper = '#fff2d6'
const ochre = '#d2a46a'

const casework = `
  <path d="M5 14 38 5 55 13 55 46 22 56 5 46Z" fill="${paper}"/>
  <path d="M5 14 22 23V56L5 46Z" fill="${ochre}"/>
  <path d="M6 22 21 30M6 30 21 38M6 38 21 46M11 17 44 8M16 20 50 11" stroke-width="1.25"/>
  <path d="M10 16.5 43 7 49 10 16 19.8V52L10 49Z" fill="${rust}" stroke="none"/>
  <path d="M22 23 55 13M5 14 22 23" />
  <g transform="matrix(1 -.303 0 1 22 23)">
    <path d="M4 4H29V29H4ZM4 12H29M4 21H29" stroke-width="1.35"/>
    <path fill="${ink}" stroke-width="1.7" d="M4 4H10L29 23V29H23L4 10Z"/>
    <path fill="${paper}" d="M4 29V23L23 4H29V10L10 29Z"/>
    <path d="M7.5 25.5h.2M25.2 7.5h.2" stroke-width="2.2"/>
  </g>`

const parachute = `
  <path stroke-width="1.8" d="M3 28 21 45M12 27 23 45M22 27 27 45M38 27 33 45M48 27 37 45M57 28 39 45"/>
  <path fill="${paper}" d="M3 28C4 13 15 3 30 3S56 13 57 28Q52 24 48 28Q43 24 38 28Q30 23 22 28Q17 24 12 28Q8 24 3 28Z"/>
  <path fill="${rust}" stroke-width="1.5" d="M12 28Q13 7 30 3Q22 8 22 28Q17 24 12 28ZM48 28Q47 7 30 3Q38 8 38 28Q43 24 48 28Z"/>
  <path d="M30 4V25M6 22L10 20M7 18 11 16M54 22 50 20M53 18 49 16" stroke-width="1.15"/>
  <rect x="20" y="44" width="20" height="12" rx="1" fill="${ochre}"/>
  <path d="M27 44H33V56H27Z" fill="${paper}"/>
  <path d="M20 48H40" stroke-width="1.4"/>
  <path d="M8 38V49M4 45 8 49 12 45M52 38V49M48 45 52 49 56 45" stroke="${rust}"/>`

const travellers = `
  <path fill="${ink}" d="M4 54V43Q4 38 10 35L17 31 24 31 37 38 44 54Z"/>
  <path fill="${paper}" d="M11 14H27V17L30 22 27.5 23Q28 29 23 28L22 34H15V27Q10 22 11 14Z"/>
  <path fill="${ink}" d="M11 14H18L16 20Q12 17 14 22L17 25 15 28Q9 23 11 14Z"/>
  <path d="M23 18H24 M26.4 25H27" stroke-width="1.9"/>
  <path fill="${paper}" stroke="none" d="M13 32 17 29 24 32 27 46 21 40Z"/>
  <path d="M17 29 22 36 24 32M10 36 15 39 12 41 22 50" stroke="${ochre}" stroke-width="1.75"/>
  <path fill="${ink}" d="M9 13 12 5Q15 3 19 5L24 4 27 13Z"/>
  <path stroke="${rust}" stroke-width="3.3" d="M11.5 10 25.5 9.5"/>
  <path d="M5 14 32 12" stroke-width="3.7"/>
  <path fill="${ink}" d="M30 27Q28 34 26 37Q29 41 37 42L45 36 46 26Z"/>
  <path fill="${paper}" d="M36 23H49V28L52 33 49 34Q50 39 44 38L43 43H35L37 35 34 30Z"/>
  <path d="M45 30H46 M48 35.6H49" stroke-width="1.9"/>
  <path fill="${rust}" d="M29 28Q28 14 41 14Q50 14 52 27L39 26 31 30Z"/>
  <path d="M31 25Q41 20 50 23" stroke="${paper}" stroke-width="2.6"/>
  <path fill="${ochre}" d="M34 22l4 2-1 4-5-2Z" stroke-width="1.7"/>
  <path fill="${rust}" d="M23 54Q23 45 30 42L35 39 44 40Q54 44 56 54Z"/>
  <path fill="${paper}" d="M35 37 43 40 48 52 35 44 31 42Z"/>
  <path d="M29 48 32 46M30 51 35 48" stroke="${ochre}" stroke-width="1.45"/>
  <path d="M3 55H57" stroke-width="3"/>`

const badges = { Freight: casework, Airdrop: parachute, Passengers: travellers }

export function missionBadge(kind) {
  if (!Object.hasOwn(badges, kind)) return ''
  return `<svg viewBox="0 0 60 60" aria-hidden="true" focusable="false" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${badges[kind]}</svg>`
}

// Repeated tickets can share a page without colliding SVG IDs.
const peaks = `
  <path fill="${paper}" d="M1 34 8 30 12 31 22 22 39 36 44 31 50 34 59 28 72 36 79 32 91 40 104 34 111 38 122 34 127 36 141 30 150 32 164 18 168 19 178 10 193 25 201 20 219 35V55H1Z"/>
  <g fill="${ink}" stroke="none">
    <path d="M3 34 22 22 17 30 17 27 9 35 9 32ZM22 22 25 30 26 27 35 34 32 33 37 39 27 34 29 38Z"/>
    <path d="M36 40 44 31 43 35 49 34 59 28 57 33 55 32 49 39 46 37ZM59 28 72 36 65 34 68 39Z"/>
    <path d="M70 39 79 32 76 37 80 36 84 39 79 38 76 42ZM93 41 104 34 101 39 104 39 106 40Z"/>
    <path d="M111 39 122 34 121 37 116 39 116 37ZM122 34 127 36 133 39 126 38ZM129 37 141 30 138 35 135 34 132 37Z"/>
    <path d="M150 32 164 18 162 25 159 24 152 33ZM166 21 178 10 172 23 173 18 168 24ZM179 12 193 25 187 23 190 28 184 25Z"/>
    <path d="M177 17 181 27 179 25 176 32 175 27 169 32ZM191 30 201 20 200 25 197 24ZM202 21 219 35 211 32 209 34Z"/>
  </g>
  <path d="M27 29 30 32M31 31 36 36M137 35 142 32M155 30 159 26M158 31 168 20M161 31 170 23M165 29 169 26M183 22 186 29M184 21 187 25M203 26 207 30" stroke-width=".65"/>
  <path fill="${ochre}" d="M1 35 9 39 16 36 26 45 32 41 50 44 57 39 68 43 76 41 94 46 110 43 115 45 136 36 142 38 162 29 171 33 183 27 189 31 196 30 209 36 219 29V51H1Z"/>
  <g fill="${ink}" stroke="none">
    <path d="M1 35 15 42 17 39 27 46 19 43 25 48 1 54ZM33 41 62 48 50 46 60 50 46 48Z"/>
    <path d="M57 39 68 43 65 44 75 47 62 44ZM121 45 136 36 132 41 128 41ZM130 44 162 29 154 36 157 36 132 46Z"/>
    <path d="M167 35 183 27 178 32 179 33 155 43ZM188 36 196 30 209 37 195 34Z"/>
  </g>
  <path fill="${paper}" d="M2 42 17 46 23 44 40 50 63 45 77 48 106 47 122 48 142 43 151 45 163 39 183 37 198 42 219 37V62H2Z"/>
  <path d="M47 51H81M72 53H92M109 51H131M117 53H145M53 56H74M138 49H163M151 47L175 42M176 44 197 41" stroke-width=".85"/>
  <path fill="${ochre}" d="M99 48Q74 51 102 53T76 63H100Q136 55 108 52T99 48Z"/>
  <path d="M87 52 96 53M113 56Q111 58 97 60M79 57H94M53 59H85M117 60H133M115 62H150" stroke-width=".8"/>`

const hull = `
  <g transform="translate(23.5 12.2) rotate(4)">
    <path fill="${paper}" d="M88 -3 98 -11 109 -11 108 -1 108 1 109 11 98 11 88 3Z"/>
    <path fill="${rust}" stroke="none" d="M99 -10.4H104V10.4H99Z"/>
    <path d="M106 -10V10M95 -5H108M95 5H108" stroke-width=".75"/>
    <path fill="${paper}" stroke-width="1.45" d="M0 0C0 -6.5 14 -9.5 38 -9.5C69 -9.5 98 -3 114 0C98 3 69 9.5 38 9.5C14 9.5 0 6.5 0 0Z"/>
    <path fill="${ochre}" stroke="none" d="M1 0Q35 6 107 .6Q71 9 38 9C19 9 2 6 1 0Z"/>
    <path stroke-width=".72" d="M1 -1C14 -7 48 -8 91 -2M1 1C14 7 48 8 91 2M0 0H112M5 -3Q2 0 5 3M14 -6Q9 0 14 6M25 -8Q20 0 25 8M37 -9Q34 0 37 9M49 -9Q47 0 49 9M61 -8Q60 0 61 8M73 -7 73 7M85 -5 85 5"/>
    <path stroke-width=".46" d="M7 3 9 4.5M9 3.5 11 5M14 4 17 6M16 4 19 6M18 4 21 6M56 5 58 6.5M59 5 61 6.5M62 5 64 6.5M66 4 68 5.5M69 4 71 5.5M72 4 74 5.5M76 3.5 77.5 4.6M79 3 80.5 4.2"/>
    <path stroke="${rust}" stroke-width="1.5" d="M4 -.6H95"/>
    <path fill="${ink}" d="M14 6 28 8 25 11 17 11ZM27 7 43 9 66 7 62 8.5 37 10Z"/>
    <path d="M18 8.9H20M22 9.4H24M31 8.3H39" stroke="${paper}" stroke-width="1.25"/>
    <path d="M43 9 47 12 52 9M66 7 70 10 75 6M51 9V14M74 7V12" stroke-width=".85"/>
    <path d="M44 11.6H49M67 9.8H72" stroke-width="2.6"/>
    <path fill="${ink}" d="M87 0 102 -2.6 109 0 102 2.6Z"/>
    <path fill="${paper}" d="M46 -.6H70L64 2H52Z"/>
    <path fill="${rust}" d="M58 -3.2 61 -.6 58 2.8 55 -.6Z"/>
  </g>`

function fir(x, y, height) {
  return `<path transform="translate(${x} ${y}) scale(${height / 20})" d="M0 -20 -3 -12 -1.6 -13 -5 -7 -2.4 -8 -6 -2 -1 -3 -1 0H1V-3L6 -2 2.4 -8 5 -7 1.6 -13 3 -12Z"/>`
}

const foothills = `
  <path fill="${ink}" d="M1 49 22 53 33 57 49 55 70 62 57 62 39 61 9 61 1 62ZM134 60 163 54 174 49 183 48 204 45 218 41V62H157Z"/>
  <path fill="${paper}" d="M23 56V51L30 47 36 51V56ZM45 55V50L52 46 58 50V55ZM35 56V43H42V56Z"/>
  <path fill="${rust}" d="M20 52 27 47H33L37 52ZM44 51 51 46H57L61 51ZM34 44 38.5 35 43 44Z"/>
  <path d="M38.5 36V32M37 33H40M38.5 47V48M27 54H31M49 53H51M55 53H57M38 52H39V55H38Z" stroke-width="1.45"/>
  <g fill="${ink}" stroke="none">
    ${fir(7, 57, 25)}${fir(14, 57, 16)}${fir(20, 57, 9)}${fir(67, 59, 9)}
    ${fir(147, 59, 7)}${fir(154, 57, 10)}${fir(160, 56, 8)}${fir(171, 53, 14)}${fir(177, 52, 11)}${fir(184, 50, 16)}
    ${fir(192, 51, 15)}${fir(202, 50, 20)}${fir(211, 50, 31)}${fir(217, 50, 15)}
  </g>
  <path d="M3 59H29M12 57H20M23 60H49M25 57H58M163 58 175 56M180 55 212 47M194 55 218 49M204 56 216 53M157 60H188" stroke="${paper}" stroke-width="1"/>
  <path d="M5 45 7 42M4 50 6.5 47.5M207 36 210 32M206 41 210 37M202 45 205 42M207 44 211 41M216 44 214 42" stroke="${paper}" stroke-width=".85"/>
  <path d="M1 62.5H219"/>`

export const serviceArt = `<svg viewBox="0 0 220 65" aria-hidden="true" focusable="false" fill="none" stroke="${ink}" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="155" cy="21" r="15" fill="${rust}" stroke="none"/>
  <path d="M1 11H13L16 9H21M6 14H18M85 4H117L120 6H131M109 8H116M168 6H185L188 8H218M196 12H208"/>
  <path d="M140 13H147M139 16H154M157 22H175" stroke="${paper}" stroke-width="1.7"/>
  ${peaks}
  ${hull}
  ${foothills}
</svg>`
