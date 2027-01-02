import * as T from 'three'
import { hudHidden } from './hud-visibility.js'

// A temporary practice course fixed in the air mass. All gates share the
// heading at entry. Crossing the plane between steps counts at any frame rate.
const path = [
  [180, 0, 0],
  [400, 22, -46],
  [622, 45, -8],
  [865, 17, 51],
  [1095, 0, 0],
]
const radius = 32
export class Practice {
  constructor(position, yaw) {
    this.start = position.clone()
    this.forward = new T.Vector3(-Math.cos(yaw), 0, -Math.sin(yaw))
    this.gates = path.map(([d, h, side]) =>
      this.start
        .clone()
        .addScaledVector(this.forward, d)
        .add(new T.Vector3(side * Math.sin(yaw), h, -side * Math.cos(yaw))),
    )
    this.index = this.time = 0
    this.delta = new T.Vector3()
    this.last = position.clone()
  }
  advance(position, drift, dt) {
    this.time += dt
    const gate = this.gates[this.index]
    const before = this.delta.subVectors(this.last, gate).dot(this.forward)
    for (const g of this.gates) g.x += drift
    const after = this.delta.subVectors(position, gate).dot(this.forward)
    const previous = this.last
    previous.x += drift
    if (before < 0 && after >= 0) {
      const cross = previous.lerp(position, -before / (after - before))
      if (cross.distanceTo(gate) > radius) return 'Missed gate · Try again'
      if (++this.index === path.length) return 'Course complete · ' + this.time.toFixed(1) + ' s'
    }
    previous.copy(position)
  }
}

export function practiceMarkers(ship) {
  const ring = new T.Group()
  const geo = new T.TorusGeometry(radius, 0.46, 6, 96)
  const rim = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0xffc15e }))
  const accents = new T.InstancedMesh(
    new T.BoxGeometry(1.7, 4.6, 1.3),
    new T.MeshBasicMaterial({ color: 0x1a3445 }),
    16,
  )
  for (let i = 0; i < 16; i++) {
    const m = new T.Matrix4().makeRotationZ((i * Math.PI) / 8)
    accents.setMatrixAt(i, m.multiply(new T.Matrix4().makeTranslation(radius, 0, 0)))
  }
  accents.raycast = rim.raycast = () => {}
  ring.add(rim, accents)
  ring.userData.flightEffect = true
  ring.visible = false
  ship.add(ring)
  return (course) => {
    ring.visible = !!course && !hudHidden()
    if (!ring.visible) return
    ring.position.copy(course.gates[course.index])
    ring.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), course.forward)
  }
}
