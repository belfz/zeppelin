import { lockOf, indication } from './boreas.js'
import { reliefInk } from '../chart.js'
import { traceOf } from './station.js'
import { chartCoordinates } from '../route.js'
import { centre, offset, pin, radius, rotation, tape } from './plot.js'

const ink = '#173844',
  scarlet = '#a83218',
  jade = '#006456',
  cream = '#fff4d8'
const sw = 260,
  sh = 192
function line(c, a, b, colour, width = 1) {
  c.beginPath()
  c.moveTo(...a)
  c.lineTo(...b)
  c.strokeStyle = colour
  c.lineWidth = width
  c.stroke()
}
function disk(c, x, y, rad, fill, outline, width = 1) {
  c.beginPath()
  c.arc(x, y, rad, 0, Math.PI * 2)
  c.fillStyle = fill
  c.fill()
  c.lineWidth = width
  c.strokeStyle = outline
  c.stroke()
}
function arrow(c, x, y, angle, length, colour, tip = 4) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  line(c, [0, 0], [length, 0], colour, 2)
  c.beginPath()
  c.moveTo(length + 1, 0)
  c.lineTo(length - tip, -tip)
  c.lineTo(length - tip, tip)
  c.closePath()
  c.fillStyle = colour
  c.fill()
  c.restore()
}
function paper({ terrain, job: { site } }) {
  const page = document.createElement('canvas')
  page.width = sw * 2
  page.height = sh * 2
  const p = page.getContext('2d')
  const im = p.createImageData(sh, sh)
  const mpp = site.radius / radius
  for (let j = 0, k = 0; j < sh; j++)
    for (let i = 0; i < sh; i++, k += 4) {
      const delta = chartCoordinates((i - centre) * mpp, (centre - j) * mpp)
      const s = site.s + delta.s,
        t = site.t + delta.t
      im.data.set(reliefInk(terrain.elevation, terrain.waterline, s, t, i, j, mpp), k)
      im.data[k + 3] = 255
    }
  p.putImageData(im, 0, 0)
  p.drawImage(page, 0, 0, sh, sh, 0, 0, sh * 2, sh * 2)
  p.scale(2, 2)
  p.fillStyle = '#ffedcd5c'
  p.fillRect(0, 0, sh, sh)
  for (let i = 0; i < sh; i += 24) {
    line(p, [i, 0], [i, sh], '#544d3230')
    line(p, [0, i], [sh, i], '#544d3230')
  }
  disk(p, centre, centre, radius, '#fffada56', cream, 4)
  disk(p, centre, centre, radius, '#fdf5d118', jade, 2)
  p.setLineDash([2, 4])
  disk(p, centre, centre, radius * 0.5, 'transparent', '#65593488')
  p.setLineDash([])
  for (let i = 0; i < 2; i++) {
    p.save()
    p.translate(centre, centre)
    p.rotate((i * Math.PI) / 2)
    for (const sign of [-1, 1]) line(p, [sign * (radius - 4), 0], [sign * (radius + 5), 0], jade, 1.3)
    line(p, [-6, 0], [6, 0], scarlet, 2)
    p.restore()
  }
  const m = site.radius > 200 ? 100 : site.radius > 100 ? 50 : 10
  const len = m / mpp
  p.fillStyle = ink
  p.font = 'bold 11px Georgia'
  p.textAlign = 'center'
  arrow(p, 22, 38, rotation(0), 17, ink)
  p.fillText('N', 22, 16)
  line(p, [11, 179], [11 + len, 179], ink, 2)
  for (const x of [11, 11 + len]) line(p, [x, 175], [x, 182], ink, 1.5)
  p.textAlign = 'left'
  p.fillText(m + ' m', 17 + len, 182)
  p.textAlign = 'right'
  p.fillText('R ' + site.radius + ' m', 181, 182)

  // Altitude tape beside the chart, in the same sea-level datum as the wheel.
  p.fillStyle = '#102733'
  p.fillRect(sh, 0, sw - sh, sh)
  p.fillStyle = '#204e49'
  p.fillRect(sh, 42, sw - sh, 108)
  p.fillStyle = '#e3bc77'
  p.textAlign = 'center'
  p.font = 'bold 11px sans-serif'
  p.fillText(site.water != null ? 'm WATER' : 'm ASL', 228, 17)
  for (let i = -6; i <= 6; i++) {
    const y = centre + i * 13.5
    line(p, [sh, y], [sh + (i % 2 === 0 ? 10 : 5), y], '#f4dfb692')
  }
  p.font = 'bold 13px sans-serif'
  p.fillStyle = '#adf2d5'
  for (const limit of [site.low, site.high]) {
    const y = tape(site, limit)
    line(p, [sh, y], [sw, y], '#88dfb7', 1.25)
    p.fillText(limit - (site.water ?? 0), 229, y + (limit === site.high ? -5 : 15))
  }
  return page
}

export function printPlot(canvas) {
  canvas.width = sw * 2
  canvas.height = sh * 2
  const c = canvas.getContext('2d')
  let background, field
  return (r, { fix, estimate, caution }) => {
    const { site, hatch, altitude } = fix
    if (field !== site.name) {
      field = site.name
      background = paper(r)
    }
    const here = pin(hatch, site),
      then = pin(estimate, site)
    c.drawImage(background, 0, 0)
    c.save()
    c.scale(2, 2)
    c.save()
    c.beginPath()
    c.rect(0, 0, sh, sh)
    c.clip()
    c.beginPath()
    for (const mark of traceOf(r)) {
      const { dx, dy } = offset(mark, site)
      c.lineTo(centre + dx, centre + dy)
    }
    const now = offset(hatch, site)
    c.lineTo(centre + now.dx, centre + now.dy)
    c.strokeStyle = cream
    c.lineWidth = 3.5
    c.stroke()
    c.strokeStyle = '#8c452e'
    c.lineWidth = 1.8
    c.setLineDash([3, 2])
    c.stroke()
    c.setLineDash([])
    const { x, y } = here
    if (!here.off) {
      // A ship symbol, never the hull's physical footprint. Its white
      // eye denotes the well. Keep the forecast endpoint at true scale.
      c.save()
      c.translate(x, y)
      c.rotate(rotation(r.ship.heading))
      c.beginPath()
      c.moveTo(-13, -1)
      c.lineTo(-16, -6)
      c.lineTo(-8, -4)
      c.bezierCurveTo(16, -11, 28, 0, 10, 5)
      c.lineTo(-8, 4)
      c.lineTo(-16, 6)
      c.closePath()
      c.fillStyle = ink
      c.fill()
      c.strokeStyle = cream
      c.lineWidth = 1.3
      c.stroke()
      c.restore()
      const dx = then.x - x,
        dy = then.y - y,
        n = Math.hypot(dx, dy)
      const colour = caution ? scarlet : jade
      if (n > 2) {
        line(c, [x, y], [then.x, then.y], cream, 4)
        arrow(c, x, y, Math.atan2(dy, dx), n, colour, Math.min(4, n * 0.7))
        disk(c, then.x, then.y, 2.1, cream, colour, 1.5)
      }
      disk(c, x, y, 3.8, scarlet, cream, 1.7)
    } else {
      disk(c, x, y, 9, scarlet, cream, 2)
      arrow(
        c,
        x - 4 * Math.cos(here.direction),
        y - 4 * Math.sin(here.direction),
        here.direction,
        9,
        cream,
        3,
      )
    }
    const lock = lockOf(r)
    if (lock) {
      // A brass four-corner reticle shows the selected mark even
      // when the hatch is centred exactly on it.
      const m = pin(lock, site)
      c.save()
      c.translate(m.x, m.y)
      c.beginPath()
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 2)
        c.moveTo(-2, 9)
        c.lineTo(-9, 9)
        c.lineTo(-9, 2)
      }
      c.strokeStyle = ink
      c.lineWidth = 3.5
      c.stroke()
      c.strokeStyle = '#ffcb59'
      c.lineWidth = 2
      c.stroke()
      c.restore()
      const p = indication(r)
      if (!here.off && p.direction !== null) {
        const a = rotation(p.direction)
        const d = 10 + 16 * p.effort
        arrow(c, x, y, a, d + 2, cream, 6)
        arrow(c, x, y, a, d, p.state === 'At limit' ? scarlet : '#905100', 5)
        disk(c, x, y, 3.8, scarlet, cream, 1.5)
      }
    }
    c.restore()
    const yNow = tape(site, altitude),
      yNext = tape(site, estimate.altitude)
    line(c, [250, yNow], [250, yNext], cream, 1.5)
    line(c, [246, yNext], [254, yNext], caution && caution.limit !== 'radius' ? '#ff7850' : '#a7fcd8', 2)
    // Keep the figures clear of the two engraved limits even on an
    // excursion well beyond the scale. The pointer always follows ASL.
    const flag = Math.max(54, Math.min(138, yNow))
    c.fillStyle = fix.error && fix.error.limit !== 'radius' ? '#ffa681' : '#fff1c8'
    c.beginPath()
    c.moveTo(194, yNow)
    c.lineTo(204, yNow - 5)
    for (const [x, y] of [
      [206, -9],
      [245, -9],
      [245, 9],
      [206, 9],
    ])
      c.lineTo(x, flag + y)
    c.lineTo(204, yNow + 5)
    c.closePath()
    c.fill()
    c.fillStyle = ink
    c.textAlign = 'center'
    c.font = 'bold 13px sans-serif'
    c.fillText(Math.round(altitude - (site.water ?? 0)), 225, flag + 4.4)
    if (lock) arrow(c, 259, tape(site, lock.altitude), Math.PI, 10, '#ffcb59')
    c.restore()
  }
}
