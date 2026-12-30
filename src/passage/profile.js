import { pointAlong } from './airway.js'
import { clamp } from './route.js'

// Select the nearest point of the *printed route*, independent of the
// turn lead used by the steering cue. The altitude slide must not jump to
// a different station when the captain changes the passage clock.
export function chainage(path, ship) {
  let nearest = Infinity,
    at = 0
  for (const leg of path.legs) {
    const s = ship.s - leg.start.s,
      t = ship.t - leg.start.t
    const along = clamp(s * leg.s + t * leg.t, 0, leg.distance)
    const gap = (s - leg.s * along) ** 2 + (t - leg.t * along) ** 2
    if (gap < nearest) {
      nearest = gap
      at = leg.at + along
    }
  }
  return at
}
const left = 76,
  right = 557,
  baseline = 220
const x = (ratio) => left + (right - left) * ratio
const y = (h) => baseline - clamp(h, 0, 4000) * 0.05
export function profileCursor(path, ship) {
  return { x: x(chainage(path, ship) / path.length), y: y(ship.altitude) }
}

export function printProfile(p, path, relief) {
  p.save()
  const ink = '#293e43'
  p.fillStyle = '#efe2c4'
  p.fillRect(0, 0, 612, 272)
  p.font = 'bold 24px monospace'
  p.textAlign = 'right'
  p.fillStyle = ink
  p.strokeStyle = '#ae966e'
  p.lineWidth = 1.6
  for (let h = 0; h <= 4000; h += 1000) {
    p.fillText(h || 'm', left - 10, y(h) + 6)
    p.beginPath()
    p.moveTo(left, y(h))
    p.lineTo(right, y(h))
    p.stroke()
  }
  p.textAlign = 'center'
  for (const leg of path.legs) {
    const u = x(leg.at / path.length)
    if (right - u > 84 && (u === left || u - left > 51)) p.fillText(Math.round(leg.at / 1000), u, 252)
    p.beginPath()
    p.moveTo(u, 20)
    p.lineTo(u, baseline + 7)
    p.stroke()
  }
  p.fillText(Math.round(path.length / 1000) + ' km', right, 252)
  p.beginPath()
  p.moveTo(left, baseline)
  for (let i = 0; i <= right - left; i++) {
    const { s, t } = pointAlong(path, (i * path.length) / (right - left))
    p.lineTo(left + i, y(relief.elevation(s, t)))
  }
  p.lineTo(right, baseline)
  p.fillStyle = '#6d8576'
  p.fill()
  p.strokeStyle = ink
  p.lineWidth = 2
  p.stroke()
  p.setLineDash([9, 6])
  p.strokeStyle = '#a23f29'
  p.beginPath()
  p.moveTo(left, y(2050))
  p.lineTo(right, y(2050))
  p.stroke()
  p.restore()
}

export function activeProfile(canvas, path, ship, relief) {
  if (!canvas) return
  if (canvas.width !== 612 || canvas.height !== 272) {
    canvas.width = 612
    canvas.height = 272
  }
  const p = canvas.getContext('2d')
  printProfile(p, path, relief)
  const pos = profileCursor(path, ship)
  p.beginPath()
  p.arc(pos.x, pos.y, 9, 0, Math.PI * 2)
  p.fillStyle = '#a12819'
  p.fill()
  p.strokeStyle = '#fff9e0'
  p.lineWidth = 3
  p.stroke()
}
