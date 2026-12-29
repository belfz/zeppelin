import { landmarks } from './landmarks.js'
import { angle, clamp, deg, route } from './route.js'

const width = 1344,
  height = 336
const x = (s) => 72 + s / 250
const y = (t) => 168 + t / 250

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
      const s = (i - 72) * 250,
        t = (j - 168) * 250
      const h = elevation(s, t)
      const water = waterline(s, t) < 80
      const slope = elevation(s + 260, t + 260) - elevation(s - 260, t - 260)
      const high = h > 2190
      const shadow = clamp(slope * 0.105, -48, 32) + (((i * 539 + j * 3137) % 11) - 5)
      const shade = shadow - (h % 350 < 28 ? 24 : 0)
      const ink = water
        ? [101, 158, 168]
        : high
          ? [244, 229, 199]
          : h > 1600
            ? [197, 168, 127]
            : h > 1150
              ? [204, 191, 148]
              : [204, 204, 163]
      for (let n = 0; n < 3; n++) sheet.data[k + n] = ink[n] + shade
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
  for (let i = 0; i < landmarks.length; i++) {
    const [s, name] = landmarks[i]
    const end = i === 0 || i === landmarks.length - 1
    const above = i % 2 === 0
    p.textAlign = !i ? 'left' : i === landmarks.length - 1 ? 'right' : 'center'
    p.lineWidth = 2
    p.fillStyle = '#f1dda5'
    p.strokeStyle = '#8e4029'
    p.beginPath()
    p.moveTo(x(s), above ? 114 : 222)
    p.lineTo(x(s), 168)
    p.stroke()
    p.beginPath()
    p.arc(x(s), 168, end ? 10 : 5, 0, Math.PI * 2)
    p.fill()
    p.stroke()
    p.font = end ? 'bold 29px Georgia, serif' : 'bold 22px Georgia, serif'
    p.strokeStyle = '#ecdfc3'
    p.lineWidth = 5
    p.lineJoin = 'round'
    p.fillStyle = '#23353b'
    const label = i === 0 ? 'Seeburg' : name
    p.strokeText(label, x(s), above ? 102 : 245)
    p.fillText(label, x(s), above ? 102 : 245)
  }
  p.fillStyle = '#443720'
  p.textAlign = 'left'
  p.font = 'bold 16px monospace'
  p.fillText('BODENSEE   /   ALPENPOST     ·     1936', 42, 45)
  p.fillText('0      25      50 km', 47, 304)
  p.fillRect(50, 278, 200, 2)
  for (let s = 0; s <= 200; s += 100) p.fillRect(50 + s, 274, 2, 10)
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

  return (canvas, ship) => {
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    const c = canvas.getContext('2d')
    c.drawImage(page, 0, 0)
    if (!ship) return
    c.save()
    c.translate(x(ship.s), y(ship.t))
    c.rotate(angle(ship.heading - route.course) * deg)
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
