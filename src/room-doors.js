import { Vector3, MathUtils } from 'three'

// Moving panels stay outside the static furniture index. Use the same travel
// for the mesh, the swept safety check and each individual walking step.
export function touchesDoor(d, x, y, radius, open = d.open) {
  const dx = Math.max(0, Math.abs(x - d.station - d.travel * open) - d.width / 2)
  const dy = Math.max(0, Math.abs(y - d.y) - d.depth / 2)
  return dx * dx + dy * dy < radius * radius
}

export function roomDoors(ship, nav) {
  const aim = new Vector3()
  const entries = nav.doors.map((d) => {
    const leaf = ship.children.find((n) => n.userData.slidingDoor === d.number)
    const bolt = ship.children.find((n) => n.userData.doorBolt === d.number)
    const offset = bolt.position.x - leaf.position.x
    const room = nav.passengerRooms.find((r) => r.number === d.number)
    const name = (room.type === 'bathroom' ? 'WC ' : 'Cabin ') + String(d.number).padStart(2, '0')
    // Closing takes the first part of the travel. The bolt shoots only once
    // the leaf meets the jamb, and withdraws first on the return stroke.
    return { d, leaf, bolt, offset, name, phase: 1, goal: 1 }
  })
  function update(dt, walk) {
    for (const entry of entries) {
      const { d } = entry
      // A room jump must never leave a locked, vacant room behind.
      if (
        entry.goal < 0 &&
        (walk.level ||
          (walk.y - d.y) * d.y <= 0 ||
          Math.abs(walk.y) > 5.7 ||
          Math.abs(walk.x - d.station) > 22 / 12)
      )
        entry.goal = 0
      if (entry.phase === entry.goal) continue
      const next = entry.phase + MathUtils.clamp(entry.goal - entry.phase, -dt * 1.65, dt * 1.65)
      const open = MathUtils.smoothstep(next, 0, 1)
      // Reverse a closing leaf if someone steps through. Wait before
      // retracting if the player is still against the wall beside the jamb.
      if (!walk.level && open !== d.open && touchesDoor(d, walk.x, walk.y, 0.28, open)) {
        if (open < d.open) entry.goal = 1
        continue
      }
      setTravel(entry, next)
    }
  }

  function setTravel(entry, phase) {
    const { d, leaf, bolt, offset } = entry
    entry.phase = phase
    d.open = MathUtils.smoothstep(phase, 0, 1)
    leaf.position.x = d.station - 125 + d.travel * d.open
    bolt.position.x = leaf.position.x + offset - 0.219 * MathUtils.smoothstep(-phase, 0, 0.24)
    leaf.updateMatrixWorld(true)
    bolt.updateMatrixWorld(true)
  }
  function snapshot() {
    return entries.map(({d, phase, goal}) => ({ number: d.number, phase, goal }))
  }
  function restore(states) {
    for (const [i, entry] of entries.entries()) {
      entry.goal = states[i].goal
      setTravel(entry, states[i].phase)
    }
  }

  function focus(camera, walk) {
    // The aft starboard cabin shares its footprint with the galley below.
    if (walk.level) return
    camera.getWorldDirection(aim)
    for (const entry of entries) {
      const { d, name } = entry
      const inside = (walk.y - d.y) * d.y > 0
      const x = walk.x - d.station
      const depth = walk.y - d.y
      if (entry.phase !== entry.goal || Math.abs(x) > 1.56 || depth * aim.z <= 0) continue
      const t = depth / aim.z
      const hit = x + aim.x * t
      const height = 1.66 + aim.y * t
      // Aim at the opening or its pull. Outside, the jamb hides the rest
      // of the retracted panel. A light switch takes precedence at its plate.
      if (t > 1.85 || height < 0 || height > 2.2 || hit < -0.68 || hit > (inside && d.open ? 1.72 : 0.68))
        continue
      if (entry.goal < 0 && !inside) continue
      if (d.open && Math.abs(depth) < 0.39) continue
      const verb = d.open
        ? inside
          ? 'Close and latch'
          : 'Close'
        : entry.goal < 0
          ? 'Unlatch and open'
          : 'Open'
      return {
        label: verb + ' · ' + name,
        position: entry.bolt.position,
        use() {
          entry.goal = d.open ? (inside ? -0.24 : 0) : 1
        },
      }
    }
  }
  return { focus, update, snapshot, restore }
}
