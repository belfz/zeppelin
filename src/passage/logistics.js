import { missionTime } from '../voyage-clock.js'
import { chronometer } from './journey.js'
import { agreement } from './accounts.js'
import { changePassage, dockService } from './gyropilot.js'
import { assignCargo } from './stowage.js'
import { imbalance } from './trim.js'
import { otherPort, ports } from './route.js'
import { cradle, surveyLoad, surveyOrder } from './survey/contract.js'
import { surveyHatch } from './survey/physics.js'
import { station, safeSite } from './drop/station.js'
import { outposts, approachSite } from './drop/outposts.js'
import { legOrder, loadId, services } from './itinerary.js'

// The original two waybills were issued at every mast. Keep their IDs and
// quotes available for signed orders, even where the office has new stock.
export const offers = {
  optics: {
    key: 'optics',
    title: 'Survey optics',
    client: 'Alpine Survey Office',
    fee: 480,
    bonus: 0,
    lots: [{ asset: 'P01-A', mass: 420 }],
    instructions: 'Light. One lift. Any marked bed with the right orientation.',
  },
  machinery: {
    key: 'machinery',
    title: 'Turbine bearings',
    client: 'Rheinwerke Electric',
    fee: 840,
    bonus: 60,
    lots: [
      { asset: 'P03-A', mass: 1400 },
      { asset: 'S02-A', mass: 1200 },
    ],
    instructions: 'Heavy. Two lifts. Balance across both sides and fore and aft.',
  },
  post: {
    key: 'post',
    from: 'seeburg',
    title: 'Lake mail',
    client: 'Seeburg Packet Post',
    fee: 660,
    bonus: 0,
    lots: [
      { asset: 'P03-A', mass: 580, form: 'post' },
      { asset: 'S02-A', mass: 460, form: 'post' },
    ],
    instructions: 'Two racks of canvas bags. Balance them across the aisle.',
  },
  cable: {
    key: 'cable',
    from: 'valdora',
    title: 'Copper cable drum',
    client: 'Valdora Wire Works',
    fee: 550,
    bonus: 0,
    lots: [{ asset: 'P03-A', mass: 810, form: 'cable' }],
    instructions: 'One heavy reel. Place it near the centre of the hold.',
  },
  dairy: {
    key: 'dairy',
    from: 'falkenau',
    title: 'Dairy churns',
    client: 'Hochgrat Dairy Cooperative',
    fee: 435,
    bonus: 0,
    lots: [{ asset: 'P03-A', mass: 510, form: 'dairy' }],
    instructions: 'One rack of fresh cream from the mountain farms.',
  },
  trunks: {
    key: 'trunks',
    from: 'falkenau',
    title: 'Hotel luggage',
    client: 'Falkenau Grand Hotel',
    fee: 560,
    bonus: 0,
    lots: [{ asset: 'P01-A', mass: 750, form: 'trunks' }],
    instructions: 'One rack of steamer trunks. Keep it near the centre of the hold.',
  },
  ...outposts,
  survey: surveyOrder,
}

const exportsByPort = {
  seeburg: ['optics', 'post'],
  valdora: ['cable', 'machinery'],
  falkenau: ['dairy', 'trunks'],
}
export const officeKeys = (port) => [...exportsByPort[port], ...Object.keys(outposts), 'survey']
export const departures = (port) =>
  Object.keys(services).filter((key) => services[key].stops[0].port === port)

export function boardKeys(port) {
  const [first, ...rest] = officeKeys(port)
  return [first, ...departures(port), ...rest]
}

// Cruise winds belong to the route. A drop site's own winds and gusts
// take over on approach. Keep the forecast outside the signed cargo data.
export const missionWinds = {
  optics: 'calm',
  machinery: 'crosswind',
  relay: 'crosswind',
  express: 'calm',
  courier: 'calm',
  lakes: 'crosswind',
  post: 'crosswind',
  cable: 'calm',
  dairy: 'calm',
  trunks: 'crosswind',
  valley: 'calm',
  alpine: 'crosswind',
  ridge: 'crosswind',
  survey: 'calm',
}

export function forecastFor(offer) {
  if (offer.key === 'machinery' && [offer.origin, offer.destination].includes('falkenau')) return 'foehn'
  return missionWinds[offer.key]
}

export function quotation(key, origin, destination = otherPort(origin)) {
  if (Object.hasOwn(services, key)) {
    const route = services[key]
    if (origin !== route.stops[0].port) throw Error('Order unavailable')
    return legOrder(structuredClone(route), 0)
  }
  const offer = offers[key]
  if (
    !offer ||
    (offer.from && offer.from !== origin) ||
    !Object.hasOwn(ports, origin) ||
    !Object.hasOwn(ports, destination) ||
    origin === destination
  )
    throw Error('Order unavailable')
  const lots = structuredClone(offer.lots)
  const mass = lots.reduce((m, l) => m + l.mass, 0)
  const quote = { ...offer, lots, mass, origin, destination }
  if (!offer.site && [origin, destination].includes('falkenau')) {
    quote.fee = { optics: 415, machinery: 740, post: 565, cable: 475 }[key] ?? quote.fee
  }
  if (offer.site) quote.site = approachSite(offer.site, origin)
  return quote
}

export function cargoItem(plan, id, destination, lot) {
  if (surveyLoad(lot)) return cradle(id, destination, lot)
  const item = assignCargo(plan, id, lot.destination ?? destination, lot.asset, lot.mass, lot.rig)
  if (lot.form) item.form = lot.form
  return item
}

export const cargoIds = (id, offer) =>
  offer.lots.map((lot, i) => offer.route ? loadId(id, lot) : id + '-' + (i + 1))

// Keep the through skids themselves. The yard can reclaim and reissue
// the same hoist frame for a new lot with a different seal.
export function legInventory(plan, id, offer, aboard = []) {
  return cargoIds(id, offer).map((code, i) =>
    aboard.find((item) => item.id === code) ?? cargoItem(plan, code, offer.destination, offer.lots[i]),
  )
}

export function reserve(run, key, plan, destination) {
  if (run.job) return 'One consignment is already booked.'
  if (run.phase !== 'berth' || !run.port) return 'Contracts are issued at the mast.'
  const scheduled = Object.hasOwn(services, key)
  if (scheduled ? services[key].stops[0].port !== run.port || destination !== undefined
    : !Object.hasOwn(offers, key) || (offers[key].from && offers[key].from !== run.port))
    return 'Order unavailable.'
  if (destination !== undefined && (!Object.hasOwn(ports, destination) || destination === run.port))
    return 'Choose a different receiving mast.'
  const offer = quotation(key, run.port, scheduled || offers[key].site ? undefined : destination)
  if (offer.site && !safeSite(offer.site, run.terrain)) return 'Field unavailable. No safe clearance.'
  const id = 'AL-' + String(run.serial + 1).padStart(4, '0')
  const freight = legInventory(plan, id, offer)
  if (!changePassage(run, forecastFor(offer))) return 'Forecast unavailable.'
  // The receiving yard stocks the return flight on account. Settle
  // only fuel consumed on this contract, even on a hardship restart.
  const terms = agreement(offer, run)
  run.fuel = terms.fuel
  dockService(run)
  run.serial++
  run.cargoPlan = plan
  run.job = {
    ...offer,
    ...(scheduled ? { calls: [] } : {}),
    terms,
    id,
    manifest: freight.map((item) => item.id),
    booked: missionTime(run.clock),
    timings: chronometer(),
    step: run.steps,
    away: run.openDeckSeconds,
  }
  run.delivery = offer.site ? station(offer.key === 'survey' ? { loading: surveyHatch } : plan) : null
  run.freight = freight
  run.from = offer.origin
  run.to = offer.destination
  run.distance = 0
  return ''
}

export function matchesLot(job, item, index) {
  const lot = job.lots[index]
  return (
    !!lot &&
    item.id === job.manifest[index] &&
    item.destination === (lot.destination ?? job.destination) &&
    item.asset === lot.asset &&
    item.form === lot.form &&
    item.mass === lot.mass &&
    item.rig?.mass === lot.rig?.mass &&
    item.rig?.height === lot.rig?.height &&
    item.rig?.colour === lot.rig?.colour
  )
}
export function matches(job, item, index) {
  return !!item.bay && item.location === 'secured' && matchesLot(job, item, index)
}
// Match the visit, not just the airport. A through load can be due on a
// later visit to this mast, and parachute loads have their own ledger.
export function dueAtMast(job, index) {
  const lot = job.lots[index]
  return !!lot && !lot.rig && !surveyLoad(lot) && (!job.route || lot.to === job.end)
}

export function receivedAtMast(job, item, index) {
  return (
    item.location === 'delivered' && item.bay === null && !item.drop &&
    dueAtMast(job, index) && matchesLot(job, item, index)
  )
}

export function stowageProblem(run) {
  const { job, freight } = run
  if (
    !job ||
    job.manifest.length !== freight.length ||
    job.manifest.length !== job.lots.length ||
    job.destination !== run.to ||
    job.manifest.some((id, i) => !freight.some((item) => matches(job, item, i)))
  )
    return 'Secure every item on the manifest at the freight hatch.'
  if (job.key === 'survey') {
    const item = freight[0]
    const [x, y, z] = surveyHatch
    if (item?.bay !== 'Scout bay' || item.x !== x || item.y !== y || item.z !== z || item.drop)
      return 'Secure the bathyscaphe in the scout bay.'
  }
  if (new Set(freight.map((item) => item.bay)).size !== freight.length)
    return 'Separate overlapping cases.'
  return imbalance(run.trim)
}

export function ready(run, { aboard, lashings, hatch }) {
  if (run.phase !== 'berth' || run.port !== run.from) return 'You must be docked at the loading mast.'
  if (!run.job) return 'Choose a freight order at this port.'
  if (!aboard) return 'Return aboard before undocking.'
  if (!lashings) return 'Raise the S04 hook and secure the tackle.'
  if (!hatch) return 'Stow the boarding stairs and seal the hatch.'
  if (!run.helm) return 'Take the helm before undocking.'
  return stowageProblem(run)
}
