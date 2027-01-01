import * as T from 'three'
import { ramp } from '../route.js'
import { aperture, cutPanel } from './fracture.js'
import { shop, cavity } from './timber.js'
import { scattered, stowed } from './contents.js'
import { bag, patch } from './tools.js'

function prepare(group, parent, lighting) {
  lighting.prepare(group)
  group.traverse((o) => {
    if (o.isMesh) o.layers.mask = parent.layers.mask
  })
  parent.add(group)
}
function discard(group) {
  if (!group) return
  group.removeFromParent()
  const owned = new Set()
  group.traverse((o) => {
    if (o.isMesh) owned.add(o.geometry)
  })
  for (const g of owned) g.dispose()
}

// Split the one-time build across paused frames behind the crash sheet.
// Nothing is attached to the ship until the complete model is ready.
function* brokenPanel(node, dims, key) {
  const panel = shop('splinters')
  yield
  cavity(panel, dims)
  yield
  stowed(panel, key, dims)
  const frame = panel.finish()
  yield
  const pieces = scattered(key, dims.front).map((part, i) => {
    const start = part.position.clone()
    frame.add(part)
    return (work) => {
      const t = ramp((4 - i) * 9, (4 - i) * 9 + 32, work)
      if (!part.parent) return
      if (t >= 1) return discard(part)
      part.position.set(
        start.x * (1 - t),
        start.y + (dims.sill + 0.17) * t + 0.12 * Math.sin(Math.PI * t),
        start.z * (1 - t) + (dims.front - 0.26) * t,
      )
      part.scale.setScalar(1 - ramp(0.52, 1, t))
    }
  })
  yield
  const original = node.geometry
  node.geometry = cutPanel(original, dims)
  return {
    frame,
    gather(work) {
      for (const move of pieces) move(work)
    },
    restore() {
      node.geometry.dispose()
      node.geometry = original
      discard(frame)
    },
  }
}

function* outfit(node, locker, incident, item, key, lighting) {
  const dims = aperture(item, incident.face)
  const root = new T.Group()
  root.name = 'Cargo_case_repair'
  root.rotation.y = dims.angle
  const done = incident.stage === 'patched'
  const damage = done ? null : yield* brokenPanel(node, dims, key)
  const boards = patch(dims, done)
  if (damage) root.add(damage.frame)
  root.add(boards.root)
  prepare(root, node, lighting)
  let satchel
  if (!done && (incident.stage !== 'tools' || incident.kit)) {
    satchel = bag()
    prepare(satchel, locker, lighting)
  }
  let lastWork, lastStage, held
  function update(active) {
    const { work, stage } = incident
    if (work === lastWork && lastStage === stage && held === active) return
    if (satchel && stage === 'tools' && !incident.kit) {
      discard(satchel)
      satchel = null
    }
    damage?.gather(work)
    boards.apply?.(work, active)
    // The light atlas is static during a stroke. Re-bake at the boundaries,
    // never at walking or hammer animation frequency.
    if (
      lastWork === undefined ||
      (lastStage !== stage && stage === 'tools') ||
      (lastWork < 68 && work >= 68)
    )
      lighting.geometryChanged()
    lastWork = work
    lastStage = stage
    held = active
  }
  function clear() {
    damage?.restore()
    discard(satchel)
    discard(root)
  }
  return { incident, done, update, clear }
}

// Only one variant lives at a time. Never modify a shared GLB buffer
// or put floor fragments into the movable inventory or collision list.
export function repairArt(ship, registry, lighting) {
  let current, building
  function reset() {
    building = null
    current?.clear()
    current = null
  }
  function update(r, active) {
    const b = r?.breakage
    if (building && building.incident !== b) reset()
    if (current && (current.incident !== b || current.done !== (b.stage === 'patched'))) reset()
    if (!b?.id) return
    if (!current && !building) {
      const item = r.freight.find((f) => f.id === b.id)
      if (!item?.bay) return
      const node = registry.get(item.asset).node
      const locker = ship.children.find((c) => c.userData.inspectionStation === 152)
      const contents = item.form === 'instruments' ? 'optics' : r.job.key
      building = { incident: b, model: outfit(node, locker, b, item, contents, lighting) }
      if (b.stage === 'alert') return
    }
    // A quick dismissal or a restore must see the finished prop on its
    // first playable frame, even when the screen never displayed the alert.
    while (building) {
      const part = building.model.next()
      if (part.done) {
        current = part.value
        building = null
      } else if (b.stage === 'alert') return
    }
    current.update(active)
  }
  return { update, reset }
}
