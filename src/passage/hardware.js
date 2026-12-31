import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Small shop-built parts. Keep the rounded edges and the different surface
// responses but submit one welded batch per finish. Local +Y is up, +Z
// faces the operator. Keep one set of local units throughout each assembly.
export const brass = 0xc18a46,
  steel = 0x78949b,
  ebony = 0x1d2121,
  enamel = 0x215256,
  ivory = 0xede3bf,
  red = 0x962d1a

// Pairs of [height along the spindle, radius] in the part’s local units.
export function turning(profile, sides = 40, repeat = 0) {
  const shape = profile.map(([h, r]) => new T.Vector2(r, h))
  const g = new T.LatheGeometry(shape, sides)
  // Follow the grain around the rim, preserving the scale of the parent
  // material even on a narrow lip. Same unwrap as Workshop.turn in Blender.
  if (repeat) {
    const around = (2 * Math.PI * Math.max(...shape.map((p) => p.x))) / repeat
    let along = 0
    for (let j = 0; j < shape.length; j++) {
      if (j) along += shape[j].distanceTo(shape[j - 1]) / repeat
      for (let i = 0; i <= sides; i++)
        g.attributes.uv.setXY(i * shape.length + j, along, (i * around) / sides)
    }
  }
  return g
}

export function bench(name, materials = {}) {
  const finishes = {
    paint: { roughness: 0.45, metalness: 0.24 },
    alloy: { roughness: 0.3, metalness: 0.72 },
    grip: { roughness: 0.76, metalness: 0.03 },
  }
  const batches = new Map()
  function paint(g, p, c, kind, q) {
    if (q) g.applyQuaternion(q)
    g.translate(...p)
    if (g.index) g = g.toNonIndexed()
    const colors = new Float32Array(g.attributes.position.count * 3)
    const rgb = new T.Color(c)
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    if (!batches.has(kind)) batches.set(kind, [])
    batches.get(kind).push(g)
  }
  function box(p, size, c, kind = 'paint', bevel = 0, tilt = null) {
    const g = bevel ? new RoundedBoxGeometry(...size, 1, bevel) : new T.BoxGeometry(...size)
    const q = tilt && new T.Quaternion().setFromEuler(new T.Euler(...tilt))
    paint(g, p, c, kind, q)
  }
  function rod(a, b, r, c, kind = 'alloy', segments = 12) {
    const p = new T.Vector3(...a),
      d = new T.Vector3(...b).sub(p)
    const g = new T.CylinderGeometry(r, r, d.length(), segments)
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize())
    paint(g, p.addScaledVector(d, 0.5).toArray(), c, kind, q)
  }
  function disc(x, y, z, r, depth, c, kind = 'alloy', segments = 20) {
    rod([x, y, z - depth / 2], [x, y, z + depth / 2], r, c, kind, segments)
  }
  function cap(p, r, c, kind = 'paint') {
    paint(new T.SphereGeometry(r, 16, 10), p, c, kind)
  }
  function ring(p, r, t, c, kind = 'alloy') {
    paint(new T.TorusGeometry(r, t, 8, 36), p, c, kind)
  }
  function finish() {
    const root = new T.Group()
    root.name = name
    for (const [kind, batch] of batches) {
      const geo = mergeGeometries(batch)
      const material =
        materials[kind] ?? new T.MeshStandardMaterial({ vertexColors: true, ...finishes[kind] })
      const mesh = new T.Mesh(geo, material)
      mesh.name = name + '_' + kind
      root.add(mesh)
      for (const source of batch) source.dispose()
    }
    return root
  }
  return { box, rod, disc, cap, ring, paint, finish }
}
