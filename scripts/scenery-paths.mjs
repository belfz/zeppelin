// Fixed 1936 camera rail for scenery reviews. Coordinates in metres, vertical
// FOV in degrees. Use the same rail against two frozen builds, never a live save.
import { observerAt, ramp } from '../src/passage/route.js'
import { alongside, berthHeight } from '../src/passage/mooring.js'
import { crossings, sailings } from '../src/passage/wayside.js'

export const reel = ['stairs', 'yard', 'customs', 'meadows', 'trees', 'bank', 'packet', 'viaduct']
export const stops = {
  stairs: 5.5,
  return: 4,
  landing: 2,
  rail: 3,
  night: 3,
  concrete: 2,
  grass: 2,
  yard: 4,
  customs: 4,
  office: 3,
  station: 3,
  'night-hall': 3,
  towers: 4,
  scope: 4,
  inbound: 5,
  outbound: 5,
  swivel: 3,
  hangar: 3,
  sheds: 3,
  meadows: 5,
  silver: 3,
  trees: 3,
  verge: 3,
  crown: 3,
  thicket: 3,
  evening: 3,
  orchard: 4,
  bank: 4,
  moon: 3,
  glint: 3,
  channel: 3,
  packet: 5,
  viaduct: 5,
  steel: 4,
  wheels: 2,
}
const yard = ([x, height, z]) => [x - 125, height - berthHeight, z]

export function sample(id, u, port = 'seeburg') {
  const sec = u * stops[id]
  const side = port === 'valdora' ? -1 : 1
  const local = ([x, h, z]) => yard([x, h, z * side])
  const ship = alongside(port)
  let minute = 450,
    elapsed = 7 + sec,
    fov = 69,
    eye,
    aim,
    walk
  function fly(s, t, altitude, lens, position, target, time = 450) {
    Object.assign(ship, { s, t, altitude, heading: 90 })
    eye = position
    aim = target
    minute = time
    fov = lens
  }
  switch (id) {
    case 'stairs':
    case 'return': {
      const out = id === 'stairs'
      const z = out ? 5.2 + u * 11.6 : 23.5 - u * 12.6
      const pitch = out
        ? -0.62 - 0.18 * Math.sin(Math.PI * u) + 0.43 * ramp(0.52, 1, u)
        : 0.14 - 0.36 * Math.sin(Math.PI * u)
      walk = {
        x: 93,
        y: -z,
        pitch,
        yaw: out ? Math.PI : 0,
        level: z < 8.8 ? 'boarding' : z < 15.92 ? 'stage' : 'apron',
      }
      minute = 270
      break
    }
    case 'landing':
      eye = yard([93.18, 1.66, 9.16 + u])
      aim = yard([92.24, 0, 10.77 + u])
      fov = 55
      break
    case 'rail':
    case 'night':
      eye = yard([92.44, 1.6, 10.68 + u * 1.75])
      aim = yard([91.39, 1.11, 12.86 + u * 0.13])
      minute = id === 'rail' ? 274 : 1290
      fov = 47
      break
    case 'concrete':
      eye = yard([86.68, 1.39, 27.1 - u])
      aim = yard([84.16, 0, 30.75])
      fov = 51
      break
    case 'grass':
      eye = yard([36 + 2 * u, 1.4, 49.25])
      aim = yard([38, -0.15, 56.9])
      fov = 15
      break
    case 'yard':
      eye = local([27 + 10 * u, 1.47, -67 - 1.5 * u])
      aim = local([32 + 7 * u, 1.18, -73.3])
      fov = 53
      break
    case 'customs':
    case 'office':
      eye = local([-9 + 12 * u, 2.45 + 0.3 * u, -64.5 + 0.5 * Math.sin(Math.PI * u)])
      aim = local([-3.8 + 5.6 * u, 3.04, -72.05])
      fov = 42
      minute = id === 'customs' ? 19 * 60 + 10 : 720
      break
    case 'night-hall':
      eye = local([-9 + 12 * u, 2.45 + 0.3 * u, -64.5 + 0.5 * Math.sin(Math.PI * u)])
      aim = local([-3.8 + 5.6 * u, 3.04, -72.05])
      fov = 42
      minute = 1289
      break
    case 'swivel':
    case 'scope': {
      // The public on-foot limit is 50 m. Inspect the same front from
      // just inside the boundary, with the normal eye and 7x projection.
      const x = 14 - 5 * u
      const zoom = id === 'scope'
      const yaw = Math.atan2(-x - 2.6, 24 * side)
      walk = {
        x,
        y: 48 * side,
        yaw: yaw + (zoom ? 0 : 1.75 * (1 - ramp(0.0, 0.75, u))),
        pitch: zoom ? 0.044 : 0.24,
        level: 'apron',
      }
      if (zoom) fov = (2 * Math.atan(Math.tan((69 * Math.PI) / 360) / 7) * 180) / Math.PI
      minute = 1153
      break
    }
    case 'inbound':
    case 'outbound': {
      const along = id === 'inbound' ? 1 : -1
      eye = local([along * (765 - 632 * u), 65 - 42 * u, -151 - 44 * Math.cos(Math.PI * u)])
      aim = local([0, 14, -81])
      minute = 1165
      fov = 15 + 11 * u
      break
    }
    case 'towers':
      eye = local([22 - 34 * u, 15 + 10 * u, -41.3])
      aim = local([0, port === 'valdora' ? 22 : 13, -81])
      minute = 576
      fov = 43
      break
    case 'station':
      eye = local([65 - 14 * u, 13, -28])
      aim = local([0, 10, -81])
      minute = 1153
      fov = 29
      break
    case 'hangar':
      eye = local([90, 12, 72 + 46 * u])
      aim = local([-1, 15, 135])
      fov = 40
      break
    case 'sheds':
      eye = local([101 - 36 * u, 5, -55])
      aim = local([83 - 17 * u, 4, -81])
      fov = 34
      break
    case 'meadows':
      fly(36150 + 265 * u, 711, 903, 50, [-87, -57, 55], [-512, -347, -304 + 65 * u], 590)
      break
    case 'silver':
      fly(150500 + 620 * u, -160, 2050, 48, [-94, -57, 8], [-1270, -306, -640], 310)
      break
    case 'trees':
      fly(15280 + u * 124, -707, 574, 48, [-12, -46, 0], [-123, -73, 93], 765)
      break
    case 'verge':
      eye = yard([27 + u * 6, 1.39, 49.35])
      aim = yard([29 + u * 6, 0.2, 60.5])
      fov = 24
      break
    case 'crown':
      fly(15424 + u * 29, -780, 594, 44, [-11, -98, 2], [-25, -102, 52], 765)
      break
    case 'thicket':
      fly(36279 + u * 5, 1940.69, 594, 33, [0, -85.7, -13], [-1.45 + 5 * u, -89.44, 0], 690)
      break
    case 'evening':
      fly(150440 + 350 * u, -290, 2095, 48, [-94, -57, 8], [-1270, -306, -640], 1121)
      break
    case 'orchard':
      fly(36120 + 126 * u, 755, 767, 34, [-65, -38, -40], [-520, -254, -198], 565)
      break
    case 'bank':
    case 'moon':
    case 'glint':
      fly(
        2840 + 122 * u,
        2556,
        486,
        51,
        [0, -74, 2],
        [-33, -94, 56],
        id === 'moon' ? 1290 : id === 'glint' ? 264 : 450,
      )
      break
    case 'channel':
      fly(183820 + u * 66, 136, 1362, 44, [0, -129, 70], [-57, -156, 35])
      break
    case 'packet': {
      const [s, t, a, b, h] = sailings[0]
      elapsed = ((5.151 - 1.79) * a) / 10.4 + sec
      const theta = (elapsed * 10.4) / a + 1.79
      const x = s + a * Math.cos(theta),
        z = t + b * Math.sin(theta)
      fly(x, z, h + 180, 39, [66 - 86 * u, -146 - 15 * u, -56 - 19 * u], [0, -174, 0])
      break
    }
    case 'viaduct':
    case 'wheels':
    case 'steel': {
      const i = id === 'steel' ? 1 : 2
      const [s, t, k, h, left] = crossings[i]
      const scale = Math.hypot(k, 1)
      const speed = 13 + i * 1.52
      elapsed = (-left * scale + 91 - 137 * i) / speed + sec
      const x = 10 + sec * speed
      function track(along, up, across) {
        return [(-k * along + across) / scale, -190 + up, (-along - k * across) / scale]
      }
      const close = id === 'wheels'
      fly(
        s,
        t,
        h + 190,
        close ? 32 : 41,
        close ? track(x + 4, 5.3, 21) : track(x + 46 - 51 * u, 22 - 15 * u, 113 - 55 * u),
        close ? track(x - 7, 2.7, 0) : track(x - 21, -14 + 10 * u, 0),
      )
      break
    }
    default:
      throw Error('Unknown view ' + id)
  }
  return {
    ship,
    elapsed,
    eye,
    aim,
    fov,
    walk,
    observer: observerAt(ship),
    utcMs: Date.UTC(1936, 5, 1, 0, minute) + Math.round(1000 * sec),
  }
}
