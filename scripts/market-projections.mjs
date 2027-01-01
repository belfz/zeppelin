// Reproduce #219's first proposal. This is a fixed comparison for later
// catalogues, independent of which parts are currently on the shelves.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { sample } from '../src/seed.js'
import { flow, fuelCharge } from '../src/passage/accounts.js'

const propulsion = ['engine-1', 'tank-1', 'engine-2', 'tank-2']
const controls = ['boreas-1', 'boreas-2', 'sight']
const prices = {
  trim: 280,
  'boreas-1': 300,
  'boreas-2': 900,
  sight: 240,
  'engine-1': 4000,
  'tank-1': 1400,
  'engine-2': 8000,
  'tank-2': 2800,
}
export const careers = {
  mixed: {
    initial: ['optics', 'machinery', 'valley', 'alpine'],
    repeat: ['machinery', 'alpine', 'valley', 'ridge'],
    purchases: ['trim', ...controls, ...propulsion],
    published: [8, 9, 19, 21],
  },
  heavy: {
    initial: ['optics'],
    repeat: ['machinery'],
    purchases: ['trim', ...propulsion],
    published: [7, 9, 20, 24],
  },
  ridge: {
    initial: ['valley', 'alpine'],
    repeat: ['ridge'],
    purchases: [...controls, ...propulsion],
    published: [5, 6, 12, 15],
  },
  alternating: {
    initial: ['optics'],
    repeat: ['machinery', 'optics'],
    purchases: ['trim', ...propulsion],
    published: [8, 11, 26, 32],
  },
}

export const careerSeed = (index) => 219000 + index
export function jobFor(career, job) {
  const { initial, repeat } = typeof career === 'string' ? careers[career] : career
  assert.ok(Number.isInteger(job) && job > 0)
  return initial[job - 1] ?? repeat[(job - 1 - initial.length) % repeat.length]
}

// Keep file order and repeated values. Each row, even an unpaid attempt,
// is one equally likely outcome within that mission and departing grade.
function dropTrials() {
  const csv = new URL('../docs/parachute/trials/deliveries.csv', import.meta.url)
  const [header, ...rows] = readFileSync(csv, 'utf8').trim().split(/\r?\n/)
  const columns = header.split(',')
  const groups = { valley: [[], [], []], alpine: [[], [], []], ridge: [[], [], []] }
  let unpaidRidgeII = 0
  for (const row of rows) {
    const fields = row.split(',')
    const field = (name) => fields[columns.indexOf(name)]
    const net = Number(field('net'))
    assert.ok(Number.isSafeInteger(net) && field('net') !== '')
    groups[field('key')][field('grade')].push(net)
    if (field('key') === 'ridge' && field('grade') === '2' && field('fee') === '0') unpaidRidgeII++
  }
  assert.equal(unpaidRidgeII, 12)
  for (const grades of Object.values(groups))
    for (const nets of grades) assert.equal(nets.length, 48)
  return groups
}
const drops = dropTrials()

// The proposal scales kg per air km above stock full ahead.
// V is 30 m/s and full ahead 34 m/s.
const power = [
  { name: 'V', speed: 108, multiplier: 0 },
  { name: 'Stock full', speed: 122.4, multiplier: 1 },
  { name: 'Engine I full', speed: 147.4, multiplier: 1.1 },
  { name: 'Engine II full', speed: 172.4, multiplier: 1.2 },
]
function leg(mass, { speed, multiplier }) {
  const cruise = flow(30 / 34, mass) / 108
  const full = flow(1, mass) / 122.4
  const kg = Math.round(100 * cruise + 200 * (multiplier ? full * multiplier : cruise))
  const seconds = Math.round((200 / speed) * 3600 / 20)
  return { seconds, kg, charge: fuelCharge(kg, { fuelPer100: 18 }) }
}
function premiums(mass) {
  const [cruise, , first, second] = power.map((setting) => leg(mass, setting))
  return [0, first.charge - cruise.charge, second.charge - cruise.charge]
}
const freight = { optics: 342, machinery: 752 }
const extra = { optics: premiums(420), machinery: premiums(2600), drop: premiums(1480) }

// Return the one-based invoice number for each purchase. A second part
// can be affordable at the same stop. It first affects the next invoice.
export function projectCareer(career, seed, speed = 'fast') {
  const path = typeof career === 'string' ? careers[career] : career
  assert.ok(speed === 'fast' || speed === 'V')
  const bought = {}
  let balance = 0,
    index = 0,
    grade = 0,
    engine = 0
  for (let job = 1; index < path.purchases.length; job++) {
    assert.ok(job <= 500, 'Unreachable purchase in projection')
    const key = jobFor(path, job)
    const outcomes = drops[key]?.[grade]
    const net = outcomes
      ? outcomes[Math.floor(sample(seed, job, 311) * outcomes.length)]
      : freight[key]
    const repair = sample(seed, job, 5) < 0.25 ? 18 : 0
    const premium = speed === 'V' ? 0 : (extra[key] ?? extra.drop)[engine]
    balance = Math.max(0, balance + net - repair - premium)
    while (index < path.purchases.length && balance >= prices[path.purchases[index]]) {
      const id = path.purchases[index++]
      balance -= prices[id]
      bought[id] = job
      if (id.startsWith('boreas-')) grade++
      if (id.startsWith('engine-')) engine++
    }
  }
  return bought
}

const runs = 100000
function interval(values) {
  const sorted = values.toSorted((a, b) => a - b)
  const rank = (p) => sorted[Math.ceil(sorted.length * p) - 1]
  return { median: rank(0.5), cell: rank(0.5) + ' (' + rank(0.1) + '–' + rank(0.9) + ')' }
}

function comparison() {
  const rows = [
    '| Career | Speed | Engine I | Tank I | Engine II | Tank II | Tank I to Engine II |',
    '| --- | --- | ---: | ---: | ---: | ---: | ---: |',
  ]
  const pairs = [
    '| Career | Same job | V one job earlier | V two or more jobs earlier |',
    '| --- | ---: | ---: | ---: |',
  ]
  for (const [name, path] of Object.entries(careers)) {
    const fast = []
    const counts = [0, 0, 0]
    for (const speed of ['fast', 'V']) {
      const jobs = propulsion.map(() => [])
      const waits = []
      for (let i = 0; i < runs; i++) {
        const bought = projectCareer(path, careerSeed(i), speed)
        propulsion.forEach((id, j) => jobs[j].push(bought[id]))
        waits.push(bought['engine-2'] - bought['tank-1'])
        if (speed === 'fast') fast.push(bought['engine-2'])
        else {
          const difference = fast[i] - bought['engine-2']
          assert.ok(difference >= 0)
          counts[Math.min(difference, 2)]++
        }
      }
      const results = jobs.map(interval)
      if (speed === 'fast') assert.deepEqual(results.map((r) => r.median), path.published)
      const cells = results.map((r) => r.cell)
      rows.push('| ' + [name, speed, ...cells, interval(waits).cell].join(' | ') + ' |')
    }
    pairs.push('| ' + [name, ...counts].join(' | ') + ' |')
  }
  return [rows.join('\n'), pairs.join('\n')]
}

function speedTable() {
  const rows = [
    '| Setting | km/h | 200 km at 20× | Fuel, kg | Net, ℳ |',
    '| --- | ---: | ---: | ---: | ---: |',
  ]
  for (const setting of power) {
    const { seconds, kg, charge } = leg(2600, setting)
    const time = Math.floor(seconds / 60) + 'm ' + String(seconds % 60).padStart(2, '0') + 's'
    rows.push('| ' + [setting.name, setting.speed, time, kg, 900 - charge].join(' | ') + ' |')
  }
  return rows.join('\n')
}

function incomeTable() {
  const rows = [
    '| Mean net, ℳ | Stock | Boreas I | Boreas II |',
    '| --- | ---: | ---: | ---: |',
  ]
  for (const [key, grades] of Object.entries(drops)) {
    const means = grades.map((nets) => (nets.reduce((sum, n) => sum + n, 0) / nets.length).toFixed(2))
    rows.push('| ' + [key, ...means].join(' | ') + ' |')
  }
  return rows.join('\n')
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const tables = [...comparison(), speedTable(), incomeTable()]
  if (process.argv.includes('--check')) {
    const doc = readFileSync(new URL('../docs/market/balance/projections.md', import.meta.url), 'utf8')
    for (const table of tables) assert.ok(doc.includes(table), 'Update the projected results.\n' + table)
  }
  console.log(tables.join('\n\n'))
}
