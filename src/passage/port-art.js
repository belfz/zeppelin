import * as T from 'three'
import { masts, berthHeight, yardPosition } from './mooring.js'
import { lanterns } from './apron-pools.js'
import { apron } from './apron.js'
import { boardingRamp, edgeLamp, fieldBoundary } from './apron-art.js'
import { yardShade } from './yard-shade.js'
import { pavement } from './pavement.js'
import { apronVerge, meadowMargin } from './verge.js'
import { hangarDoors } from './facades.js'
import { masonry } from './masonry.js'
import { stationGlass } from './station-glass.js'
import { customs, goodsTrain, warehouse, weathering } from './depot.js'
import { ramp } from './route.js'

// Local x goes aft from the socket. +z points to port of a captured ship.
// Keep the field, its yards and mast in port coordinates even during cutaway.
const iron = 0x344c53,
  truss = 0x52636a,
  ivory = 0xf3e6ca,
  tile = 0x813e33,
  amber = 0xe6a24c
const up = new T.Vector3(0, 1, 0)
const vault = new T.CircleGeometry(1, 44, 0, Math.PI)

// A single set of unit shapes for every batch. Keep both cap normals and
// the round silhouette, but fan the flat caps from an existing perimeter
// vertex instead of duplicating a centre vertex for every triangle.
const boxGeo = new T.BoxGeometry()
const ball = new T.SphereGeometry(1, 10, 7)
function pillar(n) {
  const shape = new T.CylinderGeometry(1, 1, 1, n)
  const indices = Array.from(shape.index.array.subarray(0, n * 6))
  for (let side = 0; side < 2; side++) {
    const rim = (n + 1) * 2 + n + side * (n * 2 + 1)
    for (let i = 1; i < n - 1; i++) indices.push(rim, rim + i + side, rim + i + 1 - side)
  }
  shape.clearGroups()
  shape.setIndex(indices)
  return shape
}
const rodGeo = pillar(10)
const tubeGeo = new T.CylinderGeometry(1, 1, 1, 10, 1, true)

export function yardKit(
  parent,
  yard,
  metal = new T.MeshStandardMaterial({ roughness: 0.72, metalness: 0.16 }),
) {
  if (yard) weathering(metal, yard)
  const bulbs = new T.MeshBasicMaterial()
  // Lay out each instance directly into packed arrays. A station can
  // have thousands of identical sashes. Keep just a few scratch objects
  // alive while assembling them and share each finish in the palette.
  const batches = new Map(),
    palette = new Map()
  const where = new T.Vector3(),
    span = new T.Vector3(),
    axis = new T.Vector3()
  const facing = new T.Quaternion(),
    transform = new T.Matrix4()
  function place(geo, x, y, z, w, h, d, paint, q, material = metal) {
    if (!batches.has(geo)) batches.set(geo, { geo, material, transforms: [], colours: [] })
    const { transforms, colours } = batches.get(geo)
    const rotation = typeof q === 'number' ? facing.setFromAxisAngle(up, q) : q || facing.identity()
    transform
      .compose(where.set(x, y, z), rotation, span.set(w, h, d))
      .toArray(transforms, transforms.length)
    if (!palette.has(paint)) palette.set(paint, new T.Color(paint))
    palette.get(paint).toArray(colours, colours.length)
  }
  function box(x, y, z, w, h, d, color, angle) {
    place(boxGeo, x, y, z, w, h, d, color, angle)
  }
  function rod(a, b, r, color, shape = rodGeo) {
    axis.fromArray(b).sub(where.fromArray(a))
    const length = axis.length()
    where.addScaledVector(axis, 0.5)
    facing.setFromUnitVectors(up, axis.normalize())
    place(shape, where.x, where.y, where.z, r, length, r, color, facing)
  }
  function lamp(x, y, z, r, color) {
    place(ball, x, y, z, r, r, r, color, null, bulbs)
  }
  function finish() {
    for (const { geo, material, transforms, colours } of batches.values()) {
      const mesh = new T.InstancedMesh(geo, material, transforms.length / 16)
      mesh.instanceMatrix.array.set(transforms)
      mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(colours), 3)
      mesh.computeBoundingSphere()
      parent.add(mesh)
    }
    batches.clear()
    palette.clear()
  }
  // Only for stays let into adjoining beams or sockets at both ends.
  const tube = (a, b, r, color) => rod(a, b, r, color, tubeGeo)
  return { box, rod, tube, lamp, place, finish }
}

function rampTower(frame, paint, uniforms) {
  const { box, rod, tube, lamp, finish } = yardKit(frame, uniforms)
  const height = berthHeight
  const side = (i, y) => {
    const r = 4.2 - y * 0.12
    return [-8 + (i % 4 < 2 ? 1 : -1) * r, y, (i % 4 === 0 || i % 4 === 3 ? 1 : -1) * r]
  }
  for (let i = 0; i < 4; i++) {
    rod(side(i, -0.3), side(i, 23), 0.24, truss)
    const [x, , z] = side(i, 0)
    box(x, 0.24, z, 1.9, 1, 1.9, 0x776b59)
    for (let j = 0; j < 7; j++) {
      const lo = j * 3.2,
        hi = lo + 3.2
      const color = j % 2 ? ivory : paint
      tube(side(i, lo), side(i + 1, lo), 0.15, color)
      tube(side(i, lo), side(i + 1, hi), 0.103, color)
      tube(side(i + 1, lo), side(i, hi), 0.103, color)
    }
    const p = (j, y) => [
      -8 + 4.4 * Math.cos((j * Math.PI) / 2 + Math.PI / 4),
      y,
      4.4 * Math.sin((j * Math.PI) / 2 + Math.PI / 4),
    ]
    for (let j = 0; j < 4; j++) {
      const a = p(i, 22.58),
        b = p(i + 1, 22.58)
      const x = a[0] + ((b[0] - a[0]) * j) / 4,
        z = a[2] + ((b[2] - a[2]) * j) / 4
      rod([x, 22.6, z], [x, 23.72, z], 0.05, iron)
    }
    for (const y of [23.19, 23.72]) rod(p(i, y), p(i + 1, y), 0.05, paint)
    lamp(...p(i, 23.81), 0.14, 0xffd69a)
  }
  // Passenger lift cage and a caged access ladder.
  box(-8, 10.96, 0, 1.65, 22.4, 1.65, 0x26373e)
  for (const z of [-1, 1]) {
    for (const x of [-9, -7]) rod([x, 0, z], [x, 22, z], 0.06, ivory)
    rod([-9.7, 0, 0.45 * z], [-9.7, 22.5, 0.45 * z], 0.065, iron)
  }
  for (let i = 0; i < 53; i++)
    rod([-9.7, 0.3 + i * 0.42, -0.45], [-9.7, 0.3 + i * 0.42, 0.45], 0.04, truss)
  box(-8, 22.4, 0, 6.65, 0.42, 6.65, iron)
  box(-8, 22.7, 0, 6.5, 0.18, 6.5, paint)
  rod([-8, 22.8, 0], [-8, 24.6, 0], 1.24, iron)
  rod([-8, 23.1, 0], [-8, 23.4, 0], 1.44, amber)
  rod([-9, height, 0], [-0.4, height, 0], 0.48, iron)
  for (let i = 0; i < 6; i++)
    rod([-6.6 + i, height, 0], [-6 + i, height, 0], 0.52, i % 2 ? ivory : paint)
  rod([-1.25, height, 0], [-0.21, height, 0], 0.72, truss)
  rod([-0.25, height, 0], [0, height, 0], 0.58, amber)
  for (const z of [-1, 1]) {
    rod([-7, 23.15, z * 0.8], [-1.8, height, z * 0.21], 0.12, iron)
    rod([-7, 27, z * 0.46], [-1.7, height + 0.21, z * 0.28], 0.036, iron)
  }
  rod([-7, 24.6, 0], [-7, 27.7, 0], 0.16, paint)
  rod([-7, 27.04, 0], [-7, 27.52, 0], 0.61, iron)
  lamp(-7, 27.75, 0, 0.41, 0xff4b28)
  // Two chequered boards below the socket line up with the control car.
  for (const z of [-5, 5]) {
    rod([-5, 1.2, z], [-5, 10, z], 0.17, ivory)
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++)
        box(-4.75, 5.9 + i, z - 0.5 + j, 0.14, 1, 1, (i + j) % 2 ? ivory : paint)
    lamp(-5, 10, z, 0.26, 0xffc475)
  }
  finish()
}

function depotSign(root, port, x, y, z) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 128
  const c = canvas.getContext('2d')
  c.fillStyle = port.id === 'valdora' ? '#78362d' : '#16485b'
  c.fillRect(0, 0, 1024, 128)
  c.strokeStyle = c.fillStyle = '#f1deb1'
  c.lineWidth = 4
  c.strokeRect(7, 7, 1010, 114)
  c.textAlign = 'center'
  c.font = 'bold 80px Georgia, serif'
  c.fillText(port.id.toUpperCase().split('').join(' '), 512, 91)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const s = new T.Mesh(
    new T.PlaneGeometry(33, 4.125),
    new T.MeshStandardMaterial({ map, roughness: 0.8 }),
  )
  s.position.set(x, y, z)
  s.rotation.y = Math.PI / 2
  root.add(s)
}

function portScene(site, shared, windows, fleet) {
  // The telescoping head and its spill retreat together on a low overrun.
  const mast = { value: 1 }
  const uniforms = { ...shared, mast }
  const root = new T.Group()
  const frame = new T.Group()
  const kit = yardKit(root, uniforms)
  kit.glass = windows(kit.place)
  const { box, rod, lamp, tube, finish } = kit
  const alpine = site.id === 'valdora'
  const paint = alpine ? tile : site.id === 'falkenau' ? 0x217062 : 0x1d5265
  const side = alpine ? -1 : 1
  const wall = masonry(kit, uniforms, side)
  kit.wall = wall
  const barrows = [],
    lorries = []
  kit.trolley = (x, z, j) => {
    const tint = x * 0.617 - Math.floor(x * 0.617)
    if (j === 1) {
      // A few of the workshops use a second livery. Leave a small
      // variation in how drivers have parked along the loading dock.
      const red = (x === -71 || x === 89) === alpine
      lorries.push([x, -0.502, z, Math.PI + side * (0.015 + 0.086 * tint), red ? 0.961 : 0.04])
    } else barrows.push([x, -0.5, z, j === 2 ? Math.PI : 0, tint])
  }
  root.name = site.id + ' · mast and customs apron'
  root.add(frame)
  rampTower(frame, paint, uniforms)
  // A low raised apron, concrete expansion joints and the concentric
  // capstan rails. The two timber stages rest on this surface.
  const lamps = pavement(root, uniforms)
  const glow = lanterns(root, lamps, uniforms.diffuse)
  fieldBoundary(kit)
  apronVerge(root, apron.surface)
  const margins = meadowMargin(root)
  const rampGroup = new T.Group()
  rampGroup.name = 'Passenger ramp and wheel guards'
  const rampKit = yardKit(rampGroup, uniforms)
  boardingRamp(rampKit)
  rampKit.finish()
  root.add(rampGroup)
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 72; i++) {
      const p = (n) => [
        -8 + Math.cos((n * Math.PI) / 36) * (15 + r * 1.6),
        -0.239,
        Math.sin((n * Math.PI) / 36) * (15 + r * 1.6),
      ]
      rod(p(i), p(i + 1), 0.084, r === 1 ? amber : iron)
    }
  }
  for (const z of [-1, 1]) {
    for (let i = 0; i < 29; i++) {
      const x = apron.lamps.start + i * apron.lamps.interval
      if (x > apron.lamps.end) box(x, -0.29, z * 25, 12, 0.14, 0.53, ivory)
      const offset = z * apron.lamps.offset
      if (x <= apron.lamps.end) edgeLamp(kit, x, offset, i < 6)
      else {
        box(x, -0.2, offset, 1.42, 0.45, 1.42, iron)
        lamp(x, 0.21, offset, 0.44, 0x9bffdf)
      }
      if (i % 2 === 0) {
        rod([x, -0.4, z * 55], [x, 3.8, z * 55], 0.15, ivory)
        rod([x, 1.4, z * 55], [x, 2.4, z * 55], 0.17, paint)
        lamp(x, 3.86, z * 55, 0.31, 0xffdac0)
      }
    }
    if (z === 1)
      for (let i = 0; i < 7; i++) {
        const x = 312 + i * 46
        box(x, -0.468, 0, 4, 0.13, 56, ivory)
        box(x, -0.393, 0, 4.05, 0.03, 7, amber)
      }
    const anchors = apron.anchors
    for (let x = anchors.start; x <= anchors.end; x += anchors.interval) {
      const offset = z * anchors.offset
      function cast(low, high, radius, colour) {
        rod([x, low, offset], [x, high, offset], radius, colour)
      }
      cast(-0.278, -0.218, 0.373, iron)
      cast(-0.218, -0.157, 0.32, truss)
      cast(-0.157, 0.12, 0.265, iron)
      cast(0.048, 0.108, 0.291, truss)
      cast(0.108, 0.239, anchors.radius, amber)
      cast(0.239, 0.265, 0.359, amber)
      cast(0.265, 0.28, 0.29, iron)
      cast(0.28, 0.303, 0.081, truss)
    }
  }
  // The barrel-vault sheds have lattice end frames, corrugated roofs,
  // clerestory glazing and a painted fascia facing the arrival lane.
  const hangarZ = side * 135
  const at = (i, x = 0, r = 34) => [
    x,
    8 + Math.sin((i * Math.PI) / 22) * r,
    hangarZ + Math.cos((i * Math.PI) / 22) * r,
  ]
  for (let i = 0; i < 22; i++) {
    const a = at(i),
      b = at(i + 1)
    const mid = ((i + 0.5) * Math.PI) / 22
    const rot = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -mid)
    wall.zinc(
      -96,
      (a[1] + b[1]) * 0.5,
      (a[2] + b[2]) * 0.5,
      224,
      5.12,
      0.52,
      i % 4 === 1 ? 0x607a80 : 0x7d8c8a,
      rot,
    )
    rod(at(i, 16.2), at(i + 1, 16.2), 0.34, ivory)
    rod(at(i, 16.2, 29), at(i + 1, 16.2, 29), 0.16, paint)
    rod(at(i, 16.2), at(i + 1, 16.2, 29), 0.16, paint)
    for (let j = -13; j <= 0; j++) tube(at(i, 16 * j, 34.34), at(i + 1, 16 * j, 34.34), 0.16, truss)
  }
  // Fill the two half-round gables without saw-tooth panel ends or a
  // sightline through the back of the shed. Both sit inside the rim.
  kit.place(vault, 15.92, 8, hangarZ, 33.997, 33.997, 1, iron, Math.PI / 2)
  kit.place(vault, -207.89, 8, hangarZ, 33.997, 33.997, 1, iron, -Math.PI / 2)
  for (let i = 7; i <= 15; i++) {
    const u = (11 - i) * 1.45
    tube([16.148, 27.56, hangarZ + u], at(i, 16.148, 28.96), 0.105, truss)
  }
  for (let i = -1; i <= 1; i++) {
    const u = hangarZ + i * 7.42
    box(16.019, 31.12, u, 0.12, 3.54, 5.6, truss)
    for (let j = 0; j < 7; j++) box(16.16, 29.56 + j * 0.493, u, 0.28, 0.186, 5.49, paint)
  }
  box(-96, 3.7, hangarZ, 224, 9, 68, paint)
  for (const dz of [-34, 34]) {
    for (let x = -206; x <= 16; x += 7) box(x, 7.6, hangarZ + dz, 0.26, 2.35, 0.8, ivory)
  }
  hangarDoors(kit, hangarZ, paint, site.id === 'falkenau')
  depotSign(root, site, 16.54, 24, hangarZ)
  for (const z of [-1, 1])
    for (let i = 0; i < (z === side ? 3 : 6); i++) {
      const sx = z === side ? -122 + i * 51 : 42 + i * 47,
        sz = z === side ? -116 * side : -side * 89
      const h = 7 + (i % 3) * 1.8
      wall.render(
        sx,
        h * 0.5 - 0.4,
        sz,
        40,
        h + 1,
        17,
        alpine ? 0xe1bb89 : site.id === 'falkenau' ? 0xe5d9bb : 0xc2bdb0,
      )
      for (const sign of [-1, 1]) {
        const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), sign * 0.31)
        const cover = alpine ? wall.tile : wall.zinc
        cover(sx, h + 1.6, sz + 4.55 * sign, 41, 0.52, 9.73, alpine ? tile : truss, q)
      }
      warehouse(kit, sx, h, sz, side, alpine)
      box(sx + 13, h * 0.77, sz + 3, 1.3, h, 1.3, iron)
    }
  // Low freight yard, water tank, siding and signal lamps.
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + 0.78
    const p = [-86 + 5 * Math.sin(a), -0.5, -68 * side + 5 * Math.cos(a)]
    rod(p, [p[0], 21, p[2]], 0.49, truss)
  }
  rod([-86, 18, -68 * side], [-86, 26, -68 * side], 7, paint)
  for (let i = 0; i <= 6; i++)
    rod([-86, 18 + i * 1.3, -68 * side], [-86, 18.19 + i * 1.3, -68 * side], 7.2, ivory)
  lamp(-86, 26.8, -68 * side, 0.43, 0xff5523)
  const animate = customs(root, kit, side, paint, site.id)
  goodsTrain(kit, side, root, fleet, barrows, lorries)
  wall.finish()
  finish()
  function boarding(open) {
    rampGroup.visible = open
    lamps.value = open ? 1 : 0
  }
  return { root, side, frame, rampGroup, animate, boarding, margins, mast, glow }
}

export function portArt(parent, uniforms, renderer, fleet) {
  const windows = stationGlass(uniforms)
  const fields = Object.values(masts).map((m) => {
    const field = portScene(m, uniforms, windows, fleet)
    parent.add(field.root)
    field.root.rotation.y = Math.atan2(-m.axis.t, m.axis.s)
    return { m, ...field }
  })
  const shadow = yardShade(renderer, uniforms, fields)
  return (here, utc, seconds, openPort, ship, light) => {
    let nearest
    for (const field of fields) {
      const { m, root, frame } = field
      const range = Math.hypot(here.s - m.s, here.t - m.t)
      root.visible = range < 18000
      if (!root.visible) continue
      field.boarding(openPort === m.id)
      field.margins.visible = range < 3200
      field.glow.visible = range < 990 && light.diffuse < .56
      if (range < 8000) nearest = field
      field.animate(utc, seconds)
      root.position.set(here.s - m.s, m.ground - here.altitude, here.t - m.t)
      // Collapse the telescoping head into the pit on a low overrun. It
      // must never sweep through the occupied ship during an unsafe pass.
      const { x, z } = yardPosition(m, ship)
      const along = -x
      const proximity = (1 - ramp(100, 125, along)) * ramp(-185, -132, along)
      frame.position.y =
        -30 *
        proximity *
        (1 - ramp(26, 64, ship.altitude - m.ground)) *
        (1 - ramp(29, 48, Math.abs(z)))
      field.mast.value = ramp(-10, -1, frame.position.y)
    }
    shadow(nearest, light)
    return nearest
  }
}
