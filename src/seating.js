import { Group, InstancedMesh, MathUtils, Vector3 } from 'three'

// The linked chairs face local -Y. The cushion centre and the two faces of
// the backrest at 74 cm are measured from the exported footprint centre.
const armchair = {
  label: 'Sit · Armchair', eye: 1.17, pitch: -0.1,
  cushionY: -0.067, cushionZ: 0.453, front: 0.225, rear: 0.355,
}
const dining = {
  label: 'Sit · Dining chair', eye: 1.24, pitch: -0.18,
  cushionY: -0.03, cushionZ: 0.478, front: 0.148, rear: 0.236,
}
const aim = new Vector3()
const cushion = new Vector3()
const back = new Vector3()
const ray = new Vector3()

export function findChair(walk, camera) {
  if (walk.x < 67 || walk.x > 91 || Math.abs(walk.y) < 5.76 || Math.abs(walk.y) > 9.6) return null
  camera.getWorldDirection(aim)
  let best = Math.cos(MathUtils.degToRad(16))
  let target = null
  for (const chair of walk.nav.furniture) {
    const dx = chair.x - walk.x, dy = chair.y - walk.y
    if (dx * dx + dy * dy > 1.7 ** 2) continue
    let shape
    if (chair.name.startsWith('Dining chair')) shape = dining
    else if (chair.name.startsWith('Lounge chair')) shape = armchair
    else continue
    const s = Math.sin(chair.angle), c = Math.cos(chair.angle)
    // Let either surface catch the gaze. Keep the marker steady as the
    // player looks up and down the same chair, even when approaching it from behind.
    const behind = dx * s - dy * c > shape.rear
    const v = behind ? shape.rear : shape.front
    const x = chair.x - s * shape.cushionY
    const y = chair.y + c * shape.cushionY
    cushion.set(x - 125, walk.nav.floor + shape.cushionZ, -y)
    back.set(chair.x - 125 - s * v, walk.nav.floor + 0.74, -chair.y - c * v)
    const score = Math.max(
      ray.subVectors(cushion, camera.position).normalize().dot(aim),
      ray.subVectors(back, camera.position).normalize().dot(aim),
    )
    if (score <= best) continue
    best = score
    target = { chair, shape, x, y, label: shape.label, position: (behind ? back : cushion).clone() }
  }
  return target
}

export function sit(walk, { chair, shape, x, y }) {
  const turn = Math.PI - chair.angle - walk.yaw
  return {
    chair, shape, x, y,
    yaw: walk.yaw, pitch: walk.pitch, bob: walk.bob * Math.sin(walk.phase),
    turn: Math.atan2(Math.sin(turn), Math.cos(turn)),
    t: 0, rising: false,
  }
}

export function seatFrame(walk, camera, dt) {
  const seat = walk.seat
  const { lerp, smoothstep, clamp, degToRad } = MathUtils
  const resting = seat.t === 1
  seat.t = clamp(seat.t + (seat.rising ? -dt / 0.72 : dt / 0.88), 0, 1)
  const t = seat.t
  // Keep the bottom ray above the lap at every bearing, including after
  // a resize. The nearest visible point at cushion height is over 60 cm out.
  seat.minPitch = degToRad(camera.fov / 2 - 50)
  if (!seat.rising && !resting) {
    walk.yaw = seat.yaw + seat.turn * smoothstep(t, 0, 0.88)
    walk.pitch = lerp(seat.pitch, Math.max(seat.shape.pitch, seat.minPitch), smoothstep(t, 0, 0.6))
  } else walk.pitch = Math.max(seat.minPitch, walk.pitch)
  // Move over the cushion before lowering. Retrace the path in reverse
  // without turning the player's head when they get up.
  const across = smoothstep(t, 0, 0.8)
  const height = lerp(1.66, seat.shape.eye, smoothstep(t, 0.32, 1))
  const bob = seat.rising ? 0 : seat.bob * (1 - smoothstep(t, 0, 0.32))
  camera.position.set(
    lerp(walk.x, seat.x, across) - 125,
    walk.nav.floor + height + bob,
    -lerp(walk.y, seat.y, across),
  )
  camera.rotation.set(walk.pitch, -walk.yaw, 0, 'YXZ')
  if (seat.rising && t === 0) walk.land()
}

// Link fixed furniture by Blender mesh, in short runs so frustum tests still
// reject the far side of the room. Keep the table service independently removable.
export function batchSeating(ship) {
  ship.updateWorldMatrix(true, true)
  const batches = new Map()
  for (const root of [...ship.children]) {
    if (!root.userData.passengerDeck || !/^(Lounge_chair|Dining_chair|Dining_table)/.test(root.name)) continue
    const bay = Math.floor((root.position.x + 125 - 68) / (22 / 3))
    root.traverse((node) => {
      if (!node.isMesh) return
      const key = [bay, node.geometry.uuid, node.material.uuid].join('/')
      if (!batches.has(key)) batches.set(key, [])
      batches.get(key).push(node)
    })
    ship.remove(root)
  }
  const inverse = ship.matrixWorld.clone().invert()
  for (const nodes of batches.values()) {
    const { geometry, material } = nodes[0]
    const group = new InstancedMesh(geometry, material, nodes.length)
    group.userData.passengerDeck = true
    group.name = 'Passenger seating ' + material.name
    nodes.forEach((node, i) => group.setMatrixAt(i, node.matrixWorld.clone().premultiply(inverse)))
    ship.add(group)
  }
}

// Keep each room's actual fittings for its mirror. The main view and probes
// share instances across linked rooms, split at the two bathroom pairs.
// Run after assigning the material variants, camera layers and mirror layers.
export function batchCabins(ship, scene) {
  const fixtures = new Map()
  const originals = new Group()
  ship.updateWorldMatrix(true, true)
  const inverse = ship.matrixWorld.clone().invert()
  for (const root of [...ship.children]) {
    const match = /^Room_(\d+)_(washstand|ladder|lake_print|rack|coat_rail|berths|shower|water_closet|linings|linen_press|washbasin)$/.exec(root.name)
    if (!match || !root.userData.passengerDeck) continue
    // Reflected showers and linings need reversed winding. Three.js sets
    // that per draw, so leave those roots on the regular mesh path.
    if (root.matrixWorld.determinant() < 0) continue
    const section = Math.floor((Number(match[1]) - 1) / 4)
    root.traverse(node => {
      if (!node.isMesh) return
      // The private room bits start at 10 and belong to reflections only.
      const mask = node.layers.mask & 0x3ff
      const key = [section, mask, node.geometry.uuid, node.material.uuid].join('/')
      if (!fixtures.has(key)) fixtures.set(key, { mask, parts: [] })
      fixtures.get(key).parts.push(node)
    })
    originals.add(root)
  }
  for (const { mask, parts } of fixtures.values()) {
    const { geometry, material } = parts[0]
    const batch = new InstancedMesh(geometry, material, parts.length)
    batch.name = 'Cabin fittings ' + material.name
    batch.userData.passengerDeck = true
    batch.layers.mask = mask
    parts.forEach((node, i) => batch.setMatrixAt(i, node.matrixWorld.clone().premultiply(inverse)))
    ship.add(batch)
  }
  originals.visible = originals.matrixAutoUpdate = false
  scene.add(originals)
  return originals
}
