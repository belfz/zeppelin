import { Handling, stroke } from '../handling.js'
import { matches } from '../logistics.js'
import { preview } from '../stowage.js'
import { ramp } from '../route.js'
import { stationLimits } from './station.js'
import {
  requestRelease,
  interlock,
  dropFloor,
  remaining,
  secure,
  suspend,
  without,
  underway,
} from './release.js'

export function fieldWork(r) {
  return (
    r?.delivery &&
    r.phase === 'cruise' &&
    !r.helm &&
    r.sealed &&
    !r.port &&
    !r.impact &&
    r.rate === 1 &&
    r.station.range < stationLimits.local - 20 &&
    remaining(r).length > 0
  )
}

// Shared trolley, hook, bed locks, path interpolation and swing. Opening
// the two deck covers is a separate stroke from the final release.
export class AirCrane extends Handling {
  constructor(plan, access, run, player) {
    super(plan, access, run, player)
    if (!fieldWork(run) || run.airCrane || access.moored || !access.lashed || access.stop !== 5)
      throw Error('Freight tackle unavailable')
    this.airborne = true
    this.door = 0
    this.pending = false
    this.leaving = false
    this.item = null
    this.dx = this.dy = 0
    run.airCrane = this
  }
  get waiting() {
    return null
  }
  get pickup() {
    const { job, freight } = this.run
    const here = this.bay
    return here && freight.find((item, i) => item.bay === here && item.rig && matches(job, item, i))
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
    if (!this.attached && this.pickup) return { trim: without(this.run, this.pickup) }
    return super.goal
  }
  operate() {
    if (this.moving || this.pending) return 'Wait for the hook.'
    if (this.stage === 'staged') return requestRelease(this.run)
    if (this.stage === 'idle' && !this.pickup) return 'Move to a marked parachute case.'
    if (this.stage === 'raised' && this.atHatch) {
      if (!fieldWork(this.run) || this.run.clearance < 85)
        return 'Return to the field at a safe altitude.'
      if (this.turning || this.rotation) return 'Turn lengthwise with R to clear S04.'
      const p = this.pose
      const { x, y } = this.quay
      const path = stroke(p)
      path.add('Centring over S04', Math.hypot(p.x - x, p.y - y) / 3 + 0.23, { x, y })
      this.unlock = path.end
      path.add('Unlocking the freight doors', 1.25, {})
      path.add('Lowering through S04', 3.65, { z: dropFloor, hook: dropFloor + this.access.hookHeight })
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
    this.shut = path.end
    this.aperture = this.door
    path.add('Dogging the covers', this.door * 1.25, {})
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
    this.shut = path.end
    this.aperture = 1
    path.add('Dogging the covers', 1.25, {})
    this.begin('reeling', path)
  }
  tick(dt) {
    const stage = this.stage
    if (stage === 'watching') {
      if (!underway(this.run)) this.stage = 'idle'
      return
    }
    if (stage === 'staged' || stage === 'cancelled') return
    if (['staging', 'raising', 'reeling'].includes(stage)) {
      this.time = Math.min(this.time + dt, this.path.end)
      this.pose = this.path.at(this.time)
      this.door =
        stage === 'staging'
          ? ramp(this.unlock, this.unlock + 1.25, this.time)
          : this.aperture
            ? this.aperture * (1 - ramp(this.shut, this.path.end, this.time))
            : 0
      if (this.time >= this.path.end) {
        this.door = stage === 'staging' ? 1 : 0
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
      this.door = 0
    }
    if (this.item && this.pose.sling >= 0.999) suspend(this.run, this.item, this.pose)
  }
  detach() {
    if (this.attached || this.pending || this.door || underway(this.run)) return false
    if (this.run.airCrane === this) delete this.run.airCrane
    this.run.rate = this.run.effectiveRate()
    return true
  }
}
