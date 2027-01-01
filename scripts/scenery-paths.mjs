// Fixed 1936 camera rail for scenery reviews. Coordinates in metres, vertical
// FOV in degrees. Use the same rail against two frozen builds, never a live save.
import { alpine, alpinePose } from './alpine-paths.mjs'
import { observerAt, ramp } from '../src/passage/route.js'
import { alongside, berthHeight } from '../src/passage/mooring.js'
import { crossings, sailings } from '../src/passage/wayside.js'

export const reel = ['stairs', 'yard', 'customs', 'meadows', 'trees', 'bank', 'packet', 'viaduct']
export const stops = {
  ...alpine,
  truck: 3,
  cart: 3,
  tanker: 3,
  windows: 3,
  saloon: 4,
  paddle: 3,
  stern: 3,
  'scope-boat': 4,
  'boat-night': 4,
  coaches: 3,
  express: 4,
  portal: 4,
  'scope-train': 4,
  abutment: 3,
  voussoirs: 3,
  'outer-pier': 3,
  'arch-shadow': 4,
  'steel-shadow': 4,
  girders: 3,
  'train-fast': 4,
  'bend-fast': 4,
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
  'moon-path': 3,
  'valley-bay': 3,
  jetty: 3,
  rising: 3,
  pool: 3,
  shingle: 3,
  inshore: 3,
  outlet: 3,
  'turn-wake': 4,
  'paddle-wake': 4,
  'crag-bay': 3,
  shoal: 3,
  speedwell: 3,
  glint: 3,
  channel: 3,
  packet: 5,
  viaduct: 5,
  steel: 4,
  wheels: 2,
}
const yard = ([x, height, z]) => [x - 125, height - berthHeight, z]

export function sample(id, u, port = 'seeburg') {
  if (id in alpine) return alpinePose(id, u)
  const sec = u * stops[id] * (id.endsWith('-fast') ? 20 : 1)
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
    case 'truck':
      eye = local([35.5 + 2.5 * u, 1.17, -69.3])
      aim = local([40.158 - 0.92 * u, 0.92, -74.477])
      fov = 36
      minute = 555
      break
    case 'cart':
      eye = local([27.5 + 2.57 * u, 0.694 + 0.456 * u, -69.51])
      aim = local([32.73 + 0.58 * u, 0.676, -74.09])
      fov = 36
      minute = 668
      break
    case 'tanker':
      eye = local([50 + 29 * u, 4.76, 54.894])
      aim = local([58 + 29 * u, 1.774, 71])
      fov = 34
      minute = 753
      break
    case 'windows':
      eye = local([63 + 8.5 * u, 1.65, 49.12])
      aim = local([73 + 7 * u, 1.577, 71])
      fov = 14
      minute = 1153
      break
    case 'bend-fast':
    case 'saloon':
    case 'paddle':
    case 'stern':
    case 'scope-boat':
    case 'boat-night': {
      const bend = id === 'bend-fast'
      const [s, t, a, b, h] = sailings[bend ? 1 : 0]
      const phase = 1.79 + (bend ? 1.6 : 0)
      elapsed = (((bend ? 6.142 : 5.151) - phase) * a) / 10.4 + sec
      const theta = (elapsed * 10.4) / a + phase
      const x = s + a * Math.cos(theta),
        z = t + b * Math.sin(theta)
      const yaw = Math.atan2(b * Math.cos(theta), a * Math.sin(theta))
      function packet(along, up, across) {
        return [
          Math.cos(yaw) * along + Math.sin(yaw) * across,
          -180 + up,
          -Math.sin(yaw) * along + Math.cos(yaw) * across,
        ]
      }
      const close = id === 'paddle'
      const stern = id === 'stern'
      const scope = id === 'scope-boat'
      const cabin = id === 'saloon'
      const camera = bend
        ? packet(-118, 85, 87)
        : close
          ? packet(5 - 21 * u, 5.138, 27)
          : stern
            ? packet(-89, 42 - 16 * u, 23)
            : scope
              ? packet(243 - 279 * u, 164, 346)
              : cabin
                ? packet(43 - 43 * u, 14, 32)
                : packet(78 - 77 * u, 21, 76)
      const centre = bend
        ? packet(-26, 5, 0)
        : close
          ? packet(-4, 4, 0)
          : stern
            ? packet(-41, 4, 0)
            : cabin
              ? packet(19 - 15 * u, 8.5, 0)
              : packet(0, 8, 0)
      fly(
        x,
        z,
        h + 180,
        scope ? 69 : bend ? 51 : stern ? 44 : close ? 31 : 34,
        camera,
        centre,
        id === 'boat-night' ? 1187 : 465,
      )
      break
    }
    case 'arch-shadow':
    case 'steel-shadow': {
      // Hold the embankment, pier feet and deck in frame at low Sun.
      const steel = id === 'steel-shadow'
      const i = Number(steel)
      const [s, t, k, h, left] = crossings[i]
      const speed = 13 + i * 1.52
      elapsed = (-left * Math.hypot(k, 1) + 150 - 137 * i) / speed + sec
      fly(
        s,
        t,
        h + 180,
        41,
        [219, -94, (steel ? 1 : -1) * 189 + u * 24],
        [0, -190, 0],
        steel ? 330 : 450,
      )
      break
    }
    case 'outer-pier':
    case 'train-fast':
    case 'coaches':
    case 'express':
    case 'portal':
    case 'scope-train':
    case 'abutment':
    case 'voussoirs':
    case 'girders': {
      const steel = id === 'girders'
      const i = id === 'outer-pier' ? 0 : steel ? 1 : 2
      const [s, t, k, h, left, right] = crossings[i]
      const scale = Math.hypot(k, 1)
      const speed = 13 + i * 1.52
      const start = id === 'train-fast' ? -637 : id === 'coaches' ? 50 : 19
      elapsed =
        id === 'portal'
          ? (91 - 137 * i) / speed + sec + ((right - left) * scale + 482) / speed
          : (-left * scale + 81 + start - 137 * i) / speed + sec
      const x = id === 'portal' ? left * scale + 10 + sec * speed : start + sec * speed
      const span = ((right - left) * scale + 72) / Math.ceil(((right - left) * scale + 72) / 55)
      const pier =
        left * scale -
        36 +
        span * (steel ? 2 : 1) * Math.round((36 - left * scale) / span / (steel ? 2 : 1))
      function track(along, up, across) {
        return [(-k * along + across) / scale, -190 + up, (-along - k * across) / scale]
      }
      const shallow = left * scale - 36 + 17 * span
      const scope = id === 'scope-train'
      const scene = {
        'train-fast': [track(x + 38, 125, 214), track(x - 68, -16, 0)],
        portal: [track(left * scale + 94, 10, 36 - 11 * u), track(left * scale + 52, 4.6, 0)],
        express: [track(x + 27, 8.356 + u * 5, -39), track(x - 14, 3.54, 0)],
        coaches: [track(11 + u * 18, 5.8, 28), track(7 + u * 18, 3.28, 0)],
        girders: [track(pier - 35 + u * 50, -7.226, 37), track(pier, -10.217, 0)],
        'outer-pier': [
          track(shallow + 12 - 20 * u, -34.2, 26 - 4 * u),
          track(shallow, -40.58, 4.7),
        ],
        abutment: [track(pier + 8, -21.45, 69 - 20 * u), track(pier, -34, 0)],
        voussoirs: [track(pier + 18 + u * 29, -13.1, 43), track(pier + 27, -14.53, 0)],
        'scope-train': [track(162 - 108 * u, 108, 321), track(x - 28, -5, 0)],
      }
      fly(s, t, h + 190, scope ? 69 : 44, ...scene[id], id === 'coaches' ? 1164 : 485)
      break
    }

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
    case 'pool':
    case 'rising':
    case 'moon-path': {
      // The rays point at the reflected bodies at Seeburg on 1 June.
      const evening = id === 'moon-path'
      const eye = [14 - 28 * u, -119, 0]
      const aim = id === 'pool' ? [0, -194, -21] : evening ? [13, -148, -61] : [-111, -135, 45]
      fly(3100, 3800, 550, 39, eye, aim, id === 'pool' ? 500 : evening ? 1290 : 264)
      break
    }
    case 'inshore':
      fly(-6920, 8727, 490, 49, [-4.3 + 4 * u, -95.48, 9 - 8.3 * u], [-5.7, -98, -25], 450)
      break
    case 'outlet':
      fly(302311, -3526, 890, 55, [6 - 16 * u, -86.79, 4], [32 - 16 * u, -89, 12], 397)
      break
    case 'turn-wake':
    case 'paddle-wake': {
      const turn = id === 'turn-wake'
      const [s, t, a, b, h] = sailings[turn ? 2 : 0]
      const phase = 1.79 + (turn ? 3.2 : 0)
      elapsed = (((turn ? 6.28 : 5.151) - phase) * a) / 10.4 + sec
      const angle = (elapsed * 10.4) / a + phase
      const yaw = Math.atan2(b * Math.cos(angle), a * Math.sin(angle))
      const [sx, sz] = [Math.cos(yaw), Math.sin(yaw)]
      const local = (x, z, y) => [x * sx + z * sz, y - 180, -x * sz + z * sx]
      fly(
        s + a * Math.cos(angle),
        t + b * Math.sin(angle),
        h + 180,
        41,
        turn ? local(-86 + 57 * u, 68, 186) : local(-136 + 33 * u, 36 - 11 * u, 45 - 16 * u),
        local(turn ? -58 : -32, 0, 2),
        500,
      )
      break
    }
    case 'shingle':
      fly(2890 + 24 * u, 2516, 462, 41, [-2, -65, 0], [-13, -70, 10], 464)
      break
    case 'valley-bay':
      fly(299755 + 74 * u, -9448, 935, 47, [18, -108, -2], [-38, -135, -61], 816)
      break
    case 'jetty': {
      const [s, t, k, h, left, right] = crossings[2]
      const scale = Math.hypot(1, k)
      const lo = left * scale - 36,
        width = (right - left) * scale + 72
      const step = width / Math.ceil(width / 55)
      const pier = (lo + step * Math.round(-lo / step)) / scale
      fly(s + k * pier, t + pier, h + 105, 40, [47 - 29 * u, -123, -22], [0, -147, 0], 863)
      break
    }
    case 'crag-bay':
      fly(299430 + 175 * u, -10825, 1160, 52, [0, -127, -338], [-19, -328, 108], 588)
      break
    case 'shoal':
      fly(2951 + 125 * u, 2352, 746, 40, [0, -125, 162], [-43, -283, -60], 588)
      break
    case 'speedwell':
      fly(299407 + 43 * u, -10850, 940, 49, [0, -116, 34], [-60, -133, -48], 606)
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
    ...(id.endsWith('-fast') && { realSeconds: elapsed / 20 }),
    utcMs: Date.UTC(1936, 5, 1, 0, minute) + Math.round(1000 * sec),
  }
}
