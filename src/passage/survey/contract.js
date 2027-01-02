import { surveyHatch, surveySite } from './physics.js'

// One signed lot, carried on the scout trapeze. It never has a warehouse
// position, a parachute or a footprint on one of the express skids.
const fee = 1480
export const surveyOrder = {
  key: 'survey',
  title: 'The blue bathyscaphe',
  client: 'Lago Verde Research Institute',
  site: surveySite,
  fee,
  bonus: 0,
  lots: [{ asset: 'BV-1', mass: 1350, form: 'bathyscaphe', fee }],
  instructions: 'Hover over the marked water. Release the bathyscaphe from the scout bay.',
}

export const surveying = (run) => run?.job?.key === surveyOrder.key
export const canInspect = (run) =>
  surveying(run) &&
  run.phase === 'cruise' &&
  run.dropTarget &&
  !run.raid &&
  !run.impact &&
  run.freight[0]?.location === 'secured'
export const surveyLoad = (item) => item?.form === 'bathyscaphe'
export const hasLark = (run) => !!run?.upgrades?.lark && !surveying(run)

export function cradle(id, destination, lot) {
  const [x, y, z] = surveyHatch
  return {
    id,
    destination,
    asset: lot.asset,
    form: lot.form,
    mass: lot.mass,
    bay: 'Scout bay',
    location: 'secured',
    rotation: 0,
    x,
    y,
    z,
  }
}

export function castOff(item) {
  return { ...item, bay: null, x: null, y: null, z: null, location: 'falling' }
}
