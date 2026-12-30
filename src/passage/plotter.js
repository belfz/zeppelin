import * as T from 'three'
import { chartPosition, width } from './chart.js'
import { yardKit } from './port-art.js'
import { route, clamp, wrap } from './route.js'
import { masts } from './mooring.js'

// The chart on the starboard shelf is 1.15 × .538 m. Its UVs use the
// lower half of the same Blender atlas as the compass and telegraphs.
const sheetHeight = 629
const top = 70
const altitudeMark = (h) => 572 - h * 0.035
const toX = (pixel) => 1.15 * (pixel / width - 0.5)
const toZ = (pixel) => 0.538 * (pixel / sheetHeight - 0.5)

function print(chart, relief, site, arrival) {
  const page = document.createElement('canvas'),
    map = document.createElement('canvas')
  page.width = width
  page.height = sheetHeight
  const p = page.getContext('2d')
  chart(map, null, null, site, arrival)
  const ink = '#253941'
  const rust = '#903a23'
  const ground = p.createLinearGradient(0, 0, width, sheetHeight)
  ground.addColorStop(0, '#c7af84')
  ground.addColorStop(0.42, '#f3e5c4')
  ground.addColorStop(1, '#d7c49c')
  p.fillStyle = ground
  p.fillRect(0, 0, width, sheetHeight)
  p.drawImage(map, 0, top)
  p.fillStyle = ink
  p.font = 'bold 25px Georgia, serif'
  p.fillText('ALPINE EXPRESS', 41, 53)
  p.textAlign = 'center'
  p.font = 'bold 21px monospace'
  p.fillText(
    'SEEBURG   ' + route.course + '°  →    /    ←  ' + wrap(route.course + 180) + '°   VALDORA',
    width / 2,
    53,
  )
  p.textAlign = 'right'
  p.fillText('LZ 131   /   VI', width - 41, 53)

  // Longitudinal section down the chart's nominal course. At a large
  // cross-track offset the terrain directly underneath can be different.
  const x = (s) => chartPosition({ s, t: 0, heading: route.course }).x
  const start = x(0),
    end = x(route.length)
  p.font = 'bold 19px monospace'
  p.fillStyle = ink
  p.strokeStyle = '#716542'
  for (let h = 0; h <= 4000; h += 1000) {
    const y = altitudeMark(h)
    p.fillText(h + ' m', start - 12, y + 6)
    p.fillRect(start, y, end - start, 1)
  }
  p.beginPath()
  p.moveTo(start, altitudeMark(0))
  for (let i = 0; i <= 1200; i++) {
    const s = (i * route.length) / 1200
    p.lineTo(x(s), altitudeMark(relief.elevation(s, 0)))
  }
  p.lineTo(end, altitudeMark(0))
  p.fillStyle = '#537069'
  p.strokeStyle = '#253e3c'
  p.lineWidth = 2
  p.fill()
  p.stroke()
  p.textAlign = 'center'
  p.font = 'bold 17px monospace'
  for (let km = 0; km <= 300; km += 25) {
    const u = x(1000 * km)
    p.fillStyle = '#6745276e'
    p.fillRect(u, altitudeMark(4000), 1, 140)
    p.fillStyle = ink
    p.fillText(km + ' km', u, 595)
  }
  p.fillStyle = rust
  p.fillRect(start, altitudeMark(2050), end - start, 2)
  p.fillText('2050', end + 49, altitudeMark(2050) + 6)
  for (const field of Object.values(masts)) {
    const u = x(field.s)
    p.fillRect(u - 2, altitudeMark(field.altitude), 4, 0.035 * field.altitude)
  }
  const mapTexture = new T.CanvasTexture(page)
  mapTexture.colorSpace = T.SRGBColorSpace
  mapTexture.anisotropy = 8
  mapTexture.flipY = false
  mapTexture.repeat.set(1, 2)
  mapTexture.offset.y = -1
  return mapTexture
}

export function plotter(ship, nav, relief, chart) {
  const sheet = ship.getObjectByName('Helm_navigation_chart')
  const base = sheet.material
  const material = base.clone()
  material.defines = { ...base.defines }
  material.onBeforeCompile = base.onBeforeCompile
  material.customProgramCacheKey = base.customProgramCacheKey
  material.map = material.emissiveMap = print(chart, relief)
  const frame = new T.Group(),
    slide = new T.Group()
  frame.name = 'Helm_route_plotter'
  frame.userData.movingInstrument = true
  frame.visible = false
  frame.position.copy(sheet.position)
  frame.add(slide)
  const brass = 0xe0b363,
    dark = 0x293d43,
    red = 0x982e1c
  const fixed = yardKit(frame),
    carriage = yardKit(slide)
  for (const sign of [-1, 1]) {
    const z = sign * 0.257
    fixed.rod([-0.553, 0.007, z], [0.553, 0.007, z], 0.005, brass)
    for (const x of [-0.551, 0.551]) {
      fixed.box(x, 0.007, z, 0.029, 0.015, 0.022, dark)
      fixed.rod([x, 0.015, z], [x, 0.017, z], 0.004, brass)
    }
    carriage.rod([-0.016, 0.008, z], [0.016, 0.008, z], 0.01, dark)
    carriage.rod([-0.009, 0.008, z], [0.009, 0.008, z], 0.011, brass)
    carriage.rod([sign * 0.007, 0.013, -0.254], [sign * 0.007, 0.013, 0.254], 0.00145, brass)
  }
  fixed.finish()
  carriage.finish()
  const bronze = new T.MeshStandardMaterial({ color: brass, metalness: 0.63, roughness: 0.36 })
  const enamel = new T.MeshStandardMaterial({ color: red, roughness: 0.29 })
  const cursor = new T.Group()
  cursor.name = 'Plotting_cursor'
  const rim = new T.Mesh(new T.TorusGeometry(0.025, 0.0035, 8, 32), bronze)
  rim.rotation.x = Math.PI / 2
  const pointer = new T.Mesh(new T.ConeGeometry(0.012, 0.036, 10), enamel)
  pointer.rotation.z = -Math.PI / 2
  pointer.position.x = 0.024
  const spindle = new T.Mesh(new T.CylinderGeometry(0.007, 0.009, 0.014, 14), bronze)
  cursor.add(rim, pointer, spindle)
  const index = new T.Mesh(new T.BoxGeometry(0.035, 0.008, 0.006), enamel)
  slide.add(cursor, index)
  frame.traverse((n) => (n.layers.mask = sheet.layers.mask))
  ship.add(frame)

  function active(enabled) {
    frame.visible = enabled
    sheet.material = enabled ? material : base
  }
  let lastSite, lastArrival
  function update(a, site, arrival) {
    if (lastSite !== site || lastArrival !== arrival) {
      lastSite = site
      lastArrival = arrival
      material.map.dispose()
      material.map = material.emissiveMap = print(chart, relief, site, arrival)
    }
    material.emissiveIntensity = base.emissiveIntensity
    const point = chartPosition(a)
    slide.position.x = toX(point.x)
    cursor.position.set(0, 0.019, toZ(top + point.y))
    cursor.rotation.y = -point.angle
    index.position.set(0, 0.018, toZ(altitudeMark(clamp(a.altitude, 0, 4000))))
  }
  // Match the flat map with a little allowance for touch and walking bob.
  function aimed(w) {
    if (!w.active || !w.onBridge || w.climb || w.pitch >= -0.18 || w.y >= 0.88) return false
    const distance = (nav.bridge.floor + 1.66 - sheet.position.y) / -Math.tan(w.pitch)
    const x = w.x - 125 + Math.sin(w.yaw) * distance
    const z = -w.y - Math.cos(w.yaw) * distance
    return (
      distance <= 1.82 && Math.abs(x - sheet.position.x) < 0.68 && Math.abs(z - sheet.position.z) < 0.43
    )
  }
  return { active, update, aimed }
}
