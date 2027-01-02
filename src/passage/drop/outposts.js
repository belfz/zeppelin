import { airway } from '../airway.js'
import { bearing, ports, route, wrap } from '../route.js'

// Gross weights include the pack, bridle and release gear. All share the
// express skid footprint. Colours follow the case from the quay to landing.
const packs = [
  { asset: 'P01-A', mass: 600, colour: 0xc54325 },
  { asset: 'P03-A', mass: 480, colour: 0x187d79 },
  { asset: 'S02-A', mass: 400, colour: 0xd89518 },
]
export const packHeight = 0.3
export const rigMass = 40

function contract(key, title, client, fees, site) {
  return {
    key,
    title,
    client,
    site,
    fee: fees.reduce((a, b) => a + b),
    bonus: 0,
    lots: packs.map(({ asset, mass, colour }, i) => ({
      asset,
      mass,
      fee: fees[i],
      rig: { colour, mass: rigMass, height: packHeight },
    })),
    instructions: 'Load at S04. Park over the field and deliver each case by parachute.',
  }
}

// s and t are chart metres. Altitudes are metres above sea level at the
// bridge reference, independent of the height of the ground marker.
export const outposts = {
  valley: contract('valley', 'Valley supplies', 'Auenhof Cooperative', [180, 220, 260], {
    name: 'Auenhof',
    s: 60000,
    t: -192,
    radius: 350,
    low: 1500,
    high: 1600,
    wind: 3,
    gust: 5,
    seed: 33,
    grade: 'Introductory',
    advice: 'Stock ship',
  }),
  alpine: contract('alpine', 'Alpine post', 'Lindenpass Postal Service', [320, 400, 480], {
    name: 'Lindenpass',
    s: 135000,
    t: -448,
    radius: 120,
    low: 1520,
    high: 1590,
    wind: 6,
    gust: 10,
    seed: 57,
    grade: 'Standard',
    advice: 'Boreas Mk I helps',
  }),
  ridge: contract('ridge', 'Ridge clinic', 'Adlergrat Infirmary', [600, 720, 840], {
    name: 'Adlergrat',
    s: 106000,
    t: 384,
    radius: 35,
    low: 1540,
    high: 1580,
    wind: 10,
    gust: 16,
    seed: 91,
    grade: 'Expert',
    advice: 'Boreas Mk II strongly advised',
  }),
}

export function approachSite(site, origin) {
  if (origin === 'falkenau' || site.water != null) {
    const { legs, length } = airway(ports[origin], site)
    return { ...site, bearing: legs[0].course, distance: length, from: Math.round(legs.at(-1).course) }
  }
  const ds = site.s - ports[origin].s
  return {
    ...site,
    bearing: bearing(ds, site.t - ports[origin].t),
    distance: Math.hypot(ds, site.t - ports[origin].t),
    from: wrap(route.course + (ds > 0 ? 0 : 180)),
  }
}

export function fieldBrief(site) {
  return (
    site.name +
    ' · ' +
    Math.round(site.bearing) +
    '° · ' +
    site.radius +
    ' m radius · ' +
    (site.low - (site.water ?? 0)) +
    '–' +
    (site.high - (site.water ?? 0)) +
    (site.water == null ? ' m ASL' : ' m above water')
  )
}
