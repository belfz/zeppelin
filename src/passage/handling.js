import { carryHeight, aisleHalfWidth, commitPlacement, preview } from './stowage.js'
import { dueCargo, receiveCase, receiving } from './receiving.js'
import { weigh } from './trim.js'
import { clamp, mix, ports, ramp } from './route.js'

// Coordinates are metres in the ship frame. The cross-travel stop keeps
// even the diagonal of a turning skid inside the outer row of stores.
// The sling travels high enough to pass over a second secured skid.
const speed = 4.25
const reach = 1.24
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const coordinates = ['x', 'y', 'z', 'turn', 'hook', 'sling', 'swayX', 'swayY']

// Vertical strokes and the final alignment run under
// power. Between strokes only the operator can move the bridge.
export function stroke(start) {
  const keys = []
  let from = start,
    end = 0
  return {
    add(label, seconds, to) {
      const next = { ...from, swayX: 0, swayY: 0, ...to }
      if (seconds > 0) keys.push({ label, start: end, end: (end += seconds), from, to: next })
      from = next
    },
    get end() {
      return end
    },
    at(time) {
      const k = keys.find((k) => time <= k.end) || keys.at(-1)
      const t = clamp((time - k.start) / (k.end - k.start), 0, 1)
      const u = ramp(0, 1, t)
      const p = { label: k.label, travel: 4 * t * (1 - t) }
      for (const field of coordinates) p[field] = mix(k.from[field], k.to[field], u)
      return p
    },
  }
}

export class Handling {
  constructor(plan, access, run, player) {
    Object.assign(this, { plan, access, run, player })
    const [x, y, z] = access.loading
    this.quay = { x, y, z, id: access.bay }
    this.high = plan.deck + carryHeight
    this.top = this.high + access.hookHeight
    this.empty = plan.deck + 2.9
    // Keep an unloading session distinct from both the outward warehouse
    // queue and an airborne drop, even after the last skid has been taken.
    this.receiving = receiving(run)
    const first = this.receiving ? this.due[0] : run.freight.find((f) => f.bay)
    const origin = this.waiting ? this.quay : first || this.quay
    this.pose = {
      x: origin.x,
      y: origin.y,
      z: this.high,
      turn: 0,
      hook: this.empty,
      sling: 0,
      travel: 0,
      swayX: 0,
      swayY: 0,
    }
    this.stage = 'idle'
    this.time = 0
    this.reason = ''
    this.stop()
  }
  get due() {
    return dueCargo(this.run)
  }
  get waiting() {
    if (!this.receiving) return this.run.freight.find((item) => !item.bay)
  }
  get bay() {
    return Object.values(this.plan.stations).find((b) => distance(b, this.pose) <= reach)?.id
  }
  get atHatch() {
    return distance(this.quay, this.pose) <= reach
  }
  get pickup() {
    const bay = this.bay
    if (this.receiving) return bay && this.due.find((item) => item.bay === bay)
    return bay ? this.run.freight.find((i) => i.bay === bay) : this.atHatch ? this.waiting : undefined
  }
  get moving() {
    return ['lifting', 'lowering', 'returning'].includes(this.stage)
  }
  get attached() {
    return this.moving || this.stage === 'raised'
  }
  get load() {
    // While the empty hook is centring, the case is still on its bed.
    const home = this.item.bay ? this.item : this.quay
    const p = this.pose
    return p.z === home.z && p.sling === 0 && (this.stage === 'lifting' || this.abortedPickup)
      ? { ...p, x: home.x, y: home.y }
      : { ...p, x: p.x + p.swayX, y: p.y + p.swayY }
  }
  get goal() {
    const { plan, run, item, rotation, pose, player, bay } = this
    if (this.receiving) {
      if (this.stage === 'returning') return { trim: run.trim }
      if (!this.attached && bay && !this.pickup) {
        const through = run.freight.find((f) => f.bay === bay)
        if (through)
          return {
            trim: run.trim,
            error: 'Keep aboard for ' + ports[through.destination].name + '.',
          }
      }
      if (this.attached && this.atHatch)
        return {
          error: rotation ? 'Turn lengthwise to clear S04.' : '',
          trim: weigh(
            run.freight.filter((f) => f !== item),
            run.fuel,
            run.ballast,
          ),
        }
    }
    if (!this.attached) return { trim: run.trim }
    if (bay) {
      const test = preview(plan, run.freight, item.id, bay, rotation, player)
      return { ...test, trim: weigh(test.projected, run.fuel, run.ballast) }
    }
    // Keep the moment needles live even between the eight legal drop
    // positions. A restowed case contributes its new moment only once.
    const live = run.freight.map((f) =>
      f === item ? { ...f, location: 'secured', x: pose.x, y: pose.y } : f,
    )
    const error = this.receiving
      ? 'Move over S04 or a free bay.'
      : this.atHatch
        ? 'Keep S04 clear. Move over an outlined bay.'
        : Math.abs(pose.y) < aisleHalfWidth
          ? 'Keep the aisle clear. Move over an outlined bay.'
          : 'Centre the hook over an outlined bay.'
    return { error, trim: weigh(live, run.fuel, run.ballast) }
  }
  stop() {
    this.vx = this.vy = 0
    this.swingX = this.swingY = 0
    this.pose.travel = 0
  }
  rotate() {
    if (this.stage !== 'raised' || this.turning) return
    this.rotation = 1 - this.rotation
    this.turning = 0.38
    this.reason = ''
  }
  travel(seconds, dx, dy) {
    const p = this.pose
    p.label = ''
    const rate = speed / Math.max(1, Math.hypot(dx, dy))
    // Integrate an exponential motor response. Braking is firmer than
    // acceleration so a key release near a bed stays in the catch zone.
    const move = (axis, v, target, min, max, dt) => {
      const tau = target ? 0.21 : 0.115
      const decay = Math.exp(-dt / tau)
      const travel = target * dt + (this[v] - target) * tau * (1 - decay)
      const next = p[axis] + travel
      this[v] = target + (this[v] - target) * decay
      p[axis] = clamp(next, min, max)
      if (next !== p[axis] || Math.abs(this[v]) < 0.002) this[v] = 0
    }
    // Short, damped pendulum. Acceleration of the trolley drives the
    // deflection, including when the wheels hit a limit or brake.
    const swing = (key, v, dv, t) => {
      const length = -11.18 - p.hook
      const w = 4.7 / Math.sqrt(length)
      this[v] -= dv * 0.28
      this[v] -= t * (2 * 0.63 * w * this[v] + w * w * p[key])
      const bound = Math.min(0.18, 0.22 * length)
      p[key] = clamp(p[key] + this[v] * t, -bound, bound)
    }
    // Limit step size for the pendulum. A disconnected clock contributes
    // no missed motor travel when returning from the background.
    let remaining = seconds
    while (remaining > 0) {
      const t = Math.min(remaining, 1 / 90)
      remaining -= t
      const x = this.vx,
        y = this.vy
      move('x', 'vx', dx * rate, 114.6, 136.4, t)
      move('y', 'vy', dy * rate, -4.58, 4.58, t)
      swing('swayX', 'swingX', this.vx - x, t)
      swing('swayY', 'swingY', this.vy - y, t)
    }
    p.travel = Math.hypot(this.vx, this.vy) / speed
    if (this.turning) {
      this.turning = Math.max(0, this.turning - seconds)
      p.turn = mix(this.rotation, 1 - this.rotation, ramp(0, 0.38, this.turning))
      p.travel = Math.max(p.travel, Math.sin((Math.PI * this.turning) / 0.38) * 0.45)
    }
  }
  begin(stage, path) {
    this.stop()
    this.stage = stage
    this.path = path
    this.time = 0
    this.reason = ''
  }
  operate() {
    if (this.moving) return 'Wait for the hook.'
    const open = this.receiving ? receiving(this.run) : this.run.phase === 'berth'
    if (!open || this.run.sealed || !this.access.moored) return 'Open the freight hatch in port.'
    return this.operateHook()
  }
  operateHook() {
    const p = this.pose
    if (this.stage === 'idle') {
      if (this.access.stop !== 5 || !this.access.lashed) return 'The hook is already in use.'
      const item = this.pickup
      if (!item && this.receiving) return this.goal.error || 'Move over a case due here.'
      if (!item) return this.waiting ? 'Move above S04 or a stowed case.' : 'Move above a stowed case.'
      this.item = item
      this.abortedPickup = false
      this.rotation = item.rotation
      const at = item.bay ? item : this.quay
      const { x, y, z } = at
      const path = stroke({ ...p, z, turn: item.rotation })
      path.add('Centring the hook', distance(p, at) / 4, { x, y })
      path.add('Lowering the hook', item.bay ? 0.57 : 1.35, { hook: z + this.access.hookHeight })
      path.add('Taking the strain', 0.28, { sling: 1 })
      path.add(item.bay ? 'Lifting clear' : 'Lifting through S04', item.bay ? 0.8 : 2.08, {
        z: this.high,
        hook: this.top,
      })
      this.begin('lifting', path)
      this.pose = path.at(0)
      return ''
    }
    if (this.stage !== 'raised' || this.turning) return 'Wait for the hook to finish turning.'
    const { error, candidate } = this.goal
    if (error) return error
    const path = stroke(p)
    if (this.receiving && this.atHatch) {
      const { x, y, z, id } = this.quay
      // Even a centred trolley must damp its swing before descending.
      path.add('Centring over S04', distance(p, this.quay) / 4 + 0.22, { x, y })
      path.add('Lowering through S04', 2.45, { z, hook: z + this.access.hookHeight })
      path.add('Releasing the sling', 0.38, { sling: 0 })
      path.add('Retracting the hook', 1.35, { hook: this.empty })
      this.target = id
    } else {
      const { x, y, z, bay } = candidate
      path.add('Aligning with ' + bay, distance(p, candidate) / 4, { x, y })
      path.add('Lowering onto ' + bay, 0.86, { z, hook: z + this.access.hookHeight })
      path.add('Fastening the skid', 0.24, { sling: 0 })
      path.add('Retracting the hook', 0.45, { hook: this.empty })
      this.target = bay
    }
    this.begin('lowering', path)
    return ''
  }
  cancel() {
    if (!this.attached || this.stage === 'returning') return false
    this.stop()
    this.turning = 0
    const { item, pose: p } = this
    const home = item.bay ? item : this.quay
    const path = stroke(p)
    // Pick up again if the clamps were already closing. Only traverse
    // above the guard rails and stores, never below the deck.
    this.abortedPickup = this.stage === 'lifting'
    if (this.abortedPickup) {
      if (p.z > home.z)
        path.add('Returning the case', (p.z - home.z) / 5, {
          z: home.z,
          hook: home.z + this.access.hookHeight,
        })
    } else {
      const quay = this.stage === 'lowering' && this.target === this.quay.id
      if (quay && p.sling === 0) {
        const hook = p.z + this.access.hookHeight
        path.add('Lowering the hook', (p.hook - hook) / 6.5, { hook })
      }
      if (p.sling < 1)
        path.add('Reattaching the sling', 0.4, { hook: p.z + this.access.hookHeight, sling: 1 })
      if (p.z < this.high)
        path.add(
          quay ? 'Lifting through S04' : 'Clearing the bay',
          quay ? (this.high - p.z) / 4.3 : 0.6,
          { z: this.high, hook: this.top },
        )
      path.add(
        'Returning the case',
        Math.max(distance(p, home) / 7, Math.abs(p.turn - item.rotation) * 0.42),
        { x: home.x, y: home.y, turn: item.rotation },
      )
      path.add('Lowering the case', item.bay ? 0.7 : 1.72, {
        z: home.z,
        hook: home.z + this.access.hookHeight,
      })
    }
    if (p.sling || this.stage !== 'lifting') path.add('Releasing the sling', 0.22, { sling: 0 })
    path.add('Retracting the hook', 0.75, { hook: this.empty })
    this.begin('returning', path)
    return true
  }
  store() {
    const { plan, run, item, target, rotation, player, access } = this
    if (!this.receiving) return commitPlacement(plan, run, item.id, target, rotation, player)
    // Keep the original bed reserved through retraction. Both handoff
    // and restow recheck the signed item at the end of the stroke.
    if (!access.moored || access.stop !== 5) return 'The yard is no longer ready.'
    if (this.stage !== 'lowering' || this.time !== this.path.end) return 'Wait for the hook.'
    if (target === this.quay.id) {
      const { pose, quay } = this
      const gap = Math.hypot(distance(pose, quay), pose.z - quay.z, pose.hook - this.empty)
      if (pose.sling || pose.turn || gap > 0.001) return 'Wait for the hook to clear S04.'
      return receiveCase(run, item) ? '' : 'The crew could not accept this case.'
    }
    if (!receiving(run) || !this.due.includes(item)) return 'The yard is no longer ready.'
    const { error, candidate } = preview(plan, run.freight, item.id, target, rotation, player)
    if (error) return error
    Object.assign(item, candidate)
    return ''
  }
  advance(seconds, dx = 0, dy = 0) {
    if (!(seconds > 0) || !Number.isFinite(seconds)) return
    if (!this.moving) {
      if (this.stage !== 'cancelled') this.travel(seconds, dx, dy)
      return
    }
    this.time = Math.min(this.time + seconds, this.path.end)
    this.pose = this.path.at(this.time)
    if (this.time < this.path.end) return
    if (this.stage === 'lifting') this.stage = 'raised'
    else if (this.stage === 'returning') this.stage = 'cancelled'
    else {
      const error = this.store()
      if (error) {
        this.cancel()
        this.reason = error
      } else {
        this.stage = 'idle'
        this.item = null
      }
    }
  }
}
