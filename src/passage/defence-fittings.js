import { bridgeArmour, bridgeLiners } from '../defence/armour.js'
import { frameFinish, larkFrame } from '../defence/frames.js'

// Ship-local metres, Y up. The Lark hangs at [17.25, -12.46, 0].
const frameShots = [
  [[11.7, -10.52, 5.85], [17.04, -12.16, 0], 40],
  [[13.36, -11.98, 3.54], [15.82, -12.39, 0.33], 33],
  [[19.36, -11.53, 4.19], [17.96, -12.35, 0.24], 31],
  [[22.84, -10.6, 5.88], [17.39, -12.09, 0], 44],
]
export const defenceShots = {
  armour: [
    [[-92.7, -22.6, 9.91], [-81.5, -19.79, 0], 30],
    [[-86.71, -21.76, 6.41], [-82.85, -20.01, 1.15], 26],
    [[-79.76, -21.57, 6.18], [-81, -20.03, 1.4], 28],
    [[-70.6, -22.25, 10.08], [-80.5, -19.85, 0], 30],
  ],
  'light-frame': frameShots,
  'armoured-frame': frameShots,
}

// Build each option lazily. Undoing a refit detaches the complete kit.
// The airframe owns its hardware through launch, aerobatics and recovery.
export function defenceFittings(world, scout) {
  const kits = new Map()
  function make(id) {
    const plane = id !== 'armour'
    const light = id === 'light-frame'
    const root = plane ? larkFrame(light) : bridgeArmour()
    const copies = new Map()
    const liner = !plane && bridgeLiners()
    const meshes = plane ? root.children : [...root.children, ...liner.children]
    const skins = meshes.map((mesh) => ({ mesh, flight: mesh.material }))
    if (plane) root.userData.scoutPart = id
    world.deckLighting.prepare(root)
    if (liner) {
      world.deckLighting.prepare(liner)
      root.add(liner)
    }
    for (const skin of skins) {
      skin.hangar = skin.mesh.material
      skin.flight.envMapIntensity = 0.84
    }
    const kit = { root, skins, copies, finish: plane ? frameFinish(light, copies) : null }
    kits.set(id, kit)
    return kit
  }
  function get(id) {
    const root = kits.get(id)?.root
    return root?.parent ? root : null
  }
  let frame = null
  function sync(ids) {
    const next = ids.has('light-frame') ? 'light-frame' : ids.has('armoured-frame') ? 'armoured-frame' : null
    if (frame !== next) {
      get(frame)?.removeFromParent()
      frame = next
      const kit = next && (kits.get(next) ?? make(next))
      if (kit) scout.airframe.add(kit.root)
      scout.setLivery(kit?.finish)
    }
    if (ids.has('armour') !== !!get('armour')) {
      if (ids.has('armour')) world.ship.add((kits.get('armour') ?? make('armour')).root)
      else get('armour').removeFromParent()
      world.deckLighting.geometryChanged()
    }
  }
  function update(run) {
    if (!frame) return
    const outside = run?.sortie?.lift > 0.32
    for (const { mesh, hangar, flight } of kits.get(frame).skins)
      mesh.material = outside ? flight : hangar
  }
  function clear() {
    sync(new Set())
  }
  function dispose() {
    clear()
    for (const { skins, copies } of kits.values()) {
      for (const { mesh, hangar, flight } of skins) {
        mesh.geometry.dispose()
        hangar.dispose()
        if (flight !== hangar) flight.dispose()
      }
      for (const material of copies.values()) material.dispose()
    }
    kits.clear()
  }
  return { sync, get, update, clear, dispose }
}
