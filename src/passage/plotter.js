import * as T from 'three'
import { chartPosition, width, height } from './chart.js'
import { yardKit } from './port-art.js'
import { chartService } from './itinerary.js'
import { voyagePath } from './airway.js'
import { printProfile, profileCursor } from './profile.js'
import { masts } from './mooring.js'

// The chart on the starboard shelf is 1.15 × .538 m. Its UVs use the
// lower half of the same Blender atlas as the compass and telegraphs.
const sheetHeight = 629,
  sheetWidth = 1344
const scale = 658 / width
const toX = (pixel) => 1.15 * (pixel / sheetWidth - 0.5)
const toZ = (pixel) => 0.538 * (pixel / sheetHeight - 0.5)
export function shelfPosition(a) {
  const pos = chartPosition(a)
  return {
    x: toX(24 + pos.x * scale),
    z: toZ((sheetHeight - height * scale) / 2 + pos.y * scale),
    angle: pos.angle,
  }
}

function print(chart, relief, path, site, returning, service) {
  const page = document.createElement('canvas'),
    map = document.createElement('canvas')
  page.width = sheetWidth
  page.height = sheetHeight
  const p = page.getContext('2d')
  chart(map, path, { site, returning, compact: true, ...service })
  const ink = '#293c42'
  const rust = '#903a23'
  p.fillStyle = '#e2d0aa'
  p.fillRect(0, 0, sheetWidth, sheetHeight)
  p.drawImage(map, 24, (sheetHeight - height * scale) / 2, width * scale, height * scale)
  p.translate(702, 0)
  p.textAlign = 'center'
  p.fillStyle = ink
  p.font = 'bold 35px Georgia, serif'
  p.fillText(path.points[0].name + '  →  ' + path.points.at(-1).name, 306, 81)
  // Two extra valley bends must fit above the red approach note.
  const extended = path.legs.length > 3
  p.font = extended ? 'bold 21px monospace' : 'bold 23px monospace'
  for (const [i, leg] of path.legs.entries()) {
    const row = extended ? 115 + i * 25 : 131 + i * 34
    p.textAlign = 'left'
    p.fillText(leg.start.name + ' – ' + leg.end.name, 20, row)
    p.textAlign = 'right'
    p.fillText(
      Math.round(leg.distance / 1000) +
        ' km    ' +
        String(Math.round(leg.course)).padStart(3, '0') +
        '°',
      589,
      row,
    )
  }
  p.fillStyle = rust
  p.font = 'bold 23px monospace'
  p.textAlign = 'center'
  const dest = path.points.at(-1)
  const note =
    dest.id === 'falkenau'
      ? '000°  /  HOCHGRAT  1,940 m  ·  68 km/h'
      : dest.id
        ? 'MAST   ' +
          String(masts[dest.id].heading).padStart(3, '0') +
          '°    ·    ' +
          Math.round(masts[dest.id].altitude) +
          ' m ASL'
        : dest.water != null
          ? 'SCOUT BAY · ' + dest.radius + ' m · ' + (dest.low - dest.water) + '–' + (dest.high - dest.water) + ' m ABOVE WATER'
          : 'S04   ·   ' + dest.radius + ' m   ·   ' + dest.low + '–' + dest.high + ' m ASL'
  p.fillText(note, 306, 253)
  p.translate(0, 285)
  printProfile(p, path, relief)
  const mapTexture = new T.CanvasTexture(page)
  mapTexture.colorSpace = T.SRGBColorSpace
  mapTexture.anisotropy = 8
  mapTexture.flipY = false
  mapTexture.repeat.set(1, 2)
  mapTexture.offset.y = -1
  return mapTexture
}

export function plotter(ship, nav, relief, chart, prepareInstrument) {
  const sheet = ship.getObjectByName('Helm_navigation_chart')
  const base = sheet.material
  const material = base.clone()
  material.defines = { ...base.defines }
  material.onBeforeCompile = base.onBeforeCompile
  material.customProgramCacheKey = base.customProgramCacheKey
  // The chosen voyage supplies the first sheet. Until then the copy
  // still references the ship's own atlas, which must never be disposed.
  let path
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
  slide.add(cursor)
  frame.add(index)
  prepareInstrument(frame)
  ship.add(frame)

  function active(enabled) {
    frame.visible = enabled
    sheet.material = enabled ? material : base
  }
  let lastSite, lastFrom, lastTo, lastReturn, lastRoute, lastAt
  function update(run) {
    const { from, to, ship: a } = run,
      site = run.job?.site,
      returning = run.delivery?.direct
    if (
      !path || lastRoute !== run.job?.route || lastAt !== run.job?.at ||
      lastSite !== site || from !== lastFrom || to !== lastTo || returning !== lastReturn
    ) {
      lastAt = run.job?.at
      lastRoute = run.job?.route
      lastSite = site
      lastFrom = from
      lastTo = to
      lastReturn = returning
      if (path) material.map.dispose()
      path = voyagePath(run)
      material.map = material.emissiveMap = print(chart, relief, path, site, returning, chartService(run))
    }
    material.emissiveIntensity = base.emissiveIntensity
    const point = shelfPosition(a)
    slide.position.x = point.x
    cursor.position.set(0, 0.019, point.z)
    cursor.rotation.y = -point.angle
    const bar = profileCursor(path, a)
    index.position.set(toX(702 + bar.x), 0.018, toZ(285 + bar.y))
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
