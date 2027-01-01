import { print } from '../passage/readings.js'
import { stance, station, sweep } from './window.js'

// Ship coordinates, bow up. Preserve local distances and bearings around
// Aurelia. Compress the outer rings so even the inbound leg stays in view.
const scale = 0.5
export function plotPoint(x, z) {
  const d = Math.hypot(x, z)
  const k = d <= 125 ? scale : (62.5 + (31 * (d - 125)) / (d - 63)) / d
  return { x: -z * k, y: x * k }
}

const round = (v) => v.toFixed(2)
const translate = ({ x, y }) => 'translate(' + round(x) + ' ' + round(y) + ')'

function dial(hull) {
  const edge = (side) =>
    Array.from({ length: 51 }, (_, i) => {
      const x = side < 0 ? 250 - i * 5 : i * 5
      return round(side * hull[x] * scale) + ',' + (x - 125) * scale
    }).join(' ')
  const ticks = Array.from(
    { length: 72 },
    (_, i) => `<path transform="rotate(${i * 5})" d="M0 -102v${i % 9 === 0 ? 8 : i % 3 === 0 ? 5 : 2}"/>`,
  ).join('')
  return `<defs>
    <linearGradient id="duralumin">
      <stop stop-color="#89999b"/><stop offset=".33" stop-color="#fff5d8"/>
      <stop offset=".65" stop-color="#d8d0b4"/><stop offset="1" stop-color="#778d92"/>
    </linearGradient>
    <radialGradient id="plot-wash">
      <stop stop-color="#244654"/><stop offset="1" stop-color="#091a2a"/>
    </radialGradient>
    <linearGradient id="rifle-sector">
      <stop stop-color="#76f1da" stop-opacity=".5"/><stop offset="1" stop-color="#56e6ce" stop-opacity="0"/>
    </linearGradient>
    <g id="raid-skull">
      <circle r="11.9" fill="#270f19" stroke="#ff8274" stroke-width="1.25"/>
      <path fill="#ff655e" fill-rule="evenodd" d="M-5 4Q-9 3 -8 -2C-8 -11 8 -11 8 -2Q9 3 5 4L4.5 8H2.5L2 5.2H1L.7 8.6H-.7L-1 5.2H-2L-2.5 8H-4.5Z
        M-6 -2.9Q-6.5 2.8 -2.5 1.4L-1 -1Z M6 -2.9Q6.5 2.8 2.5 1.4L1 -1Z M0 .4L-1.6 3.5H1.6Z"/>
    </g>
  </defs>
  <circle r="105" fill="url(#plot-wash)" stroke="#d7bb8160"/>
  <g fill="none" stroke="#a9d2da30">
    <circle r="31"/><circle r="62"/><circle r="91" stroke-dasharray="2 3"/>
    <path d="M-99 0H99M0 -99V99M-70 -70L70 70M-70 70L70 -70"/>
  </g>
  <g stroke="#c7dbdc7d" stroke-width="1.3">${ticks}</g>
  <path d="M0 -105L-5 -96L0 -98L5 -96Z" fill="#fbda96"/>
  <g font-size="9" fill="#bed3d9" letter-spacing="1.2" text-anchor="middle" stroke="#0a1e2d" stroke-width="4" paint-order="stroke">
    <text x="-75" y="3">PORT</text><text x="75" y="3">STBD</text>
  </g>
  <g fill="#c6cec5" stroke="#152534" stroke-width=".8">
    <path d="M0 39L-15 54V60L0 58L15 60V54Z"/>
    <path d="M-11 -10v5M11 -10v5M-10 15v5M10 15v5" stroke="#d8c499" stroke-width="2.7" stroke-linecap="round"/>
    <polygon points="${edge(1)} ${edge(-1)}" fill="url(#duralumin)"/>
    <path d="M0 -59V58M-14 56H14" stroke="#46545299"/>
    <path d="M0 39L-1 59H1Z" fill="#324557"/>
  </g>
  <g class="bridge-sides" transform="translate(0 ${(station - 125) * scale})"
    stroke="#ffe0a2" stroke-width="2.4" stroke-linecap="round">
    <path d="M-9.5 -4v8"/><path d="M9.5 -4v8"/>
  </g>
  <g class="captain-dot" fill="#80ffdd" stroke="#092633" stroke-width="1.45">
    <path class="view-sector" fill="url(#rifle-sector)" stroke="none"/>
    <path class="view-heading" d="M2 -4.7L13 0L2 4.7Z" stroke-linejoin="round"/>
    <circle r="3.8"/>
  </g>
  <g class="lark-dot" fill="#80ffdd" stroke="#092633" stroke-width="1.5" stroke-linejoin="round">
    <path d="M0 -12Q2 -12 2 -6L12 -2V2L2 1L1 7L5 9V11L0 10L-5 11V9L-1 7L-2 1L-12 2V-2L-2 -6Q-2 -12 0 -12Z"/>
  </g>`
}

const contact = `<g class="raid-track">
    <path fill="none" stroke="#ff968a" stroke-width="2.1" stroke-linecap="round" stroke-dasharray="1 3.8" opacity=".91"/>
    <g class="raid-marker"><path d="M11 -5L19 0L11 5Z" fill="#ffb5a5" stroke="#3b1220" stroke-width=".9"/>
      <use href="#raid-skull"/></g>
  </g>`

// Keep the skull upright while the arrow follows the actual velocity.
// The trail contains past positions only, including when a pilot banks
// across the ship. No route prediction or next-side hint.
function track(group) {
  const tail = group.firstElementChild,
    marker = group.lastElementChild
  let previous,
    history = []
  return (plane, t) => {
    if (previous !== plane) {
      previous = plane
      history = []
    }
    const active = !!plane?.hp
    group.style.display = active ? '' : 'none'
    if (!active) return
    const { position: p, velocity: v } = plane
    const at = plotPoint(p.x, p.z)
    const next = plotPoint(p.x + 0.04 * v.x, p.z + 0.04 * v.z)
    const angle = (Math.atan2(next.y - at.y, next.x - at.x) * 180) / Math.PI
    marker.setAttribute('transform', translate(at))
    marker.firstElementChild.setAttribute('transform', 'rotate(' + round(angle) + ')')
    if (!history.length || t - history.at(-1).time >= 0.09) {
      history.push({ time: t, point: round(at.x) + ' ' + round(at.y) })
      while (t - history[0].time > 1.8) history.shift()
      tail.setAttribute('d', 'M' + history.map((h) => h.point).join('L'))
    }
  }
}

export function tacticalPlot(panel, hull, camera) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.id = 'raid-plot'
  svg.setAttribute('viewBox', '-112 -112 224 224')
  svg.setAttribute('role', 'img')
  svg.setAttribute('aria-label', 'Aurelia from above, bow up. Red skulls mark pirates.')
  svg.innerHTML = dial(hull) + contact + contact
  const fittings = document.createElement('section')
  fittings.id = 'raid-fittings'
  fittings.innerHTML = '<div>Helium<b></b></div><div><span></span><b></b></div>'
  panel.append(fittings, svg)
  const gas = fittings.firstElementChild, armour = fittings.lastElementChild
  const sides = svg.querySelector('.bridge-sides')
  const tracks = Array.from(svg.querySelectorAll('.raid-track'), track)
  const dot = svg.querySelector('.captain-dot'),
    sector = svg.querySelector('.view-sector')
  const heading = svg.querySelector('.view-heading')
  const scout = svg.querySelector('.lark-dot')
  return ({ raid, helm, sortie }, walk, post) => {
    const helium = raid.gas === 'Helium'
    const protectedBridge = raid.bridgeDamage < 1
    if (gas.hidden === helium) gas.hidden = !helium
    if (armour.hidden === protectedBridge) armour.hidden = !protectedBridge
    const struck = raid.elapsed - raid.lastBridgeHit < 1.6
    if (helium)
      print(gas.lastElementChild, Math.max(1, Math.round(raid.health)) + '/' + raid.maxHealth + ' HP')
    if (protectedBridge) {
      const saved = Math.round(100 * (1 - raid.bridgeDamage)) + '%'
      print(armour.firstElementChild, struck ? 'Bridge hit' : 'Bridge armour')
      print(armour.lastElementChild, struck ? saved + ' blocked' : '−' + saved)
      armour.classList.toggle('struck', struck)
    }
    sides.firstElementChild.classList.toggle('struck', struck && raid.bridgeSide === 1)
    sides.lastElementChild.classList.toggle('struck', struck && raid.bridgeSide === -1)
    tracks.forEach((update, i) => update(raid.planes[i], raid.elapsed))
    dot.style.display = sortie ? 'none' : ''
    scout.style.display = sortie ? '' : 'none'
    if (sortie) {
      const { position, track } = sortie
      const angle = Math.atan2(-track.z, -track.x)
      const point = plotPoint(position.x, position.z)
      scout.setAttribute(
        'transform',
        translate(point) + ' rotate(' + round((angle * 180) / Math.PI) + ')',
      )
      return
    }
    const walking = walk.active && !helm
    // The entire bridge is two pixels wide at this scale. Spread the
    // crossing over the two gold marks so the player can read their side.
    const across = walk.onBridge ? Math.max(-1, Math.min(1, walk.y / stance)) * 9.5 : walk.y * scale
    const point = { x: walking ? across : 0, y: ((walking ? walk.x : station) - 125) * scale }
    dot.setAttribute(
      'transform',
      translate(point) + ' rotate(' + round((walk.yaw * 180) / Math.PI) + ')',
    )
    heading.style.display = walk.active ? '' : 'none'
    sector.style.display = post ? '' : 'none'
    if (post) {
      // The pane is now behind the eye. Show the portion of the firing
      // arc actually in view, even at the ends of the sweep.
      const half = Math.atan(camera.aspect * Math.tan((camera.getEffectiveFOV() * Math.PI) / 360))
      const yaw = walk.yaw - post.yaw
      const tip = (a) => round(Math.cos(a) * 53) + ' ' + round(Math.sin(a) * 53)
      const start = tip(Math.max(-half, -sweep - yaw))
      const end = tip(Math.min(half, sweep - yaw))
      sector.setAttribute('d', 'M0 0L' + start + 'A53 53 0 0 1 ' + end + 'Z')
    }
  }
}
