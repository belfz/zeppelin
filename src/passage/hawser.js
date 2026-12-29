import * as T from 'three'
import { masts, pin } from './mooring.js'
import { ramp } from './route.js'

// Reuse one set of rope segments while the free end travels from the
// coupling to the mast, then let the catenary flatten as the capstan winds.
export function hawser(scene) {
  const count = 32
  const mesh = new T.InstancedMesh(
    new T.CylinderGeometry(1, 1, 1, 8),
    new T.MeshStandardMaterial({ roughness: 0.65, metalness: 0.18 }),
    count,
  )
  mesh.frustumCulled = mesh.visible = false
  mesh.name = 'Bow hawser'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  for (let i = 0; i < count; i++) mesh.setColorAt(i, new T.Color(i % 7 === 1 ? 0xffba57 : 0x32281b))
  scene.add(mesh)
  const nose = new T.Vector3(-pin, 0, 0),
    socket = new T.Vector3(),
    v = new T.Vector3(),
    up = new T.Vector3(0, 1, 0)
  const part = new T.Object3D(),
    p = new T.Vector3(),
    q = new T.Vector3()
  return (trip, rotation) => {
    mesh.visible = trip?.phase === 'hauling'
    if (!mesh.visible) return
    const a = trip.ship,
      m = masts[trip.to]
    socket.set(a.s - m.s, m.altitude - a.altitude, a.t).applyQuaternion(rotation)
    const gap = nose.distanceTo(socket)
    const throwEnd = ramp(0, 0.68, trip.phaseTime)
    const sag = gap * (0.091 - 0.063 * ramp(0.68, 2.1, trip.phaseTime))
    p.copy(nose)
    for (let i = 0; i < count; i++) {
      const u = ((i + 1) / count) * throwEnd
      q.lerpVectors(nose, socket, u)
      q.y += 4 * u * (1 - u) * (5 * (1 - throwEnd) - sag)
      v.subVectors(q, p)
      const radius = i % 7 === 1 ? 0.108 : 0.087
      part.scale.set(radius, v.length() + 0.017, radius)
      part.position.lerpVectors(p, q, 0.5)
      part.quaternion.setFromUnitVectors(up, v.normalize())
      part.updateMatrix()
      mesh.setMatrixAt(i, part.matrix)
      p.copy(q)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
}
