import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { airway, pointAlong } from '../src/passage/airway.js'
import { hold } from '../src/passage/airship.js'
import { FreightRun } from '../src/passage/freight.js'
import { alongside, fromYard, masts, pin } from '../src/passage/mooring.js'
import { beginDeployment } from '../src/passage/survey/deployment.js'
import { commitPlacement } from '../src/passage/stowage.js'
import { ports, vector } from '../src/passage/route.js'
import { advance, checks, plan, terrain } from './dispatch-fixture.mjs'
import { dock, fuelWorkshop, tradeFitting } from './fuel-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'

export function surveyYard(owner = false, from = 'seeburg') {
  if (!owner) return new FreightRun({ from, skySeed: 1, utcMs: Date.UTC(1936, 5, 1, 13) }, terrain)
  const run = fuelWorkshop(0)
  tradeFitting(run, 'lark')
  return run
}

// A staged eight-kilometre final in each direction. Follow the ordinary
// G, C and Z orders with and without reserve lift, then leave the bridge.
export function inbound(from, crash, speed = 30) {
  const r = surveyYard(false, from)
  r.setCrash(crash)
  assert.equal(r.book('survey', plan), '')
  r.helm = r.sealed = true
  assert.equal(r.leave(checks), '')
  advance(r, 11)
  const path = airway(ports[from], r.job.site)
  Object.assign(r.ship, pointAlong(path, path.length - 8000), {
    heading: path.legs.at(-1).course,
    altitude: 2050,
    airspeed: speed,
    order: speed,
    pitch: 0,
    climb: 0,
  })
  hold(r.ship, 'heading', true)
  hold(r.ship, 'altitude', true)
  r.setCompression(20)
  return r
}

export function atLake({ run = surveyYard(), offset = 0, speed = 0, phase = 0 } = {}) {
  if (!run.job) assert.equal(run.book('survey', plan), '')
  run.sealed = run.helm = true
  assert.equal(run.leave(checks), '')
  advance(run, 11)
  const { site } = run.job
  const forward = vector(site.from, offset + 17.25)
  Object.assign(run.ship, {
    s: site.s + forward.s,
    t: site.t + forward.t,
    altitude: site.water + 42,
    setAltitude: site.water + 42,
    heading: site.from,
    setHeading: site.from,
    holdHeading: true,
    holdAltitude: true,
    climb: 0,
    turn: 0,
    roll: 0,
    pitch: 0,
    order: site.wind + speed,
    airspeed: site.wind + speed,
  })
  run.delivery.localTicks = Math.round(phase * 60)
  run.setCompression(1)
  advance(run, 3.2)
  return run
}

// Keep the signed contract, payment and ownership when staging the
// last 32 metres of the return. The player still takes the line.
export function returnFlight(r, to = 'falkenau') {
  const saved = restore(record(r))
  assert.ok(saved.selectPort(to))
  Object.assign(saved.ship, alongside(to), fromYard(masts[to], -pin - 32), {
    airspeed: 3,
    climb: 0,
    turn: 0,
    pitchRate: 0,
  })
  saved.setCompression(1)
  advance(saved, 1 / 30)
  return saved
}

export function sample(stage) {
  if (stage === 'approach') {
    const run = inbound('seeburg', true)
    // Let navigation and the celestial observer catch up with the staged position.
    advance(run, 1 / 30)
    return run
  }
  if (stage === 'night') {
    const r = new FreightRun({ from: 'seeburg', skySeed: 1, utcMs: Date.UTC(1936, 5, 1, 21) }, terrain)
    return atLake({ run: r })
  }
  const yard = surveyYard(!stage.startsWith('guest'))
  if (stage === 'office') return yard
  const miss = stage.startsWith('miss')
  const r = atLake({ run: yard, offset: miss ? -40.5 : 0 })
  if (stage === 'high') {
    r.ship.altitude += 13
    r.ship.setAltitude = r.ship.altitude
    advance(r, 0.1)
  }
  if (stage === 'early') return returnFlight(r)
  if (stage.endsWith('final') || stage === 'next' || stage === 'return') {
    assert.equal(beginDeployment(r), '')
    advance(r, 13)
    assert.ok(r.selectPort('falkenau'))
    if (stage === 'return') return r
    const diverted = returnFlight(r)
    if (stage !== 'next') return diverted
    dock(diverted)
    assert.equal(diverted.book('optics', plan, 'seeburg'), '')
    assert.equal(commitPlacement(plan, diverted, diverted.freight[0].id, 'P03', 0), '')
    diverted.helm = diverted.sealed = true
    assert.equal(diverted.leave(checks), '')
    advance(diverted, 11)
    Object.assign(diverted.ship, { altitude: 2050, airspeed: 22, order: 22 })
    advance(diverted, 1 / 30)
    return diverted
  }
  return r
}

if (import.meta.main && process.argv.includes('--write')) {
  const dir = 'docs/survey/saves'
  mkdirSync(dir, { recursive: true })
  for (const stage of ['office', 'approach', 'hit', 'high', 'night', 'miss-final', 'next']) {
    const raw = record(sample(stage), stage === 'office' ? 'port' : 'voyage')
    assert.ok(restore(raw))
    writeFileSync(dir + '/' + stage + '.json', raw + '\n')
  }
}
