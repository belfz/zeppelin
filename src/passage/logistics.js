import { missionTime } from '../voyage-clock.js'
import { chronometer } from './journey.js'
import { agreement } from './accounts.js'
import { changePassage, dockService } from './gyropilot.js'
import { assignCargo } from './stowage.js'
import { imbalance } from './trim.js'
import { otherPort, ports } from './route.js'
import { station, safeSite } from './drop/station.js'
import { outposts, approachSite } from './drop/outposts.js'

// The office deals these in display order, starting with the lightest load.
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
  ...outposts,
}

// Cruise winds belong to the route. A drop site's own winds and gusts
// take over on approach. Keep the forecast outside the signed cargo data.
export const missionWinds = {
  optics: 'calm',
  machinery: 'crosswind',
  valley: 'calm',
  alpine: 'crosswind',
  ridge: 'crosswind',
}

export function forecastFor(offer) {
  if (offer.key === 'machinery' && [offer.origin, offer.destination].includes('falkenau')) return 'foehn'
  return missionWinds[offer.key]
}

export function quotation(key, origin, destination = otherPort(origin)) {
  const offer = offers[key]
  if (!offer || !ports[origin] || !Object.hasOwn(ports, destination) || origin === destination)
    throw Error('Order unavailable')
  const lots = structuredClone(offer.lots)
  const mass = lots.reduce((m, l) => m + l.mass, 0)
  const quote = { ...offer, lots, mass, origin, destination }
  if (!offer.site && [origin, destination].includes('falkenau')) {
    quote.fee = key === 'optics' ? 415 : 740
  }
  if (offer.site) quote.site = approachSite(offer.site, origin)
  return quote
}

export function reserve(run, key, plan, destination) {
  if (run.job) return 'One consignment is already booked.'
  if (run.phase !== 'berth' || !run.port) return 'Contracts are issued at the mast.'
  if (!Object.hasOwn(offers, key)) return 'Order unavailable.'
  if (destination !== undefined && (!Object.hasOwn(ports, destination) || destination === run.port))
    return 'Choose a different receiving mast.'
  const offer = quotation(key, run.port, offers[key].site ? undefined : destination)
  if (offer.site && !safeSite(offer.site, run.terrain)) return 'Field unavailable. No safe clearance.'
  const id = 'AL-' + String(run.serial + 1).padStart(4, '0')
  const freight = offer.lots.map(({ asset, mass, rig }, i) =>
    assignCargo(plan, id + '-' + (i + 1), offer.destination, asset, mass, rig),
  )
  if (!changePassage(run, forecastFor(offer))) return 'Forecast unavailable.'
  // The receiving yard stocks the return flight on account. Settle
  // only fuel consumed on this contract, even on a hardship restart.
  const terms = agreement(offer, run)
  run.fuel = terms.fuel
  dockService(run)
  run.serial++
  run.job = {
    ...offer,
    terms,
    id,
    manifest: freight.map((item) => item.id),
    booked: missionTime(run.clock),
    timings: chronometer(),
    step: run.steps,
    away: run.openDeckSeconds,
  }
  run.delivery = offer.site ? station(plan) : null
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
    item.destination === job.destination &&
    item.asset === lot.asset &&
    item.mass === lot.mass &&
    item.rig?.mass === lot.rig?.mass &&
    item.rig?.height === lot.rig?.height &&
    item.rig?.colour === lot.rig?.colour
  )
}
export function matches(job, item, index) {
  return !!item.bay && item.location === 'secured' && matchesLot(job, item, index)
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
