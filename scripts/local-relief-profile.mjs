// Re-run directly in Node, including on an offline machine. These are
// profiles of the source at the posts, independent of the display mesh.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { readRelief } from '../src/passage/relief.js'
import { localRelief, localStep } from '../src/passage/local-relief.js'

const folder = process.argv[2] ?? 'artifacts/lounge/heights267'
mkdirSync(folder, { recursive: true })
const data = readRelief(gunzipSync(readFileSync('public/relief.bin')))
const survey = data.survey ?? data
const fine = localRelief(survey)
const cuts = [
  ['Silver Pass', 'South ridge', 150016, 2688, 1, 0, 2340, 2480],
  ['Falkenau', 'Western foothills', 145792, -120704, 0, 1, 1300, 1480],
  ['Lake Constance', 'Eastern shore', 13696, 8576, 1, 0, 384, 416],
]

// Exercise whole new windows and repeat them in reverse order. Time
// the numeric work separately from SVG generation and writing files.
function fill(s, t, reverse) {
  const x = Math.floor(s / localStep) - 128,
    y = Math.floor(t / localStep) - 128
  const initial = fine.stats().built
  let sum = 0
  const started = performance.now()
  for (let j = 0; j < 256; j++)
    for (let i = 0; i < 256; i++) {
      sum += fine.offset(x + (reverse ? 255 - i : i), y + (reverse ? 255 - j : j))
    }
  const ms = +(performance.now() - started).toFixed(3)
  return { ms, sum, rebuilt: fine.stats().built - initial }
}
for (const [title, , s, t] of cuts) console.log(title, fill(s, t, false), fill(s, t, true))
console.log('Fixed CPU buffers', fine.stats())

const ink = '#152f42',
  green = '#006958',
  rust = '#ad4c23'
const svg = [
  `<svg xmlns="http://www.w3.org/2000/svg" width="1360" height="920" viewBox="0 0 1360 920">
<title>Ground profiles from the Alpine survey</title>
<rect width="100%" height="100%" fill="#f8f4e9"/>
<g font-family="Helvetica,Arial,sans-serif" fill="${ink}">
<text x="44" y="61" font-size="38" font-weight="bold">Between the survey posts</text>
<text x="44" y="96" font-size="19">Height above sea level in metres over three 1,280 m transects</text>
<path d="M898 41h70" stroke="${rust}" stroke-width="3" stroke-dasharray="8 5"/>
<circle cx="933" cy="41" r="5" fill="${rust}"/>
<text x="984" y="48" font-size="21">128 m regional survey</text>
<path d="M898 83h70" stroke="${green}" stroke-width="4"/>
<text x="984" y="90" font-size="21">16 m local heights</text>`,
]
const sections = []
const sign = (n) => (n > 0 ? '+' : '') + n.toFixed(2).replace('-', '−')
for (const [index, [name, region, s, t, ds, dt, base, top]] of cuts.entries()) {
  const points = Array.from({ length: 81 }, (_, i) => {
    const x = s + i * localStep * ds,
      y = t + i * localStep * dt
    return [survey.elevation(x, y), fine.elevation(x, y), survey.waterline(x, y)]
  })
  const delta = points.map(([a, b]) => b - a)
  const low = Math.min(...delta),
    high = Math.max(...delta)
  const change = high || low ? sign(low) + ' to ' + sign(high) + ' m' : 'Unchanged at all 81 posts'
  sections.push({ name, origin: [s, t], step: [ds * localStep, dt * localStep], points })
  const x = (i) => 391 + i * 11.5
  const y = (h) => +(190 - (156 * (h - base)) / (top - base)).toFixed(2)
  const line = (k) => 'M' + points.map((p, i) => x(i) + ',' + y(p[k])).join('L')
  const direction = ds ? 'east' : 'south'
  svg.push(`<g transform="translate(0,${122 + index * 260})">
    <path d="M44 0H1311" stroke="#a9b5b4"/>
    <text x="44" y="60" font-size="31" font-weight="bold">${name}</text>
    <text x="44" y="91" font-size="21">${region} · looking ${direction}</text>
    <text x="44" y="151" font-size="15" font-weight="bold" letter-spacing="1.5">CHANGE IN HEIGHT</text>
    <text x="44" y="185" fill="${green}" font-size="23" font-weight="bold">${change}</text>
    <path d="${line(1)}V190H391Z" fill="#006958" opacity=".11"/>`)
  for (let i = 0; i <= 2; i++) {
    const h = base + ((top - base) * i) / 2
    svg.push(`<path d="M391 ${y(h)}H1311" stroke="#bdc5c2" stroke-dasharray="2 4"/>
    <text x="377" y="${y(h) + 6}" text-anchor="end" font-size="17">${h}</text>`)
  }
  for (let i = 0; i <= 80; i += 8) {
    svg.push(`<path d="M${x(i)} 34V194" stroke="#bdc5c2" stroke-opacity=".53"/>
    <text x="${x(i)}" y="222" font-size="17" text-anchor="middle">${i * localStep}</text>`)
  }
  svg.push(`<path d="${line(1)}" fill="none" stroke="${green}" stroke-linejoin="round" stroke-width="4"/>
  <path d="${line(0)}" fill="none" stroke="${rust}" stroke-dasharray="8 5" stroke-width="2.6"/>`)
  for (let i = 0; i <= 80; i += 8) {
    svg.push(`<circle cx="${x(i)}" cy="${y(points[i][0])}" r="5" fill="${rust}" stroke="#f8f4e9"/>`)
  }
  svg.push('</g>')
}
svg.push('</g></svg>')
writeFileSync(folder + '/profiles.svg', svg.join('\n') + '\n')
writeFileSync(
  folder + '/profiles.json',
  JSON.stringify({ columns: ['regionalMetres', 'localMetres', 'signedShoreMetres'], sections }) +
    '\n',
)
