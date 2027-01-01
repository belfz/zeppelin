import { categories } from './catalogue.js'
import { pictogram, wings } from './market-art.js'
import { condition, status } from './market-inspection.js'
import { wiring } from './market-tree.js'
import { ports } from './route.js'

const motifs = {
  propulsion: '<circle r="3"/>' + [0, 120, 240].map(a =>
    `<path transform="rotate(${a})" d="M-1-3Q-6-10-2-11Q4-12 1-3Z"/>`).join(''),
  defence: '<path d="M0-10 9-7V0Q8 7 0 11Q-8 7-9 0V-7ZM0-7V7M-6-1H6"/>',
  controls: '<circle r="9"/><path d="M0-12V-7M0 7V12M-12 0H-7M7 0H12M-6 7 6-7M-6-7 6 7"/><circle r="3" fill="#163341"/>',
  missions: '<circle r="9"/><path d="M5-6 2 2-5 6-2-2ZM-2-2 2 2M0-11V-9M0 9V11M-11 0H-9M9 0H11"/>',
  miscellaneous: '<path d="M-10-5H10V9H-10ZM-4-5V-9H4V-5M-10 1H-2M2 1H10M-2-1H2V3H-2Z"/>',
}

export function categoryButtons(states, equipped) {
  return Object.entries(categories).map(([id, name]) => {
    const group = [...states.values()].filter((s) => s.item.category === id)
    const aboard = group.filter((s) => s.active).length
    return `<button role="radio" data-category="${id}" aria-checked="false" tabindex="-1">
      <svg viewBox="-13 -13 26 26" aria-hidden="true" fill="none" stroke="currentColor"
        stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${motifs[id]}</svg>
      ${name}<span>${equipped ? aboard : group.length}</span></button>`
  }).join('')
}

export function heading(name, run) {
  return `<div class="market"><div class="shop-heading">
    ${wings}
    <div><div class="overline">${ports[run.port].name}</div><h2>${name}</h2></div>
    <div class="ruling" aria-hidden="true"></div>
    <div class="purse"><span>Available balance</span><strong></strong></div>
    </div>
    <div class="market-nav">
      <div class="market-tabs" role="tablist" aria-label="Equipment">
        <button id="market-tab" role="tab" aria-controls="market-panel">Market</button>
        <button id="equipped-tab" role="tab" aria-controls="equipped-panel">Equipped <span></span></button>
      </div>
      <p class="save-warning" role="alert" hidden></p>
      <div class="quotation" role="status" aria-atomic="true"></div>
    </div>
    <div class="workshop">
      <div class="families" role="radiogroup" aria-label="Equipment category"></div>
      <div class="drawing">
        <div id="market-panel" role="tabpanel" aria-labelledby="market-tab" hidden></div>
        <div id="equipped-panel" role="tabpanel" aria-labelledby="equipped-tab" hidden></div>
      </div>
      <div class="ship-specs"></div>
      <div id="inspection" role="region" aria-label="Fitting details" hidden></div>
    </div>
    <div class="counter">
      <button data-action="close">Back <kbd>Esc</kbd></button>
      <div class="market-hint"></div>
      <div class="key-guide"><kbd>↑↓←→</kbd> Browse <kbd>Enter</kbd> Select</div>
    </div>
  </div>`
}

const profile = `<svg class="profile-plate" viewBox="0 0 300 108" aria-hidden="true"
  stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round">
  <path opacity=".5" stroke-dasharray="2 3" d="M0 51H300M13 21V87M286 10V90"/>
  <g stroke-width="1.2">
    <path d="M218 34L252 16H282L279 42M218 68L252 86H282L279 60"/>
    <path fill="#14343e" d="M13 51C13 30 55 27 104 27Q204 26 272 45L286 51 272 57Q204 76 104 75C55 75 13 72 13 51Z"/>
    <path d="M13 51C55 34 174 34 286 51C174 68 55 68 13 51ZM13 51H285"/>
    <path d="M60 73 64 79H75L82 74M14 51H7M78 68H119V72H78ZM205 51 241 47H282V54H241Z"/>
    <path d="M129 72V77H142V73M142 77H146M146 71V83M187 67V73H200V67M200 73H204M204 67V79"/>
    <path d="M252 17V40M252 63V85M270 17V43M270 59V85"/>
  </g>
  <g opacity=".6" stroke-width=".7">
    ${[ [27,38,10], [39,33,8], [52,30,6], [68,29,4], [85,28,2], [104,27,0],
        [124,27,0], [144,28,-1], [164,29,-2], [184,30,-3], [204,32,-4], [224,34,-5],
        [244,38,-6], [264,43,-5] ].map(([x,y,d])=>`<path d="M${x} ${y} Q${x-d} 51 ${x} ${102-y}"/>`).join('')}
    ${Array.from({ length: 10 }, (_, i) => `<path d="M${80+i*4} 68V72"/>`).join('')}
    <path d="M13 93H286M13 90V96M286 90V96M18 91 13 93 18 95M281 91 286 93 281 95"/>
  </g>
</svg>`

export function shipSheet(stats) {
  return `<div class="build-sheet"><div class="sheet-name">Aurelia</div>
    <span class="overline">LZ 131 · 250 m</span>${profile}
    <dl><div><dt>Top airspeed</dt><dd>${stats.speed.toFixed(1)} km/h</dd></div>
    <div><dt>Fuel capacity</dt><dd>${stats.capacity.toLocaleString('en-GB')} kg</dd></div>
    <div><dt>Hull strength</dt><dd>${stats.hull} HP</dd></div>
    <div><dt>Lifting gas</dt><dd>${stats.gas}</dd></div></dl>
    <div class="sheet-guide">Inspect a fitting to compare it with your ship.</div>
  </div>`
}

const badges = {
  standard: '✓', fitted: '✓', earlier: '↑', short: 'ℳ', unavailable: '−', busy: 'Ⅱ',
  excluded: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 9V6a5 5 0 0 1 10 0v3M3 9H17V18H3Z"/></svg>',
}

function tile(n, offer, equipped) {
  const { item, revealed } = offer
  const label = status(offer)
  const title = revealed ? item.name + ' · ' + condition[label] : condition.unknown
  const attributes = revealed ? `data-item="${item.id}"` : ''
  const badge = badges[label] ? `<span class="part-badge">${badges[label]}</span>` : ''
  const caption = revealed ? `<span class="caption">${equipped ? item.name : condition[label]}</span>` : ''
  return `<button class="part" ${attributes} data-node="${n.index}" data-state="${label}"
    aria-label="${title}" aria-pressed="false" tabindex="-1"
    style="--column:${n.x};--level:${n.level}">
    ${pictogram(revealed ? item.art : '?')}${badge}${caption}</button>`
}

export function drawing(tree, offers, equipped) {
  const { nodes, width, height } = tree
  if (!nodes.length) return '<div class="empty-case">No fittings in this category yet.</div>'
  return `<div class="drawing-sheet"><div class="routing" style="--columns:${width};--levels:${height}">
    ${equipped ? '' : wiring(tree, offers)}
    ${nodes.map((n) => tile(n, offers.get(n.item.id), equipped)).join('')}
  </div></div>`
}
