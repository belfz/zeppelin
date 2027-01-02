import { damaged, needsRepair } from '../breakage.js'
import { Handling, stroke } from '../handling.js'
import { matches } from '../logistics.js'
import { preview } from '../stowage.js'
import { clamp, ports, ramp } from '../route.js'
import { stationLimits } from './station.js'
import {
  requestRelease,
  interlock,
  dropFloor,
  fieldLot,
  remaining,
  secure,
  suspend,
  without,
  underway,
} from './release.js'

export function fieldWork(r) {
  return (
    r?.delivery &&
    r.job.key !== 'survey' &&
    r.phase === 'cruise' &&
    !r.helm &&
    r.sealed &&
    !r.port &&
    !r.impact &&
    !r.raid &&
    !r.sortie &&
    r.rate === 1 &&
    r.station.range < stationLimits.local - 20 &&
    remaining(r).length > 0
  )
}

// The guard and shutters travel independently of the trolley. The pilot
// can already move the hook while the well is opening.
const doorSeconds = 1.25
export class AirCrane extends Handling {
  constructor(plan, access, run, player) {
    super(plan, access, run, player)
    if (
      !fieldWork(run) ||
      run.clearance < 85 ||
      run.airCrane ||
      access.moored ||
      !access.lashed ||
      access.stop !== 5
    )
      throw Error('Freight tackle unavailable')
    this.airborne = true
    this.openTime = 0
    this.pending = false
    this.leaving = false
    this.item = null
    this.dx = this.dy = 0
    run.airCrane = this
  }
  get door() {
    return ramp(0, doorSeconds, this.openTime)
  }
  get waiting() {
    return null
  }
  get pickup() {
    const { job, freight } = this.run
    const here = this.bay
    return (
      here && freight.find((item, i) => item.bay === here && fieldLot(job, i) && matches(job, item, i))
    )
  }
  get throughNotice() {
    const { job, freight } = this.run
    if (!job.route || this.stage !== 'idle') return ''
    const here = this.bay
    const load = here && freight.find((item, i) => item.bay === here && !fieldLot(job, i))
    return load ? 'Keep aboard for ' + ports[load.destination].name + '.' : ''
  }
  get moving() {
    return super.moving || ['staging', 'raising', 'reeling', 'watching'].includes(this.stage)
  }
  get attached() {
    return !!this.item
  }
  get goal() {
    if (this.stage === 'staged')
      return { trim: without(this.run, this.item), error: interlock(this.run) }
    if (this.attached && this.atHatch)
      return {
        trim: without(this.run, this.item),
        error: this.rotation ? 'Turn lengthwise with R to clear S04.' : '',
      }
    if (!this.attached && this.pickup) {
      if (damaged(this.run, this.pickup)) return { trim: this.run.trim, error: needsRepair(this.pickup) }
      return { trim: without(this.run, this.pickup) }
    }
    const notice = this.throughNotice
    if (notice) return { trim: this.run.trim, error: notice }
    return super.goal
  }
  operate() {
    if (this.moving || this.pending) return 'Wait for the hook.'
    if (this.stage === 'staged') return requestRelease(this.run)
    if (this.stage === 'idle' && damaged(this.run, this.pickup)) return needsRepair(this.pickup)
    if (this.stage === 'idle' && !this.pickup)
      return this.throughNotice || 'Move to a marked parachute case.'
    if (this.stage === 'raised' && this.atHatch) {
      if (!fieldWork(this.run) || this.run.clearance < 85)
        return 'Return to the field at a safe altitude.'
      if (this.door < 1) return 'Wait for S04 to open.'
      if (this.turning || this.rotation) return 'Turn lengthwise with R to clear S04.'
      const p = this.pose
      const { x, y } = this.quay
      const path = stroke(p)
      path.add('Centring over S04', Math.hypot(p.x - x, p.y - y) / 3 + 0.23, { x, y })
      path.add('Lowering through S04', 4.9, { z: dropFloor, hook: dropFloor + this.access.hookHeight })
      this.begin('staging', path)
      return ''
    }
    return this.operateHook()
  }
  store() {
    const { plan, run, item, target, rotation, player } = this
    const test = preview(plan, run.freight, item.id, target, rotation, player)
    if (test.error) return test.error
    secure(item)
    const { x, y, z, bay } = test.candidate
    Object.assign(item, { x, y, z, bay, rotation })
    return ''
  }
  rotate() {
    if (this.stage === 'staged' && !this.pending) return this.raise()
    super.rotate()
  }
  raise() {
    const path = stroke(this.pose)
    path.add('Lifting through S04', Math.max(0.15, (this.high - this.pose.z) / 3.6), {
      z: this.high,
      hook: this.top,
    })
    this.begin('raising', path)
  }
  cancel() {
    if (this.pending || !this.attached || this.stage === 'returning') return false
    this.leaving = true
    if (this.stage === 'raising') return true
    if (this.stage === 'staged' || this.stage === 'staging') {
      this.raise()
      return true
    }
    return super.cancel()
  }
  separated(item) {
    this.item = null
    this.released = item
    this.pose.sling = 0
    const path = stroke(this.pose)
    path.add('Tripping the catch', 0.34, {})
    path.add('Reeling in the empty hook', 2.45, { hook: this.empty, z: this.high })
    this.begin('reeling', path)
  }
  tick(dt) {
    const stage = this.stage
    // Close only when the hook is clear. A restow, a raised case or
    // another delivery should all leave the same guarded opening in view.
    const seal =
      stage === 'returning' ||
      stage === 'cancelled' ||
      ((stage === 'watching' || stage === 'idle') && (this.exitAfter || !remaining(this.run).length))
    this.openTime = clamp(this.openTime + (seal ? -dt : dt), 0, doorSeconds)
    if (stage === 'watching') {
      if (!underway(this.run)) this.stage = 'idle'
      return
    }
    if (stage === 'staged' || stage === 'cancelled' || this.run.delivery.paidAt != null) return
    if (['staging', 'raising', 'reeling'].includes(stage)) {
      this.time = Math.min(this.time + dt, this.path.end)
      this.pose = this.path.at(this.time)
      if (this.time >= this.path.end) {
        this.stage = stage === 'staging' ? 'staged' : stage === 'reeling' ? 'watching' : 'raised'
        if (this.leaving && this.stage === 'raised') super.cancel()
      }
    } else {
      const axes = this.controls?.(dt)
      super.advance(dt, axes?.[0] ?? this.dx, axes?.[1] ?? this.dy)
    }
    if (this.stage === 'cancelled') {
      secure(this.item)
      this.item = null
      this.openTime = 0
    }
    if (this.item && this.pose.sling >= 0.999) suspend(this.run, this.item, this.pose)
  }
  detach() {
    if (this.attached || this.pending || underway(this.run) || this.moving) return false
    this.openTime = 0
    if (this.run.airCrane === this) delete this.run.airCrane
    this.run.rate = this.run.effectiveRate()
    return true
  }
}
