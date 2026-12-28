import { CatmullRomCurve3, Euler, MathUtils, Vector3 } from 'three'
import { carrierSpeed, wrap } from './sortie.js'

const V = Vector3
const tick = 1 / 60
const offset = new V(),
  direction = new V()
const rotation = new Euler(0, 0, 0, 'YZX')
export const gunRange = 480

// All positions, including tracer endpoints, live in the moving carrier frame.
// The inner leg parallels the two glazed rows. The far leg gives the raiders
// room to reverse, climb, then turn in on a new pass.
function raider(id, side, random) {
  const high = 45 + random() * 64
  const gap = 31 + random() * 7 + Math.floor(id / 2) * 5
  const deck = -14.6 - random() * 1.6
  const spread = 130 + random() * 105
  const points = [
    [258, high, spread],
    [184, 34, 128],
    [112, -5, 65],
    [43, deck, gap],
    [-1, deck - 0.4, gap - 1],
    [-48, deck, gap],
    [-111, -10, gap + 12],
    [-178, 7, 86],
    [-202, 25, spread],
    [-108, high, spread + 80],
    [64, high + 17, spread + 122],
    [219, high + 36, spread + 92],
    [307, high + 27, spread + 34],
  ]
  const path = new CatmullRomCurve3(
    points.map(([x, y, z]) => new V(x, y, z * side)),
    true,
    'catmullrom',
  )
  const delay = id < 2 ? id * (1.3 + random()) : 3 + id * (1.4 + random())
  return {
    id,
    side,
    path,
    delay,
    period: 26 + random() * 1.8,
    hp: 4,
    position: new V(),
    velocity: new V(),
    heading: new V(),
    aim: new V(),
    last: new V(),
    next: 0,
    fall: 0,
    hit: 0,
    bank: 0,
    pursuit: new V(),
    cycle: -1,
  }
}

function fly(p, time, flight) {
  const lap = (time - p.delay) / p.period
  const phase = (lap - Math.floor(lap)) * 13
  p.last.copy(p.position)
  p.path.getPoint(phase / 13, p.position)
  // Break formation on the outbound arc and strafe the last known Lark
  // position. Commit to one intercept so a turn can evade the burst.
  if (phase >= 6 && phase < 7 && p.cycle !== Math.floor(lap)) {
    p.cycle = Math.floor(lap)
    p.pursuit.set(0, 0, 0)
    if (flight.phase === 'flying' && flight.distance < 540 && flight.position.z * p.side > -50) {
      p.pursuit.copy(flight.position).addScaledVector(flight.track, flight.speed * 4)
      p.pursuit.x += carrierSpeed * 4
      p.pursuit.z = p.side * Math.max(43, p.side * p.pursuit.z)
      p.pursuit.sub(p.path.getPoint(8 / 13)).clampLength(0, 215)
    }
  }
  if (phase > 6 && phase < 10) {
    const weight = Math.sin(((phase - 6) * Math.PI) / 4) ** 2
    p.position.addScaledVector(p.pursuit, weight)
    p.position.z = p.side * Math.max(32, p.position.z * p.side)
  }
  if (!time) return
  p.velocity.subVectors(p.position, p.last).multiplyScalar(1 / tick)
  direction.copy(p.velocity)
  direction.x -= carrierSpeed
  direction.normalize()
  const turn = p.heading.z * direction.x - p.heading.x * direction.z
  p.bank = MathUtils.damp(
    p.bank,
    MathUtils.clamp(105 * turn, -1.12, 1.12) + 0.24 * Math.sin(phase * 2.2 + p.id),
    4,
    tick,
  )
  p.heading.copy(direction)
  p.hit = Math.max(0, p.hit - tick)
  const hunt = phase > 6 && phase < 10 && flight.phase === 'flying'
  if (hunt) {
    offset.subVectors(flight.position, p.position)
    if (offset.length() < 260 && offset.normalize().dot(direction) > 0.67) return 'strafe'
  }
  if (phase > 1.55 && phase < 3.35 && Math.sin(phase * 12 + p.id) > -0.58) return 'raid'
}

// Stop shots at the envelope. March through just the section of the ray
// near the ship, including when a fighter crosses behind the nose.
export function clearRange(nav, origin, ray, length) {
  for (let t = 0; t < length; t += 3) {
    const i = Math.round(origin.x + ray.x * t + 125)
    if (i < 0 || i > 250) continue
    const y = origin.y + ray.y * t,
      z = origin.z + ray.z * t
    if (y * y + z * z < nav.hull[i] ** 2) return t
  }
  return length
}

export function forward(f, out) {
  out.set(-1, 0, 0)
  return f.aerobatic
    ? out.applyQuaternion(f.attitude)
    : out.applyEuler(rotation.set(-f.bank, -f.yaw, -f.pitch))
}

export class Raid {
  constructor(nav, seed) {
    this.nav = nav
    this.seed = seed >>> 0
    let state = this.seed
    const random = () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0
      return state / 4294967296
    }
    const count = 3 + Math.floor(random() * 3)
    this.side = random() < 0.5 ? 1 : -1
    this.planes = Array.from({ length: count }, (_, i) => raider(i, this.side * (i % 2 ? -1 : 1), random))
    this.remaining = count
    this.health = 100
    this.state = 'attack'
    this.elapsed = this.accumulator = this.ending = this.next = this.hit = this.danger = 0
    this.round = this.warning = this.hits = 0
    this.events = []
    this.tracers = []
    this.guns = nav.scout.muzzles.map((p) => new V(...p))
    for (const p of this.planes) fly(p, 0, {})
  }
  event(type, at, id) {
    this.events.push({ type, at, id })
  }
  target(f, aim, assist = true) {
    let best,
      score = Infinity
    for (const p of this.planes) {
      if (!p.hp) continue
      offset.subVectors(p.position, f.position)
      const distance = offset.length()
      const cosine = offset.normalize().dot(aim)
      if (assist && (distance > gunRange || cosine < Math.cos(0.105 + 3 / Math.max(distance, 10)))) continue
      const cost = distance * 0.00035 + 1 - cosine
      if (cost < score && clearRange(this.nav, f.position, offset, distance) === distance) {
        best = p
        score = cost
      }
    }
    return best
  }
  focus(f) {
    const aim = forward(f, direction)
    return this.target(f, aim) || this.target(f, aim, false) || this.planes.find((p) => p.hp)
  }
  // Optional hold-to-track aid. Steer the nose at a bounded rate, leaving
  // thrust, firing, inertia, collisions and trapeze capture to the sortie.
  pursue(f, dt) {
    const p = this.focus(f)
    if (!p) return
    const d = offset.subVectors(p.position, f.position)
    const course = Math.atan2(-d.z, -d.x)
    const error = wrap(course - f.yaw)
    const distance = Math.hypot(d.x, d.z)
    let pitch = Math.atan2(d.y, distance)
    // Keep on the current side of the hull when turning across its axis.
    for (let i = 0; i < 7; i++) {
      const along = i * 0.28
      const x = f.position.x + (f.track.x * f.speed + carrierSpeed) * along
      const z = f.position.z + f.track.z * f.speed * along
      if (Math.abs(x) < 136 && Math.abs(z) < 40 && Math.abs(f.position.y) < 46) {
        const sign = f.position.y > 0 ? 1 : -1
        pitch = sign * Math.max(sign * pitch, (36 - Math.abs(f.position.y)) * 0.06)
        break
      }
    }
    const turn = MathUtils.clamp(error * 3, -1, 1)
    const bank = wrap(turn * 0.96 - f.bank)
    f.bankRate = MathUtils.damp(f.bankRate, MathUtils.clamp(bank * 4, -1.55, 1.55), 10, dt)
    f.bank = wrap(f.bank + f.bankRate * dt)
    f.yaw = wrap(f.yaw + MathUtils.clamp(error * 9, -1.04, 1.04) * dt)
    const climb = MathUtils.clamp((MathUtils.clamp(pitch, -1, 1) - f.pitch) * 8, -0.81, 0.81)
    f.pitch += climb * dt
    f.aerobatic = f.rolling = false
    f.pullTime = f.rollTime = f.rudderRate = f.pitchRate = f.trimRate = 0
    f.deflect(dt, f.bankRate * 0.6, climb, turn * 0.5)
  }
  trace(from, to, friendly) {
    this.tracers.push({ from: from.clone(), to: to.clone(), age: 0, friendly })
  }
  fire(f) {
    const aim = forward(f, direction)
    const p = this.target(f, aim)
    const gun = this.guns[this.round++ % 2].clone()
    if (f.aerobatic) gun.applyQuaternion(f.attitude)
    else gun.applyEuler(rotation.set(-f.bank, -f.yaw, -f.pitch))
    gun.add(f.position)
    this.event('gun', gun)
    const range = p ? 0 : clearRange(this.nav, f.position, aim, gunRange)
    this.trace(gun, p ? p.position : offset.copy(f.position).addScaledVector(aim, range), true)
    if (!p) return
    this.hit = p.hit = 0.12
    this.event('hit', p.position.clone(), p.id)
    if (--p.hp) return
    this.hit = 0.38
    this.event('kill', p.position.clone(), p.id)
    if (--this.remaining === 0) this.state = 'won'
  }
  step(f, fire) {
    this.elapsed += tick
    this.hit = Math.max(0, this.hit - tick)
    this.danger = Math.max(0, this.danger - tick)
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      if ((this.tracers[i].age += tick) > 0.17) this.tracers.splice(i, 1)
    }
    for (const p of this.planes) {
      if (!p.hp && p.fall < 3) {
        p.fall += tick
        p.velocity.y -= 24 * tick
        p.position.addScaledVector(p.velocity, tick)
        p.bank += tick * 4
      }
    }
    if (this.state !== 'attack') {
      if (this.state === 'burning') for (const p of this.planes) if (p.hp) fly(p, this.elapsed, f)
      this.ending += tick
      return
    }
    if (f.phase === 'crash') {
      this.state = 'crash'
      return
    }
    if (fire && f.phase === 'flying' && this.elapsed >= this.next) {
      this.next = this.elapsed + 0.081
      this.fire(f)
      if (!this.remaining) return
    }
    for (const p of this.planes) {
      if (!p.hp) continue
      const attack = fly(p, this.elapsed, f)
      if (!attack || this.elapsed < p.next) continue
      p.next = this.elapsed + 0.145 + 0.024 * Math.sin(this.elapsed * 16)
      const ship = attack === 'raid'
      const aim = p.aim
      if (ship) aim.set(p.position.x * 0.48 - 45, -8 + 5 * Math.sin(this.elapsed * 11), 0)
      else
        aim
          .copy(f.position)
          .addScaledVector(f.track, -4)
          .addScalar(3 * Math.cos(this.elapsed * 5))
      offset.subVectors(aim, p.position)
      const length = offset.length()
      const range = clearRange(this.nav, p.position, offset.normalize(), length)
      if (!ship && range < length) continue
      aim.copy(p.position).addScaledVector(offset, range)
      this.trace(p.position, aim, false)
      this.event(attack, aim.clone(), p.id)
      if (!ship) {
        this.danger = 0.4
        continue
      }
      this.hits++
      this.health = Math.max(0, 100 - this.hits * 0.166)
      const warning = this.health <= 20 ? 2 : this.health <= 65 ? 1 : 0
      if (warning !== this.warning) {
        this.warning = warning
        this.event('warning')
      }
      if (!this.health) {
        this.state = 'burning'
        this.event('fire')
        return
      }
    }
  }
  update(dt, f, fire = false) {
    this.events.length = 0
    if (f.paused || this.paused) return
    this.accumulator += dt
    while (this.accumulator >= tick - 1e-10) {
      this.accumulator -= tick
      this.step(f, fire)
    }
  }
}
