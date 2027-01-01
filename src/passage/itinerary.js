import { airway } from './airway.js'
import { journeyMinutes, stopPosition } from './timetable.js'
import { ports } from './route.js'
import { approachSite, outposts } from './drop/outposts.js'

// A stop is a visit, not a place. A second visit to the same mast has
// its own index, and a skid can be issued again after it leaves the hold.
export const positionOf = stopPosition
export const nameOf = (stop) => positionOf(stop).name
export const nextStop = (job, delivery) => job.at + (delivery?.paidAt != null ? 2 : 1)
export const chartService = ({ job, delivery }) =>
  job?.route ? { route: job.route, next: nextStop(job, delivery) } : {}
export const aboardAt = (items, i) => items.filter((item) => item.from <= i && item.to > i)
export const loadId = (id, lot) => id + '-' + lot.number
export const itineraryKinds = ({ loads, passengers }) => [
  ...(loads.some((item) => !item.rig) ? ['Freight'] : []),
  ...(loads.some((item) => item.rig) ? ['Airdrop'] : []),
  ...(passengers.length ? ['Passengers'] : []),
]
export const journeys = (route) =>
  route.stops.slice(1).map((stop, i) => airway(positionOf(route.stops[i]), positionOf(stop)))

function requireRoute(ok) {
  if (!ok) throw Error('Invalid service itinerary.')
}

export function publish({
  key,
  title,
  client,
  stops: places,
  loads: consignments,
  passengers = [],
  risk = 0.2,
}) {
  requireRoute(
    places.length >= 2 && Object.hasOwn(ports, places[0]) && Object.hasOwn(ports, places.at(-1)),
  )
  const stops = places.map((place, i) => {
    requireRoute(place !== places[i - 1])
    if (Object.hasOwn(ports, place)) return { port: place }
    // A field belongs to its approaching airway. A mast services the
    // hook and receives the signed drop sheet before the next field.
    requireRoute(Object.hasOwn(outposts, place) && Object.hasOwn(ports, places[i - 1]))
    return { site: approachSite(outposts[place].site, places[i - 1]) }
  })
  const loads = consignments.map((lot, index) => {
    const { from, to, fee, mass, rig } = lot
    requireRoute(Number.isSafeInteger(from) && Number.isSafeInteger(to))
    requireRoute(stops[from]?.port && stops[to] && from < to)
    requireRoute(!!rig === !!stops[to].site && (!rig || to === from + 1))
    requireRoute(Number.isSafeInteger(fee) && fee > 0 && Number.isSafeInteger(mass) && mass > 0)
    return { ...lot, number: index + 1, destination: places[to] }
  })
  for (const group of passengers) {
    requireRoute(Number.isSafeInteger(group.from) && Number.isSafeInteger(group.to))
    requireRoute(stops[group.from]?.port && stops[group.to]?.port && group.from < group.to)
    requireRoute(
      Number.isSafeInteger(group.count) &&
        group.count > 0 &&
        Number.isSafeInteger(group.tickets) &&
        group.tickets > 0,
    )
  }
  for (const [i, stop] of stops.entries()) {
    const onBoard = aboardAt(loads, i)
    requireRoute(new Set(onBoard.map((lot) => lot.asset)).size === onBoard.length)
    const people = aboardAt(passengers, i).reduce((n, g) => n + g.count, 0)
    requireRoute(people <= 16)
    requireRoute(onBoard.length || people || i === stops.length - 1)
    const due = loads.filter((lot) => lot.to === i).length
    stop.pickups = loads.filter((lot) => lot.from === i).length
    if (stop.site) stop.drops = due
    requireRoute(stop.pickups || due || passengers.some((p) => p.from === i || p.to === i))
  }
  const bookings = passengers.map((group) => ({
    ...group,
    minutes: journeyMinutes(stops, group.from, group.to),
  }))
  return { key, title, client, stops, loads, passengers: bookings, risk }
}

// One fuel fill and one physical manifest cover the leg between two
// masts. A field in between has its own payment and navigation target.
export function legOrder(route, at) {
  const { key, title, client, stops } = route
  const site = stops[at + 1].site
  const end = at + (site ? 2 : 1)
  const lots = aboardAt(route.loads, at)
  const fee = lots.reduce((n, lot) => n + (lot.to <= end ? lot.fee : 0), 0)
  return {
    key,
    title,
    client,
    route,
    at,
    end,
    lots,
    origin: stops[at].port,
    destination: stops[end].port,
    ...(site ? { site } : {}),
    fee,
    bonus: 0,
    mass: lots.reduce((sum, lot) => sum + lot.mass, 0),
  }
}

// The same two field packs and sealed instrument skid can be booked
// without the passengers and onward climb of the longer service.
function medicalLoads() {
  return [
    ...outposts.valley.lots.slice(1).map((pack) => ({
      ...pack,
      from: 0,
      to: 1,
      name: 'Medical supplies',
    })),
    {
      from: 0,
      to: 2,
      name: 'Survey instruments',
      form: 'instruments',
      asset: 'P01-A',
      mass: 420,
      fee: 480,
    },
  ]
}

export const services = {
  express: publish({
    key: 'express',
    title: 'Alpine Express',
    client: 'Alpine Transport Union',
    stops: ['seeburg', 'valley', 'valdora', 'falkenau'],
    passengers: [{ from: 0, to: 2, count: 8, tickets: 680 }],
    loads: [
      ...medicalLoads(),
      ...['P03-A', 'S02-A'].map((asset) => ({
        from: 2,
        to: 3,
        name: 'Copper cable drum',
        form: 'cable',
        asset,
        mass: 810,
        fee: 370,
      })),
    ],
  }),
  lakes: publish({
    key: 'lakes',
    title: 'The Lakes Limited',
    client: 'Falkenau Touring Club',
    stops: ['falkenau', 'seeburg', 'valdora'],
    passengers: [{ from: 0, to: 2, count: 8, tickets: 760 }],
    loads: [
      { from: 0, to: 1, name: 'Dairy churns', form: 'dairy', asset: 'P03-A', mass: 510, fee: 365 },
      {
        from: 0,
        to: 2,
        name: 'Survey instruments',
        form: 'instruments',
        asset: 'P01-A',
        mass: 420,
        fee: 490,
      },
      { from: 1, to: 2, name: 'Lake mail', form: 'post', asset: 'P03-A', mass: 580, fee: 440 },
    ],
    risk: 0.15,
  }),
  courier: publish({
    key: 'courier',
    title: 'Valley courier',
    client: 'Alpine Medical Service',
    stops: ['seeburg', 'valley', 'valdora'],
    loads: medicalLoads(),
    risk: 0.1,
  }),
  relay: publish({
    key: 'relay',
    title: 'Mountain relay',
    client: 'Seeburg Packet Post',
    stops: ['seeburg', 'falkenau', 'valdora'],
    loads: [
      { from: 0, to: 1, name: 'Lake mail', form: 'post', asset: 'P03-A', mass: 580, fee: 345 },
      {
        from: 0,
        to: 2,
        name: 'Survey optics',
        form: 'instruments',
        asset: 'P01-A',
        mass: 420,
        fee: 480,
      },
      { from: 1, to: 2, name: 'Dairy churns', form: 'dairy', asset: 'P03-A', mass: 510, fee: 415 },
    ],
  }),
}
