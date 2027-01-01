// The same chart positions, minute and optical axis for both revisions.
// Each pass is independent of the houses accepted by the current build.
import { observerAt } from '../src/passage/route.js'

export const settlements = {
  homesteads: 3,
  'homesteads-7': 3,
  'hill-farms': 3,
  rosenfeld: 4,
  'rosenfeld-plan': 3,
  'rosenfeld-7': 4,
  'rosenfeld-dusk': 3,
  'florian-plan': 3,
  'florian-7': 3,
  falkenau: 4,
  'west-bank': 4,
  'west-bank-7': 4,
  'west-bank-night': 4,
  'lark-west': 5,
  cathedral: 3,
  'cathedral-7': 3,
  'hotel-7': 3,
  'towers-7': 3,
  'hall-night': 3,
  'chalet-7': 3,
  'dairy-7': 3,
  'belfry-7': 3,
  'belfry-night': 3,
  'cathedral-night': 4,
  'lark-farms': 4,
  'lark-church': 4,
  'lark-city': 5,
}

export const settlementReel = [
  'homesteads',
  'lark-farms',
  'rosenfeld-plan',
  'rosenfeld-7',
  'belfry-7',
  'lark-church',
  'falkenau',
  'towers-7',
  'lark-city',
  'hall-night',
  'cathedral-night',
]

export function settlementPose(id, u) {
  const seconds = settlements[id] * u
  const p = u - 0.5
  const ship = { heading: 90, pitch: 0, roll: 0 }
  let plane,
    eye,
    aim,
    fov,
    zoom = 1,
    minute = 536
  // Point from a moving airship at a fixed chart location. East is -X,
  // north +Z. The origin is just below the keel, outside the gondola.
  function look(s, t, h, east, south, above, lens = 53, mag = 1, utc = 536) {
    Object.assign(ship, { s: s + east, t: t + south, altitude: h + above + 48 })
    eye = [0, -48, 0]
    aim = [east, -48 - above, south]
    fov = lens
    zoom = mag
    minute = utc
  }
  function fly(s, t, altitude, yaw, pitch, bank, utc = 536) {
    Object.assign(ship, { s: 42498.53 + seconds * 30, t: -631, altitude: 2052 })
    plane = { s, t, altitude, yaw, pitch, bank, seconds }
    fov = 54
    minute = utc
  }
  switch (id) {
    case 'homesteads':
      look(35337, 742, 582, 47 + 90 * p, 210, 345, 50)
      break
    case 'homesteads-7':
      look(35337, 742, 584, -440 + 90 * p, 830, 480, 68, 7)
      break
    case 'hill-farms':
      look(38640, -2909, 755, -390 + 90 * p, 470, 510, 52)
      break
    case 'rosenfeld':
      look(36500, -720, 565, -275 + 120 * p, 547, 610, 50)
      break
    case 'rosenfeld-plan':
      look(36500, -720, 565, 0, 45 + 55 * p, 785, 52)
      break
    case 'rosenfeld-7':
      look(36500, -720, 586, 90 + 120 * p, 760, 325, 69, 7, 850)
      break
    case 'rosenfeld-dusk':
      look(36500, -720, 565, -275 + 90 * p, 547, 610, 50, 1, 1185)
      break
    case 'florian-plan':
      look(112000, -720, 1369, 0, 37 + 45 * p, 744, 52)
      break
    case 'florian-7':
      look(112000, -720, 1389, 240 + 90 * p, 635, 170, 68, 7, 473)
      break
    case 'falkenau':
      look(151000, -120260, 960, -23 + 120 * p, 1990, 1360, 50)
      break
    // Densest 650 m square on the 25 m census grid, south of the cathedral.
    case 'west-bank':
    case 'west-bank-night':
      look(150300, -119650, 968, -118 + 120 * p, 366, 424, 53, 1, id === 'west-bank' ? 510 : 1265)
      break
    case 'west-bank-7':
      look(150300, -119650, 978, -290 + 120 * p, 865, 240, 68, 7, 834)
      break
    case 'lark-west':
      fly(150182 + 244 * p, -119679 + 67 * p, 1047 - 17 * u, 0.268, -0.07, 0.23 - 0.29 * u, 511)
      break
    case 'cathedral':
    case 'cathedral-night':
      look(150375, -120458, 971, 402 + 90 * p, 487, 351, 52, 1, id === 'cathedral' ? 531 : 1265)
      break
    case 'hotel-7':
      look(151476, -119747, 1002, -757 + 90 * p, 465, 214, 68, 7, 495)
      break
    case 'towers-7':
    case 'hall-night':
      look(150375, -120458, 1001, 360 + 90 * p, 770, 181, 68, 7, id === 'hall-night' ? 1249 : 510)
      break
    case 'chalet-7':
      look(36517, -706, 574, 167 + 62 * p, -212, 74, 68, 7, 522)
      break
    case 'belfry-7':
    case 'belfry-night':
      look(36509, -712, 590, 242 + 61 * p, -277, 79, 68, 7, id === 'belfry-7' ? 510 : 1240)
      break
    case 'dairy-7':
      look(36457, -713, 575, -207 + 62 * p, -151, 60, 68, 7, 812)
      break
    case 'cathedral-7':
      look(150550, -120470, 977, 317 + 90 * p, 623, 168, 68, 7, 881)
      break
    case 'lark-farms':
      fly(35314 + 187 * p, 773 - 32 * p, 626 - 5 * u, -0.17, -0.025, -0.18 + 0.36 * u, 565)
      break
    case 'lark-church':
      fly(36403 + 197 * p, -659 - 17 * p, 644 - 13 * u, -0.086, -0.063, 0.23 - 0.37 * u, 535)
      break
    case 'lark-city':
      fly(150284 + 245 * p, -120282 - 53 * p, 1041 - 16 * u, -0.213, -0.064, -0.12 - 0.18 * u, 513)
      break
    default:
      throw Error('Unknown settlement ' + id)
  }
  return {
    ship,
    eye,
    aim,
    fov,
    zoom,
    plane,
    observer: observerAt(ship),
    utcMs: Date.UTC(1936, 5, plane ? 2 : 1, 0, minute) + Math.round(seconds * 1000),
    elapsed: 4389.836 + seconds,
    realSeconds: 326.7 + seconds,
  }
}
