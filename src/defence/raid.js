import { MathUtils, Vector3 } from 'three'
import { clearRange, Engagement } from '../raid.js'
import { sample } from '../seed.js'
import { tick } from '../passage/route.js'
import { motion } from '../passage/airship.js'
import { specification } from '../passage/fitting.js'
import { beltPoint } from './belt.js'
import { aperture, eye } from './window.js'

export const cycle = 0.94
export const firstPass = 16
// Keep a single continuous pass. At longer ranges a solo aircraft can
// briefly come back into range just as it slips behind the raised pane.
export const rifleRange = (aimed) => (aimed ? 150 : 105)
const offset = new Vector3()
const direction = new Vector3()

function shrike(seed, id, pair, side) {
  const maxHp = pair || sample(seed, id, 1) < 0.55 ? 4 : 5
  return {
    id,
    maxHp,
    hp: maxHp,
    side,
    crossover: !pair,
    delay: firstPass + id * 10,
    period: pair ? 20 : 16,
    speed: 35.5 + 4.5 * sample(seed, id, 2),
    gap: 55 + 4 * sample(seed, id, 3),
    deck: -15.7 + 1.6 * sample(seed, id, 4),
    dip: 14 + 4 * sample(seed, id, 5),
    position: new Vector3(),
    velocity: new Vector3(),
    heading: new Vector3(),
    aim: new Vector3(),
    next: 0,
    bank: 0,
    hit: 0,
    fall: 0,
  }
}

// Fast overtaking runs centred on the open windows. A solo pilot
// crosses above the envelope between runs. A pair flies
// outboard circuits ten seconds apart, each owning a different flank.
// Use the tangent in the air mass for bank and attitude, the ship-relative
// velocity for Doppler, impacts and the falling wreck.
function fly(p, time, speed, centre) {
  const w = (2 * Math.PI) / p.period
  // Extend the inbound tangent back to the start of the raid. Never spawn
  // on the previous lap, in view at the wrong window.
  const approach = Math.min(0, time - p.delay + 3.2)
  const a = (time - p.delay - approach) * w
  const s = Math.sin(a),
    c = Math.cos(a)
  const u = (1 - c) * 0.5
  const du = s * w * 0.5
  const sweep = 1 + 1.52 * u * u
  const side = p.crossover ? Math.cos(a / 2) : 1
  const cross = p.crossover ? -0.5 * w * Math.sin(a / 2) : 0
  const turn = p.crossover ? 208 : 147
  const gap = p.gap + turn * u * u
  // Dip below the old meeting rail on alternate passes. Ease the offset
  // out at the top of the turn, where the solo pilot crosses the hull.
  const low = (1 - Math.cos(a / 2)) * 0.5
  const drop = p.dip * low * (1 - u) ** 2
  const descent = p.dip * ((w / 4) * Math.sin(a / 2) * (1 - u) ** 2 - 2 * low * (1 - u) * du)
  p.position.set(
    centre - (p.speed / w) * s * sweep,
    p.deck + 66 * u * u + 3.2 * s - drop,
    p.side * side * gap,
  )
  p.velocity.set(
    -p.speed * (c * sweep + 1.52 * s * s * u),
    132 * u * du + 3.2 * w * c - descent,
    p.side * (side * 2 * turn * u * du + cross * gap),
  )
  p.position.addScaledVector(p.velocity, approach)
  direction.copy(p.velocity)
  direction.x -= speed
  direction.normalize()
  const yaw = (p.heading.x * direction.z - p.heading.z * direction.x) / tick
  p.bank = MathUtils.damp(p.bank, MathUtils.clamp(yaw * 2.1, -1.08, 1.08), 5, tick)
  p.heading.copy(direction)
  p.hit = Math.max(0, p.hit - tick)
}

export class BridgeRaid extends Engagement {
  constructor(nav, { seed, count, side }, speed, upgrades) {
    if (![1, 2].includes(count) || Math.abs(side) !== 1) throw Error('Invalid patrol')
    const planes = [shrike(seed, 0, count === 2, side)]
    if (count === 2) planes.push(shrike(seed, 1, true, -side))
    super(nav, seed, side, planes, specification(upgrades))
    this.incomingDamage = 1.25
    this.rifle = true
    this.airspeed = speed
    this.centre = eye(nav, side).x
    this.firedAt = -Infinity
    for (const p of planes) fly(p, 0, speed, this.centre)
  }

  // The middle burst sweeps the near face of the control car. The two
  // flanking bursts still rake the envelope. Neither the fitted gear nor
  // the captain's choice of weapon changes the patrol's aim or cadence.
  aimAtShip(p) {
    const along = (p.position.x - this.centre) / 18
    if (Math.abs(along) > 1) return super.aimAtShip(p)
    const side = Math.sign(p.position.z)
    const angle = side * (Math.PI / 2 - 0.65 * along)
    p.aim.fromArray(beltPoint(angle, 0.5 + 0.19 * Math.sin(this.elapsed * 11)))
    return side
  }

  // A generous projected silhouette, with no tracking or bending rounds
  // around a jamb. Check both the actual sight line and the target centre.
  sight(side, origin, ray, aimed = false) {
    if (!this.rifle) return side?.raid === this ? this.gunSight(side) : undefined
    if (this.state !== 'attack') return
    const range = rifleRange(aimed)
    const d = aperture(side, origin, ray)
    if (!d || clearRange(this.nav, origin, ray, range) < range) return
    const shot = this.shot
    shot.gun.copy(origin).addScaledVector(ray, d)
    shot.end.copy(origin).addScaledVector(ray, range)
    shot.target = null
    for (const p of this.planes) {
      if (!p.hp || p.position.z * side < 0) continue
      offset.subVectors(p.position, origin)
      const length = offset.length()
      if (length > range || offset.dot(ray) <= 0) continue
      direction.copy(offset).normalize()
      if (!aperture(side, origin, direction) || clearRange(this.nav, origin, direction, length) < length)
        continue
      offset.addScaledVector(ray, -offset.dot(ray))
      if ((offset.x ** 2 + offset.z ** 2) / 5.3 ** 2 + offset.y ** 2 / 2.35 ** 2 > 1) continue
      shot.target = p
      shot.end.copy(p.position)
      break
    }
    return shot
  }

  shoot(side, origin, ray, aimed = false) {
    if (!this.rifle || this.elapsed < this.next) return false
    const shot = this.sight(side, origin, ray, aimed)
    if (!shot) return false
    this.round++
    this.firedAt = this.elapsed
    this.next = this.elapsed + cycle
    this.discharge = shot.gun.clone().addScaledVector(ray, 0.18)
    this.event('rifle', this.discharge)
    this.trace(shot.gun, shot.end, true)
    if (shot.target) this.strike(shot.target)
    return true
  }

  step(speed, flight, fire) {
    this.airspeed = speed
    this.advanceEffects()
    if (this.state !== 'attack') this.ending += tick
    if (!this.rifle && flight?.raid === this) this.burst(flight, fire)
    const age = this.elapsed - this.firedAt
    if (age >= 0.18 && age < 0.18 + tick) this.event('unlock')
    if (age >= 0.64 && age < 0.64 + tick) this.event('close')
    for (const p of this.planes) {
      if (!p.hp) continue
      fly(p, this.elapsed, speed, this.centre)
      if (this.state !== 'attack' || this.elapsed < p.next) continue
      const t = this.elapsed - p.delay
      const burst = t - Math.round(t / p.period) * p.period
      if (t < -1.6 || burst < -1.6 || burst > 1.55 || (burst + 1.6) % 1.2 > 0.65) continue
      p.next = this.elapsed + 0.15
      this.incoming(p, 'raid')
    }
  }
}

// Use the passage's existing skip / pause / wreck / recover path. No
// navigation, fuel consumption or billing while the fire shot plays.
export function shipFire(raid, run) {
  return {
    kind: 'pirates',
    duration: 6,
    time: 0,
    hit: { part: 'Pirate attack', altitude: run.ship.altitude },
    ground: motion(run.ship, run.wind),
    advance(ship, dt) {
      this.time = Math.min(this.duration, this.time + dt)
      while (raid.ending + tick / 2 < this.time) raid.step(ship.airspeed)
      this.done = this.time === this.duration
    },
  }
}
