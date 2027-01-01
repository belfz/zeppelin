import { loadModel } from '../model-loader.js'

// Each frame is [eye, aim, vertical field of view] in ship-local Three axes.
// Approach S04 from the aisle and pass under the travelling crane. The
// camera rack sits between the two chart table legs, below the drawers.
export const missionShots = {
  winch: [
    [[0.35, -13.91, -2.01], [-1.12, -12.43, -6.92], 53],
    [[-2.19, -11.85, -4.07], [-1.26, -11.91, -6.99], 40],
    [[-3.04, -11.45, -5.32], [-1.56, -11.91, -7.02], 39],
  ],
  sling: [
    [[-3.13, -13.94, -2.21], [-1.17, -12.43, -6.9], 50],
    [[-1.11, -12.69, -4.49], [-0.73, -12.77, -6.9], 46],
    [[0.28, -12.65, -5.18], [-0.48, -12.92, -6.9], 44],
  ],
  cradle: [
    [[-3.13, -13.94, -2.21], [-1.17, -12.43, -6.9], 50],
    [[-1.11, -12.69, -4.49], [-0.73, -12.77, -6.9], 46],
    [[0.49, -12.18, -4.97], [-0.48, -12.98, -6.9], 43],
  ],
  camera: [
    [[-81.03, -19.47, 0.63], [-80.04, -20.08, -1.17], 50],
    [[-80.41, -19.99, -0.02], [-80, -20.19, -1.2], 36],
    [[-79.69, -20.09, -0.45], [-80, -20.2, -1.16], 32],
  ],
  lens: [
    [[-79.06, -19.49, 0.55], [-80, -20.08, -1.17], 48],
    [[-79.69, -19.97, -0.23], [-80, -20.2, -1.12], 36],
    [[-80.16, -20.14, -0.43], [-80, -20.2, -1.03], 31],
  ],
}

// An installation follows the active catalogue IDs. Availability, sales
// and the decision to play a shot belong to the market. No stock ship
// fetches or registers the optional geometry.
export function missionFittings(world) {
  const parts = new Map()
  const prepared = new Set()
  let loading,
    revision = 0,
    disposed = false

  async function load() {
    const { scene } = await loadModel('/equipment.glb', 'equipment-gzip')
    for (const root of scene.children) parts.set(root.userData.fitting, root)
    scene.clear()
  }

  function prepare(root) {
    if (prepared.has(root)) return
    if (root.name.startsWith('Helm_')) {
      world.prepareInstrument(root)
      root.traverse((node) => {
        if (node.material?.transparent) node.material.depthWrite = false
      })
    } else world.deckLighting.prepare(root)
    prepared.add(root)
  }

  function apply(active) {
    let changed = false
    for (const [id, root] of parts) {
      const install = active.has(id)
      if (install === (root.parent === world.ship)) continue
      if (install) {
        prepare(root)
        world.ship.add(root)
      } else root.removeFromParent()
      changed = true
    }
    if (changed) world.deckLighting.geometryChanged()
  }

  async function sync(ids = []) {
    if (disposed) return
    const current = ++revision
    const active = new Set([...ids].filter((id) => Object.hasOwn(missionShots, id)))
    if (!active.has('winch') || (active.has('cradle') && active.has('sling'))) {
      active.delete('cradle')
      active.delete('sling')
    }
    if (!active.has('camera')) active.delete('lens')
    else if (!active.has('lens')) active.add('standard')
    if (active.size && !parts.size) {
      loading ??= load().finally(() => {
        loading = null
      })
      await loading
    }
    if (current === revision) apply(active)
  }

  function clear() {
    revision++
    apply(new Set())
  }

  async function dispose() {
    disposed = true
    clear()
    await loading
    const resources = new Set()
    for (const root of parts.values()) {
      root.traverse((node) => {
        if (!node.isMesh) return
        const m = node.material
        for (const item of [node.geometry, m, m.map, m.normalMap, m.roughnessMap, m.metalnessMap])
          if (item) resources.add(item)
      })
    }
    for (const item of resources) item.dispose()
    parts.clear()
    prepared.clear()
  }

  function get(id) {
    const root = parts.get(id)
    return root?.parent === world.ship ? root : null
  }
  return { sync, get, clear, dispose }
}
