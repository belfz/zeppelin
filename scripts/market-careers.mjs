// Matched Alpine accounts for #311. Fly the mixed projection's jobs and
// seeds through FreightRun at 60 Hz. No rendered frames or clock shortcuts.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { formation, resolveRaid } from '../src/defence/patrol.js'
import { eye } from '../src/defence/window.js'
import { acknowledgeCrash } from '../src/passage/breakage.js'
import { driveFor } from '../src/passage/drive.js'
import { brakingRange } from '../src/passage/drop/station.js'
import { fitEquipment, inventory } from '../src/passage/fitting.js'
import { FreightRun } from '../src/passage/freight.js'
import { operations, service } from '../src/passage/gyropilot.js'
import { tick, vector } from '../src/passage/route.js'
import { recover, settle } from '../src/passage/settlement.js'
import { commitPlacement } from '../src/passage/stowage.js'
import { sample } from '../src/seed.js'
import { Sortie } from '../src/sortie.js'
import { repair } from './breakage-fixture.mjs'
import { flyDeparture } from './departure-fixture.mjs'
import { advance, checks, manualApproach, nav, plan, terrain, unloadDue } from './dispatch-fixture.mjs'
import { bays, record, restore } from './drop-fixture.mjs'
import { cast, rigCrane, round, throughHatch } from './field-pilot.mjs'
import { careers, careerSeed, jobFor, projectCareer } from './market-projections.mjs'

const paths = {
  stock: [],
  controls: [...careers.mixed.purchases, 'gauge', 'auto-trim'],
  speed: ['engine-1', 'tank-1', 'engine-2', 'tank-2'],
  defence: ['lark', 'armour', 'helium'],
}

// Draw inputs only, never the fee, fuel, position, weather or case outcomes.
// The same 48 procedures occur in the same order in every mission/grade.
function procedures() {
  const file = new URL('../docs/parachute/trials/deliveries.csv', import.meta.url)
  const [header, ...data] = readFileSync(file, 'utf8').trim().split(/\r?\n/)
  const columns = header.split(',')
  const groups = new Map()
  for (const row of data) {
    const fields = row.split(',')
    const get = (name) => fields[columns.indexOf(name)]
    const group = get('key') + get('grade')
    if (!groups.has(group)) groups.set(group, [])
    groups.get(group).push({
      change: Number(get('change')), reaction: Number(get('reaction')),
      walk: Number(get('walk')), rest: Number(get('rest')), order: get('order'),
    })
  }
  const first = groups.get('valley0')
  assert.equal(first.length, 48)
  for (const values of groups.values()) assert.deepEqual(values, first)
  return first
}
const schedules = procedures()

function rifle(r) {
  const { raid } = r
  for (let pass = 0; pass < 8 && raid.state === 'attack'; pass++) {
    const plane = raid.planes[pass % raid.planes.length]
    const lap = Math.floor(pass / raid.planes.length)
    const side = plane.crossover && lap % 2 ? -plane.side : plane.side
    const origin = eye(nav, side)
    for (const offset of [-0.9, 0.55]) {
      advance(r, plane.delay + lap * plane.period + offset - raid.elapsed)
      const direction = plane.position.clone().sub(origin).normalize()
      assert.ok(raid.shoot(side, origin, direction))
      if (!plane.hp) break
    }
  }
}

function scout(r) {
  const pilot = new Sortie(nav)
  advance(r, 26)
  assert.ok(r.launchLark(pilot))
  const { raid } = r
  while (raid.state === 'attack' && !r.sortieOutcome && raid.elapsed < 140) {
    const fire = !!raid.sight(pilot).target
    advance(r, tick, { lark: { pursue: true, fire } })
  }
  assert.equal(raid.state, 'won')
  pilot.command('return')
  let brake = false
  while (!r.sortieOutcome && raid.elapsed < 600) {
    if (pilot.linedUp && pilot.astern < 70) brake = true
    advance(r, tick, { lark: { brake } })
  }
  assert.equal(r.sortieOutcome, 'aboard', pilot.notice)
  r.clearLark()
}

function incidents(r, row, abandon) {
  if (r.breakage?.stage === 'alert') {
    assert.ok(acknowledgeCrash(r))
    repair(r)
    row.crate = 1
    r.helm = true
  }
  if (!r.ship.gyro) {
    r.helm = false
    for (const action of ['isolate', 'replace', 'restore']) {
      assert.equal(service(r, action), '')
      advance(r, operations[action].duration + 0.1, { onDeck: true })
    }
    r.helm = true
    assert.equal(r.order('altitude'), '')
    assert.equal(r.order('plot'), '')
  }
  if (!resolveRaid(r, true)) return
  r.beginRaid(nav, formation(r))
  const { raid } = r
  r.helm = false
  row.planes = raid.planes.length
  if (abandon) {
    advance(r, 200)
    assert.equal(r.impact?.kind, 'pirates')
    advance(r, r.impact.duration)
    return
  }
  row.weapon = r.upgrades.lark ? 'Lark' : 'rifle'
  if (r.upgrades.lark) scout(r)
  else rifle(r)
  assert.equal(raid.state, 'won')
  if (raid.ending < 4) advance(r, 4 - raid.ending)
  row.fight = round(raid.elapsed)
  row.bridge = raid.bridgeHits
  row.damage = round(raid.maxHealth - raid.health)
  row.hp = round(raid.health)
  r.endRaid()
  r.helm = true
}

// Open the fitted drive in the middle 200 km. Return to V in good
// time for the field approach and before the mast's 35 km radio call.
function cruise(r, row, stop, abandon = false) {
  const drive = driveFor(r)
  let fast = false
  const start = r.realSeconds
  let replot = start + 30
  let target = r.fix.target
  while (r.fix.range > stop || r.fix.next) {
    incidents(r, row, abandon)
    if (r.impact) return
    assert.ok(!r.paused && r.realSeconds - start < 1500, 'Cruise stalled')
    const fix = r.fix
    const open =
      drive.grade && r.rate === 20 && r.distance >= 50000 &&
      r.distance < 250000 && fix.range > (r.dropTarget ? 25000 : 45000)
    if (open && !fast) {
      advance(r, 3, { throttle: 1 })
      assert.equal(r.order('plot'), '')
      fast = true
    } else if (!open && fast) {
      assert.equal(r.order('cruise'), '')
      assert.equal(r.order('plot'), '')
      fast = false
    }
    if (r.realSeconds >= replot || target !== fix.target) {
      assert.equal(r.order('plot'), '')
      replot = r.realSeconds + 30
      target = fix.target
    }
    row.top = Math.max(row.top, r.ship.airspeed * 3.6)
    advance(r, 0.1)
  }
}

function field(r, row, schedule) {
  row.schedule = schedule ?? Math.floor(sample(r.skySeed, r.serial, 311) * schedules.length)
  const { change, reaction, walk, rest, order } = schedules[row.schedule]
  for (const range of [7800, 4200, 1200]) {
    cruise(r, row, range)
    if (range === 7800) assert.equal(r.order('pattern'), '')
    assert.equal(r.order('plot'), '')
  }
  if (change) {
    advance(r, Math.abs(change) / 7, { throttle: Math.sign(change) })
    assert.equal(r.order('plot'), '')
  }
  let replot = row.trial === 'replot'
  for (let i = 0; i < 3200; i++) {
    const o = r.station
    if (replot && o.range <= 215) {
      assert.equal(r.order('plot'), '')
      replot = false
    }
    if (o.range <= brakingRange(r, o) + o.ground.speed * 1.1 + 4) break
    advance(r, 0.05)
  }
  advance(r, reaction)
  assert.equal(r.order('slow'), '')
  for (let i = 0; i < 320 && !r.station.parked; i++) advance(r, 0.1)
  const { site, hatch } = r.station
  const axis = vector(site.from)
  row.along = round((hatch.s - site.s) * axis.s + (hatch.t - site.t) * axis.t)
  row.offset = round((hatch.t - site.t) * axis.s - (hatch.s - site.s) * axis.t)
  row.parked = Number(r.station.parked)
  if (r.station.parked) {
    if (row.grade) assert.equal(r.order('boreas'), '')
    else if (row.key === 'ridge') advance(r, 10 * tick, { throttle: 1 })
    const step = (seconds) => advance(r, seconds, { onDeck: true })
    r.helm = false
    step(walk)
    const crane = rigCrane(r)
    for (const digit of order) {
      throughHatch(crane, r.freight[Number(digit) - 1].bay, step)
      step(rest)
      if (!cast(crane, step)) break
      step(1.7)
    }
    assert.ok(crane.detach())
    r.helm = true
  }
  if (r.dropTarget) r.toggleTarget()
  assert.equal(r.order('cruise'), '')
  assert.equal(r.order('plot'), '')
  for (let i = 0; i < 2000 && r.ship.altitude < 2015; i++) advance(r, 0.1, { lift: 1 })
  if (!r.ship.holdAltitude) assert.equal(r.order('altitude'), '')
  assert.equal(r.order('plot'), '')
}

function shipment(r, path, key, { abandon = false, schedule, to, trial = 'career' } = {}) {
  assert.equal(r.book(key, plan, to), '')
  const { job } = r
  for (const [i, id] of job.manifest.entries())
    assert.equal(commitPlacement(plan, r, id, bays[i], 0), '')
  const row = {
    trial, seed: r.skySeed, path, job: r.serial, key, from: job.origin, to: job.destination,
    forecast: r.scenario,
    load: job.mass, fill: r.fuel, engine: driveFor(r).grade, grade: r.upgrades.boreas?.length ?? 0,
    schedule: '', parked: '', along: '', offset: '', planes: 0, weapon: '', fight: 0, bridge: 0,
    protection: ['armour', 'helium'].filter((id) => r.upgrades[id]).join('+'),
    damage: 0, hp: '', crate: 0, top: 0, lostSeconds: '',
  }
  r.helm = r.sealed = true
  assert.equal(r.leave(checks), '')
  flyDeparture(r)
  if (job.site) field(r, row, schedule)
  cruise(r, row, 35000, abandon)
  if (abandon) {
    assert.equal(r.phase, 'wreck')
    row.seconds = round((r.steps - job.step) * tick)
    assert.ok(recover(r))
    return row
  }
  for (let i = 0; i < 5000 && r.phase !== 'secured'; i++) {
    incidents(r, row)
    const before = r.approach
    if (r.to === 'falkenau' && before.range < 16300 && before.range > 8100 && r.ship.order > 20)
      assert.equal(r.order('slow'), '')
    const input = r.phase === 'cruise' ? manualApproach(r) : {}
    if (r.phase === 'hauling' && row.closing == null) row.closing = round(before.closing)
    advance(r, 0.1, input)
  }
  assert.equal(r.phase, 'secured', JSON.stringify([row, r.approach]))
  const fuel = r.fuel
  unloadDue(r)
  const { receipt, error } = settle(r, job.id)
  assert.ok(receipt, error)
  const { seconds, timings, net, relief, fee, bonus, bunker, kg, parts, balance, manifest } = receipt
  assert.equal(receipt.kg, Math.round(job.terms.fuel - fuel))
  assert.equal(net, fee + bonus - bunker - parts)
  assert.equal(balance, job.terms.opening + net + relief)
  const lost = receipt.cases?.filter((item) => item.state === 'lost').length ?? ''
  return {
    ...row, top: round(row.top), seconds: round(seconds), approach: round(timings.approach * tick),
    voyage: round((receipt.captured - receipt.departed) / 1000), metres: Math.round(receipt.metres),
    fuel: round(fuel), kg, cases: manifest.length, lost, fee, bonus, bunker, parts, net, relief,
    balance, bought: '', cash: balance,
  }
}

export function career(path, seed, jobs = 36, from = 'seeburg') {
  const r = new FreightRun({ from, skySeed: seed, utcMs: Date.UTC(1936, 5, 1, 10) }, terrain)
  const stock = inventory(r.upgrades)
  const basket = paths[path].filter((id) => stock.get(id).stocked)
  const rows = []
  let checkpoint
  for (let job = 1; job <= jobs; job++) {
    // Fork before the same scheduled patrol. Leave the main account intact.
    if (job === 25 && seed === careerSeed(0)) checkpoint = record(r, 'port')
    const row = shipment(r, path, jobFor('mixed', job))
    const bought = []
    while (basket.length && r.balance >= stock.get(basket[0]).item.price) {
      const id = basket.shift()
      assert.equal(fitEquipment(r, id), '')
      bought.push(id)
    }
    row.bought = bought.join('+')
    row.cash = r.balance
    rows.push(row)
  }
  const port = restore(record(r, 'port'))
  assert.equal(port.balance, r.balance)
  return { rows, port, checkpoint }
}

export function retry(path, checkpoint) {
  const r = restore(checkpoint)
  const { balance } = r
  const before = structuredClone(r.upgrades)
  const row = shipment(r, path, 'machinery', { abandon: true })
  assert.equal(r.balance, balance)
  assert.equal(r.receipts.length, 24)
  assert.deepEqual(r.upgrades, before)
  const next = restore(record(r, 'port'))
  const retried = shipment(next, path, 'machinery', { trial: 'retry' })
  assert.equal(restore(record(next, 'port')).balance, balance + retried.net)
  retried.lostSeconds = row.seconds
  return retried
}

export function regional(path, port) {
  const loop = ['falkenau', 'valdora', 'falkenau', 'seeburg'].map((to) =>
    shipment(port, path, 'machinery', { trial: 'regional', to }),
  )
  assert.equal(restore(record(port, 'port')).balance, port.balance)
  return loop
}

export function directions() {
  const rows = []
  for (const from of ['seeburg', 'valdora']) {
    const { port } = career('controls', careerSeed(0), 4, from)
    assert.equal(port.upgrades.boreas.length, 2)
    const checkpoint = record(port, 'port')
    // Each group of four starts with the 37 s walk, 2 s pause and
    // manifest order. Only vary the throttle change and response time.
    for (const trial of ['direction', 'replot'])
      for (let schedule = 0; schedule < schedules.length; schedule += 4) {
        const r = restore(checkpoint)
        const row = shipment(r, 'controls', 'ridge', { trial, schedule })
        assert.equal(restore(record(r, 'port')).balance, r.balance)
        rows.push(row)
      }
  }
  return rows
}

const seeds = [0, 1, 2].map(careerSeed)
function study() {
  const data = []
  for (const seed of seeds) {
    let matched
    for (const path of Object.keys(paths)) {
      const { rows, port, checkpoint } = career(path, seed)
      const flights = rows.concat(regional(path, port))
      const offers = flights.map(({ job, key, from, to, forecast, load, schedule }) =>
        [job, key, from, to, forecast, load, schedule],
      )
      matched ??= offers
      assert.deepEqual(offers, matched)
      data.push(...flights)
      if (checkpoint) data.push(retry(path, checkpoint))
      console.error('Settled', seed, path)
    }
  }
  const rows = data.concat(directions())
  assert.equal(rows.length, seeds.length * 4 * (36 + 4) + 4 + 48)
  return rows
}

function csv(data) {
  const keys = Object.keys(data[0])
  const rows = data.map((row) => {
    const values = keys.map((key) => row[key])
    assert.ok(values.every((v) => typeof v === 'string' ? !/[",\n]/.test(v) : Number.isFinite(v)))
    return values.join(',')
  })
  return [keys.join(','), ...rows, ''].join('\n')
}

const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0)
const paidOn = (rows, id) => rows.find((row) => row.bought.split('+').includes(id))?.job ?? '–'
export function tables(data) {
  const results = [
    '| Captain | Seed | Active min | Net ℳ | ℳ/min | Cash ℳ | Lowest fuel, kg |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
  ]
  const dates = [
    '| Seed | Projected | Controls first | Speed first | Lark, armour, helium |',
    '| --- | --- | --- | --- | --- |',
  ]
  for (const seed of seeds) {
    const jobs = data.filter((r) => r.seed === seed && r.trial === 'career')
    const projection = projectCareer('mixed', seed)
    const line = [seed, paths.speed.map((id) => projection[id]).join(' / ')]
    for (const [path, basket] of Object.entries(paths)) {
      const rows = jobs.filter((r) => r.path === path)
      assert.equal(rows.length, 36)
      const minutes = sum(rows, 'seconds') / 60
      const net = sum(rows, 'net')
      const minimum = Math.min(...rows.map((r) => r.fuel))
      const cells = [
        path, seed, minutes.toFixed(1), net, (net / minutes).toFixed(2), rows.at(-1).cash,
        Math.round(minimum),
      ]
      results.push('| ' + cells.join(' | ') + ' |')
      if (path !== 'stock') {
        const parts = path === 'defence' ? basket : paths.speed
        line.push(parts.map((id) => paidOn(rows, id)).join(' / '))
      }
    }
    dates.push('| ' + line.join(' | ') + ' |')
  }
  return [results.join('\n'), dates.join('\n')]
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const file = (extension) => new URL('../docs/market/balance/careers.' + extension, import.meta.url)
  if (process.argv.includes('--check') && process.argv.includes('--write'))
    throw Error('Choose either --check or --write.')
  const data = study()
  const output = csv(data)
  const summaries = tables(data)
  console.log(summaries.join('\n\n'))
  if (process.argv.includes('--write')) writeFileSync(file('csv'), output)
  if (process.argv.includes('--check')) {
    assert.ok(readFileSync(file('csv'), 'utf8') === output, 'Rerun the comparison with --write')
    const doc = readFileSync(file('md'), 'utf8')
    for (const table of summaries) assert.ok(doc.includes(table), 'Update the career tables')
  }
}
