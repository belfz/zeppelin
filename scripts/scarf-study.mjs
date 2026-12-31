// Sample the game's cloth on the actual Blender hoist curve. Only the
// inspection .blend needs key blocks. The game animates live every frame.
import { readFileSync } from 'node:fs'
import { Group, Vector3 } from 'three'
import { scoutScarf } from '../src/scout-scarf.js'
import { carrierSpeed } from '../src/sortie.js'

const { knot, lift, fps } = JSON.parse(readFileSync(0, 'utf8'))
const pilot = new Group()
new Group().add(pilot)
pilot.userData.scarfKnot = knot
const update = scoutScarf(pilot)
const { geometry, position } = pilot.children[0]
const { uv, position: points } = geometry.attributes
const faces = [], bands = [], samples = []
for (let i = 0; i < geometry.index.count; i += 3) {
  const tri = [...geometry.index.array.slice(i, i + 3)]
  faces.push(tri)
  const v = tri.reduce((sum, j) => sum + uv.getY(j), 0) / 3
  bands.push(v > 0.85 && v < 0.897 ? 1 : 0)
}
const v = new Vector3()
for (const [i, fraction] of lift.entries()) {
  update({
    active: true, phase: 'launch', lift: fraction, rpm: 0, speed: carrierSpeed,
    pitchRate: 0, bankRate: 0, track: v.set(-1, 0, 0),
  }, 1 / fps)
  if (i % 2 || (i > 0 && !fraction && i < lift.length - 1)) continue
  const pose = []
  for (let j = 0; j < points.count; j++) {
    v.fromBufferAttribute(points, j).add(position)
    pose.push(v.x, -v.z, v.y)
  }
  samples.push([i + 1, pose])
}
process.stdout.write(JSON.stringify({ faces, bands, samples }))
