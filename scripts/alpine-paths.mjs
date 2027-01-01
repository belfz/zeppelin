// Chapter two of the scenery replay. The camera moves through world metres
// on a fixed clock, never relative to the terrain of the build under test.
// Ship and Lark take separate pages so both start with the correct flight rig.
import seeburg from '../docs/passage/shores/seeburg.json' with { type: 'json' }
import valdora from '../docs/passage/shores/valdora.json' with { type: 'json' }
import { observerAt, ports } from '../src/passage/route.js'
import { settlements, settlementPose } from './settlement-paths.mjs'

export const alpine = {
  ...settlements,
  window: 3,
  'window-7': 3,
  'village-7': 3,
  orchard7: 3,
  crops: 3,
  sward: 3,
  cliff: 3,
  'field-pan': 7,
  grove: 3,
  'grove-7': 3,
  'grove-orbit': 5,
  'dense-stand': 4,
  'dense-7': 4,
  'forest-floor': 3,
  'west-7': 4,
  'pine-scrub': 3,
  'field-roses': 3,
  'field-grass': 3,
  scree: 3,
  'forest-return': 4,
  'lark-glade': 7,
  'rail-bed': 3,
  'rail-head': 3,
  'east-rail': 3,
  'gate-seeburg': 3,
  'gate-valdora': 3,
  'seeburg-fix': 3,
  'valdora-fix': 3,
  'gate-falkenau': 3,
  'customs-road': 3,
  'rail-crossing': 3,
  'cliff-night': 3,
  'cliff-morning': 3,
  'over-farms': 3,
  'rail-7': 3,
  'wheel-track': 3,
  shoreline: 4,
  'rocky-cut': 3,
  'rocky-ledges': 4,
  'rocky-moon': 3,
  'west-ledges': 3,
  'shingle-close': 3,
  'lark-shore': 5,
  'lark-rail': 4,
  'lark-bend': 4,
  'raise-glasses': 4,
  'pass-20': 3,
  hayfield: 3,
  folds: 3,
  'north-dusk': 3,
  'white-rock': 3,
  'lark-river': 4,
  'lark-grass': 3,
  'lark-slope': 3,
  'lark-rise': 7,
  'rock-turn': 4,
  'seam-close': 3,
  'east-rim': 3,
  'east-moon': 3,
  'east-high': 3,
  'lark-snow': 3,
  'lark-forest': 3,
  'lark-water': 3,
  'lark-face': 3,
}
const approaches = { 'seeburg-fix': seeburg.state, 'valdora-fix': valdora.state }
export const crew = (name) =>
  !(name in alpine)
    ? null
    : name in approaches
      ? name
      : name.startsWith('lark-')
        ? 'lark'
        : 'voyage'

// Pan over the precise position in each published lake save. The live
// runs in regional-profile separately let the same two voyages advance.
function arrival(id, u) {
  const { ship, clock, elapsed, steps } = approaches[id]
  const west = id === 'seeburg-fix'
  const az = (((west ? 44 : 39) + 17 * (u - 0.5)) * Math.PI) / 180
  const down = ((west ? 14 : 16) * Math.PI) / 180
  const range = west ? 509 : 520
  const aim = [-69, -96, -77]
  return {
    ship,
    observer: observerAt(ship),
    utcMs: clock.utcMs,
    elapsed,
    realSeconds: steps / 60,
    fov: 52,
    zoom: 1,
    aim,
    eye: [
      aim[0] + range * Math.cos(az) * Math.cos(down),
      aim[1] + range * Math.sin(down),
      aim[2] - range * Math.sin(az) * Math.cos(down),
    ],
  }
}

export function alpinePose(id, u) {
  if (id in settlements) return settlementPose(id, u)
  if (id in approaches) return arrival(id, u)
  const scale = id === 'pass-20' ? 20 : 1
  const seconds = alpine[id] * u
  const time = seconds * scale
  const ship = {
    s: 129838.3058391452 + time * 30,
    t: 0,
    altitude: 2050,
    heading: 90,
    pitch: 0,
    roll: 0,
  }
  let utc = Date.UTC(1936, 5, 1, 5, 43, 9, 836)
  let eye, aim, walk, plane
  let zoom = 1,
    fov = 69
  function move(s, t, altitude, lens, origin, target, minute) {
    Object.assign(ship, { s, t, altitude })
    eye = origin
    aim = target
    fov = lens
    utc = Date.UTC(1936, 5, 1, 0, minute)
  }
  // Companion continues east at 108 km/h. Transform both fixes through
  // the carrier frame with its axes exactly aligned with the survey.
  function pass(s, t, altitude, yaw, pitch, bank, minute) {
    Object.assign(ship, { s: 42498.53 + time * 30, t: -631, altitude: 2052 })
    plane = { s, t, altitude, yaw, pitch, bank, seconds }
    utc = Date.UTC(1936, 5, 2, 0, minute)
    fov = 54
  }
  switch (id) {
    case 'window':
    case 'window-7':
    case 'village-7':
    case 'raise-glasses':
      // Same saved seat and angular path for both magnifications.
      walk = {
        x: 76.72,
        y: 11.93,
        level: null,
        onBridge: false,
        yaw: 0.055 - 0.068 * u,
        pitch: -0.37 + 0.042 * u,
      }
      if (id === 'village-7') {
        // Pan across the hillside settlement in the pane to the right.
        walk.yaw = 0.532 + 0.06 * u
        walk.pitch = -0.332 + 0.03 * u
      }
      zoom = id === 'window-7' || id === 'village-7' ? 7 : 1
      break
    case 'orchard7':
    case 'crops':
      ship.s = 36080 + time * 30
      ship.t = 710
      ship.altitude = 897
      walk = {
        x: 76.72,
        y: 11.93,
        level: null,
        onBridge: false,
        yaw: 0.032 - 0.16 * u,
        pitch: -0.47 + 0.025 * u,
      }
      zoom = id === 'orchard7' ? 7 : 1
      utc = Date.UTC(1936, 5, 1, 9, 50)
      break
    case 'field-pan': {
      // Continuous approach through the former 510 m and 165 m fades,
      // then pull back while raising the optics over the same plot.
      const distance = 374 + 264 * Math.cos(Math.PI * 2 * u)
      const k = Math.max(0, Math.min(1, (u - 0.61) * 5))
      move(
        36200,
        1710,
        518 + 0.6 * distance + 50,
        44,
        [distance * 0.8, -50, 0],
        [0, -50 - 0.6 * distance, 46 * Math.sin(u * Math.PI * 2)],
        590,
      )
      zoom = 1 + 6 * k * k * (3 - 2 * k)
      break
    }
    case 'grove':
    case 'grove-7':
      move(15000 + 65 * u, -682, 757, 44, [-25, -51, 36], [-450, -270, 162], 765)
      zoom = id === 'grove' ? 1 : 7
      break
    // Two high-count frusta from the 1800 px tree-population scan.
    // The ships stay above the camera and outside the photograph.
    case 'dense-stand':
      move(302067, -2591, 966, 54, [0, -48, 0], [-139, -88, -118 + u * 76], 648)
      break
    case 'dense-7':
      move(51838, -4619, 1176, 68, [0, -48, 0], [427 + u * 76, -338, -805], 695)
      zoom = 7
      break
    // The Seeburg sapling sits where the 96 m mesh differs by 5.15 m
    // from an elevation sample at its root.
    case 'west-7':
      move(
        6267.24 + 420 * (u - 0.5),
        -2542.28,
        998,
        68,
        [0, -48, 0],
        [3840 + 420 * (u - 0.5), -402, 0],
        552,
      )
      zoom = 7
      break
    case 'field-roses':
      move(17658 + 7 * u, 1857.875, 456, 59, [-1.5, -30.4, -4.1], [0, -31.4, 0], 552)
      break
    case 'field-grass':
      move(15527.25 + 6 * u, 1172.125, 499, 54, [-2, -29.8, -5.3], [0, -30.9, 0], 509)
      break
    case 'pine-scrub':
      move(15450.875, -875.125, 517, 66, [-5 + 9 * u, -30, -6.8], [0, -32.4, 0], 680)
      break
    case 'scree':
      move(36132.875, 1746.875, 548, 60, [5, -29.7, -3 + u * 6], [0, -30.9, 0], 578)
      break
    case 'forest-floor':
      move(15442 + 7 * u, -830, 550, 76, [0, -66, 0], [-18, -62, 18 - 24 * u], 552)
      break
    case 'forest-return': {
      const turn = Math.PI * u
      move(
        302206,
        -2511,
        924,
        58,
        [84 * Math.cos(turn), -53, 65 * Math.sin(turn)],
        [0, -65, 0],
        752,
      )
      break
    }
    case 'lark-glade':
      pass(
        302085 + time * 46,
        -2511,
        887.5 - 10.5 * u,
        0,
        -0.0326,
        -0.15 * Math.sin(Math.PI * u),
        540,
      )
      break
    case 'grove-orbit': {
      const arc = Math.PI * u
      move(15442, -830, 594, 49, [74 * Math.cos(arc), -79, 74 * Math.sin(arc)], [0, -103, 0], 765)
      break
    }
    case 'east-rail': {
      // Inspect a 128 mm running strip at 300 km from the origin,
      // with the camera looking along the outside edge of the curve.
      const d = 8 * (u - 0.5)
      move(
        300032 - 0.47 * d,
        -9652.36 + 0.88 * d,
        837,
        56,
        [-1.56, -35.2, -0.82],
        [4, -36.9, -9],
        420,
      )
      break
    }
    case 'rail-head': {
      // Walk beside the right rail in the low sun. The first sleeper
      // is visible at about a metre. The arches remain in the distance.
      const d = 14 * (u - 0.5)
      move(36180 + d, 2001.52 - d * 0.392, 570, 54, [-0.5, -64.25, -2.14], [-8, -65.56, 2.95], 378)
      break
    }
    case 'gate-seeburg':
    case 'gate-valdora':
    case 'gate-falkenau': {
      // Freeze the original shed centres for both revisions.
      const port = ports[id.slice(5)]
      const { s: a, t: b } = port.axis,
        sign = a > 0 ? 1 : -1
      const m = 111 + 24 * u
      const s = port.s - 65.5 * a + m * b * sign
      const t = port.t - 65.5 * b - m * a * sign
      move(
        s,
        t,
        port.elevation + 82,
        49,
        [0, -65, 0],
        [(m - 84) * b * sign, -82, -(m - 84) * a * sign],
        532,
      )
      break
    }
    case 'customs-road': {
      const m = 269 + 32 * u,
        x = 43.7 + 32 * Math.sin(0.02 * m)
      move(x, -m, 490, 47, [3, -68, -3], [x - 43.7 - 32 * Math.sin(0.02 * (m - 25)), -74, -25], 543)
      break
    }
    case 'rail-crossing':
      move(36740 + 24 * u, 1797 - u * 7, 575, 58, [4, -64, -3], [-57, -60, 26], 577)
      break
    case 'over-farms':
      move(17716 + 74 * u, 1870, 620, 51, [0, -123, 0], [-4, -195, 1], 557)
      break
    case 'cliff-morning':
    case 'cliff-night':
      move(
        150620 + 130 * u,
        2580,
        2400,
        51,
        [-5, -69, 0],
        [-134, -10, -219],
        id === 'cliff-night' ? 1290 : 275,
      )
      break
    case 'rail-bed':
    case 'wheel-track': {
      const track = id === 'rail-bed'
      const t = 2013 - u * 24 - (track ? 0 : 59)
      move(36150 + 62 * u, t, 570, 48, [-6, track ? -62.3 : -63, -3], [-38, -65.7, 15], 590)
      break
    }
    case 'rail-7':
      move(35850 + 65 * u, 2250, 770, 57, [0, -46, 0], [-400, -266, 305 + u * 25], 590)
      zoom = 7
      break
    case 'shoreline':
      move(2790 + 169 * u, 2522 - 22 * u, 486, 47, [0, -90, -8], [-59, -93.3, 16], 410)
      break
    case 'rocky-ledges':
    case 'rocky-moon':
    case 'west-ledges':
    case 'shingle-close': {
      // Fixed dry normals at three chart-zero crossings. Follow the
      // tangent from just above the water, looking partly up the bank.
      const west = id === 'west-ledges',
        low = id === 'shingle-close'
      const [x, z, y, nx, nz] = west
        ? [-337, 10250, 392, 0.497, 0.868]
        : low
          ? [2950, 2499, 392, -0.085, -0.996]
          : [299387, -10906, 800, 0.33, -0.944]
      const along = (u - 0.5) * 68
      const range = low ? 5.5 : 9
      move(
        x + nz * along - range * nx,
        z - nx * along - range * nz,
        y + 90,
        56,
        [0, low ? -88.5 : -86.85, 0],
        [-30 * nz - 14 * nx, low ? -89.3 : -88.28, 30 * nx - 14 * nz],
        id === 'rocky-moon' ? 1290 : west ? 969 : low ? 320 : 868,
      )
      break
    }
    case 'lark-shore':
      pass(
        299270 + time * 43.42,
        -10935 + time * 15.18,
        834,
        0.336,
        -0.005,
        -0.22 * Math.sin(Math.PI * u),
        889,
      )
      break
    case 'rocky-cut':
      move(299745 + 86 * u, -9446, 911, 49, [-3, -104, -5], [-37, -110, -54], 780)
      break
    case 'lark-rail':
      pass(36060 + 45 * time, 2058 - 17.5 * time, 522, -0.371, -0.048, -0.11 + 0.15 * u, 551)
      break
    case 'lark-bend':
      pass(
        2620 + 49 * time,
        2488 - 14 * u - 17 * u * u,
        411,
        -0.057 - 0.18 * u,
        -0.026,
        -0.23 * Math.sin(Math.PI * u),
        471,
      )
      break
    case 'east-rim':
    case 'east-moon':
    case 'east-high': {
      const high = id === 'east-high'
      // A neighbouring, east-facing shelf lit directly by the morning Sun.
      const cross = 155 + 88 * u
      const x = 33 + 95 * u
      move(
        149164 + x,
        -5960 + cross,
        2423,
        51,
        [0, high ? 199 : -59, 0],
        [x, 0, cross],
        id === 'east-moon' ? 1290 : 315,
      )
      break
    }
    case 'rock-turn':
    case 'seam-close': {
      // A closer look at the ledges. Sweep through the change of
      // dominant texture axis, then pull away through the mip levels.
      const close = id === 'seam-close'
      const s = 150918 + (close ? 14 : 78) * u
      const range = close ? 5 : 12 + 80 * u * u
      move(s, 2640 - range, 2445, 52, [1, -83, 0], [9 - u * 41, -74, -22 - range], 308)
      break
    }
    case 'sward':
      move(17657 + 94 * u, 1800, 478, 52, [-153, -46, 3], [-236, -52, -42 + 72 * u], 534)
      break
    case 'cliff':
      move(150620 + 130 * u, 2580, 2400, 51, [-5, -69, 0], [-134, -10, -219], 468)
      break
    case 'pass-20':
      move(149920 + time * 30, -160, 2050, 49, [-94, -57, 8], [-1270, -306, -640 + 120 * u], 310)
      break
    case 'hayfield':
      move(36112 + 120 * u, 710, 903, 53, [-87, -57, 55], [-512, -271, -361 + 165 * u], 590)
      break
    case 'folds':
      move(150470 + 94 * u, 1920 + 420 * u, 2550, 50, [0, -67, 12], [-250, -212, -520], 391)
      break
    case 'white-rock':
      move(151080 + 178 * u, 4380, 3330, 52, [5, -52, 8], [-238, -292, -300], 485)
      break
    case 'north-dusk':
      move(151000, -114700 - time * 30, 1800, 52, [70, -35, 96], [-26, -610, 4050], 1115)
      break
    case 'lark-river':
      pass(36520 + 51 * time, 2048 - time * 6, 535, -0.118, 0, -0.12 + 0.16 * u, 542)
      break
    case 'lark-grass':
      pass(17710 + 46 * time, 1800, 462, 0, -0.02, 0.1 * u, 556)
      break
    case 'lark-slope':
      pass(150500 + 50 * time, 2750, 2452, 0.02, 0.065, -0.19 * Math.sin(Math.PI * u), 471)
      break
    case 'lark-rise': {
      const along = 346 - 60 * u
      const across = 133 - 344 * u
      pass(
        154626 + 346 * u - 30 * u * u,
        2370 + 133 * u - 172 * u * u,
        1981 + 9 * u + 121 * u * u,
        Math.atan2(across, along),
        Math.atan2(9 + 242 * u, Math.hypot(along, across)),
        -0.12 - 0.58 * Math.sin(Math.PI * u),
        483,
      )
      break
    }
    case 'lark-snow':
      pass(151870 + 48 * time, 3970 + 3 * time, 2737, 0.062, -0.022, -0.16, 558)
      break
    case 'lark-forest':
      pass(15345 + 46 * time, -826 - 1.6 * time, 510, -0.035, -0.05, 0.14 - 0.18 * u, 723)
      break
    case 'lark-face':
      pass(154700 + 49 * time, 2400 + 2.6 * time, 1988, 0.053, -0.015, 0.15, 483)
      break
    case 'lark-water':
      pass(2858 + 49 * time, 2500 - 11 * time, 420, -0.22, -0.062, 0.05, 452)
      break
    default:
      throw Error('Unknown Alpine view ' + id)
  }
  return {
    ship,
    eye,
    aim,
    fov,
    zoom,
    walk,
    plane,
    observer: observerAt(ship),
    utcMs: utc + Math.round(1000 * time),
    elapsed: 4389.836 + time,
    realSeconds: 326.7 + seconds,
  }
}

export async function aboard(page, handle, rig) {
  const lark = rig === 'lark'
  const save =
    rig in approaches
      ? 'passage/shores/' + rig.slice(0, -4)
      : lark
        ? 'scout/freight/02-free-flight'
        : 'passage/bookmarks/02-silver-pass'
  await page.evaluate(() => lounge.passage.enter('load'))
  await page.setInputFiles('#trip-import', 'docs/' + save + '.json')
  await page.waitForSelector(lark ? '#quadrant' : '#route-card', { timeout: 45000 })
  await page.evaluate(() => {
    lounge.passage.trip.clock.frameDelta = () => 0
    lounge.walk.releaseMouse()
  })
  if (!lark) return
  await handle.press('e')
  await page.evaluate(() => lounge.walk.releaseMouse())
  await handle.stop('Scout bay')
  await page.waitForSelector('#ladder:has-text("Launch the Lark")')
  await handle.press('e')
  await page.waitForSelector('body.flying #sortie')
  await handle.advance(11)
  await page.evaluate(() => {
    const f = lounge.flight
    if (f.phase !== 'flying' || f !== lounge.passage.trip.sortie)
      throw Error('Expected free flight')
    f.carrier.toChart.identity()
    f.speed = 46.4
  })
}
