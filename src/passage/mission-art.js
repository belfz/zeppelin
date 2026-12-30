// Two-colour cuts for the freight sheets. Draw the same timber case at
// both scales so the mode of transport is readable without the colour.
const ink = '#183d49'
const rust = '#a04426'
const paper = '#fff2d6'
const landscape = `
  <g stroke-width="1" opacity=".65">
    <path d="M4 33h18l3-4h11m6 0h8M163 24h21l4 4h26M2 85l32-26 8 6 19-16 29 29 18-11 11 8 30-28 25 21 9-9 33 26"/>
    <path d="M11 83l23-24 8 6-7-2-3 6-3-1-8 9 2-6zm25-10 25-24-9 14-1-3-6 10-1-4zm26-22 8 17 2-3 11 9zm68 20 19-24 25 21-14-7-2 2-10-10 1 7-5-2zm51-8 2-4 18 15-15-9 1 4z" fill="currentColor" stroke="none"/>
    <path d="M3 91l27-14 11 5 15-10 16 8m72 0 16-9 27 12 7-4 19 11M4 95l29-9 26 6 25-8 30 6 37-6 31 7 11-2 21 5M24 99h52m75 0h48m-163 5h10m122 0h15"/>
  </g>`
const crate = `
  <g stroke-width="1.7" fill="${paper}">
    <path d="M-25-14l30-6 20 9v30L-6 25l-19-9z"/>
    <path fill="#d2a46a" d="M-25-14l19 9v30l-19-9z"/>
    <path d="M-6-5l31-6M-25-14l19 9"/>
    <path stroke-width=".92" d="M-21-9l12 6v23l-12-5zm17 7 26-5v23l-26 5zM-22-3l14 7m-14-1 14 7m-14-1 14 7m4-12 26-5m-26 11 26-5m-26 11 26-5M-20-12l29-6m-24 9 30-6m-25 8 30-6"/>
    <path fill="${ink}" stroke-width=".7" d="M-22-8l3 2 11 23-3-1zM-4 17L19-6l3-1v3L-2 20h-2z"/>
    <path d="M-4-2l3-.5 23 16V17l-3 .5L-4 1z" stroke-width="1.4"/>
    <path stroke="${rust}" stroke-width="2.2" d="M-14-16l19 9v29m-4-41 17 9v29"/>
  </g>`

const mast = `
  <path stroke-width="1.7" fill="${paper}" d="M-14 94L-4 42h8l10 52z"/>
  <path stroke-width="1.1" d="M-3 44l-3 49m9-49 3 49M-5 50l10 1-12 9 15 1-18 12 20 1-23 16m17-46-9 6 12 10-15 1 18 12-20 1 22 17M-12 84h24"/>
  <path fill="currentColor" d="M-17 91h34v5h-34zM-4 44l-8-7v-2h24v2l-8 7zM-14 25l11-6h6l11 6z"/>
  <path fill="${paper}" d="M-11 26h22v9h-22z"/>
  <path d="M-9 28h18m-16-2v9m5-9v9m5-9v9m5-9v9M0 19V5"/>
  <path fill="${rust}" stroke="none" d="M1 5l15 3-15 4z"/>`
const ground = `
  <g transform="translate(30 3)">${mast}</g>
  <g transform="translate(190 3) scale(-1 1)">${mast}</g>
  <path stroke="${rust}" stroke-width="2" d="M51 40Q103-8 167 36"/>
  <path fill="${rust}" stroke="none" d="M159 26l12 13-18-3 10-3z"/>
  <path stroke-width="2" d="M62 50h20M50 58h35M61 66h24M79 74h6"/>
  <path stroke-width="1" d="M72 54h8M58 62h13m7 0h7M69 70h10"/>
  <g transform="translate(117 61) scale(1.09)">${crate}</g>
  <path d="M75 100h68m-53 4h45m-49 4h34"/>`

const canopy = `
  <g stroke-width="1.25">
    <path d="M60 46l38 39M74 43l25 42M91 43l12 41m6-41v42m19-42-12 42m30-42-23 42m37-39-37 40"/>
    <path d="M60 46C67-10 151-10 160 46Q153 38 146 46Q137 39 128 46Q110 36 92 46Q83 39 74 46Q67 38 60 46Z" stroke-width="2" fill="${paper}"/>
    <path fill="${rust}" d="M110 4Q81 6 74 46Q83 39 92 46Q92 10 110 4M110 4Q139 6 146 46Q137 39 128 46Q128 10 110 4"/>
    <path d="M60 46Q68 25 86 13m74 33q-8-21-26-33M110 4q-9 6-10 39m10-39q9 6 10 39"/>
    <path stroke-width=".8" d="M65 39l7-1m-6-3h7m-4-4h5m21 9 10-3m-9-.5 9-3M97 33l8-3m43 9h7m-8-4h7m-8-4h5"/>
    <ellipse cx="110" cy="5" rx="6" ry="1.6" fill="currentColor"/>
  </g>
  <path stroke="${rust}" stroke-width="1.9" d="M59 58v12m-5-5 5 6 5-6m96-7v12m-5-5 5 6 5-6"/>
  <g transform="translate(110 95) scale(.74)">${crate}</g>`

export function missionArt(airdrop) {
  return `<svg viewBox="0 0 220 116" aria-hidden="true" focusable="false" fill="none" color="${ink}" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
    ${landscape}${airdrop ? canopy : ground}
  </svg>`
}
