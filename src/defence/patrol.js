import { sample } from '../seed.js'
import { skyAt } from '../astronomy.js'
import { missionTime } from '../voyage-clock.js'
import { split } from '../passage/breakage.js'
import { chartEdge } from '../passage/airway.js'
import { passages } from '../passage/gyropilot.js'
import { portRange } from '../passage/mooring.js'
import { rangeTo, stationLimits } from '../passage/drop/station.js'

// The office advertises risk, never the outcome. Separate random streams
// keep the contract independent of the fuse, cargo mishap and night sky.
export const risk = {
  optics: 0.1, post: 0.25, cable: 0.15, machinery: 0.55, dairy: 0.1, trunks: 0.32,
  valley: 0.1, alpine: 0.25, ridge: 0.65, survey: 0.18,
}

// Reuse the departure draw. Below civil twilight a darkened hull is
// harder to pick out, but risky routes still draw more attention.
export function spotted({ skySeed, serial, job }, master, sunElevation) {
  const chance = raidRisk(job) * (!master && sunElevation < -6 ? 1 / 3 : 1)
  return sample(skySeed, serial, 10) < chance
}

export function pirateWatch(run) {
  const { skySeed, serial, job, scenario } = run
  if (!passages[scenario]?.incidents || !spotted(run, true)) return null
  const spread = sample(skySeed, serial, 11)
  const minutes = job.site ? 9 + 12 * spread : 22 + 39 * spread
  return job.departed + Math.round(60000 * minutes)
}

export function formation({ skySeed, serial, job }) {
  const seed = Math.floor(sample(skySeed, serial, 12) * 0x100000000)
  const pair = sample(skySeed, serial, 13) < (raidRisk(job) > 0.5 ? 0.52 : 0.18)
  return { seed, count: pair ? 2 : 1, side: seed & 1 ? 1 : -1 }
}

export const raidRisk = (job) => job.route?.risk ?? risk[job.key]

export function pirateReason(r) {
  if (r?.kind !== 'freight' || r.job?.departed == null) return 'Undock first'
  if (r.raid) return 'Raid in progress'
  if (r.sortie) return 'Bring the Lark aboard first'
  if (r.phase !== 'cruise' || r.impact) return 'Wait for cruise'
  if (r.deployment || r.airCrane || r.freight.some((c) => ['hook', 'falling'].includes(c.location)))
    return 'Finish the lift first'
  if (split(r)) return 'Repair the crate first'
  if (!r.ship.gyro) return 'Restore the gyropilot first'
  return ''
}

// Once due, wait for a clear stretch of the current leg. The test button
// can bypass the distance and flight envelope, never a competing incident.
export function inboundRaid(r) {
  if (r.pirateDue == null || missionTime(r.clock) < r.pirateDue || r.paused || pirateReason(r)) return false
  const a = r.ship
  if (
    r.warning ||
    r.assisting ||
    a.airspeed < 8 ||
    Math.abs(a.turn) > 2.5 ||
    portRange(a) < 16000 ||
    chartEdge(a) < 10000 ||
    r.heightAGL < 160 ||
    (r.job.site && rangeTo(a, r.job.site) < stationLimits.approach + 6000)
  )
    return false
  const fix = r.fix
  if (fix.regional && ((fix.next && fix.legRange < 16000) || Math.abs(fix.turn) > 10)) return false
  return !!r.dropTarget || fix.range > 40000
}

// Consume the appointment even when the raiders fly past. The missing
// appointment is persisted, so restoring the lights or a save can't retry it.
export function resolveRaid(r, master) {
  if (!inboundRaid(r)) return false
  r.pirateDue = null
  return master || spotted(r, master, skyAt(r.clock).sun.geometric)
}
