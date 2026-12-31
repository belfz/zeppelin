import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import lines from '../model/lines.json' with { type: 'json' }
import { inspectCabin } from '../src/airframe-view.js'
import { boardingRamp } from '../src/passage/apron-art.js'
import { berthHeight } from '../src/passage/mooring.js'

// Interrogate the yard builder itself. Both screw jacks use the same local
// frame at every port. Only the yard's orientation and ground level vary.
export function verifyWheels(gltf, data) {
  const boxes = []
  boardingRamp({
    box: (...b) => boxes.push(b),
    rod() {},
    tube() {},
    lamp() {},
    place() {},
  })
  const close = (u, v) => assert.ok(Math.abs(u - v) < 0.00001, u + ' ≠ ' + v)
  const wheels = gltf.nodes.filter((n) => n.name.startsWith('Landing wheel '))
  assert.equal(wheels.length, 2)
  assert.equal(wheels[0].mesh, wheels[1].mesh)
  const wheel = gltf.meshes[wheels[0].mesh]
  const tyre = wheel.primitives.find((p) => gltf.materials[p.material].name === 'Vulcanised tread')
  const xyz = data(tyre.attributes.POSITION)
  const radii = new Set()
  let radius = 0,
    shoulder = 0,
    bottom = Infinity
  for (let i = 0; i < xyz.length; i += 3) {
    const r = Math.hypot(xyz[i], xyz[i + 1])
    radius = Math.max(radius, r)
    shoulder = Math.max(shoulder, Math.abs(xyz[i + 2]))
    bottom = Math.min(bottom, xyz[i + 1])
    radii.add(Math.round(1000 * r))
  }
  assert.ok(radii.size > 10, 'No rounded sidewall')
  close(radius, lines.tyre)
  close(shoulder, 0.21)
  for (const [x, height] of lines.wheels) {
    const node = wheels.find((n) => n.translation[0] + 125 === x)
    const [, axle, z] = node.translation
    close(z, 0)
    close(axle, height)
    assert.ok(!node.rotation && !node.scale)
    // Closest point of every wooden support and chock to the axle in the
    // wheel plane. Only the flat bed should meet the bottom of the tread.
    const contacts = []
    for (const [cx, cy, cz, w, h, d] of boxes) {
      if (Math.abs(cz) > shoulder + d / 2) continue
      const dx = Math.max(0, Math.abs(cx - x) - w / 2)
      const dy = Math.max(0, Math.abs(cy - berthHeight - axle) - h / 2)
      const gap = Math.hypot(dx, dy) - radius
      assert.ok(gap >= -0.00001, node.name + ' enters the cradle')
      if (gap < 0.00001) contacts.push(cy + h / 2)
    }
    assert.equal(contacts.length, 1)
    close(contacts[0], berthHeight + axle + bottom)
  }
  const camera = new PerspectiveCamera()
  camera.position.set(-159, -22.89, 44)
  const glass = [{ name: 'Bridge glass' }, { name: 'Panorama glass', opacity: 0.89 }]
  assert.equal(inspectCabin(camera, glass), false)
  close(glass[0].opacity, 0.89)
  camera.zoom = 1.8
  assert.ok(inspectCabin(camera, glass))
  assert.ok(glass[0].opacity > 0.28 && glass[0].opacity < 0.89)
  camera.zoom = 7
  assert.ok(inspectCabin(camera, glass))
  close(glass[0].opacity, 0.28)
  close(glass[1].opacity, 0.89)
  console.log('Both exported wheels touch their cradles and clear both chocks.')
}
