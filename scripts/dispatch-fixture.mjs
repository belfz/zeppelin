import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { alpineRelief } from '../src/passage/relief.js'
import { agreement } from '../src/passage/accounts.js'
import { passages } from '../src/passage/gyropilot.js'
import { FreightRun } from '../src/passage/freight.js'
import { dueCargo, receiveCase } from '../src/passage/receiving.js'
import { holdPlan, commitPlacement } from '../src/passage/stowage.js'
import { masts } from '../src/passage/mooring.js'

export const nav = JSON.parse(readFileSync('public/deck.json'))
export const plan = holdPlan(nav)
export const terrain = alpineRelief(gunzipSync(readFileSync('public/relief.bin')))
export const { elevation } = terrain
export const checks = { aboard: true, lashings: true, hatch: true }
export const advance = (r, s, keys = {}) => r.advance(s, (dt, v) => r.step(dt, v, keys))

// Simulate the crew taking each case at this mast. Keep invoicing separate
// so the pilots can also exercise refusal, recovery and receipt replay.
export function unloadDue(run) {
  for (const item of dueCargo(run)) assert.equal(receiveCase(run, item), true, item.id)
  assert.equal(dueCargo(run).length, 0)
}

// Replay signed orders from before forecasts belonged to missions. Keep
// the old preset combinations in fixtures only, including the fixed fault.
export function legacyBooking(run, key, scenario = run.scenario, to) {
  const err = run.book(key, plan, to)
  if (err || run.scenario === scenario) return err
  run.scenario = scenario
  run.weather = passages[scenario].weather
  run.job.terms = agreement(run.job, run)
  return ''
}

export function prepared({
  from = 'seeburg',
  scenario = 'fuse',
  job = 'optics',
  utcMs,
  skySeed,
  to,
} = {}) {
  const run = new FreightRun({ from, scenario, utcMs, skySeed }, terrain)
  assert.equal(legacyBooking(run, job, scenario, to), '')
  run.job.manifest.forEach((id, i) =>
    assert.equal(commitPlacement(plan, run, id, i ? 'S05' : 'P03', 0), ''),
  )
  run.helm = run.sealed = true
  assert.equal(run.leave(checks), '')
  return run
}

// An instrument-only test pilot. Judge residual heading after the rudder
// coasts to rest and tap one of the actual control axes at 10 Hz. Never
// change the ship position or give this routine to the player.
export function manualApproach(r) {
  const fix = r.approach,
    nav = r.fix,
    a = r.ship
  const keys = {}
  if (fix.along < 370 && a.order > 6) r.order('slow')
  const miss = nav.turn - a.turn / 1.75
  if (Math.abs(miss) > 0.23 && fix.along > 95) keys.steer = Math.sign(miss)
  if (nav.range < 30000) {
    const desired = masts[r.to].altitude + (fix.along > 360 ? 24 : 1)
    const overshoot = (a.altitude - desired) / r.rate + a.climb / 1.45
    if (Math.abs(overshoot) > 0.55) keys.lift = -Math.sign(overshoot)
  }
  if (fix.along < 60 && fix.along > 0) r.order('line')
  return keys
}
