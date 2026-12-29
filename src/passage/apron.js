// Metres in the moored ship's frame. Both aprons face their own mast,
// so these same coordinates work at both ends of a passage. The yard
// mesh uses +z to port, while the walk uses +y to starboard.
export const apron = {
  concrete: { centre: 122, length: 347, width: 114 },
  bounds: [-40, 284, -50, 50],
  surface: -0.2725, // top of the concrete relative to the timber platforms
  ramp: [91.7, 94.3, -15.6, -13.2],
  platform: [89.5, 96.5, -13.2, -8.2],
  stairs: [92.13, 93.87, -8.85, -1.6],
  mast: [-14, -1.8, -6.5, 6.5],
  freight: [122.9, 129.1, 0.45, 8.65],
  skid: [41.7, 44.2, -1, 1],
  rudder: [208, 235.5, -1.1, 1.1],
  lamps: { start: 12, end: 276, interval: 24, offset: 31, radius: 0.71 },
  anchors: { start: 15, end: 267, interval: 18, offset: 16, radius: 0.39 },
}
export const fieldName = 'Airport apron'
export const rampName = 'Boarding ramp'
export const fieldStops = {
  [fieldName]: [-34, -44, 1, 0.28, 'apron'],
  [rampName]: [93, -23.5, 0, 0.14, 'apron'],
}
export const outboard = (level) => level === 'boarding' || level === 'stage' || level === 'apron'
const blocks = ['platform', 'stairs', 'ramp', 'mast', 'freight', 'skid', 'rudder'].map((k) => apron[k])
const clearance = 0.32
const inside = ([a, b, c, d], x, y, gap) => x >= a - gap && x <= b + gap && y >= c - gap && y <= d + gap

function hitsRow({ start, end, interval, offset, radius }, x, y) {
  const centre = start + interval * Math.round((x - start) / interval)
  return (
    centre >= start &&
    centre <= end &&
    Math.abs(x - centre) <= radius + clearance &&
    Math.abs(Math.abs(y) - offset) <= radius + clearance
  )
}
export function clearApron(x, y) {
  return (
    inside(apron.bounds, x, y, -clearance) &&
    !blocks.some((b) => inside(b, x, y, clearance)) &&
    !hitsRow(apron.lamps, x, y) &&
    !hitsRow(apron.anchors, x, y)
  )
}

// The ramp forms part of the boarding platform. Its open mouth is the
// only place to change levels. Side rails keep the walk below the step.
export function fieldStep(level, x, y) {
  const [a, b, foot, head] = apron.ramp
  if (x >= a + clearance && x <= b - clearance && y >= foot - clearance && y <= head + clearance)
    return 'stage'
  if (level === 'stage' && y >= foot - clearance) return false
  return clearApron(x, y) ? 'apron' : false
}
export function stageHeight(y) {
  const [, , foot, head] = apron.ramp
  if (y >= head) return 0
  return apron.surface * Math.min(1, (head - y) / (head - foot))
}
