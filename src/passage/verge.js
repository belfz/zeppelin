import * as T from 'three'

// One clump in metres, with a darker root, sun-faded tips and loose shale
// on the ground around it. Solid blades need no sorted cutouts or alpha test.
function tuft() {
  const pos = [],
    tint = []
  function point(x, y, z, colour) {
    pos.push(x, y, z)
    tint.push(...colour)
  }
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4,
      u = Math.cos(a),
      v = Math.sin(a)
    const h = 0.073 + (0.076 * (i % 5)) / 4
    const base = (i % 3) * 0.024
    const bend = base + (i % 4) * 0.021
    const foot = [0.067, 0.071, 0.032]
    const straw = i % 4 === 1 ? [0.68, 0.53, 0.19] : [0.39, 0.42, 0.11]
    point(base * u + v * 0.011, 0, base * v - u * 0.011, foot)
    point(base * u - v * 0.011, 0, base * v + u * 0.011, foot)
    point(bend * u, h, bend * v, straw)
  }
  for (let i = 0; i < 6; i++) {
    const x = Math.sin(i * 8) * 0.33,
      z = Math.cos(i * 13) * 0.24
    const w = 0.011 + (i % 3) * 0.012,
      h = w * 0.68
    const top = [0.33, 0.271, 0.19],
      foot = [0.052, 0.047, 0.036]
    for (let j = 0; j < 4; j++) {
      const a = (j * Math.PI) / 2
      point(x + w * Math.sin(a), 0, z + w * Math.cos(a), foot)
      point(x + w * Math.cos(a), 0, z - w * Math.sin(a), foot)
      point(x + w * 0.3, h, z, top)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
  geo.computeVertexNormals()
  return geo
}

const seedling = tuft()
const grass = new T.MeshStandardMaterial({
  roughness: 0.98,
  side: T.DoubleSide,
  vertexColors: true,
})

// Most of the working apron is swept. Crumbs of grit gather at the
// boundary cable and where slab joints open onto the grass.
export function apronVerge(root, floor) {
  const plants = new T.InstancedMesh(seedling, grass, 144)
  plants.name = 'Cracks along the perimeter fence'
  const node = new T.Object3D()
  let n = 0
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 18; i++) {
      const joint = 122 + (i - 8) * 12
      const edge = (i % 4 === 0 ? 50.13 : 56.74) + Math.cos(i * 19) * 0.11
      for (let j = 0; j < 4; j++) {
        const a = n * 2.12 + sign
        node.position.set(joint + 0.17 * Math.cos(a), floor - 0.003, sign * (edge + 0.106 * j))
        node.scale.setScalar(0.82 + Math.sin(a * 1.3) * 0.45)
        node.rotation.y = a
        node.updateMatrix()
        plants.setMatrixAt(n++, node.matrix)
      }
    }
  }
  plants.computeBoundingSphere()
  root.add(plants)
}

// Slender grasses at the ballast, a low bramble, flowers, loose stone.
// All heights are measured above the (flat) surveyed land on either side
// of the slab. The main lane and the access roads stay clear.
function shoot(wild = false) {
  // At flying height retain fewer, broader blades and flower heads.
  const count = wild ? 24 : 60,
    clusters = wild ? 1 : 3
  const pos = [],
    tint = [],
    buds = []
  function point(x, y, z, colour, u = -1, v = 0) {
    pos.push(x, y, z)
    tint.push(...colour)
    buds.push(u, v)
  }
  const shade = [0.024, 0.033, 0.011],
    stalk = [0.186, 0.261, 0.046]
  const blade = [0.323, 0.405, 0.071],
    straw = [0.562, 0.422, 0.109]
  for (let i = 0; i < count; i++) {
    const a = 2.4 * i,
      x = 0.82 * Math.sin(a),
      z = 0.59 * Math.cos(4 * a)
    const h = 0.116 + 0.267 * (0.5 + 0.5 * Math.sin(i * 0.873))
    const dx = Math.cos(a),
      dz = Math.sin(a)
    for (let j = 0; j < 2; j++) {
      const bend = (1 - 2 * j) * h * (0.25 + (0.32 * (i % 4)) / 3)
      const w = (j ? 0.017 : 0.011) * (wild ? 2.45 : 1)
      const u = x + bend * dx,
        v = z + bend * dz
      const y = h * (1 - 0.41 * j)
      point(x + w * dz, 0, z - w * dx, shade)
      point(x - w * dz, 0, z + w * dx, shade)
      point(u, y, v, i % 6 ? blade : straw)
      if (!j && i % 6 === 0) {
        const size = (i % 12 ? 0.023 : 0.033) * (wild ? 1.68 : 1)
        const petal = i % 12 ? [0.97, 0.579, 0.043] : [0.895, 0.83, 0.66]
        const base = [0.51, 0.326, 0.044]
        for (let k = 0; k < 4; k++) {
          const r = a + (k * Math.PI) / 2
          point(u, y - 0.006, v, base)
          point(u + size * Math.cos(r), y + size * 0.74, v + size * Math.sin(r), petal)
          point(u - size * Math.sin(r), y + size * 0.74, v + size * Math.cos(r), petal)
        }
      }
    }
  }
  if (wild) {
    // Fold short oat tufts around the taller flowering stems. The facing
    // and lean of each tuft stay fixed when the camera turns.
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4
      const x = Math.cos(a),
        z = Math.sin(a)
      const r = 0.26 + 0.46 * Math.sin(i * 5.3) ** 2
      const height = 0.19 + 0.11 * Math.sin(i * 6.9)
      const p = (t, side) => {
        const d = 0.29 * t + r * 0.82
        const reach = 0.21 * side
        point(
          x * d - z * reach,
          height * t,
          z * d + x * reach,
          t ? (i % 4 === 1 ? straw : blade) : shade,
          (4 + 248 * t) / 1024,
          (896 + 124 * side) / 1024,
        )
      }
      p(0, -1)
      p(0, 1)
      p(1, 1)
      p(0, -1)
      p(1, 1)
      p(1, -1)
    }
  }
  // Alternate broad, folded dock leaves with small fractured stones.
  for (let i = 0; i < clusters; i++) {
    const x = Math.sin(6.7 * i) * 0.8,
      z = Math.cos(5.1 * i) * 0.46
    const radius = 0.07 + 0.044 * i,
      h = radius * 0.64
    const slate = i === 1 ? [0.189, 0.18, 0.141] : [0.356, 0.317, 0.234]
    for (let j = 0; j < 5; j++) {
      const a = (j * 2 * Math.PI) / 5
      const p = (b, top) =>
        point(
          x + radius * (Math.cos(b) * (top ? 0.67 : 1.04) + 0.27 * top),
          top * h * (0.89 + 0.31 * Math.cos(b)),
          z + radius * Math.sin(b) * (top ? 0.56 : 0.78),
          top ? slate : shade,
        )
      const b = a + Math.PI * 0.4
      p(a, 0)
      p(b, 0)
      p(b, 1)
      p(a, 0)
      p(b, 1)
      p(a, 1)
      p(a, 1)
      p(b, 1)
      point(x + 0.012, h * 1.163, z, slate)
      const u = Math.cos(a + i),
        v = Math.sin(a + i),
        t = 0.14 + 0.127 * Math.cos(a * 2 + i * 6)
      const base = -x * 0.61
      for (const s of [-1, 1]) {
        point(base, 0, z, shade)
        point(base + 0.083 * u + 0.052 * v * s, t + 0.08, z + 0.083 * v - 0.052 * u * s, stalk)
        point(base + 0.229 * u, t + 0.137, z + 0.229 * v, blade)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
  if (wild) geo.setAttribute('buds', new T.Float32BufferAttribute(buds, 2))
  geo.computeVertexNormals()
  return geo
}
const border = shoot()

export function meadowMargin(root) {
  const plants = new T.InstancedMesh(border, grass, 204)
  plants.name = 'Grasses beyond the edge of the slab'
  const node = new T.Object3D()
  let n = 0
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 34; i++) {
      const a = 2.38 * i + 0.6 * sign
      const x = -19 + i * 9.22 + Math.sin(a) * 3
      const z = 59.9 + Math.cos(3.43 * a) * 1.36
      for (let j = 0; j < 3; j++) {
        const phase = a + 2.4 * j
        node.position.set(x + j * 1.24, -0.509, sign * (z + Math.cos(phase) * 0.36))
        node.scale.setScalar(0.85 + 0.36 * Math.sin(phase * 7))
        node.rotation.y = phase * 1.41
        node.updateMatrix()
        plants.setMatrixAt(n++, node.matrix)
        plants.setColorAt(n - 1, new T.Color(1, 0.93 + 0.193 * Math.sin(phase * 3), 0.87))
      }
    }
  }
  plants.computeBoundingSphere()
  root.add(plants)
  return plants
}

// Dog rose and limestone share the apron grasses' unlit linear colours.
// Each blade, folded leaf and stone has depth when viewed from above.
// The slope shader fits each footprint inside one ground triangle.
export function groundKits() {
  let pos = [],
    tint = [],
    buds = []
  function point(x, y, z, colour, u = -1, v = 0) {
    pos.push(x, y, z)
    tint.push(...colour)
    buds.push(u, v)
  }
  function finish() {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
    geo.setAttribute('buds', new T.Float32BufferAttribute(buds, 2))
    geo.computeVertexNormals()
    pos = []
    tint = []
    buds = []
    return geo
  }

  // Leaning stems, darker lower leaves and a lighter spring flush.
  const base = [0.049, 0.034, 0.008]
  const dark = [0.022, 0.062, 0.014]
  const upper = [0.142, 0.215, 0.044]
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4,
      x = Math.sin(a),
      z = Math.cos(a)
    const span = 0.2 + ((i * 3) % 7) * 0.088
    const h = 1.03 - 0.61 * span
    const place = (u, y, v, colour, s, t) => point(u * x + v * z, y, u * z - v * x, colour, s, t)
    place(0, 0, -0.035, base)
    place(0, 0, 0.035, base)
    place(span, h, 0, dark)
    for (let j = 0; j < 5; j++) {
      const along = 0.26 + j * 0.165
      const u = span * along,
        y = h * along
      const width = (j % 2 ? -1 : 1) * (0.32 - 0.027 * j)
      const angle = j * 2.1 + i * 0.5
      const dr = (0.15 + 0.035 * j) * Math.cos(angle)
      const dz = (0.22 - 0.024 * j) * Math.sin(angle)
      // A spray of small leaves, alternating along the cane. Use the
      // broadleaf quadrant of the same atlas as the tree crowns.
      const fan = (t, side) =>
        place(
          u + (0.12 + 0.08 * Math.cos(angle)) * t + dr * side,
          y + (0.2 + 0.11 * Math.sin(angle)) * t + dz * side,
          width * t,
          t ? (j > 2 ? [0.254, 0.34, 0.061] : upper) : dark,
          (772 + t * 248) / 1024,
          (896 + 124 * side) / 1024,
        )
      fan(0, -1)
      fan(0, 1)
      fan(1, 1)
      fan(0, -1)
      fan(1, 1)
      fan(1, -1)
    }
    // A few dog roses above the leaves. The five petals share a warm centre.
    if (i % 3 === 0) {
      const centre = [0.72, 0.39, 0.054]
      const petal = [0.964, 0.224, 0.252]
      for (let k = 0; k < 5; k++) {
        const a = i + (k * Math.PI * 2) / 5
        const tip = (t) => {
          const u = 0.049 * Math.cos(t)
          place(span + u, h + 0.029 - u * 0.55, 0.049 * Math.sin(t), petal)
        }
        place(span, h - 0.003, 0, centre)
        tip(a)
        tip(a + 0.95)
      }
    }
  }
  const scrub = finish()

  // Broken glacial debris. Offset each cap and expose a lighter fracture
  // on the bevel rather than smoothing the stones into round pebbles.
  const foot = [0.049, 0.045, 0.036],
    face = [0.195, 0.185, 0.143],
    bevel = [0.41, 0.391, 0.332]
  for (const [x, z, r, h, n] of [
    [-0.16, 0.12, 0.61, 0.59, 7],
    [0.54, -0.26, 0.32, 0.24, 5],
    [-0.33, -0.54, 0.19, 0.16, 4],
  ]) {
    const ring = (k, row) => {
      const a = (k % n) * ((2 * Math.PI) / n) + x
      const w = r * (1 + 0.17 * Math.cos(5 * a + z)) * [1, 0.88, 0.57][row]
      const y = row ? (0.43 + row * 0.212 + 0.19 * Math.cos(a)) * h : -0.055
      point(
        x + w * Math.cos(a) + 0.09 * row * r,
        y,
        z + w * 0.74 * Math.sin(a),
        [foot, face, bevel][row],
      )
    }
    for (let i = 0; i < n; i++) {
      for (let row = 0; row < 2; row++) {
        ring(i, row)
        ring(i, row + 1)
        ring(i + 1, row)
        ring(i + 1, row)
        ring(i, row + 1)
        ring(i + 1, row + 1)
      }
      ring(i, 2)
      point(x + 0.33 * r, h, z, [0.304, 0.305, 0.294])
      ring(i + 1, 2)
    }
  }
  return [shoot(true), scrub, finish()]
}
