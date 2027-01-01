import * as T from 'three'

// These are the six-board Blender cases in scripts/freight.py, before
// applying the express skid scale. The optics stack opens at the top box.
export function aperture(item, face) {
  const high = item.kind === 'optics'
  const unit = (high ? 0.91 : 1.32) / 6
  const centre = 0.17 + (high ? 9 : 3) * unit
  const end = face % 2
  return {
    angle: (face * Math.PI) / 2,
    end,
    unit,
    centre,
    sill: centre - 2 * unit,
    top: centre + 2 * unit,
    width: end ? 0.46 : 0.58,
    front: end ? 1.185 : 0.79,
  }
}

// Subtract a rectangular opening from the original mesh once. Keep the
// outside of each half-space as we go, clipping only the remaining polygon.
// Interpolate the Blender atlas UVs and normals at each new cut edge.
export function cutPanel(original, { angle, width, sill, top, front }) {
  const { position, normal, uv, color } = original.attributes
  const indices = original.index
  const x = Math.round(Math.cos(angle)),
    z = Math.round(Math.sin(angle))
  const faces = [
    (p) => p[0] * z + p[2] * x - front + 0.45,
    (p) => p[1] - sill,
    (p) => top - p[1],
    (p) => width - (p[0] * x - p[2] * z),
    (p) => width + (p[0] * x - p[2] * z),
  ]
  const vertices = Array.from({ length: position.count }, (_, i) => [
    position.getX(i),
    position.getY(i),
    position.getZ(i),
    normal.getX(i),
    normal.getY(i),
    normal.getZ(i),
    uv.getX(i),
    uv.getY(i),
    ...(color ? [color.getX(i), color.getY(i), color.getZ(i)] : []),
  ])
  const positions = [],
    normals = [],
    uvs = [],
    colors = []
  function append(p) {
    positions.push(p[0], p[1], p[2])
    normals.push(p[3], p[4], p[5])
    uvs.push(p[6], p[7])
    if (color) colors.push(p[8], p[9], p[10])
  }
  function keep(poly) {
    for (let i = 2; i < poly.length; i++) {
      append(poly[0])
      append(poly[i - 1])
      append(poly[i])
    }
  }
  const point = (i) => vertices[indices ? indices.getX(i) : i]
  for (let i = 0; i < (indices?.count ?? vertices.length); i += 3) {
    let poly = [point(i), point(i + 1), point(i + 2)]
    for (const distance of faces) {
      if (poly.length < 3) break
      const inside = [],
        outside = []
      let last = poly.at(-1),
        a = distance(last)
      for (const p of poly) {
        const b = distance(p)
        if (a < 0 !== b < 0) {
          const t = a / (a - b)
          const crossing = p.map((v, k) => last[k] + t * (v - last[k]))
          inside.push(crossing)
          outside.push(crossing)
        }
        ;(b < 0 ? outside : inside).push(p)
        last = p
        a = b
      }
      keep(outside)
      poly = inside
    }
  }
  const hole = new T.BufferGeometry()
  hole.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  hole.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  hole.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  if (color) hole.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return hole
}
