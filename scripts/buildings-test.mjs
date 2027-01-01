import assert from 'node:assert/strict'
import { Mesh, Raycaster, Triangle, Vector3 } from 'three'
import { buildingGeometry, buildingMaterial } from '../src/passage/buildings.js'

const uniforms = {
  firstSite: { value: 0 },
  anchors: { value: null },
  parishClock: { value: [0, 1, 1, 0] },
}
const material = buildingMaterial(uniforms)
const parts = material.defines
assert.equal(material.uniforms.firstSite, uniforms.firstSite)
assert.equal(material.uniforms.anchors, uniforms.anchors)
assert.equal(material.uniforms.parishClock, uniforms.parishClock)
assert.ok(!material.transparent && material.depthWrite)

// Check the indexed templates before the shader chooses a roof pitch and
// turns the ridge. A flat part identifier must agree on every triangle.
for (const kind of [0, 1, 3, 4]) {
  const geo = buildingGeometry(kind)
  const { position, piece } = geo.attributes
  assert.ok(geo.index.count <= 120 * 3)
  assert.equal(piece.count, position.count)
  assert.equal(new Set(geo.index.array).size, position.count)
  geo.computeBoundingBox()
  const { min, max } = geo.boundingBox
  assert.ok(Math.max(-min.x, max.x, -min.z, max.z) <= 0.56)
  assert.ok(Math.abs(min.y + 0.9) < 1e-6 && max.y >= 1 && max.y <= 1.13)
  const tri = new Triangle()
  const dials = new Set()
  const normal = new Vector3(),
    centre = new Vector3()
  for (let i = 0; i < geo.index.count; i += 3) {
    const part = piece.getX(geo.index.getX(i))
    const points = [tri.a, tri.b, tri.c]
    for (let j = 0; j < 3; j++) {
      const k = geo.index.getX(i + j)
      assert.equal(piece.getY(k), kind)
      assert.equal(piece.getX(k), part)
      points[j].fromBufferAttribute(position, k)
    }
    assert.ok(tri.getArea() > 1e-7)
    tri.getNormal(normal)
    tri.getMidpoint(centre)
    // A return wound like the tiles would show through when the two
    // depths quantise to the same value in the binocular camera.
    if ([parts.GABLE, parts.SOFFIT].includes(part)) assert.ok(normal.y < 0)
    if ([parts.HOOD, parts.PITCH].includes(part)) assert.ok(normal.y > 0)
    if (part === parts.BELFRY) dials.add([normal.x, normal.z].join())
    if ([parts.WALL, parts.VERGE, parts.FASCIA, parts.SPIRE, parts.BELFRY].includes(part))
      assert.ok(normal.x * centre.x + normal.z * centre.z > 0)
  }
  if (kind === 1) assert.deepEqual(dials, new Set(['1,0', '-1,0', '0,1', '0,-1']))

  const model = new Mesh(geo, material)
  // Trace only front faces. The projecting roof must close above every
  // wall, including the corners on the square-to-octagonal bell tower.
  for (const x of [-0.447, -0.159, 0.028, 0.237, 0.448])
    for (const z of [-0.448, -0.14, 0.038, 0.187, 0.446]) {
      const ray = new Raycaster(new Vector3(x, 2, z), new Vector3(0, -1, 0))
      assert.ok(ray.intersectObject(model)[0]?.point.y > 0.62)
    }
  if (kind !== 1) {
    function front(x) {
      const ray = new Raycaster(new Vector3(x, 0.121, 1), new Vector3(0, 0, -1))
      return ray.intersectObject(model)[0].point.z
    }
    assert.ok(front(0) + 0.04 < Math.min(front(-0.31), front(0.31)))
  }
}
