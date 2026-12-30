import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { readRelief } from '../src/passage/relief.js'
import { FreightRun } from '../src/passage/freight.js'
import { holdPlan, commitPlacement } from '../src/passage/stowage.js'
import { masts } from '../src/passage/mooring.js'

export const nav = JSON.parse(readFileSync('public/deck.json'))
export const plan = holdPlan(nav)
export const terrain = readRelief(gunzipSync(readFileSync('public/relief.bin')))
export const { elevation } = terrain
export const checks = { aboard: true, lashings: true, hatch: true }
export const advance = (r, s, keys = {}) => r.advance(s, (dt, v) => r.step(dt, v, keys))
export function prepared({ from = 'seeburg', scenario = 'fuse', job = 'optics', utcMs, skySeed } = {}) {
  const run = new FreightRun({ from, scenario, utcMs, skySeed }, terrain)
  assert.equal(run.book(job, plan), '')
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
