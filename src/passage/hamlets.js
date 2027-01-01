import { clamp, mix, ramp } from './route.js'

const tile = [0x904635, 0xab6850, 0x6a4841, 0x734939, 0x47474a, 0x73605a, 0x9b5738]
const fruit = [0x648036, 0x607238, 0x507427, 0x405e39]

// Chart coordinates run east and south. In this frame u runs along
// the eaves and v is positive towards the back garden.
function offset([s, t], angle, u, v) {
  const c = Math.cos(angle),
    k = Math.sin(angle)
  return [s + u * c + v * k, t + v * c - u * k]
}

function bend([x, y], [a, b], bow) {
  const length = Math.hypot(a - x, b - y)
  const n = Math.ceil(length / 55)
  const path = [[x, y]]
  for (let i = 1; i < n; i++) {
    const f = i / n
    const k = (4 * bow * f * (1 - f)) / length
    path.push([mix(x, a, f) + (y - b) * k, mix(y, b, f) + (a - x) * k])
  }
  path.push([a, b])
  return path
}

// Walk both ways along one shelf. Ease the next turn towards the
// same height, limiting the detour around local bumps in the survey.
function terrace(start, west, east, height, grade, rand) {
  const path = [start]
  const level = height(start)
  for (const sign of [-1, 1]) {
    let [u, v] = start
    let turn = 0
    for (let i = 0; i < (sign < 0 ? west : east); i++) {
      u += sign * (46 + rand() * 14)
      const rise = height([u, v]) - level
      turn = turn * 0.38 - clamp(rise / grade, -24, 24) * 0.62 + 6 * (rand() - 0.5)
      v += turn
      if (sign < 0) path.unshift([u, v])
      else path.push([u, v])
    }
  }
  return path
}

// Draw in the local street frame and convert each line once. The same
// points then guide the painter, the lot frontages and the road reserves.
function streetPlan(s, t, big, yaw, { elevation }, rand) {
  const east = (elevation(s + 80, t) - elevation(s - 80, t)) / 160
  const south = (elevation(s, t + 80) - elevation(s, t - 80)) / 160
  const grade = Math.hypot(east, south)
  const style = grade > 0.15 ? 'terraces' : rand() < 0.48 ? 'fork' : 'valley'
  if (style === 'terraces') yaw = Math.atan2(east, south)
  const centre = [s, t]
  const chart = ([x, y]) => offset(centre, yaw, x, y)
  const across = big ? -24 : 0
  const green = style === 'fork' ? [across, 0] : [0, across]
  const square = chart(green)
  const radius = (big ? 12 : 7) + 4 * rand()
  const roads = [],
    streets = []
  const swing = (span) => span * (2 * rand() - 1)
  const side = rand() < 0.5 ? -1 : 1
  function lane(points, width, farm = false) {
    const line = points.map(chart)
    for (let i = 1; i < line.length; i++) roads.push([...line[i - 1], ...line[i], width])
    streets.push({ line, width, farm })
  }
  function through(points, middle, width) {
    // Both the valley and hillside roads pass in front of the church.
    // Keep the first bend clear of the long nave beside the tower.
    if (big) {
      const next = points[middle + 1]
      next[1] = Math.min(next[1], -13)
    }
    lane(points, width, true)
  }

  if (style === 'terraces') {
    const height = (p) => elevation(...chart(p))
    const shelf = (p, west, east) => terrace(p, west, east, height, grade, rand)
    const west = big ? 6 : 2
    const main = shelf(green, west, west + 1)
    through(main, west, big ? 7 : 5)
    // The paths up from the valley cut diagonally across the slope.
    for (const k of big ? [-1, 1] : [side]) {
      const start = [swing(big ? 85 : 79), across + k * (80 + rand() * 31)]
      const left = big ? 3 + Math.floor(3 * rand()) : 1
      const upper = shelf(start, left, big ? 3 + Math.floor(3 * rand()) : 1)
      lane(upper, 5, big && k < 0 && rand() < 0.6)
      const a = k < 0 ? 1 : main.length - 2
      const b = k < 0 ? 0 : upper.length - 1
      lane(bend(main[a], upper[b], k * (18 + rand() * 24)), 4)
      if (big) {
        lane(bend(main[west + 2 * k], upper[left + 2 * k], swing(18)), 4)
        if (k === side) {
          const [x, y] = upper[left - k]
          lane(bend([x, y], [x - k * 159, y + k * 85], swing(38)), 4, true)
        }
      }
    }
  } else if (style === 'fork') {
    const approach = bend(green, big ? [-340, swing(115)] : [-143, swing(42)], swing(big ? 64 : 24))
    lane(approach, big ? 8 : 6, true)
    const arms = []
    for (const k of [-1, 1]) {
      const tip = big
        ? [230 + swing(91), k * (236 + swing(74))]
        : [94 + swing(44), k * (84 + swing(43))]
      const arm = [green, ...bend([26, k * (40 + rand() * 15)], tip, swing(big ? 48 : 16))]
      lane(arm, k === side ? 6 : 5, k === side && (big || rand() < 0.36))
      arms.push(arm)
      if (big) {
        const [x, y] = arm[2]
        const spur = bend(arm[2], [x - 130 + swing(50), y + k * (132 + swing(69))], swing(45))
        lane(spur, 5)
        if (k === side) lane(bend(spur[2], [x + 62, y + k * 204], swing(25)), 4)
      }
    }
    if (big) {
      // Join the arms behind the church, then carry on to the pastures.
      const link = bend(arms[0][3], arms[1][3], -45)
      lane(link, 5)
      lane(bend(link[Math.floor(link.length / 2)], [345, swing(75)], swing(32)), 5, true)
      lane(bend(approach[3], [-246, side * 196], swing(42)), 4)
      if (rand() < 0.64) lane(bend(approach[2], [-220, -side * 115], swing(22)), 4)
    }
  } else {
    const reach = big ? 7 : 3
    const pace = big ? 58 : 49
    const wave = big ? 0.62 + rand() * 0.34 : 0.88 + rand() * 0.61
    const arc = side * (big ? 27 + rand() * 15 : 11 + rand() * 13)
    const drift = swing(big ? 28 : 15)
    const main = []
    for (let i = -reach; i <= reach; i++) {
      const phase = i * wave
      const y = arc * (1 - Math.cos(phase)) + drift * Math.sin(phase * 0.66)
      main.push([i * pace, across + y])
    }
    through(main, reach, big ? 8 : 6)
    if (big) {
      const chord = (main[3][1] + main[10][1]) / 2
      const byway = bend(main[3], main[10], across - chord - side * (90 + rand() * 49))
      lane(byway, 5)
      lane(bend(byway[3], [-167 + swing(88), -side * 250], swing(23)), 4, true)
      lane(bend(byway[5], [298 + swing(51), -side * 109], swing(32)), 4)
      for (const k of [-1, 1]) {
        const [x, y] = main[reach + 2 * k]
        const spur = bend([x, y], [x + k * swing(93), y + side * (176 + swing(40))], swing(36))
        lane(spur, 5)
        lane(bend(spur[2], [k * (305 + swing(53)), y + side * (103 + swing(49))], swing(22)), 4)
      }
    } else {
      const i = rand() < 0.5 ? 2 : 4
      lane(bend(main[i], [swing(123), -side * (76 + rand() * 59)], swing(23)), 4)
      if (rand() < 0.3) lane(bend(main[6 - i], [swing(78), side * 99], swing(16)), 4)
    }
  }

  return { style, yaw, side, square, radius, roads, streets }
}

// The district awards each plot in order. Prefer the church, then
// street frontages and farms, then fit outbuildings into the gaps.
export function hamlet(s, t, big, heading, relief, rand) {
  const { style, yaw, side, square, radius, roads, streets } = streetPlan(
    s,
    t,
    big,
    heading,
    relief,
    rand,
  )
  const houses = [],
    trees = [],
    barns = []
  if (big) {
    houses.push([1, s, t, 13, 51, 13, yaw, 0x445159])
    houses.push([5, ...offset([s, t], yaw, 22, 0), 24, 20, 15, yaw, 0x7d382b])
  }
  // Even a small green needs room for a New Year launch.
  const apron = Math.max(radius, 12)
  const swing = (span) => span * (2 * rand() - 1)
  const pick = (palette) => palette[Math.floor(rand() * palette.length)]
  const local = pick(tile)
  const roof = () => (rand() < 0.37 ? local : pick(tile))
  function orchard(p, a, rows, columns) {
    const pitch = 8 + rand() * 3
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < columns; j++) {
        const tree = offset(p, a, pitch * (j - (columns - 1) / 2) + swing(1), i * pitch + swing(1))
        const h = 7 + rand() * 6
        trees.push([2, ...tree, h * 0.77, h, h * 0.77, swing(3), pick(fruit)])
      }
    }
  }
  function barn(p, a) {
    barns.push([4, ...p, 9 + rand() * 10, 7 + rand() * 5, 7 + rand() * 6, a + swing(0.18), roof()])
  }
  for (const { line, width, farm } of streets) {
    // Measure along the kerb, carrying each unused part of a lot round
    // the bend. The two sides of the street have independent frontages.
    const lengths = line.slice(1).map(([x, z], i) => Math.hypot(x - line[i][0], z - line[i][1]))
    const length = lengths.reduce((a, b) => a + b)
    const end = length - (farm ? Math.min(length * 0.45, 54 + rand() * 42) : 0)
    for (const k of [-1, 1]) {
      let u = rand() * 9,
        start = 0,
        i = 0
      let group = 0,
        setback = 0
      while (u + 12 < end) {
        while (u + 10 > start + lengths[i]) start += lengths[i++]
        const [x, z] = line[i]
        const a = Math.atan2(z - line[i + 1][1], line[i + 1][0] - x)
        const facing = a + (k === 1 ? 0 : Math.PI)
        const [px, pz] = offset(line[i], a, u + 10 - start, 0)
        const distance = Math.hypot(px - s, pz - t)
        const edge = ramp(big ? 82 : 28, big ? 310 : 143, distance)
        if (!group) {
          // Several neighbours share a building line. Farther out, a
          // small orchard or a gap in the verge separates the groups.
          if (rand() < edge * 0.34) {
            orchard(offset([px, pz], facing, 0, 12), facing, 2 + Math.floor(3 * rand()), 2)
            u += 20 + rand() * 17
            continue
          }
          group = 1 + Math.floor(rand() * 4)
          setback = 1.8 + rand() * (2 + 11 * edge)
        }
        const town = big && rand() < 0.33 * (1 - edge)
        const endOn = !town && rand() < 0.2
        const w = town ? 18 + rand() * 9 : 13 + rand() * 10
        const d = town ? 14 + rand() * 5 : 10 + rand() * 5
        const h = town ? 17 + rand() * 8 : 10 + rand() * 7
        const frontage = (endOn ? d : w) * 0.56
        const depth = (endOn ? w : d) * 0.56
        const p = offset(line[i], a, u + frontage - start, 0)
        u += 2 * frontage + 1.6 + 2.5 * rand()
        group--
        if (!group) u += rand() * (5 + 29 * edge)
        const verge =
          Math.hypot(p[0] - square[0], p[1] - square[1]) < apron + frontage ? apron : width / 2
        const house = offset(p, facing, 0, verge + depth + setback + rand() * 1.8)
        const angle = facing + (endOn ? Math.PI / 2 : 0) + swing(0.043 + 0.1 * edge)
        const bed = 9 + 12 * rand()
        const garden = [...offset(house, facing, 0, depth + bed / 2), 2 * frontage, bed, facing]
        houses.push([town ? 3 : 0, ...house, w, h, d, angle, roof(), garden, p])
        if (!town && rand() < 0.17 + edge * 0.23)
          barn(offset(house, facing, swing(13), depth + 16 + rand() * 7), facing + Math.PI / 2)
        if (rand() < 0.29 + edge * 0.35)
          orchard(offset(house, facing, swing(10), depth + 10), facing, 1, rand() < 0.4 ? 2 : 1)
      }
    }
    if (farm) {
      const [x, y] = line.at(-2),
        p = line.at(-1)
      const angle = Math.atan2(y - p[1], p[0] - x)
      const door = angle + Math.PI / 2 + swing(0.21)
      const yard = offset(p, angle, 17 + rand() * 5, swing(8))
      houses.push([0, ...yard, 18 + rand() * 6, 12 + rand() * 5, 14, door, roof(), null, p])
      barn(offset(p, angle, -14, side * (17 + rand() * 8)), angle + (side < 0 ? Math.PI : 0))
      if (rand() < 0.55) barn(offset(p, angle, 5, -side * 28), door)
      orchard(offset(p, angle, -23, -side * 16), angle + (side > 0 ? Math.PI : 0), 2, 3)
    }
  }
  return { style, roads, houses: houses.concat(barns), trees, squares: [[...square, radius]] }
}
