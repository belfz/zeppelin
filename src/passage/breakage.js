import { missionTime } from '../voyage-clock.js'
import { sample } from '../seed.js'
import { chartEdge } from './airway.js'
import { passages } from './gyropilot.js'
import { portRange } from './mooring.js'
import { rangeTo, stationLimits } from './drop/station.js'
import { tick } from './route.js'

// One decision per consignment, independent of the forecast and fuse.
// Store an appointment in voyage time. Loading an older flight without
// this entry never schedules a new event halfway through the crossing.
export function appointment(r) {
  const { skySeed: seed, serial, job } = r
  if (job.key === 'survey') return null
  if (!passages[r.scenario]?.incidents || sample(seed, serial, 7) >= 0.2) return null
  const spread = sample(seed, serial, 8)
  const minutes = job.site ? 10 + 10 * spread : 18 + 40 * spread
  return { stage: 'armed', due: job.departed + Math.round(60000 * minutes) }
}

export const split = (r) => !!r?.breakage?.id && r.breakage.stage !== 'patched'
export const damaged = (r, item) => split(r) && r.breakage.id === item?.id
export const brokenCase = (r) => r.freight.find((item) => damaged(r, item))
export const wooden = (item) =>
  item.form ? item.form === 'instruments' : item.kind === 'machine' || item.kind === 'optics'
export const needsRepair = (item) =>
  item
    ? 'Repair the broken crate at ' + item.bay + ' in the Cargo hold first.'
    : 'Check the damaged cargo before unloading.'

// At the time of a save the repaired case may already be on the ground.
// Reconstruct the same list of stowed IDs at the failure tick.
export function chosenCase(r, candidates) {
  return candidates[Math.floor(sample(r.skySeed, r.serial, 9) * candidates.length)]
}

const stowedCase = (f) => f.location === 'secured' && f.bay && wooden(f)

// Help can bring the incident forward or start it on a quiet flight.
// The same single repair stays with the order until unloading.
export function breakReason(r) {
  if (r?.kind !== 'freight' || r.job?.departed == null) return 'Undock first'
  if (r.raid) return 'Raid in progress'
  if (r.sortie) return 'Bring the Lark aboard first'
  if (r.breakage?.stage === 'patched') return 'Already repaired'
  if (split(r)) return 'Repair in progress'
  if (r.phase !== 'cruise' || r.impact) return 'Wait for cruise'
  if (r.airCrane || r.freight.some((f) => f.location === 'hook' || f.location === 'falling'))
    return 'Finish the lift first'
  return r.freight.some(stowedCase) ? '' : 'No wooden crates aboard'
}

export function breakCrate(r) {
  if (breakReason(r)) return false
  spill(r, { manual: true })
  return true
}

export function checkLoad(r) {
  const b = r.breakage
  if (b?.stage !== 'armed' || missionTime(r.clock) < b.due || r.phase !== 'cruise') return
  const a = r.ship
  // Leave the pilot in charge while turning for a beacon, working S04,
  // avoiding terrain, managing a blown fuse or approaching the field.
  if (
    !a.gyro ||
    r.airCrane ||
    r.warning ||
    r.assisting ||
    r.impact ||
    r.paused ||
    a.airspeed < 8 ||
    Math.abs(a.turn) > 2.5 ||
    portRange(a) < 16000 ||
    chartEdge(a) < 10000 ||
    (r.job.site && rangeTo(a, r.job.site) < stationLimits.approach) ||
    r.freight.some((f) => f.location === 'falling')
  )
    return
  // Don't summon the captain off the bridge just as the bearing changes.
  // Wait for the new leg to settle. Its lead-in starts before the marker.
  const fix = r.fix
  if (fix.regional && ((fix.next && fix.legRange < 16000) || Math.abs(fix.turn) > 10)) return
  spill(r, b)
}

function spill(r, incident) {
  const candidates = r.freight.filter(stowedCase)
  if (!candidates.length) {
    r.breakage = null
    return
  }
  const item = chosenCase(r, candidates)
  r.breakage = { ...incident, stage: 'alert', id: item.id, face: aisleFace(item), at: r.steps, work: 0 }
  r.pause(true)
}

export function acknowledgeCrash(r) {
  if (r?.breakage?.stage !== 'alert') return false
  r.breakage.stage = 'spilled'
  r.pause(false)
  return true
}

// Deck coordinates, in metres. Work from the centre aisle even if the
// skid was turned across it. The tool rack is the existing inspection prop.
// Keep the patch on this local face even if the crane turns or re-stows it.
export const aisleFace = (item) => ((item.y < 0 ? 2 : 0) - item.rotation + 4) % 4
export function crateFace(item) {
  const side = Math.sign(item.y)
  const depth = item.rotation % 2 ? item.width : item.depth
  return { x: item.x, y: item.y - (side * depth) / 2, side, kind: item.kind }
}
export function toolRack(nav) {
  const rack = nav.furniture.find((f) => f.name === 'Cargo Tool locker')
  return { x: rack.x, y: rack.y - rack.depth / 2, side: 1, kind: 'toolbox' }
}
// Inboard faces of the two fittings on the vacant P04 skid, opposite
// the freight hatch. Either one can issue the same single patch kit.
export const kitPoints = {
  spares: { kind: 'spares', x: 124.82, y: -3.04, side: -1, width: 1.02, top: 1.57 },
  bench: { kind: 'bench', x: 126.08, y: -3.04, side: -1, width: 1.32, top: 1.73 },
}
export function supplies(r, rack) {
  if (!r.upgrades?.spares) return rack
  return r.upgrades.bench ? kitPoints.bench : kitPoints.spares
}
// Stand off-centre so the bay plate remains in view. Keep the P06
// landing on the hold side of frame 136, where the Scout bay begins.
export function workPose({ x, y, side, kind }) {
  if (kind === 'spares' || kind === 'bench') return { x, y: y + 1.6, yaw: Math.PI, pitch: -0.32 }
  const locker = kind === 'toolbox'
  const gap = locker ? 1.91 : 1.82
  const offset = locker ? 0.22 : -0.44 * side
  return {
    x: x + offset,
    y: y - side * gap,
    yaw: Math.atan2(-offset, side * gap),
    pitch: locker ? -0.418 : kind === 'optics' ? -0.575 : -0.67,
  }
}
export function reachable(walk, point) {
  if (!walk?.active || walk.level || walk.onBridge || walk.climb || walk.air) return false
  const dx = point.x - walk.x,
    dy = point.y - walk.y
  const distance = Math.hypot(dx, dy)
  const facing = Math.sin(walk.yaw) * dx + Math.cos(walk.yaw) * dy
  if (!(dy * point.side > 0 && distance <= 2 && facing > 0.46 * distance)) return false
  if (point.kind !== 'spares' && point.kind !== 'bench') return true
  // The press and cabinet are within arm's reach of one another. Aim
  // through the front face, never through the back or the adjacent unit.
  const gap = dy / Math.cos(walk.yaw)
  const height = 1.66 + gap * Math.tan(walk.pitch)
  return (
    gap > 0 &&
    Math.abs(dx - gap * Math.sin(walk.yaw)) < point.width / 2 &&
    height > 0.78 &&
    height < point.top
  )
}

// A spring press finishes its stroke once tripped. Work remains in the
// original hammer animation's ticks so all seven blows and cues survive.
export const pressTicks = Math.round(0.6 / tick)
export const workRate = (b) => (b.kit?.source === 'bench' ? 2 : 1)
export const readyAt = (b) => (b.kit ? b.kit.step + (b.kit.source === 'bench' ? pressTicks : 0) : b.at)
export const pressing = (r) => r.breakage?.kit?.source === 'bench' && r.steps < readyAt(r.breakage)

function canWork(r) {
  return (
    split(r) && !r.paused && !r.helm && !r.airCrane && (r.phase === 'cruise' || r.phase === 'secured')
  )
}
export function taskAt(r, walk, rack) {
  if (!canWork(r)) return
  const { stage } = r.breakage
  if (stage === 'inspected') {
    if (reachable(walk, rack)) return 'tools'
    if (r.upgrades?.spares && !r.raid && !r.sortie) {
      if (reachable(walk, kitPoints.spares)) return 'spares'
      if (r.upgrades.bench && reachable(walk, kitPoints.bench)) return 'bench'
    }
  }
  if (pressing(r) && reachable(walk, kitPoints.bench)) return 'pressing'
  if (reachable(walk, crateFace(brokenCase(r)))) {
    if (stage === 'spilled') return 'inspect'
    if (stage === 'inspected') return 'missing'
    if (stage === 'tools') return pressing(r) ? 'pressing' : 'repair'
  }
}
export function useCase(r, walk, rack) {
  const action = taskAt(r, walk, rack)
  if (action === 'inspect') r.breakage.stage = 'inspected'
  if (action === 'tools') r.breakage.stage = 'tools'
  if (action === 'spares' || action === 'bench') {
    r.breakage.kit = { source: action, step: r.steps }
    r.breakage.stage = 'tools'
  }
  return action
}

// Repacking and driving the nails take real playing time, even at 20×.
// Only completed ticks persist. No save carries a key-down or audio event.
export const strikes = [1.52, 2.07, 2.64, 3.48, 4.08, 4.62, 5.1].map((s) => Math.round(s / tick))
export const workTicks = strikes.at(-1)
export function mend(r, walk) {
  if (!walk || r.breakage?.stage !== 'tools' || !canWork(r)) return
  if (!reachable(walk, crateFace(brokenCase(r)))) return
  if (r.breakage.kit && r.steps <= readyAt(r.breakage)) return
  r.breakage.work += workRate(r.breakage)
  if (r.breakage.work === workTicks) {
    r.breakage.stage = 'patched'
    if (r.phase === 'secured') r.phaseTime = 0
  }
}
