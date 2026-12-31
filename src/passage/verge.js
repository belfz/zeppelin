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
function shoot() {
  const pos = [],
    tint = []
  function point(x, y, z, colour) {
    pos.push(x, y, z)
    tint.push(...colour)
  }
  const shade = [0.024, 0.033, 0.011],
    stalk = [0.186, 0.261, 0.046]
  const blade = [0.323, 0.405, 0.071],
    straw = [0.562, 0.422, 0.109]
  for (let i = 0; i < 60; i++) {
    const a = 2.4 * i,
      x = 0.82 * Math.sin(a),
      z = 0.59 * Math.cos(4 * a)
    const h = 0.116 + 0.267 * (0.5 + 0.5 * Math.sin(i * 0.873))
    const dx = Math.cos(a),
      dz = Math.sin(a)
    for (let j = 0; j < 2; j++) {
      const bend = (1 - 2 * j) * h * (0.25 + (0.32 * (i % 4)) / 3)
      const w = j ? 0.017 : 0.011
      const u = x + bend * dx,
        v = z + bend * dz
      const y = h * (1 - 0.41 * j)
      point(x + w * dz, 0, z - w * dx, shade)
      point(x - w * dz, 0, z + w * dx, shade)
      point(u, y, v, i % 6 ? blade : straw)
      if (!j && i % 6 === 0) {
        const size = i % 12 ? 0.023 : 0.033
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
  // Alternate broad, folded dock leaves with small fractured stones.
  for (let i = 0; i < 3; i++) {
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
