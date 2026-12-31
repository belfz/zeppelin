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
