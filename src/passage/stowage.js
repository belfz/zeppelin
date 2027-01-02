// Metres, kilograms. The original Blender pallet is 2.46 × 1.812 m.
// The express skids fit through S04 lengthwise with 11 cm per end.
export const skidScale = 0.72
export const carryHeight = 1.94
export const expressAssets = ['P01-A', 'P03-A', 'S02-A']
export const marks = ['P02', 'P03', 'P05', 'P06', 'S02', 'S03', 'S05', 'S06']
export const aisleHalfWidth = 2.2
const tightAcross = new Set(['P02', 'P05', 'S03', 'S06'])
const railClearance = 0.035
const pad = (w, d) => ({ width: w, depth: d })
const corners = (x, y, w, d) => [x - w / 2, x + w / 2, y - d / 2, y + d / 2]
const overlaps = (a, b, gap = 0) =>
  a[0] < b[1] + gap && a[1] > b[0] - gap && a[2] < b[3] + gap && a[3] > b[2] - gap

export function footprint({ width, depth, rotation, x, y }) {
  if (rotation === 1) [width, depth] = [depth, width]
  return corners(x, y, width, depth)
}

// Build once from the unchanged, measured hold. Inboard pieces on the
// eight pads move into the warehouse. Outboard stores stay where they are.
export function holdPlan(nav) {
  const sources = {},
    stations = {},
    fixed = [],
    warehouse = []
  for (const load of nav.freight.loads) {
    const piece = nav.furniture.find((i) => i.consignment === load.id)
    if (!piece) throw new Error('Missing skid footprint ' + load.id)
    const { width, depth, height, x, y } = piece
    const inboard = load.id.endsWith('-A')
    if (inboard && marks.includes(load.bay)) {
      const mark = nav.freight.bays.find((b) => b.id === load.bay)
      const across = tightAcross.has(load.bay)
      stations[mark.id] = {
        id: mark.id,
        x,
        y,
        side: mark.side,
        start: mark.start,
        end: mark.end,
        ...(across ? pad(1.55, 2.1) : pad(2.1, 1.55)),
      }
    }
    // P04 faces the receiving well. Its tall crate would foul a sling
    // crossing the aisle, so it stays in the warehouse for express runs.
    if ((inboard && marks.includes(load.bay)) || expressAssets.includes(load.id) || load.id === 'P04-A')
      warehouse.push(load.id)
    else fixed.push({ id: load.id, bounds: corners(x, y, width, depth) })
    if (expressAssets.includes(load.id)) {
      const scale = skidScale
      sources[load.id] = {
        asset: load.id,
        kind: load.kind,
        width: width * scale,
        depth: depth * scale,
        height: height * scale,
        scale,
      }
    }
  }
  if (marks.some((id) => !stations[id]) || expressAssets.some((id) => !sources[id]))
    throw Error('Incomplete express hold')
  return {
    sources,
    stations,
    fixed,
    warehouse,
    scout: nav.scout.well,
    well: nav.access.well,
    transfer: nav.access.bay,
    loading: nav.access.loading,
    deck: nav.access.secured[2],
  }
}

export function assignCargo(plan, id, destination, asset, mass, rig) {
  const source = plan.sources[asset]
  if (!source || !(mass > 0 && Number.isFinite(mass))) throw Error('Invalid freight')
  if (rig && (source.height + rig.height >= carryHeight || rig.mass >= mass))
    throw Error('Packed load exceeds crane limits')
  const [a, b, c, d] = plan.well
  if (source.width > b - a - 2 * railClearance || source.depth > d - c - 2 * railClearance)
    throw Error('Cannot pass through the deck well')
  return {
    ...source,
    ...(rig ? { rig: { ...rig }, height: source.height + rig.height } : {}),
    id,
    mass,
    destination,
    bay: null,
    location: 'warehouse',
    rotation: 0,
    x: null,
    y: null,
    z: null,
  }
}

export function validatePlacement(plan, freight, candidate, player) {
  const { bay, rotation, id } = candidate
  if (bay === plan.transfer) return bay + ' is reserved for the freight hoist.'
  if (/^[PS]0[78]$/.test(bay)) return 'Keep these bays clear for the scout hatch.'
  const spot = plan.stations[bay]
  if (!spot) return 'Select a marked bay.'
  if (rotation !== 0 && rotation !== 1) return 'Select a quarter-turn or a straight pallet.'
  const box = footprint(candidate)
  if (overlaps(box, plan.scout)) return 'Keep the scout hatch clear.'
  if (overlaps(box, plan.well, 0.12)) return 'Keep the receiving well clear.'
  if (box[2] < aisleHalfWidth && box[3] > -aisleHalfWidth) return 'Keep the centre aisle clear.'
  if (
    box[0] < spot.start + 0.5 ||
    box[1] > spot.end - 0.5 ||
    Math.max(Math.abs(box[2]), Math.abs(box[3])) > 4.65
  )
    return 'Leave room for the cross passage.'
  if (
    freight.some(
      (other) =>
        other.id !== id &&
        other.bay &&
        (other.bay === bay || overlaps(box, footprint(other), railClearance)),
    )
  )
    return bay + ' is occupied. Choose another bay.'
  if (box[1] - box[0] > spot.width || box[3] - box[2] > spot.depth)
    return 'Rotate to fit the stops in ' + bay + '.'
  if (plan.fixed.some((store) => overlaps(box, store.bounds, railClearance)))
    return 'The ship’s stores are in the way.'
  if (player && !player.level && overlaps(box, corners(player.x, player.y, 0.64, 0.64)))
    return 'Step clear of ' + bay + ' before lowering.'
  return ''
}

export function preview(plan, freight, id, bay, rotation, player) {
  const item = freight.find((i) => i.id === id)
  if (!item) return { error: 'Choose a case from the manifest.' }
  if (item.form === 'bathyscaphe') return { error: 'The bathyscaphe stays in the scout bay.' }
  const spot = plan.stations[bay]
  const candidate = { ...item, bay, rotation, x: spot?.x, y: spot?.y, z: plan.deck, location: 'secured' }
  const error = validatePlacement(plan, freight, candidate, player)
  const projected = spot ? freight.map((i) => (i === item ? candidate : i)) : null
  return { error, candidate, projected }
}

// Re-read all occupants on landing. A proposal is never authority to move
// another object, even after an interrupted lift or a change of bay.
export function commitPlacement(plan, run, id, bay, rotation, player) {
  if (run.phase !== 'berth' || !run.port || run.sealed) return 'Open the freight hatch in port.'
  if (!run.job?.manifest.includes(id)) return 'No such item on the active order.'
  const { error, projected } = preview(plan, run.freight, id, bay, rotation, player)
  if (error) return error
  run.freight = projected
  return ''
}
