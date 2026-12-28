import { Practice } from './practice.js'
import { MathUtils as M, Vector3 } from 'three'

// Ship frame, metres and seconds. Positive yaw is starboard. The airship
// advances toward -X at 108 km/h even when the scout banks away.
export const carrierSpeed = 30
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const clamp = (v) => M.clamp(v, -1, 1)
const ease = M.smoothstep
const maxBank = M.degToRad(56)
const maxBankRate = M.degToRad(90)
const maxPitch = M.degToRad(32)
const maxPitchRate = M.degToRad(32)

export function boardPrompt(walk) {
  const { scout, access } = walk.nav
  const dx = scout.station + 0.5 - walk.x,
    dy = -walk.y
  const distance = Math.hypot(dx, dy)
  if (walk.level || distance > 6.85 || walk.pitch < -0.24) return
  if (distance > 1.65 && dx * Math.sin(walk.yaw) + dy * Math.cos(walk.yaw) < distance * 0.48) return
  return access.moored ? 'Scout grounded · Moored' : 'Fly the Lark'
}

export class Sortie {
  constructor(nav) {
    this.nav = nav
    this.altitude = 1500
    const { station, parked, drop } = nav.scout
    this.home = new Vector3(station - 125, parked - drop, 0)
    this.position = new Vector3()
    this.stow()
  }
  stow() {
    this.course = null
    this.phase = 'parked'
    this.bankRate = this.pitchRate = 0
    this.spin = this.roll = 0
    this.position.copy(this.home)
    this.position.y = this.nav.scout.parked
    this.speed = this.yaw = this.bank = this.pitch = this.rpm = this.open = this.lift = this.time = 0
    this.guide = ''
    this.notice = ''
    this.paused = false
  }
  launch() {
    if (this.phase !== 'parked' || this.nav.access.moored) return false
    this.phase = 'launch'
    this.elapsed = this.airtime = this.roll = this.spin = this.flash = 0
    this.armed = false
    return true
  }
  get active() {
    return this.phase !== 'parked'
  }
  get distance() {
    return this.position.distanceTo(this.home)
  }
  get astern() {
    return this.position.x - this.home.x
  }
  get linedUp() {
    const d = this.astern
    return (
      d > 0 &&
      d < 200 &&
      Math.abs(this.position.z) < 7 + d * 0.24 &&
      Math.abs(this.position.y - this.home.y) < 16 + d * 0.18 &&
      Math.abs(wrap(this.yaw)) < 0.46
    )
  }
  get matched() {
    return this.speed >= carrierSpeed + 1 && this.speed <= carrierSpeed + 16
  }
  get caption() {
    if (this.phase === 'launch')
      return this.time < 1.6
        ? 'Opening belly hatch'
        : this.time < 5.6
          ? 'Lowering the trapeze'
          : this.time < 7.7
            ? 'Engine run-up'
            : 'Hook released'
    if (this.phase === 'recover')
      return this.time < 1.4
        ? 'Hook secured'
        : this.time < 2.6
          ? 'Engine cut'
          : this.time < 6.8
            ? 'Hoisting aboard'
            : 'Securing flight deck'
    if (this.phase === 'crash') return this.notice
    if (this.flash > 0) return this.notice
    if (this.course)
      return 'Gate ' + (this.course.index + 1) + ' / 5   ·   ' + this.course.time.toFixed(1) + ' s'
    if (this.linedUp && this.armed && (this.astern < 78 || this.matched))
      return this.matched ? 'Speed matched · Hold steady' : 'Brake · Aim for 126 km/h'
    if (this.guide) return 'Return assist · ' + (this.guide === 'out' ? 'Turning astern' : 'Lining up')
    if (this.position.y < -this.altitude + 140) return 'Low altitude · Pull up'
    if (this.position.y > 2240) return 'Ceiling · Dive'
    if (this.distance > 1300) return 'Long range · Return assist available'
    return ''
  }
  command(key) {
    if (key === 'retry' && this.phase === 'crash') {
      this.position.copy(this.home).add(new Vector3(175, -10, 0))
      this.phase = 'flying'
      this.time = this.roll = this.spin = this.yaw = this.bank = this.pitch = this.flash = 0
      this.rpm = 1
      this.bankRate = this.pitchRate = 0
      this.speed = 59
      this.guide = 'in'
      this.armed = true
      return
    }
    if (this.phase !== 'flying') return
    if (key === 'course') {
      this.guide = ''
      this.flash = 0
      this.course = this.course ? null : new Practice(this.position, this.yaw)
    }
    if (key === 'return') {
      this.course = null
      this.guide = this.guide
        ? ''
        : this.linedUp ||
            (this.astern > 255 + Math.abs(this.position.z) * 0.5 &&
              Math.abs(this.position.y - this.home.y) < 90)
          ? 'in'
          : 'out'
      this.turnSide = Math.sign(this.position.z || -Math.sin(this.yaw)) || 1
      this.flash = 0
    }
    if (key === 'roll' && !this.spin && !this.guide) {
      this.spin = 1
      this.direction = this.bank < 0 ? -1 : 1
    }
  }
  crash(message) {
    this.course = null
    this.phase = 'crash'
    this.notice = message
    this.time = 0
    this.rpm = 0
    this.guide = ''
    return true
  }
  update(dt, input = {}) {
    if (!this.active || this.paused || this.phase === 'crash') return
    // Resolve the small hook volume even at low frame rates and full boost.
    const count = Math.ceil(dt * 120)
    for (let i = 0; i < count && this.active && this.phase !== 'crash'; i++) this.step(dt / count, input)
  }
  step(dt, input) {
    this.elapsed += dt
    const t = (this.time += dt)
    const p = this.position
    if (this.phase === 'launch') {
      this.open = ease(t, 0, 1.6)
      this.lift = ease(t, 1.6, 5.6)
      this.rpm = ease(t, 5.6, 7.65)
      p.y = this.nav.scout.parked - this.nav.scout.drop * this.lift
      if (t >= 7.7) {
        const u = t - 7.7
        this.speed = carrierSpeed + 13 * u
        p.x = this.home.x - 6.5 * u * u
        p.y -= 9 * ease(u, 0, 1.85)
        this.pitch = -0.2 * Math.sin((Math.PI * u) / 1.85)
        if (u >= 1.85) {
          this.phase = 'flying'
          this.time = 0
        }
      }
      return
    }
    if (this.phase === 'recover') {
      this.open = 1 - ease(t, 6.85, 8.35)
      this.lift = 1 - ease(t, 2.6, 6.8)
      this.rpm = this.caught.rpm * (1 - ease(t, 1.25, 2.55))
      const weight = 1 - ease(t, 0, 0.92)
      for (const field of ['yaw', 'bank', 'pitch']) this[field] = this.caught[field] * weight
      p.lerpVectors(this.home, this.caught.position, weight)
      p.y += this.nav.scout.drop * (1 - this.lift)
      if (t >= 8.5) this.stow()
      return
    }
    this.airtime += dt
    this.flash -= dt
    const { climb = 0, brake = false, boost = false } = input
    let { turn = 0 } = input
    if (Math.abs(turn) + Math.abs(climb) > 0.08) this.guide = ''
    const d = this.astern
    const height = p.y - this.home.y
    if (this.distance > 40) this.armed = true
    // A real circuit, not a teleport. Fly aft and turn back in with enough
    // room to settle on the centreline. The pilot still has to brake.
    if (this.guide === 'out' && d > 198 + Math.abs(p.z) * 0.45 && Math.abs(height) < 45) this.guide = 'in'
    if (this.guide === 'in' && d < 0) this.guide = ''
    const final = this.linedUp && d < 20 && brake && this.armed && !turn && !climb
    const assisted = this.guide || final
    if (assisted) {
      const out = this.guide === 'out' && !final
      const course = out ? -this.turnSide * Math.PI * 0.96 : Math.atan2(p.z, Math.max(14, d * 0.53))
      turn = clamp(wrap(course - this.yaw) * 1.8 - this.bank * 0.5)
      const glide = out ? -30 : -Math.min(16, Math.max(0, d - 7) * 0.09)
      // Stay above the envelope until clear if return was engaged overhead.
      const target = out && p.y > 0 && d < 145 ? 54 - this.home.y : glide
      const correction = clamp((target - height) * 0.068 - this.pitch * 0.66)
      this.pitch = M.damp(this.pitch, correction * 0.86, 4.2, dt)
      this.pitchRate = 0
    } else {
      // Ease into a bounded rotation, including when reversing the stick.
      // Near the target, slow down early enough to level without bouncing.
      const error = climb * maxPitch - this.pitch
      const rate = M.clamp(error * 3, -maxPitchRate, maxPitchRate)
      this.pitchRate = M.damp(this.pitchRate, rate, 12, dt)
      this.pitch += this.pitchRate * dt
    }
    const cruise = brake ? 35 : boost ? 96 : 62
    this.speed = M.damp(this.speed, cruise, brake ? 1.68 : 0.87, dt)
    this.rpm = M.damp(this.rpm, 0.27 + this.speed * 0.008, 2.4, dt)
    // Give the wings inertia, including through neutral and direction changes.
    // Taps make small corrections. A held key still reaches a steep bank.
    const rollRate = M.clamp((turn * maxBank - this.bank) * 3.8, -maxBankRate, maxBankRate)
    this.bankRate = M.damp(this.bankRate, rollRate, 13, dt)
    this.bank += this.bankRate * dt
    // Ease steering around level and at approach speed. A steep bank still
    // has enough authority to fly a tight circuit around the carrier.
    const authority = 0.62 + 0.46 * ease(Math.abs(this.bank), 0, maxBank)
    const steering = assisted ? 1 : authority * (0.68 + 0.32 * ease(this.speed, 35, 62))
    this.yaw = wrap(this.yaw + Math.sin(this.bank) * (0.75 + 19 / this.speed) * steering * dt)
    if (this.spin) {
      this.spin = Math.max(0, this.spin - dt / 0.96)
      this.roll = this.spin ? this.direction * Math.PI * 2 * ease(1 - this.spin, 0, 1) : 0
    }
    const horizontal = Math.cos(this.pitch) * this.speed
    p.x += (carrierSpeed - Math.cos(this.yaw) * horizontal) * dt
    p.z -= Math.sin(this.yaw) * horizontal * dt
    p.y += Math.sin(this.pitch) * this.speed * dt
    if (this.strike()) return
    if (this.course) {
      const result = this.course.advance(p, carrierSpeed * dt, dt)
      if (result) {
        this.notice = result
        this.flash = 4
        this.course = null
      }
    }
    if (this.armed && d >= 0 && this.astern < 0) {
      const aligned =
        Math.abs(p.z) < 2.8 &&
        Math.abs(p.y - this.home.y) < 2.4 &&
        Math.abs(this.yaw) < 0.24 &&
        Math.abs(this.pitch) < 0.2 &&
        Math.abs(this.bank) < 0.34 &&
        !this.spin
      if (aligned && this.matched) {
        this.course = null
        this.phase = 'recover'
        this.caught = {
          position: p.clone(),
          pitch: this.pitch,
          yaw: this.yaw,
          bank: this.bank,
          rpm: this.rpm,
        }
        this.guide = ''
        this.time = 0
      } else if (this.distance < 28) {
        if (this.distance < 3.6 && !this.matched) return this.crash('Trapeze strike · Too fast')
        this.flash = 4
        this.notice = 'Missed hook · Go around'
      }
    }
  }
  strike() {
    const { x, y, z } = this.position
    const station = x + 125
    const i = Math.floor(station)
    const r = this.nav.hull
    if (i >= 0 && i < 250 && Math.hypot(y, z) < M.lerp(r[i], r[i + 1], station - i) + 2.4)
      return this.crash('Hull strike')
    if (
      (station > 208 &&
        station < 250 &&
        Math.min(Math.abs(y), Math.abs(z)) < 3 &&
        Math.max(Math.abs(y), Math.abs(z)) < 27) ||
      (Math.abs(station - 44) < 6 && Math.abs(z) < 4 && Math.abs(y + 19) < 4) ||
      [
        [109, 21.4, -13],
        [157, 15.95, -17],
      ].some(([sx, sz, sy]) => Math.abs(station - sx) < 6 && Math.hypot(Math.abs(z) - sz, y - sy) < 5)
    )
      return this.crash('Airframe strike')
    if (Math.abs(x - this.home.x) < 1.9 && Math.abs(z) < 4 && y > this.home.y + 2.4 && y < -19)
      return this.crash('Hoist cable strike')
    if (y < -this.altitude || y > 2400)
      return this.crash(y < -this.altitude ? 'Below flight floor' : 'Above flight ceiling')
    return false
  }
}
