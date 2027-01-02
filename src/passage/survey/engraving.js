// Flat inks and broken hatching keep the side elevation legible when
// the freight sheet is reduced to a palm-sized ticket.
const ink = '#183d49'
const blue = '#256ca1'
const sky = '#84bfd2'
const brass = '#e5b55c'
const paper = '#fff2d6'
const rust = '#ab4125'

const coast = `
  <g stroke-width="1" opacity=".8">
    <circle cx="40" cy="31" r="20" fill="${rust}" stroke="none"/>
    <path d="M1 22H14L18 19H31M6 26H21M146 14H158L162 11H189M178 16H201"/>
    <path stroke="${paper}" stroke-width="1.6" d="M19 22H33M22 26H28M47 29H61"/>
    <path fill="${paper}" d="M2 57L20 40 27 44 45 26 59 40 67 36 88 58H133L159 32 166 38 181 21 191 33 197 30 218 51V78H2Z"/>
    <path fill="${ink}" stroke="none" d="M2 58L20 40 15 50 20 47 16 53 24 48 45 26 37 41 36 37 28 51 24 50 13 59ZM46 29L59 40 67 36 57 47 56 43 51 49ZM137 56L159 32 155 43 152 41 147 51ZM159 49L181 21 176 38 174 32 168 45 167 41ZM182 26L191 33 197 30 218 51 199 40 197 44 193 40 189 44Z"/>
    <path stroke-width=".8" d="M31 48L42 34M35 48L44 36M39 48L43 43M166 50L172 42M170 50L173 46M178 41L181 34M181 40L182 36M185 44L187 40M201 44L213 52M203 49L209 53"/>
    <path d="M2 53L21 60 39 52 59 66H169L188 52 198 61 218 49V77H2Z" fill="${sky}"/>
    <path fill="${ink}" d="M2 60L17 68 29 66 40 72 67 77H2ZM157 77L182 73 195 66 204 68 218 60V77Z"/>
    <path stroke="${paper}" d="M5 68L16 72M8 72L14 74M30 71L38 74M201 73L213 67M208 73L216 69"/>
  </g>`

function buoy(x) {
  return `<g transform="translate(${x} 94)" stroke-width="1.5">
    <path stroke="${rust}" stroke-width="2.7" d="M-6 -5L-2 -18M6 -5L2 -18"/>
    <path d="M0 -5V-20M-4 -18H4L2 -24H-2L-4 -18" fill="${brass}"/>
    <path d="M-10 0V-4L-6 -7H6L10 -4V0Z" fill="${paper}"/>
    <path fill="${rust}" d="M-10 -4H10V0H-10Z"/>
    <path stroke="${rust}" d="M-6 -21H-8M6 -21H8M0 -27V-29M-5 -25L-7 -27M5 -25L7 -27"/>
    <path d="M-14 0H14M-7 4H4M-2 8H8M-5 11H-1"/>
    <path stroke="${rust}" d="M0 4H7M-6 8H-3"/>
  </g>`
}

const lake = `
  <path d="M2 77H218M1 81H12M30 82H43M34 86H40M3 88H9M182 82H191M211 83H217M209 88H214M42 96H52M171 92H179M154 106H181M124 111H142M73 109H96M42 103H56"/>
  <g stroke-width="1.1">
    <ellipse cx="106" cy="100" rx="39" ry="3.3" fill="${sky}"/>
    <path d="M60 99Q74 95 94 95M55 101Q62 105 93 106M122 95Q151 96 157 100M114 106Q140 105 150 102"/>
    <path stroke="${paper}" d="M85 99H102M109 101H128"/>
  </g>
  ${buoy(21)}${buoy(200)}`

function port(x, radius) {
  return `<g transform="translate(${x} 56) scale(${radius / 10})">
    <circle r="10" fill="${brass}"/>
    <circle r="7" fill="${ink}" stroke-width="1"/>
    <path d="M-5.8 1A6 6 0 0 1 4 -4.5L-2 5.5Q-4 5 -5.8 1Z" fill="${sky}" stroke="none"/>
    <path stroke="${paper}" d="M-4 0Q-3 -4 0 -4M3 -1L1 3"/>
    <circle r="8.5" stroke-dasharray=".1 4.35" stroke-width="1.3"/>
  </g>`
}

const capsule = `
  <g stroke-width="1.9">
    <path d="M65 36L102 13 136 36M98 2V11M106 2V11"/>
    <circle cx="102" cy="12" r="5" fill="${brass}"/>
    <path d="M98 13H106M100 6H104" stroke-width="2"/>
    <path d="M74 29L82 24M123 29L116 24" stroke-width="3.8"/>

    <path fill="${blue}" d="M123 42L144 32H155L159 51V73L146 87H132Z"/>
    <path stroke="${paper}" d="M138 38H154M147 78L155 70"/>
    <path d="M143 46L166 61 145 77M150 59L168 44M151 64L168 76" stroke-width="3"/>
    <path fill="${blue}" d="M164 43H174Q181 61 174 77H164Q170 61 164 43Z"/>
    <path stroke="${brass}" d="M167 44Q173 60 167 76"/>
    <path d="M48 72Q49 91 61 91H144L155 81 149 64M64 79L71 91 77 79M119 79L125 91 133 79" stroke-width="3.8"/>
    <path stroke="${sky}" stroke-width="1.1" d="M60 90H144L154 81"/>
    <path d="M84 34V30H90L94 27H101L104 30H111V34M96 27V23M91 23H101M115 34V29H120V34" fill="${brass}"/>
    <path d="M66 33H132Q147 34 162 56V65Q145 81 127 81H66Q44 81 44 57Q45 34 66 33Z" fill="${blue}"/>
    <path d="M49 48Q53 34 71 34H130Q145 34 154 48Q133 43 49 48Z" fill="${sky}" stroke="none"/>
    <path d="M51 67Q80 76 139 71L161 63Q141 82 121 79H68Z" fill="${ink}" stroke="none"/>
    <path d="M58 39Q68 35 81 37M89 37H113M123 37L134 38M58 67Q88 71 133 68L151 65" stroke="${paper}" stroke-width="1.3"/>
    <path d="M66 33Q59 51 65 73M132 33Q138 53 134 72" stroke-width="4"/>
    <path d="M66 35Q59 51 65 73M132 35Q138 53 134 72" stroke="${brass}" stroke-width="1.2" stroke-dasharray=".1 4"/>
    <path stroke-width=".8" d="M104 34V47M104 65V71M144 40Q149 56 144 73M140 47L143 51M140 51L143 55M140 55L143 59"/>
    <ellipse cx="49" cy="56" rx="6.8" ry="17" fill="${brass}"/>
    <ellipse cx="46.5" cy="56" rx="4.7" ry="14" fill="${sky}"/>
    <path d="M47 41Q32 57 47 71M38 56H51"/>
    <path stroke="${paper}" stroke-width="1.1" d="M45 51L46 47M45 60V64"/>
    <circle cx="48" cy="69" r="5" fill="${brass}"/>
    <path stroke="${paper}" d="M46 69L48 67"/>
    ${port(81, 11)}${port(120, 9.5)}
    <circle fill="${ink}" stroke="${brass}" stroke-width="1" cx="101" cy="56" r="4.3"/>
    <path stroke="${paper}" stroke-width="1" d="M104 57C102 60 98 59 98 56A2.5 2.5 0 1 1 102 58Q100 58 100 56Q100 55 101 56"/>
    <rect x="54" y="71" width="89" height="14" rx="7" fill="${sky}"/>
    <path d="M56 79Q65 86 142 79Q140 85 134 85H62Z" fill="${blue}" stroke="none"/>
    <path d="M61 74H135" stroke="${paper}" stroke-width="1.5"/>
    <path d="M69 72V84M99 72V84M129 72V84" stroke-width="4"/>
    <path d="M65 72V84M134 72V84" stroke="${paper}" stroke-width="2.6"/>
    <path d="M69 78H69.1M99 78H99.1M129 78H129.1" stroke="${brass}" stroke-width="2.3"/>
    <rect x="142" y="57" width="16" height="7" rx="1" fill="${sky}"/>
  </g>`

export function surveyArt() {
  return `<svg viewBox="0 0 220 116" aria-hidden="true" focusable="false" fill="none" stroke="${ink}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
    ${coast}${lake}${capsule}
  </svg>`
}

// Cut separately for the 30 px strip so the lifting eye and windows survive.
export function surveyBadge() {
  return `<svg viewBox="0 0 60 60" aria-hidden="true" focusable="false" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M14 20L27 10 40 20M27 8V3"/>
    <circle cx="27" cy="9" r="3.4" fill="${brass}"/>
    <path d="M10 37L15 46H43L48 36M45 30H55"/>
    <path fill="${blue}" d="M53 22H56Q59 30 56 38H53Z"/>
    <path fill="${blue}" d="M15 18H36Q43 18 51 30Q44 42 36 42H15C1 42 1 18 15 18Z"/>
    <path d="M11 22Q20 19 36 21" stroke="${sky}"/>
    <circle cx="19" cy="29" r="6.3" fill="${brass}"/>
    <circle cx="35" cy="29" r="5.4" fill="${brass}"/>
    <path d="M18 29H20M34 29H36" stroke-width="4.6"/>
    <rect x="9" y="36" width="33" height="6" rx="3" fill="${sky}" stroke-width="1.8"/>
    <path d="M16 36V42M34 36V42" stroke-width="2"/>
    <path d="M3 51Q7 48 12 51T21 51T30 51T39 51T48 51T57 51" stroke="${rust}"/>
    <path d="M15 56H24M30 56H44" stroke-width="2"/>
  </svg>`
}
