// Render one reproducible watch, not a smoothed average trajectory.
// Keep generated material out of the game build.
import { readFileSync, writeFileSync } from 'node:fs'

const directory = 'artifacts/lounge/parachute/trials/'
const read = (name) => JSON.parse(readFileSync(directory + name + '.json'))
const traces = read('tracks')
const sample = read('arrivals').filter(
  (r) => r.key === 'ridge' && r.change === 0 && r.reaction === 1.1 && !r.reverse && r.walk === 37,
)
const colors = ['#a74929', '#345692', '#116c60']
const labels = ['Stock', 'Mk I', 'Mk II']
const x = (t) => Math.round((91 + 4.45 * t) * 10) / 10
const y = (r) => Math.round((345 - 0.8 * r) * 10) / 10
const output = []
const add = (s) => output.push(s)
const text = (a, b, s, size = 15, attr = '') =>
  add(`<text x="${a}" y="${b}" font-size="${size}" ${attr}>${s}</text>`)
const rect = (a, b, w, h, color) =>
  add(`<rect x="${a}" y="${b}" width="${w}" height="${h}" fill="${color}"/>`)
const line = (a, b, c, d, stroke) => add(`<path stroke="${stroke}" d="M${a} ${b}L${c} ${d}"/>`)
add(`<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="578" viewBox="0 0 1100 578" role="img" aria-labelledby="name detail">
<title id="name">Ridge clinic, three minutes over Adlergrat</title>
<desc id="detail">Distance of S04 from the field centre. The stock and Mk I flights leave the 35 m circle on the first gust. Mk II stays inside until the last gust, with several pauses for ground speed.</desc>
<g fill="#203845" font-family="Helvetica Neue,Arial,sans-serif">`)
rect(0, 0, 1100, 578, '#fcf9f0')
text(
  36,
  33,
  'AURELIA  /  FIELD TRIAL 07   •   ADLERGRAT   /   10–16 m/s',
  13,
  'font-weight="700" letter-spacing="2.4"',
)
text(35, 72, 'Distance from the field centre', 30, 'font-weight="700"')
text(1063, 72, 'S04    /    180 s    /    1,480 kg aboard', 17, 'text-anchor="end"')
rect(91, y(35), 801, 28, '#d1e8df')
for (const d of [0, 35, 100, 200, 300]) {
  line(91, y(d), 892, y(d), d === 35 ? '#197466' : '#bac7c3')
  text(79, y(d) + 5, d + ' m', 14, 'text-anchor="end"')
}
for (let t = 0; t <= 180; t += 30) {
  line(x(t), 101, x(t), 345, '#d9dacf')
  text(x(t), 369, t + ' s', 15, 'text-anchor="middle"')
}
text(907, 335, '35 m drop zone', 16, 'fill="#116c60"')
const stamps = ['', 'stroke-dasharray="8 4"', '']
for (const { grade, schedule } of sample) {
  const points = traces['ridge-' + schedule + '-' + grade]
  const path = points
    .filter((_, i) => i % 2 === 1)
    .map(([time, s, t]) => x(time) + ',' + y(Math.hypot(s, t)))
    .join(' ')
  add(
    `<polyline points="${path}" stroke="${colors[grade]}" fill="none" stroke-width="3" stroke-linejoin="round" ${stamps[grade]}/>`,
  )
  const end = points.at(-1)
  const height = y(Math.hypot(end[1], end[2]))
  add(`<circle cx="892" cy="${height}" r="5" fill="${colors[grade]}"/>`)
  text(
    906,
    height + [-4, 13, 5][grade],
    labels[grade] + '   ' + Math.round(Math.hypot(end[1], end[2])) + ' m',
    16,
    `fill="${colors[grade]}" font-weight="700"`,
  )
}
line(36, 389, 1064, 389, '#b5b79e')
for (const [left, color, label] of [
  [91, '#b0d7c6', 'Inside limits'],
  [260, '#116c60', 'Ready to release'],
  [470, '#b95824', 'Drive at limit'],
]) {
  rect(left, 408, 22, 10, color)
  text(left + 30, 419, label)
}
text(1047, 419, 'Inside / ready', 14, 'text-anchor="end" font-weight="700"')
for (const { grade, schedule, watch } of sample) {
  const a = traces['ridge-' + schedule + '-' + grade]
  const top = 436 + grade * 36
  text(79, top + 14, labels[grade], 15, 'text-anchor="end" font-weight="700"')
  rect(91, top, 801, 18, '#e6e5dc')
  for (const [active, color, d, h] of [
    [(r) => Math.hypot(r[1], r[2]) <= 35, '#b0d7c6', 0, 18],
    [(r) => r[6], '#116c60', 0, 18],
    [(r) => r[5], '#b95824', 19, 4],
  ]) {
    let start
    for (let i = 0; i <= a.length; i++) {
      if (i < a.length && active(a[i])) start ??= i
      else if (start !== undefined) {
        rect(x(start / 2), top + d, Math.round((i - start) * 2.225 * 10) / 10, h, color)
        start = undefined
      }
    }
  }
  text(
    1047,
    top + 14,
    watch.inside.toFixed(1) + ' / ' + watch.eligible.toFixed(1) + ' s',
    16,
    'text-anchor="end"',
  )
}
text(
  36,
  560,
  'Same approach, fuel and weather. Each watch starts parked. No cases released. Times measured at 60 Hz.',
  15,
)
add('</g></svg>')
writeFileSync(directory + 'ridge.svg', output.join('\n') + '\n')
