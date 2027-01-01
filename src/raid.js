import { Euler, MathUtils, Vector3 } from 'three'
import { carrierSpeed, wrap } from './sortie.js'

const V = Vector3
const tick = 1 / 60
const offset = new V(),
  direction = new V()
const rotation = new Euler(0, 0, 0, 'YZX')
export const gunRange = 365

export const pirateHealth = 19
const metresPerPhase = 64
const passStart = 6.5

// The carrier advances under a racetrack flown at constant horizontal
// airspeed. The two half circles integrate to zero fore/aft displacement.
// Shorten the return leg so the next pass meets the moving gallery again.
function raider(id, side, random) {
  const high = 55 + random() * 40
  const gap = 31 + random() * 7 + Math.floor(id / 2) * 5
  const deck = -14.6 - random() * 1.6
  const radius = 84 + random() * 21
  const delay = id < 2 ? id * (1.3 + random()) : 3 + id * (1.4 + random())
  const period = 26 + random() * 1.8
  const speed = carrierSpeed + (metresPerPhase * 13) / period
  const turn = (Math.PI * radius) / speed
  const outbound = (period * (1 - carrierSpeed / speed)) / 2 - turn
  return {
    id,
    side,
    delay,
    period,
    high,
    gap,
    deck,
    radius,
    speed,
    turn,
    outbound,
    hp: pirateHealth,
    maxHp: pirateHealth,
    position: new V(),
    velocity: new V(),
    heading: new V(),
    aim: new V(),
    next: 0,
    fall: 0,
    hit: 0,
    bank: 0,
    pursuit: new V(),
    cycle: -1,
  }
}

function fly(p, time, flight) {
  const { period, speed, turn, radius, outbound, side, position, velocity } = p
  const lap = (time - p.delay) / period
  const phase = (lap - Math.floor(lap)) * 13
  const t = ((phase - passStart) * period) / 13
  const start = 43 - metresPerPhase * (passStart - 3)
  const end = turn * 2 + outbound
  let x, z, angle
  if (t <= 0 || t >= end) {
    angle = 0
    x = start + (carrierSpeed - speed) * (t <= 0 ? t : t - period)
    z = p.gap
  } else if (t < turn) {
    angle = (Math.PI * t) / turn
    x = start + carrierSpeed * t - radius * Math.sin(angle)
    z = p.gap + radius * (1 - Math.cos(angle))
  } else if (t < turn + outbound) {
    angle = Math.PI
    x = start + carrierSpeed * t + speed * (t - turn)
    z = p.gap + 2 * radius
  } else {
    angle = Math.PI + (Math.PI * (t - turn - outbound)) / turn
    x = start + carrierSpeed * t + speed * outbound - radius * Math.sin(angle)
    z = p.gap + radius * (1 - Math.cos(angle))
  }
  // Ease down the inbound leg, level out before the glazing and climb
  // through the break. Position and tangent match across the lap seam.
  const leg = phase < 3 ? phase + 13 : phase
  const u = leg < 10.5 ? (leg - 5) / 5.5 : (16 - leg) / 5.5
  const altitude = p.high - p.deck
  position.set(x, p.deck + altitude * MathUtils.smoothstep(u, 0, 1), side * z)
  const climb = u > 0 ? (6 * u * (1 - u) * altitude * 13) / (period * 5.5) : 0
  velocity.set(
    carrierSpeed - speed * Math.cos(angle),
    leg < 10.5 ? climb : -climb,
    side * speed * Math.sin(angle),
  )

  // Commit once to a predicted intercept, then ease back into formation.
  // Limit both displacement and its derivative so a last-second dodge
  // can't reverse a pursuer or pin it to a lateral boundary.
  if (phase >= 6 && phase < 11 && p.cycle !== Math.floor(lap)) {
    p.cycle = Math.floor(lap)
    p.pursuit.set(0, 0, 0)
    if (flight.phase === 'flying' && flight.distance < 540 && flight.position.z * side > -50) {
      const ahead = (2.5 * period) / 13
      p.pursuit.copy(flight.position).addScaledVector(flight.track, flight.speed * ahead)
      p.pursuit.x += carrierSpeed * ahead
      p.pursuit.sub(offset.set(start + turn * carrierSpeed, p.high, side * (p.gap + 2 * radius)))
      p.pursuit.clampLength(0, 48)
    }
  }
  if (phase > 6 && phase < 11) {
    const a = ((phase - 6) * Math.PI) / 5
    position.addScaledVector(p.pursuit, Math.sin(a) ** 2)
    velocity.addScaledVector(p.pursuit, (Math.sin(2 * a) * Math.PI * 13) / (5 * period))
  }
  direction.copy(velocity)
  direction.x -= carrierSpeed
  direction.normalize()
  const yawRate = (p.heading.x * direction.z - p.heading.z * direction.x) / tick
  const bank =
    MathUtils.clamp(yawRate * 1.8, -1.12, 1.12) + 0.18 * Math.sin((phase * 2 * Math.PI * 4) / 13 + p.id)
  p.bank += MathUtils.clamp((bank - p.bank) * 4, -1.65, 1.65) * tick
  p.heading.copy(direction)
  p.hit = Math.max(0, p.hit - tick)
  const hunt = phase > 6 && phase < 11 && flight.phase === 'flying'
  if (hunt) {
    offset.subVectors(flight.position, position)
    if (offset.length() < 260 && offset.normalize().dot(direction) > 0.67) return 'strafe'
  }
  if (phase > 1.55 && phase < 3.35 && Math.sin(phase * 12 + p.id) > -0.58) return 'raid'
}

// Clip to a bounding sphere first, then sample the same tapered profile
// as the flight collision check. Refine the contact for tracer impacts.
export function clearRange(nav, origin, ray, length) {
  const centre = -origin.dot(ray)
  const halfSquared = 128 ** 2 - origin.lengthSq() + centre ** 2
  if (halfSquared < 0) return length
  const half = Math.sqrt(halfSquared)
  const stop = Math.min(length, centre + half)
  function inside(t) {
    const x = origin.x + ray.x * t + 125
    if (x < 0 || x >= 250) return false
    const i = Math.floor(x)
    const radius = MathUtils.lerp(nav.hull[i], nav.hull[i + 1], x - i)
    const y = origin.y + ray.y * t,
      z = origin.z + ray.z * t
    return y * y + z * z <= radius * radius
  }
  for (let t = Math.max(0, centre - half); t <= stop; t += 1) {
    if (!inside(t)) continue
    for (let d = 0.5; d > 0.01; d *= 0.5) if (t >= d && inside(t - d)) t -= d
    return t
  }
  return length
}

export function forward(f, out) {
  out.set(-1, 0, 0)
  return f.aerobatic
    ? out.applyQuaternion(f.attitude)
    : out.applyEuler(rotation.set(-f.bank, -f.yaw, -f.pitch))
}

// Both the Lark and the bridge rifle fight the same kind of raid. The
// attack path, weapon, and damage per burst belong to the encounter.
export class Engagement {
  constructor(nav, seed, side, planes, { hull = 100, bridgeDamage = 1, gas } = {}) {
    this.nav = nav
    this.seed = seed >>> 0
    this.side = side
    this.planes = planes
    this.incomingDamage = 0.166
    this.remaining = planes.length
    this.maxHealth = this.health = hull
    this.gas = gas
    this.bridgeDamage = bridgeDamage
    this.bridgeHits = 0
    this.bridgeSide = 0
    this.lastBridgeHit = -Infinity
    this.state = 'attack'
    this.elapsed = this.accumulator = this.ending = this.next = this.hit = this.danger = 0
    this.round = this.warning = this.hits = this.friendlyHits = 0
    this.shot = { gun: new V(), end: new V(), ray: new V() }
    this.events = []
    this.tracers = []
  }
  event(type, at, id) {
    this.events.push({ type, at, id })
  }
  trace(from, to, friendly, hull = false) {
    this.tracers.push({ from: from.clone(), to: to.clone(), age: 0, friendly, hull })
  }
  get healthPercent() {
    return this.health ? Math.max(1, Math.round((100 * this.health) / this.maxHealth)) : 0
  }
  damage(friendly, bridgeSide = 0) {
    if (friendly) this.friendlyHits++
    else {
      this.hits++
      if (bridgeSide) {
        this.bridgeHits++
        this.bridgeSide = bridgeSide
        this.lastBridgeHit = this.elapsed
      }
    }
    // Keep exact shot counts across weapon changes. Only hostile impacts
    // on the car receive the discount. A stray Lark round always costs 0.85.
    const hits = this.hits - this.bridgeHits + this.bridgeHits * this.bridgeDamage
    this.health = Math.max(0, this.maxHealth - hits * this.incomingDamage - this.friendlyHits * 0.85)
    const fraction = this.health / this.maxHealth
    const warning = fraction <= 0.2 ? 2 : fraction <= 0.65 ? 1 : 0
    if (warning !== this.warning) {
      this.warning = warning
      this.event('warning')
    }
    if (!this.health) {
      this.state = 'burning'
      this.event('fire')
    }
  }
  strike(p) {
    this.hit = p.hit = 0.12
    this.event('hit', p.position.clone(), p.id)
    if (--p.hp) return
    this.hit = 0.38
    this.event('kill', p.position.clone(), p.id)
    if (--this.remaining === 0) this.state = 'won'
  }
  // Return the targeted bridge side, or zero for an envelope shot.
  aimAtShip(p) {
    p.aim.set(p.position.x * 0.48 - 45, -8 + 5 * Math.sin(this.elapsed * 11), 0)
    return 0
  }
  incoming(p, attack, f) {
    const ship = attack === 'raid'
    const aim = p.aim
    const bridgeSide = ship && this.aimAtShip(p)
    if (!ship)
      aim
        .copy(f.position)
        .addScaledVector(f.track, -4)
        .addScalar(3 * Math.cos(this.elapsed * 5))
    offset.subVectors(aim, p.position)
    const length = offset.length()
    const range = clearRange(this.nav, p.position, offset.normalize(), length)
    if (!ship && range < length) return
    aim.copy(p.position).addScaledVector(offset, range)
    this.trace(p.position, aim, false, ship)
    this.event(attack, aim.clone(), p.id)
    if (!ship) {
      this.danger = 0.4
      return
    }
    // A round stopped short by the envelope is still an envelope hit.
    this.damage(false, range === length ? bridgeSide : 0)
  }
  advanceEffects() {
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
  }
  target(f, aim, assist = true) {
    let best,
      score = Infinity
    for (const p of this.planes) {
      if (!p.hp) continue
      offset.subVectors(p.position, f.position)
      const distance = offset.length()
      const cosine = offset.normalize().dot(aim)
      if (assist && (distance > gunRange || cosine < Math.cos(0.035 + 3 / Math.max(distance, 10))))
        continue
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
    if (f.carrier) {
      // The attacker can cross the bow more quickly than the scout can
      // reverse its elevator. Finish a turn on the side where it began.
      if (this.crossing(f, error)) {
        if (!f.passSide) {
          // A steep climb or dive can carry the plane through the
          // midline before the elevator has time to level the nose.
          const arc = (Math.sign(f.pitch) * (1 - Math.cos(f.pitch))) / 0.81
          f.passSide = f.position.y + f.speed * (arc + f.track.y / 7) > 0 ? 1 : -1
        }
        const side = f.passSide
        pitch = side * Math.max(side * pitch, (40 - side * f.position.y) * 0.06)
      } else f.passSide = 0
    } else {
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
    }
    this.steer(f, dt, error, pitch)
  }
  crossing(f, error) {
    // Look ahead through the commanded turn as well as along the
    // current velocity. The second path covers roll-in and overshoot.
    const { position, speed, track, carrier } = f
    const dt = 0.25
    const limit = (1.04 / f.turnRadius) * dt
    const beam = f.passSide ? 76 : 64
    const length = f.passSide ? 176 : 160
    const near = (x, z) => Math.abs(x) < length && Math.abs(z) < beam
    let x = position.x,
      z = position.z,
      yaw = f.yaw
    for (let i = 0; i < 9; i++) {
      const time = i * dt
      if (
        near(x, z) ||
        near(
          position.x + (track.x * speed + carrier.drift.x) * time,
          position.z + (track.z * speed + carrier.drift.z) * time,
        )
      )
        return true
      const delta = MathUtils.clamp(error, -limit, limit)
      x += (carrier.drift.x - speed * Math.cos(yaw + delta / 2)) * dt
      z += (carrier.drift.z - speed * Math.sin(yaw + delta / 2)) * dt
      yaw += delta
      error -= delta
    }
    return false
  }
  steer(f, dt, error, pitch) {
    const turn = MathUtils.clamp(error * 3, -1, 1)
    const bank = wrap(turn * 0.96 - f.bank)
    f.bankRate = MathUtils.damp(f.bankRate, MathUtils.clamp(bank * 4, -1.55, 1.55), 10, dt)
    f.bank = wrap(f.bank + f.bankRate * dt)
    // Ease off near the nose so a crossing target can outrun pursuit.
    // The full turn rate is still available when turning back for a pass.
    const limit = 1.04 / f.turnRadius
    f.yaw = wrap(f.yaw + MathUtils.clamp(error * 4, -limit, limit) * dt)
    const climb = MathUtils.clamp((MathUtils.clamp(pitch, -1, 1) - f.pitch) * 8, -0.81, 0.81)
    f.pitch += climb * dt
    f.aerobatic = f.rolling = false
    f.pullTime = f.rollTime = f.rudderRate = f.pitchRate = f.trimRate = 0
    f.deflect(dt, f.bankRate * 0.6, climb, turn * 0.5)
  }
  // Preview and fire use the same muzzle and ray. A target hidden by the
  // hull, even just from the firing wing, cannot intercept the round.
  gunSight(f) {
    this.guns ??= this.nav.scout.muzzles.map((p) => new V(...p))
    const { gun, end, ray } = this.shot
    const aim = forward(f, direction)
    gun.copy(this.guns[this.round % 2])
    if (f.aerobatic) gun.applyQuaternion(f.attitude)
    else gun.applyEuler(rotation.set(-f.bank, -f.yaw, -f.pitch))
    gun.add(f.position)
    const p = this.target(f, aim)
    const distance = p ? gun.distanceTo(p.position) : gunRange
    ray.copy(aim)
    let range = clearRange(this.nav, gun, ray, distance)
    // Aim assist must never pull a shot away from an intervening hull.
    if (p && range === distance) {
      ray.subVectors(p.position, gun).normalize()
      range = clearRange(this.nav, gun, ray, distance)
    }
    end.copy(gun).addScaledVector(ray, range)
    this.shot.hull = range < distance
    this.shot.target = this.shot.hull ? null : p
    return this.shot
  }
  fire(f) {
    const { gun, end, hull, target: p } = this.gunSight(f)
    this.round++
    this.event('gun', gun.clone())
    this.trace(gun, end, true, hull)
    if (hull) {
      this.event('friendly', end.clone())
      this.damage(true)
    }
    if (!p) return
    this.strike(p)
  }
  burst(f, fire) {
    if (!fire || f?.phase !== 'flying' || this.elapsed < this.next || this.state !== 'attack')
      return
    this.next = this.elapsed + 0.081
    this.fire(f)
  }
}

export class Raid extends Engagement {
  constructor(nav, seed) {
    let state = seed >>> 0
    const random = () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0
      return state / 4294967296
    }
    const count = 3 + Math.floor(random() * 3)
    const side = random() < 0.5 ? 1 : -1
    const planes = Array.from({ length: count }, (_, i) =>
      raider(i, side * (i % 2 ? -1 : 1), random),
    )
    super(nav, seed, side, planes)
    for (const p of this.planes) fly(p, 0, {})
  }
  sight(f) {
    return this.gunSight(f)
  }
  step(f, fire) {
    this.advanceEffects()
    if (this.state !== 'attack') {
      if (this.state === 'burning') for (const p of this.planes) if (p.hp) fly(p, this.elapsed, f)
      this.ending += tick
      return
    }
    if (f.phase === 'crash') {
      this.state = 'crash'
      return
    }
    this.burst(f, fire)
    if (this.state !== 'attack') return
    for (const p of this.planes) {
      if (!p.hp) continue
      const attack = fly(p, this.elapsed, f)
      if (!attack || this.elapsed < p.next) continue
      p.next = this.elapsed + 0.145 + 0.024 * Math.sin(this.elapsed * 16)
      this.incoming(p, attack, f)
      if (!this.health) return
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
