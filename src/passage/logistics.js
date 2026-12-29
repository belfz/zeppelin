import { assignCargo } from './stowage.js'
import { imbalance } from './trim.js'
import { otherPort, ports } from './route.js'

export const offers = {
  optics: {
    key: 'optics',
    title: 'Survey optics',
    client: 'Alpine Survey Office',
    fee: 480,
    asset: 'P01-A',
    mass: 420,
  },
}

export function quotation(key, origin) {
  const offer = offers[key]
  if (!offer || !ports[origin]) throw Error('Order unavailable')
  return { ...offer, origin, destination: otherPort(origin) }
}

export function reserve(run, key, plan) {
  if (run.job) return 'One consignment is already booked.'
  if (run.phase !== 'berth' || !run.port) return 'Contracts are issued at the mast.'
  const offer = quotation(key, run.port)
  const id = 'AL-' + String(run.serial + 1).padStart(4, '0')
  const item = assignCargo(plan, id + '-1', offer.destination, offer.asset, offer.mass)
  run.serial++
  run.job = {
    ...offer,
    id,
    manifest: [item.id],
    booked: run.clock.utcMs,
    step: run.steps,
    away: run.openDeckSeconds,
  }
  run.freight = [item]
  run.from = offer.origin
  run.to = offer.destination
  run.distance = 0
  return ''
}

export function ready(run, { aboard, lashings, hatch }) {
  if (run.phase !== 'berth' || run.port !== run.from) return 'Already away from the loading mast.'
  if (!run.job) return 'Choose a freight order at this port.'
  if (!aboard) return 'Return aboard before casting off.'
  if (!lashings) return 'Raise the S04 hook and secure the tackle.'
  if (!hatch) return 'Stow the boarding stairs and seal the hatch.'
  if (!run.helm) return 'Take the helm before casting off.'
  if (
    run.freight.length !== run.job.manifest.length ||
    run.job.manifest.some(
      (id) =>
        !run.freight.some(
          (item) =>
            item.id === id && item.location === 'secured' && item.bay && item.destination === run.to,
        ),
    )
  )
    return 'Secure every item on the manifest.'
  return imbalance(run.trim)
}
