import { landmarks } from './landmarks.js'
import { angle, clamp, deg, ports, route } from './route.js'

// Include the full 22 km turn-back allowance past either terminal, with
// enough paper remaining for the marker at the very edge of the chart.
export const width = 1344,
  height = 336,
  metresPerPixel = 275
const x = (s) => width / 2 + (s - route.length / 2) / metresPerPixel
const y = (t) => height / 2 + t / metresPerPixel
export function chartPosition(ship) {
  return { x: x(ship.s), y: y(ship.t), angle: angle(ship.heading - route.course) * deg }
}

// The symbol is intentionally larger than the true radius at strip scale.
// Its centre stays on the surveyed point at every display size.
function field(c, site, arrival) {
  const u = x(site.s),
    v = y(site.t)
  c.save()
  c.lineWidth = 3
  c.strokeStyle = '#9b2b1d'
  c.fillStyle = '#fff2d6'
  c.beginPath()
  c.moveTo(u, v)
  c.lineTo(u + 32, 269)
  c.stroke()
  c.beginPath()
  c.arc(u, v, 14, 0, 2 * Math.PI)
  c.fill()
  c.stroke()
  c.fillStyle = c.strokeStyle
  c.fillRect(u - 9, v - 3, 18, 6)
  c.fillRect(u - 3, v - 9, 6, 18)
  const title = arrival ? site.name : site.name + '  /  ' + Math.round(site.bearing) + '°'
  c.font = 'bold 24px Georgia, serif'
  c.textAlign = 'center'
  const w = c.measureText(title).width + 26
  c.fillRect(u + 32 - w / 2, 268, w, 38)
  c.fillStyle = '#fff2d6'
  c.fillText(title, u + 32, 295)
  c.restore()
}

// Pencil the return leg onto both charts. The pilot's actual ground
// track can point the other way until the turn is made.
function returnLeg(c, site, arrival) {
  const dx = x(arrival.s) - x(site.s)
  const dy = y(arrival.t) - y(site.t)
  const length = Math.hypot(dx, dy)
  c.save()
  c.translate(x(arrival.s), y(arrival.t))
  c.rotate(Math.atan2(dy, dx))
  c.strokeStyle = '#175079'
  c.fillStyle = '#fff4db'
  c.lineWidth = 5
  c.beginPath()
  c.arc(0, 0, 17, 0, 2 * Math.PI)
  c.fill()
  c.stroke()
  c.fillStyle = c.strokeStyle
  c.beginPath()
  c.arc(0, 0, 6, 0, 2 * Math.PI)
  c.fill()
  if (length > 80) {
    c.beginPath()
    c.moveTo(-length, 0)
    c.lineTo(-17, 0)
    c.stroke()
    c.translate(-length / 2, 0)
    c.beginPath()
    c.moveTo(14, 0)
    c.lineTo(-10, -12)
    c.lineTo(-10, 12)
    c.closePath()
    c.fill()
  }
  c.restore()
}

// Share the relief, hatch marks and paper tint with the field enlargement.
export function reliefInk(elevation, waterline, s, t, i, j) {
  const h = elevation(s, t)
  const slope = elevation(s + 260, t + 260) - elevation(s - 260, t - 260)
  const shadow = clamp(slope * 0.105, -48, 32) + (((i * 539 + j * 3137) % 11) - 5)
  const shade = shadow - (h % 350 < 28 ? 24 : 0)
  const ink =
    waterline(s, t) < 80
      ? [101, 158, 168]
      : h > 2190
        ? [244, 229, 199]
        : h > 1600
          ? [197, 168, 127]
          : h > 1150
            ? [204, 191, 148]
            : [204, 204, 163]
  return ink.map((n) => n + shade)
}

// Print a hill-shaded strip chart from the exact terrain posts once.
// Subsequent fixes only copy the sheet and draw the moving compass rose.
export function stripChart({ elevation, waterline }) {
  const page = document.createElement('canvas')
  page.width = width
  page.height = height
  const p = page.getContext('2d')
  const sheet = p.createImageData(width, height)
  for (let j = 0, k = 0; j < height; j++)
    for (let i = 0; i < width; i++, k += 4) {
      const s = route.length / 2 + (i - width / 2) * metresPerPixel,
        t = (j - height / 2) * metresPerPixel
      const ink = reliefInk(elevation, waterline, s, t, i, j)
      for (let n = 0; n < 3; n++) sheet.data[k + n] = ink[n]
      sheet.data[k + 3] = 255
    }
  p.putImageData(sheet, 0, 0)
  p.fillStyle = '#fff0d04d'
  p.fillRect(0, 0, width, height)
  p.fillStyle = '#544d3238'
  for (let i = 0; i < width; i += 48) p.fillRect(i, 0, 1, height)
  for (let j = 0; j < height; j += 48) p.fillRect(0, j, width, 1)
  p.strokeStyle = '#28383a'
  p.strokeRect(9.5, 9.5, width - 19, height - 19)
  p.strokeRect(13.5, 13.5, width - 27, height - 27)
  p.strokeStyle = '#8b452a'
  p.lineWidth = 3
  p.setLineDash([9, 5])
  p.beginPath()
  p.moveTo(x(0), y(0))
  p.lineTo(x(route.length), y(0))
  p.stroke()
  p.setLineDash([])
  // Airports own their marker even when they share a landmark's position.
  // Label them from the same registry as the captain's return choices.
  const airfields = Object.values(ports)
  const sights = landmarks
    .map(([s, name], i) => ({ s, t: 0, name, above: i % 2 === 0 }))
    .filter(({ s }) => !airfields.some((port) => port.s === s && port.t === 0))
  for (const point of [...sights, ...airfields]) {
    const { s, t, name } = point
    const above = point.above ?? t <= 0
    const airport = !!point.id
    p.textAlign = s <= 0 ? 'left' : s >= route.length ? 'right' : 'center'
    p.lineWidth = 2
    p.fillStyle = '#f1dda5'
    p.strokeStyle = '#8e4029'
    p.beginPath()
    p.moveTo(x(s), above ? 114 : 222)
    p.lineTo(x(s), y(t))
    p.stroke()
    p.beginPath()
    p.arc(x(s), y(t), airport ? 10 : 5, 0, Math.PI * 2)
    p.fill()
    p.stroke()
    p.font = airport ? 'bold 29px Georgia, serif' : 'bold 22px Georgia, serif'
    p.strokeStyle = '#ecdfc3'
    p.lineWidth = 5
    p.lineJoin = 'round'
    p.fillStyle = '#23353b'
    p.strokeText(name, x(s), above ? 102 : 245)
    p.fillText(name, x(s), above ? 102 : 245)
  }
  p.fillStyle = '#443720'
  p.textAlign = 'left'
  p.font = 'bold 16px monospace'
  p.fillText('BODENSEE   /   ALPENPOST     ·     1936', 42, 45)
  p.fillRect(50, 278, 50000 / metresPerPixel, 2)
  for (const km of [0, 25, 50]) {
    const u = 50 + (km * 1000) / metresPerPixel
    p.fillRect(u, 274, 2, 10)
    p.fillText(km + (km === 50 ? ' km' : ''), u - 5, 304)
  }
  p.translate(1260, 265)
  p.rotate((90 - route.course) * deg)
  p.beginPath()
  p.moveTo(0, -29)
  p.lineTo(-10, 21)
  p.lineTo(0, 11)
  p.lineTo(10, 21)
  p.closePath()
  p.fill()
  p.textAlign = 'center'
  p.fillText('N', 0, -34)

  return (canvas, ship, ground, site, arrival) => {
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    const c = canvas.getContext('2d')
    c.drawImage(page, 0, 0)
    if (site && arrival) returnLeg(c, site, arrival)
    if (site) field(c, site, arrival)
    if (!ship) return
    const point = chartPosition(ship)
    c.save()
    c.beginPath()
    c.rect(14, 14, width - 28, height - 28)
    c.clip()
    c.translate(point.x, point.y)
    // Fifteen voyage minutes of present ground velocity. A heading change
    // or a new wind changes the projection, never the existing fix.
    if (ground?.track != null) {
      const dx = (ground.s * 900) / metresPerPixel,
        dy = (ground.t * 900) / metresPerPixel
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(dx, dy)
      c.strokeStyle = '#fff5db'
      c.lineWidth = 8
      c.stroke()
      c.strokeStyle = '#006757'
      c.lineWidth = 4
      c.stroke()
      c.beginPath()
      c.arc(dx, dy, 5, 0, Math.PI * 2)
      c.fillStyle = '#006757'
      c.fill()
    }
    c.rotate(point.angle)
    c.fillStyle = '#163743'
    c.strokeStyle = '#fff6dc'
    c.lineWidth = 3.5
    c.beginPath()
    c.moveTo(27, 0)
    c.lineTo(-16, -13)
    c.lineTo(-10, 0)
    c.lineTo(-16, 13)
    c.closePath()
    c.fill()
    c.stroke()
    c.restore()
  }
}
