import { bergtor, chartEdge, highlands, joins, sheet } from './airway.js'
import { journeys, nameOf } from './itinerary.js'
import { angle, chartCoordinates, clamp, deg, geographic, ports } from './route.js'

// A centred, equal-scale projection shared by the paper, the physical
// plotter and the field inset. Marker geometry points along +x before yaw.
export const width = 1080,
  height = 756,
  metresPerPixel = 355
const east = (sheet.west + sheet.east) / 2
const north = (sheet.north + sheet.south) / 2
export const rotation = (heading) => angle(heading - 90) * deg
export function chartPosition(ship) {
  const pos = geographic(ship)
  return {
    x: width / 2 + (pos.east - east) / metresPerPixel,
    y: height / 2 + (north - pos.north) / metresPerPixel,
    angle: rotation(ship.heading ?? 0),
  }
}

// Cover a paper pixel either side of the same zero crossing as the flight
// surface. A fine dark bank keeps narrow river mouths readable in print.
export function reliefInk(elevation, waterline, s, t, i, j, scale = metresPerPixel) {
  const pixel = [0, 0, 0]
  paintRelief(pixel, 0, elevation, waterline, s, t, i, j, scale)
  return pixel
}

// Printing the flight map runs on the critical path to the first yard view.
// Reuse the palette and write directly to the image instead of allocating
// several short-lived arrays for each of the 816,480 pixels.
const snow = [247, 235, 214],
  stone = [204, 171, 135],
  heath = [213, 194, 152],
  grass = [204, 204, 163],
  lowland = [182, 198, 160]
function paintRelief(rgb, k, elevation, waterline, s, t, i, j, scale) {
  const d = waterline(s, t) / scale
  const bed = clamp(-d - 0.18, 0, 1)
  if (d <= -0.5) {
    rgb[k] = 25 + 9 * bed
    rgb[k + 1] = 89 + 45 * bed
    rgb[k + 2] = 108 + 47 * bed
    return
  }
  const h = elevation(s, t)
  const slope = elevation(s + 260, t + 260) - elevation(s - 260, t - 260)
  const noise = ((i * 539 + j * 3137) % 11) - 5
  const shade = clamp(slope * 0.119, -54, 41) + noise - (h % 350 < 22 ? 18 : 0)
  const land = h > 2360 ? snow : h > 1760 ? stone : h > 1280 ? heath : h > 810 ? grass : lowland
  if (d < 0.5) {
    rgb[k] = (25 + 9 * bed) * (0.5 - d) + (land[0] + shade) * (0.5 + d)
    rgb[k + 1] = (89 + 45 * bed) * (0.5 - d) + (land[1] + shade) * (0.5 + d)
    rgb[k + 2] = (108 + 47 * bed) * (0.5 - d) + (land[2] + shade) * (0.5 + d)
  } else {
    rgb[k] = land[0] + shade
    rgb[k + 1] = land[1] + shade
    rgb[k + 2] = land[2] + shade
  }
}

const ink = '#263b40',
  paper = '#fff2d6',
  vermilion = '#a22d1e',
  blue = '#1f5365'
const circle = (p, x, y, r, colour, border = ink, line = 3) => {
  p.beginPath()
  p.arc(x, y, r, 0, Math.PI * 2)
  p.fillStyle = colour
  p.fill()
  p.strokeStyle = border
  p.lineWidth = line
  p.stroke()
}
function label(p, text, x, y, size, colour = ink) {
  p.font = 'bold ' + size + 'px Georgia, serif'
  p.fillStyle = colour
  p.textAlign = 'center'
  p.strokeStyle = '#fbefd2ec'
  p.lineJoin = 'round'
  p.lineWidth = size * 0.23
  p.strokeText(text, x, y)
  p.fillText(text, x, y)
}
function rule(p, x, y, u, v, colour, line = 2) {
  p.strokeStyle = colour
  p.lineWidth = line
  p.beginPath()
  p.moveTo(x, y)
  p.lineTo(u, v)
  p.stroke()
}

export function reliefPixels(relief) {
  // The chart printer gets the regional posts only. Use that same
  // survey synchronously when workers are unavailable in a file viewer.
  const { elevation, waterline } = relief.survey ?? relief
  const pixels = new Uint8ClampedArray(width * height * 4)
  for (let j = 0, k = 0; j < height; j++)
    for (let i = 0; i < width; i++, k += 4) {
      const pos = chartCoordinates(
        east + (i + 0.5 - width / 2) * metresPerPixel,
        north + (height / 2 - j - 0.5) * metresPerPixel,
      )
      const edge = chartEdge(pos)
      if (edge > 0) {
        paintRelief(pixels, k, elevation, waterline, pos.s, pos.t, i, j, metresPerPixel)
      } else {
        const d = edge > -840 ? -109 : ((i + j) % 18 < 2 ? -15 : 0) + ((i * 97 + j * 23) % 7) - 3
        pixels[k] = 235 + d
        pixels[k + 1] = 219 + d
        pixels[k + 2] = 184 + d
      }
      pixels[k + 3] = 255
    }
  return pixels
}

function atlas(relief, pixels) {
  const page = document.createElement('canvas')
  page.width = width
  page.height = height
  const p = page.getContext('2d')
  const im = new ImageData(pixels ?? reliefPixels(relief), width, height)
  p.putImageData(im, 0, 0)
  // 50 km graticule. Keep a ruled margin for the extent of the survey.
  for (let i = -5; i <= 6; i++) {
    const { x, y } = chartPosition(chartCoordinates(i * 50000, i * 50000))
    rule(p, x, 14, x, height - 14, '#41341a45')
    rule(p, 14, y, width - 14, y, '#41341a45')
  }
  p.strokeStyle = '#4b4534'
  for (const d of [6, 14]) {
    p.lineWidth = d === 6 ? 4 : 1.75
    p.strokeRect(d, d, width - 2 * d, height - 2 * d)
  }
  // Compass card and survey scale.
  p.save()
  p.translate(930, 170)
  circle(p, 0, 0, 58, '#fcf1d29e', ink, 2)
  for (let i = 0; i < 32; i++) {
    rule(p, 0, -58, 0, i % 4 === 0 ? -45 : -51, ink, i % 4 === 0 ? 3 : 1.5)
    p.rotate(Math.PI / 16)
  }
  for (let i = 0; i < 4; i++) {
    p.beginPath()
    p.moveTo(-10, 0)
    p.lineTo(0, i === 0 ? -63 : -45)
    p.lineTo(10, 0)
    p.lineTo(0, 12)
    p.closePath()
    p.fillStyle = i === 0 ? vermilion : ink
    p.fill()
    p.rotate(Math.PI / 2)
  }
  circle(p, 0, 0, 7, paper)
  label(p, 'N', 0, -74, 40)
  p.restore()
  const scale = 50000 / metresPerPixel
  p.fillStyle = ink
  p.fillRect(86, 630, scale / 2, 13)
  p.lineWidth = 3
  p.strokeRect(86, 630, scale, 13)
  for (const [x, km] of [
    [86, '0'],
    [86 + scale, '50 km'],
  ])
    label(p, km, x, 686, 30)
  return page
}

// Wind points downwind on the same compass as the ground track. Draw
// the moving arrow after the atlas so gusts never rebuild the map.
function windArrow(p, wind) {
  const { east, north } = geographic(wind)
  const speed = Math.hypot(east, north)
  if (speed < 0.05) return
  p.save()
  p.translate(158, 167)
  label(p, 'Wind', 0, -70, 35, blue)
  circle(p, 0, 0, 56, '#fcf1d2c9', blue, 2)
  p.rotate(Math.atan2(-north, east))
  rule(p, -44, 0, 37, 0, blue, 7)
  rule(p, 14, -17, 41, 0, blue, 7)
  rule(p, 14, 17, 41, 0, blue, 7)
  for (const x of [-39, -25]) rule(p, x, -16, x + 12, 0, blue, 5)
  p.restore()
}
function routeLine(p, path, colour) {
  for (const leg of path.legs) {
    const { x, y } = chartPosition(leg.start),
      tip = chartPosition(leg.end)
    rule(p, x, y, tip.x, tip.y, paper, 8)
    rule(p, x, y, tip.x, tip.y, colour, 4)
    p.save()
    // Leave the Silver Pass pin clear on a through flight.
    const at = path.legs.length === 1 ? 0.42 : 0.5
    p.translate(x + (tip.x - x) * at, y + (tip.y - y) * at)
    p.rotate(rotation(leg.course))
    // A cached course must have the same arrow corners on its first
    // printing as after any station labels have been painted.
    p.lineJoin = 'round'
    p.beginPath()
    p.moveTo(15, 0)
    p.lineTo(-9, -12)
    p.lineTo(-9, 12)
    p.closePath()
    p.lineWidth = 3
    p.strokeStyle = paper
    p.stroke()
    p.fillStyle = colour
    p.fill()
    p.restore()
  }
}
function station(p, mark, dx, dy, size, colour = ink) {
  const { x, y } = chartPosition(mark)
  const h = size * 0.31
  rule(p, x, y, x + dx, y + dy - h, ink, 3)
  circle(p, x, y, size * 0.24, paper, colour, 4)
  label(p, mark.name, x + dx, y + dy, size, colour)
}

// Check for a shared stretch, including a partial retrace after a drop.
// A pair of parallel but disjoint legs should stay on their centre lines.
function sharedTrack(leg, { start, distance, s, t }) {
  const ds = leg.start.s - start.s,
    dt = leg.start.t - start.t
  if (Math.abs(s * leg.t - t * leg.s) > 0.02 || Math.abs(ds * t - dt * s) > 4 * metresPerPixel)
    return false
  const a = ds * s + dt * t
  const b = a + leg.distance * (leg.s * s + leg.t * t)
  return Math.min(a, b) < distance - metresPerPixel && Math.max(a, b) > metresPerPixel
}

// Print the surveyed airways, leaving a second track beside the solid
// course so a return doesn't disappear underneath it.
function onward(p, path, route, next) {
  p.save()
  p.setLineDash([16, 10])
  for (const future of journeys(route).slice(next)) {
    for (const leg of future.legs) {
      // Anchor dashes to the paper rather than the point of departure.
      // Two later visits following the same valley should read as one line.
      const direction = (leg.s || leg.t) < 0 ? -1 : 1
      const { x, y } = chartPosition(direction > 0 ? leg.start : leg.end)
      const tip = chartPosition(direction > 0 ? leg.end : leg.start)
      p.lineDashOffset = direction * (x * leg.s + y * leg.t)
      const shared = path.legs.some((active) => sharedTrack(leg, active))
      const dx = shared ? -leg.t * 11 * direction : 0
      const dy = shared ? leg.s * 11 * direction : 0
      rule(p, x + dx, y + dy, tip.x + dx, tip.y + dy, paper, 8)
      rule(p, x + dx, y + dy, tip.x + dx, tip.y + dy, blue, 5)
    }
  }
  p.restore()
}

// Keep badges off the track and next to the name. A return to a mast
// gets a second number on the same label, never a second pin.
function stopLabel(p, name, x, y, { visits, colour }, next, size = 44) {
  p.font = 'bold ' + size + 'px Georgia, serif'
  const span = visits.length * 52
  const half = (p.measureText(name).width + span) / 2
  // Keep the entire name and visit numbers inside the printed neatline.
  const centre = clamp(x, half + 47, width - half - 47)
  label(p, name, centre + span / 2, y, size, colour)
  for (const [j, i] of visits.entries()) {
    const px = centre - half + 21 + j * 52
    const py = y - size * 0.34
    const rim = i === next ? vermilion : i < next ? ink : blue
    circle(p, px, py, 23, rim, paper, 4)
    if (i !== next) circle(p, px, py, 17, paper, rim, 1)
    p.font = 'bold 31px Georgia, serif'
    p.fillStyle = i === next ? paper : rim
    p.fillText(String(i + 1), px, py + 10)
  }
}

function print(p, path, site, returning, compact, route, next) {
  const colour = returning && !route ? blue : vermilion
  const northbound = path.points.includes(bergtor)
  const calls = new Map()
  const fields = new Map()
  if (route) {
    for (const [i, stop] of route.stops.entries()) {
      if (i < next - 1) continue
      const name = nameOf(stop)
      if (!calls.has(name)) calls.set(name, { visits: [], colour: ink })
      const call = calls.get(name)
      call.visits.push(i)
      if (i === next) call.colour = vermilion
      if (i > next && call.colour === ink) call.colour = blue
      if (stop.site) fields.set(name, stop.site)
    }
  } else if (site) fields.set(site.name, site)
  if (!compact) {
    for (const [i, lake] of highlands.entries()) {
      const { x, y } = chartPosition(lake)
      label(p, lake.name, x + [-46, 36, 185][i], y + [57, 34, -17][i], 34, i === 1 ? ink : blue)
    }
    if (!fields.size && !northbound && !route) {
      // Set water names beside the basins, without a station dot over them.
      const twins = chartPosition({ s: 74000, t: 0 })
      const verde = chartPosition({ s: 223000, t: 0 })
      label(p, 'Twin Lakes', twins.x, twins.y - 31, 27, blue)
      label(p, 'Lago Verde', verde.x, verde.y - 31, 27, blue)
    }
  }
  if (route && next + 1 < route.stops.length) onward(p, path, route, next)
  routeLine(p, path, colour)
  if (northbound) {
    // A small open ring marks the change of course without obscuring
    // the valley floor. Only the main junctions get names on the paper.
    for (const fix of path.points.slice(1, -1)) {
      if (fix === bergtor || fix === joins.seeburg || fix === joins.valdora) continue
      const { x, y } = chartPosition(fix)
      circle(p, x, y, 6, paper, colour, 3)
    }
    station(p, bergtor, -124, 5, 34, colour)
    if (path.points.includes(joins.seeburg) && (!route || !fields.size))
      station(p, joins.seeburg, 28, 93, 34, colour)
    if (path.points.includes(joins.valdora) && fields.size < 2)
      station(p, joins.valdora, -103, 107, 34, colour)
  }
  if (!fields.size) station(p, { s: 151000, t: 0, name: 'Silver Pass' }, 0, 69, compact ? 34 : 32)
  for (const [mark, dx, dy] of [
    [ports.seeburg, 29, calls.has(ports.falkenau.name) ? -96 : -58],
    [ports.falkenau, 0, -44],
    [ports.valdora, -26, 66],
  ]) {
    const { x, y } = chartPosition(mark)
    const call = calls.get(mark.name)
    const active = call || path.points.includes(mark)
    const ring = call?.colour ?? (active ? colour : ink)
    circle(p, x, y, active ? 11 : 9, paper, ring, 3.5)
    circle(p, x, y, active ? 5 : 3.5, ring, ring, 1)
    if (call) stopLabel(p, mark.name, x + dx, y + dy, call, next)
    else label(p, mark.name, x + dx, y + dy, active || compact ? 46 : 37, ring)
  }
  // The field names sit together below the valley, west to east. Their
  // crosshairs stay at the surveyed coordinates even on a crowded sheet.
  const sites = [...fields.values()].sort((a, b) => a.s - b.s)
  for (const [i, field] of sites.entries()) {
    const { name } = field
    const { x, y } = chartPosition(field)
    const call = calls.get(name)
    const ring = call?.colour ?? vermilion
    const centre = sites.length > 1 ? 30 + ((i + 0.5) * 750) / sites.length : x
    rule(p, x, y, centre, y + 80, ring, 4)
    circle(p, x, y, 20, paper, ring, 5)
    rule(p, x - 11, y, x + 11, y, ring, 6)
    rule(p, x, y - 11, x, y + 11, ring, 6)
    if (call) stopLabel(p, name, centre, y + 96, call, next, sites.length > 2 ? 32 : 44)
    else label(p, name, x, y + 96, 40, ring)
  }
}

// Route ink is cached separately from the overlay. Sampling nearly a
// million shaded posts belongs to initial chart preparation only.
export function regionalChart(relief, pixels) {
  const page = atlas(relief, pixels)
  const inked = document.createElement('canvas')
  inked.width = width
  inked.height = height
  let last
  return (canvas, path, options = {}) => {
    const { ship, ground, wind, site, route, next = 1, returning = false, compact = false } = options
    const calls = route ? route.stops.map(nameOf).join(',') + '@' + next : ''
    const key = [...path.points.map((m) => m.name), site?.name, returning, compact, calls].join('/')
    if (last !== key) {
      const p = inked.getContext('2d')
      p.drawImage(page, 0, 0)
      print(p, path, site, returning, compact, route, next)
      last = key
    }
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    const p = canvas.getContext('2d')
    p.drawImage(inked, 0, 0)
    if (wind) windArrow(p, wind)
    if (!ship) return
    const { x, y, angle } = chartPosition(ship)
    p.save()
    p.translate(x, y)
    if (ground?.track != null) {
      const g = geographic(ground)
      const dx = (g.east * 900) / metresPerPixel,
        dy = (-g.north * 900) / metresPerPixel
      rule(p, 0, 0, dx, dy, paper, 12)
      rule(p, 0, 0, dx, dy, '#006757', 6)
      circle(p, dx, dy, 7, '#006757', paper)
    }
    p.rotate(angle)
    p.fillStyle = '#132e3d'
    p.strokeStyle = '#fff6dc'
    p.lineWidth = 5
    p.beginPath()
    p.moveTo(36, 0)
    p.lineTo(-23, -19)
    p.lineTo(-14, 0)
    p.lineTo(-23, 19)
    p.closePath()
    p.fill()
    p.stroke()
    p.restore()
  }
}
