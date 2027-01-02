import * as T from 'three'
import { galleySound } from './galley-sound.js'
import { cycle, liftTake } from './dumbwaiter-sound.js'

// scripts/galley.py builds one continuous shaft through B and A Deck.
const decks = [-18.88, -16]
const face = 92.62 - 125, centre = -4.54
const sill = 0.929, stroke = 1.813 - sill

// Free just the two brass pulls from the fixed guides. Preserve their original
// UVs and recess shading, leaving the six slats of each roller hood in place.
function pulls(brass) {
  const { index, attributes } = brass.geometry
  const { position } = attributes
  const handles = [[], []], fixed = []
  for (let i = 0; i < index.count; i += 3) {
    const j = index.getX(i)
    const x = position.getX(j), y = position.getY(j), z = position.getZ(j)
    const deck = decks.findIndex((floor) => Math.abs(y - floor - 1.89) < 0.018)
    const pull = deck >= 0 && x <= face + 0.001 && Math.abs(z - centre) < 0.184
    const out = pull ? handles[deck] : fixed
    out.push(j, index.getX(i + 1), index.getX(i + 2))
  }
  brass.geometry.setIndex(fixed)
  return handles.map((indices) => {
    if (!indices.length) throw Error('Missing dumbwaiter pull')
    const shape = new T.BufferGeometry().setIndex(indices)
    for (const [key, attribute] of Object.entries(attributes)) shape.setAttribute(key, attribute)
    return new T.Mesh(shape, brass.material)
  })
}

// Each 52 mm leaf disappears under the 54 mm lip above the opening. Draw
// whole leaves in one batch so the grain, rolled edges and pull travel as one.
function tambour(material) {
  const pitch = stroke / cycle.leaves
  const [u, v] = material.userData.repeat_m
  const xyz = [], uv = [], rgb = [], indices = []
  const profile = [
    // depth behind the pull, height, recess shading
    [-0.002, 0, 0.3], [-0.02, 0, 0.35], [-0.027, 0.003, 0.6],
    [-0.028, 0.006, 0.78], [-0.028, pitch - 0.004, 0.94],
    [-0.024, pitch - 0.001, 0.74], [-0.014, pitch, 0.43], [-0.002, pitch, 0.3],
  ]
  for (let row = 0; row < cycle.leaves; row++) {
    for (let i = 0; i < profile.length; i++) {
      const start = xyz.length / 3
      for (const [x, h, shade] of [profile[i], profile[(i + 1) % profile.length]]) {
        const y = row * pitch + h
        for (const z of [-0.465, 0.465]) {
          xyz.push(x, y, z)
          uv.push(-z / u, -y / v)
          rgb.push(shade, shade, shade)
        }
      }
      indices.push(start, start + 1, start + 2, start + 1, start + 3, start + 2)
    }
  }
  const shape = new T.BufferGeometry().setIndex(indices)
  shape.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  shape.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  shape.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  shape.computeVertexNormals()
  return new T.Mesh(shape, material)
}

function hatches(ship, part) {
  const handles = pulls(part('Satin brass'))
  return decks.map((floor, deck) => {
    const stock = part(deck ? 'Walnut rails' : 'Brushed nickel')
    // The static counter originally overlapped the parked shelf by 89 mm.
    // Retract its hidden rear roundover to leave a 4 mm running clearance.
    const p = stock.geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      if (x > face + 0.18 && x < face + 0.22 && Math.abs(p.getY(i) - floor - 0.902) < 0.027)
        p.setX(i, x - 0.093)
    }
    p.needsUpdate = true
    const pull = handles[deck]
    const slats = tambour(stock.material)
    const roller = new T.Group()
    roller.name = deck ? 'Pantry_shutter' : 'Galley_shutter'
    roller.userData.liftShutter = true
    roller.add(pull, slats)
    ship.add(roller)
    const grip = new T.Vector3(face - 0.08, floor + 1.89, centre)
    function set(open) {
      const drop = (1 - open) * stroke
      pull.position.y = -drop
      grip.y = floor + 1.89 - drop
      slats.position.set(face, floor + sill + stroke * open, centre)
      slats.visible = open < 1
      const rows = Math.ceil((1 - open) * cycle.leaves)
      slats.geometry.setDrawRange(0, rows * (slats.geometry.index.count / cycle.leaves))
    }
    return { grip, set }
  })
}

// Shorten both wire falls from the shelf end. The four stationary guide
// posts share their material batch with these cables.
function wires(aluminium) {
  const p = aluminium.geometry.attributes.position
  const ends = []
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(p.getX(i) - face - 0.483) < 0.012 && Math.abs(p.getY(i) - decks[0] - 0.93) < 0.001)
      ends.push(i)
  }
  return (lift) => {
    for (const i of ends) p.setY(i, decks[0] + 0.925 + lift)
    p.needsUpdate = true
  }
}

export function dumbwaiter(ship, ambience) {
  const shaft = ship.getObjectByName('Galley_dumbwaiter_shaft_and_guides')
  const part = (name) => shaft.children.find((mesh) => mesh.material.name === name)
  const shelf = ship.children.find((root) => root.userData.liftCarriage)
  const tray = ship.children.find((root) => root.userData.trayId === 'lift-01')
  const pantry = ship.children.find((root) => root.userData.trayId === 'pantry-01')
  const doors = hatches(ship, part)
  const wind = wires(part('Polished aluminium'))
  const shelfY = shelf.position.y, trayY = tray.position.y
  const sound = galleySound(ambience, liftTake)
  const aim = new T.Vector3()
  // The pantry's own order stays on the sideboard. Borrow its A Deck
  // lighting finishes for the identical china and covers upstairs.
  const finishes = tray.children.map(({ material }) => [
    material,
    pantry.children.find((part) => part.material.name === material.name).material,
  ])
  const shutters = [1, 0]
  let position, from, elapsed

  function place(t, lower, upper) {
    if (position !== t) {
      position = t
      const lift = t * (decks[1] - decks[0])
      shelf.position.y = shelfY + lift
      tray.position.y = trayY + lift
      wind(lift)
      for (let i = 0; i < finishes.length; i++) tray.children[i].material = finishes[i][Math.round(t)]
    }
    shutters[0] = lower
    shutters[1] = upper
    doors[0].set(lower)
    doors[1].set(upper)
  }
  function reset() {
    elapsed = null
    place(0, 1, 0)
    sound.stop()
  }
  reset()

  function focus(camera, walk) {
    if (elapsed !== null || walk.air || (walk.level && walk.level !== 'galley')) return null
    const deck = walk.level === 'galley' ? 0 : 1
    const eye = camera.position
    const distance = face - eye.x
    if (distance <= 0 || distance > 2.2 || Math.abs(eye.z - centre) > 1.6) return null
    camera.getWorldDirection(aim)
    if (aim.x < 0.43) return null
    const reach = distance / aim.x
    const h = eye.y + reach * aim.y - decks[deck]
    const z = eye.z + reach * aim.z
    // At arm's length include the wider counter lip. The pantry arrival
    // looks just past the jamb, between this hatch and the fixed sideboard.
    const halfWidth = distance < 1.4 ? 0.64 : 0.53
    if (reach > 2.25 || h < 0.85 || h > 1.99 || Math.abs(z - centre) > halfWidth) return null
    const current = position
    return {
      label: current === deck ? (deck ? 'Send down' : 'Send up') : 'Call lift',
      position: doors[deck].grip,
      use() {
        if (elapsed !== null || current !== position) return false
        from = current
        elapsed = 0
        return true
      },
    }
  }

  function update(dt, camera, interior) {
    if (elapsed === null) return
    elapsed += dt
    if (elapsed >= cycle.end) {
      place(1 - from, from, 1 - from)
      elapsed = null
      sound.stop()
      return
    }
    // Both shutters are locked before the motor can move. Work entirely
    // from a single playhead, even if a frame crosses several transitions.
    const close = 1 - cycle.roll(elapsed - cycle.close)
    const open = cycle.roll(elapsed - cycle.open)
    const ride = T.MathUtils.smoothstep(elapsed, cycle.start, cycle.stop)
    if (from) place(1 - ride, open, close)
    else place(ride, close, open)
    if (interior) sound.update(dt, camera, tray.position, elapsed)
    else sound.stop()
  }
  return {
    focus, update, reset,
    get running() { return elapsed !== null },
    get position() { return position },
    get shutters() { return shutters },
  }
}
