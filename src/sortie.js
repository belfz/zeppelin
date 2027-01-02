import { Practice } from './practice.js'
import { route, wrap as bearingDegrees } from './passage/route.js'
import { Euler, MathUtils as M, Quaternion, Vector3 } from 'three'

// Ship frame, metres and seconds. Positive yaw is starboard. The sandbox
// carrier advances toward -X at 108 km/h. Freight supplies a moving deck.
export const carrierSpeed = 30
export const releaseTime = 7.7
// Keep cruise just above the capture window so the final approach still
// needs a speed correction. All simulation speeds are in metres per second.
export const cruiseSpeed = 167 / 3.6
export const topSpeed = 286 / 3.6
const brakeSpeed = 126 / 3.6
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const clamp = (v) => M.clamp(v, -1, 1)
const ease = M.smoothstep
const turnBank = M.degToRad(56)
const rollEntry = M.degToRad(62)
const rollSpeed = M.degToRad(135)
const maxBankRate = M.degToRad(90)
const pitchSpeed = M.degToRad(28)
const loopSpeed = M.degToRad(66)

export function besideScout(walk) {
  const { scout } = walk.nav
  const dx = scout.station + 0.5 - walk.x,
    dy = -walk.y
  const distance = Math.hypot(dx, dy)
  if (walk.level || distance > 6.85 || walk.pitch < -0.24) return
  if (distance > 1.65 && dx * Math.sin(walk.yaw) + dy * Math.cos(walk.yaw) < distance * 0.48) return
  return true
}

export function boardPrompt(walk) {
  if (walk.nav.scout.fitted === false || !besideScout(walk)) return
  return walk.nav.access.moored ? 'Scout grounded · Docked' : 'Fly the Lark'
}

export class Sortie {
  constructor(nav) {
    this.nav = nav
    this.altitude = 1500
    const { station, parked, drop } = nav.scout
    this.home = new Vector3(station - 125, parked - drop, 0)
    this.position = new Vector3()
    this.track = new Vector3()
    this.axis = new Vector3()
    this.attitude = new Quaternion()
    this.delta = new Quaternion()
    this.angles = new Euler(0, 0, 0, 'YZX')
    this.stow()
  }
  resetControls() {
    this.aileron = this.elevator = this.rudder = this.look = 0
    this.bankRate = this.pitchRate = this.rudderRate = 0
    this.pullTime = this.rollTime = this.twist = 0
    this.coordination = 1
    this.track.set(-1, 0, 0)
    this.trimRate = 0
    this.rolling = false
    this.aerobatic = false
    this.power = 0
  }
  stow() {
    this.course = null
    this.turnRadius = 1
    this.tracking = false
    this.passSide = 0
    this.clearTo = 0
    this.phase = 'parked'
    this.resetControls()
    this.position.copy(this.home)
    this.position.y = this.nav.scout.parked
    this.speed =
      this.yaw =
      this.bank =
      this.pitch =
      this.rpm =
      this.open =
      this.lift =
      this.time =
        0
    this.guide = ''
    this.notice = ''
    this.paused = false
  }
  launch() {
    if (this.phase !== 'parked' || this.nav.access.moored || this.nav.scout.fitted === false)
      return false
    this.phase = 'launch'
    this.elapsed = this.airtime = this.flash = 0
    this.armed = false
    return true
  }
  get active() {
    return this.phase !== 'parked'
  }
  get campaign() {
    return this.carrier?.run
  }
  // The deck banks and pitches independently. Read the horizon and
  // compass from the scout's orientation in the level chart frame.
  get indicators() {
    this.angles.set(-this.bank, -this.yaw, -this.pitch)
    this.delta.setFromEuler(this.angles).premultiply(this.carrier.toChart)
    this.angles.setFromQuaternion(this.delta)
    return {
      pitch: -this.angles.z,
      bank: -this.angles.x,
      heading: bearingDegrees(route.course - M.radToDeg(this.angles.y)),
    }
  }
  get carrierSpeed() {
    return this.campaign?.ship.airspeed ?? carrierSpeed
  }
  get brakeSpeed() {
    if (!this.carrier) return brakeSpeed
    // Keep enough airspeed to follow a climbing or descending hook
    // without pitching outside the catch window on a slow carrier.
    const climb = Math.abs(this.carrier.hookDrift.y) / Math.sin(0.19)
    return Math.min(this.carrierSpeed + 15, Math.max(20, this.carrierSpeed + 5, climb))
  }
  get closure() {
    return this.carrier
      ? -this.track.x * this.speed - this.carrier.hookDrift.x
      : this.speed - carrierSpeed
  }
  get altitudeMSL() {
    return this.carrier
      ? this.carrier.height(this.position, false)
      : this.altitude + this.position.y
  }
  get clearance() {
    return this.carrier ? this.carrier.height(this.position, true) : this.altitudeMSL
  }
  get distance() {
    return this.position.distanceTo(this.home)
  }
  get astern() {
    return this.position.x - this.home.x
  }
  get onApproach() {
    const d = this.astern
    return (
      d > 0 &&
      Math.abs(this.position.z) < 7 + d * 0.24 &&
      Math.abs(this.position.y - this.home.y) < 16 + d * 0.18 &&
      Math.abs(wrap(this.yaw)) < 0.46
    )
  }
  get linedUp() {
    return this.astern < 200 && this.onApproach
  }
  get matched() {
    const closing = this.closure
    if (closing < 1 || closing > 16) return false
    if (!this.carrier) return true
    const { y, z } = this.carrier.hookDrift
    return Math.hypot(closing, this.track.y * this.speed + y, this.track.z * this.speed + z) <= 16
  }
  get caption() {
    if (this.phase === 'launch')
      return this.time < 1.6
        ? 'Opening belly hatch'
        : this.time < 5.6
          ? 'Lowering the trapeze'
          : this.time < releaseTime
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
    if (this.armed && this.guide !== 'out' && this.onApproach) {
      if (this.carrier && this.closure < 1) {
        if (!this.guide && !this.tracking)
          return this.speed < this.brakeSpeed ? 'Boost · Close on Aurelia' : 'Line up with the keel'
      } else if (this.astern < 200 && this.matched) {
        return this.brakeSpeed > cruiseSpeed
          ? 'Speed matched · Hold brake'
          : 'Speed matched · Hold steady'
      } else if (this.astern < 78)
        return 'Brake · Aim for ' + Math.round(this.brakeSpeed * 3.6) + ' km/h'
    }
    if (this.guide === 'home') return 'Return assist · Intercepting Aurelia'
    if (this.guide)
      return 'Return assist · ' + (this.guide === 'out' ? 'Turning astern' : 'Lining up')
    if (this.clearance < 140) return 'Low altitude · Pull up'
    if (this.altitudeMSL > this.altitude + 2240) return 'Ceiling · Dive'
    if (this.distance > 1300) return 'Long range · Return assist available'
    return ''
  }
  command(key) {
    if (this.campaign && (key === 'retry' || key === 'course')) return
    if (key === 'retry' && this.phase === 'crash') {
      this.position.copy(this.home).add(new Vector3(175, -10, 0))
      this.phase = 'flying'
      this.time = this.yaw = this.bank = this.pitch = this.flash = 0
      this.rpm = 1
      this.resetControls()
      this.power = 0.72
      this.speed = cruiseSpeed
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
      // Coming off a firing pass close to the bar can look aligned long
      // before there is time to shed the extra speed over a slow carrier.
      const approach = this.linedUp && (!this.carrier || this.matched || this.astern > 45)
      if (this.guide) this.guide = ''
      else if (this.carrier && this.distance > 1250) this.guide = 'home'
      else if (
        approach ||
        (this.astern > 255 + Math.abs(this.position.z) * 0.5 &&
          Math.abs(this.position.y - this.home.y) < 90)
      )
        this.guide = 'in'
      else this.guide = 'out'
      this.turnSide = Math.sign(this.position.z || -Math.sin(this.yaw)) || 1
      this.flash = 0
    }
  }
  // The gun, hook and mesh use deck angles. Transform the complete
  // orientation through vertical and inverted flight as well.
  reframe(rotation) {
    if (!this.aerobatic)
      this.attitude.setFromEuler(this.angles.set(-this.bank, -this.yaw, -this.pitch))
    this.attitude.premultiply(rotation).normalize()
    this.angles.setFromQuaternion(this.attitude)
    this.bank = -this.angles.x
    this.yaw = -this.angles.y
    this.pitch = -this.angles.z
  }
  // Stick travel controls angular rates. Bank and pitch can outlast the
  // input, so switching from a turn to a roll never resets either rate.
  pilot(dt, turn, climb, rudder) {
    // Centre the response curve on cruise, preserving the handling of the Lark.
    const speed = ease(this.speed, cruiseSpeed - 27, cruiseSpeed + 13)
    const authorityAtSpeed = ease(this.speed, brakeSpeed, cruiseSpeed)
    const reversing = climb * this.pitchRate < 0
    if (reversing) this.pullTime = this.rollTime = 0
    this.pullTime = Math.abs(climb) > 0.6 ? this.pullTime + dt : 0
    this.rollTime = this.pullTime && Math.abs(turn) > 0.5 ? this.rollTime + dt : 0
    const pull = Math.max(ease(this.pullTime, 0.54, 1.08), ease(this.rollTime, 0.19, 0.48))
    const rate = climb * M.lerp(pitchSpeed, loopSpeed, pull) * (0.84 + 0.2 * speed)
    const response = reversing ? 17 : climb ? 8 : 6.6 + speed
    this.pitchRate = M.damp(this.pitchRate, rate, response, dt)
    this.rudderRate = M.damp(
      this.rudderRate,
      rudder * M.degToRad(15 + 18 * authorityAtSpeed),
      7,
      dt,
    )

    const bank = this.bank
    const horizontal = ease(Math.cos(this.pitch), 0.1, 0.58)
    const upright = Math.cos(bank)
    const full = ease(Math.abs(turn), 0.8, 0.98)
    const entry = full * ease(Math.sign(turn) * bank, M.degToRad(30), rollEntry)
    // Keep rolling through the upright pass until the player eases off.
    // The automatic turn fades with roll input, then builds up as the
    // wings settle. While a loop is under way the pilot owns the elevator.
    if (Math.abs(turn) < 0.4) this.rolling = false
    else if ((turn * Math.sign(bank) > 0.8 && Math.abs(bank) >= rollEntry) || this.rollTime > 0.32)
      this.rolling = true
    const roll = this.rolling ? 1 : entry
    const loop = Math.max(pull, ease(Math.abs(this.pitch), 1.15, 1.45))
    // A recovering wing carries the turn, but has less authority than a
    // held bank. Feather the yaw component near knife-edge and inverted.
    const pressure = 0.58 + 0.42 * ease(Math.abs(turn), 0, 0.35)
    const coupling = pressure * (0.18 + 0.82 * ease(upright, -0.05, 0.68))
    this.coordination = M.damp(this.coordination, (1 - roll) * (1 - loop) * coupling, 6, dt)
    const bankTarget = M.clamp((turn * turnBank - bank) * 3.8, -maxBankRate, maxBankRate)
    // A quick tap gives a small correction. With the stick centred, air
    // resistance bleeds off roll momentum before the wings ease upright.
    const leveling = horizontal * (1 - ease(Math.abs(climb), 0.05, 0.55))
    const stability = 0.32 + 0.68 * ease(upright, -1, -0.5)
    const righting = -M.clamp(1.75 * bank, -1.35, 1.35) * leveling * stability
    const target = turn ? M.lerp(bankTarget, turn * rollSpeed, roll) : righting
    this.bankRate = M.damp(this.bankRate, target, turn ? 9 - 3 * roll : 6.8, dt)

    // Less vertical lift in a steep turn, especially when slow or inverted.
    // Pitch trim is weak enough to carry a climb or dive through release.
    const liftLoss = (1 - upright) * (0.11 + 0.055 * (1 - speed)) * horizontal
    const trim = -0.17 * Math.sin(this.pitch) - liftLoss
    const settling = (1 - ease(Math.abs(climb), 0, 0.8)) * (1 - 0.88 * roll)
    this.trimRate = M.damp(this.trimRate, trim * settling, 3.4, dt)
    const authority = 0.62 + 0.46 * ease(Math.abs(bank), 0, turnBank)
    const steering = authority * (0.68 + 0.32 * authorityAtSpeed)
    const bankTurn =
      Math.sin(bank) *
      (0.75 + (0.31 * cruiseSpeed) / this.speed) *
      steering *
      this.coordination *
      horizontal
    // R = v / angular speed. At matched speed and bank, scale the
    // coordinated turn and rudder together. Leave roll and pitch alone.
    const yaw = ((bankTurn + this.rudderRate) / this.turnRadius) * dt

    // Integrate in body space. The elevator naturally turns the nose into
    // a bank and reverses its vertical effect when the plane is inverted.
    if (!this.aerobatic) {
      this.attitude.setFromEuler(this.angles.set(-bank, -this.yaw, -this.pitch))
      this.twist = bank
    }
    const rotation = this.bankRate * dt
    this.attitude.multiply(
      this.delta.setFromEuler(this.angles.set(-rotation, 0, -this.pitchRate * dt)),
    )
    this.attitude.premultiply(this.delta.setFromEuler(this.angles.set(0, -yaw, 0)))
    // Gravity and trim act in the vertical plane, independent of bank.
    this.axis.set(Math.sin(this.yaw), 0, -Math.cos(this.yaw))
    this.attitude
      .premultiply(this.delta.setFromAxisAngle(this.axis, this.trimRate * dt))
      .normalize()
    this.angles.setFromQuaternion(this.attitude)
    this.bank = -this.angles.x
    this.yaw = -this.angles.y
    this.pitch = -this.angles.z
    this.aerobatic =
      this.rolling || pull > 0 || Math.abs(this.pitch) > 1.15 || Math.abs(this.bank) > 1.05
    // Cancel spin in the chase view. Keep the horizon continuous through
    // vertical, where a yaw/bank decomposition alone would flip the view.
    this.twist = wrap(this.twist + rotation)
    const horizon = horizontal * (1 - loop)
    this.twist = wrap(this.twist + wrap(this.bank - this.twist) * (1 - Math.exp(-3 * horizon * dt)))
    const aileron = turn * 0.53 + (this.bankRate / maxBankRate) * 0.47
    this.deflect(dt, aileron, climb, rudder + turn * 0.32 * this.coordination)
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
    if (!this.active || this.paused || this.phase === 'crash' || !(dt > 0)) return
    this.carrier?.follow(this, dt)
    // Resolve the small hook volume even at low frame rates and full boost.
    const count = Math.ceil(dt * 120)
    for (let i = 0; i < count && this.active && this.phase !== 'crash'; i++)
      this.step(dt / count, input)
  }
  // Animate control travel independently of attitude. Let the pilot look
  // into a turn a little more slowly than the surfaces respond.
  deflect(dt, roll, pitch, yaw) {
    this.aileron = M.damp(this.aileron, clamp(roll), 14, dt)
    this.elevator = M.damp(this.elevator, clamp(pitch), 14, dt)
    this.rudder = M.damp(this.rudder, clamp(yaw), 12, dt)
    this.look = M.damp(this.look, clamp(roll * 0.8 + yaw), 5, dt)
  }
  step(dt, input) {
    this.elapsed += dt
    const t = (this.time += dt)
    const p = this.position
    if (this.carrier && this.phase !== 'flying' && this.clearance < 2)
      return this.crash('Ground strike')
    if (this.phase === 'launch') {
      // Ease away from the bar, then pull out of the shallow launch dive.
      const release = (t - releaseTime) / 1.85
      this.deflect(dt, 0, release > 0 ? -0.44 * Math.cos(Math.PI * release) : 0, 0)
      this.open = ease(t, 0, 1.6)
      this.lift = ease(t, 1.6, 5.6)
      this.power = this.rpm = ease(t, 5.6, 7.65)
      p.y = this.nav.scout.parked - this.nav.scout.drop * this.lift
      if (t >= releaseTime) {
        const u = Math.min(t - releaseTime, 1.85)
        // Keep at least 11 m of forward separation at handover, even
        // when Aurelia is already faster than the Lark's free cruise.
        const acceleration = Math.max(12, cruiseSpeed - this.carrierSpeed) / 1.85
        this.speed = this.carrierSpeed + acceleration * u
        p.x = this.home.x - 0.5 * acceleration * u * u
        p.y -= 9 * ease(u, 0, 1.85)
        this.pitch = -0.2 * Math.sin((Math.PI * u) / 1.85)
        if (u >= 1.85) {
          this.phase = 'flying'
          this.pitch = 0
          this.time = 0
        }
      }
      return
    }
    if (this.phase === 'recover') {
      this.deflect(dt, 0, 0, 0)
      this.open = 1 - ease(t, 6.85, 8.35)
      this.lift = 1 - ease(t, 2.6, 6.8)
      this.power = this.rpm = this.caught.rpm * (1 - ease(t, 1.25, 2.55))
      const weight = 1 - ease(t, 0, 0.92)
      for (const field of ['yaw', 'bank', 'pitch']) this[field] = this.caught[field] * weight
      p.lerpVectors(this.home, this.caught.position, weight)
      p.y += this.nav.scout.drop * (1 - this.lift)
      if (t >= 8.5) this.stow()
      return
    }
    this.airtime += dt
    this.flash -= dt
    const { climb = 0, turn = 0, rudder = 0, brake = false, boost = false } = input
    if (Math.abs(turn) + Math.abs(climb) + Math.abs(rudder) > 0.08) this.guide = ''
    const d = this.astern
    const height = p.y - this.home.y
    if (this.distance > 40) this.armed = true
    // A real circuit, not a teleport. Fly aft and turn back in with enough
    // room to settle on the centreline. The pilot still has to brake.
    if (this.guide === 'home' && Math.hypot(d, p.z) < 1050) {
      this.guide = 'out'
      this.turnSide = Math.sign(p.z || -Math.sin(this.yaw)) || 1
    }
    if (this.guide === 'out' && d > 198 + Math.abs(p.z) * 0.45 && Math.abs(height) < 45)
      this.guide = 'in'
    if (this.guide === 'in' && d < 0) this.guide = ''
    this.carrier?.planTurn(this, input)
    const inbound = !this.carrier || this.guide !== 'out'
    const final =
      inbound && this.linedUp && d < 20 && brake && this.armed && !turn && !climb && !rudder
    const assisted = this.guide || final
    const free = !assisted && !turn && !climb && !rudder
    if (this.tracking && this.carrier && this.raid.state === 'won')
      this.clearTo = this.carrier.clearPass(this)
    if (!free || this.raid?.ending >= 2.4) this.clearTo = 0
    this.tracking = free && input.pursue && this.raid?.state === 'attack'
    if (!this.tracking) this.passSide = 0
    // Gravity, natural trim and free turns use the true horizon, even
    // when Aurelia is banking or pitching beneath the Lark.
    const manual = this.carrier && !assisted && !this.tracking && !this.clearTo
    if (manual) this.reframe(this.carrier.toChart)
    if (assisted) this.assist(dt, final, d, height)
    else if (this.tracking) this.raid.pursue(this, dt)
    else if (this.clearTo)
      this.raid.steer(this, dt, 0, M.clamp((this.clearTo - p.y) * 0.04, -0.55, 0.55))
    else this.pilot(dt, turn, climb, rudder)
    // Exchange airspeed for altitude. The brake governor keeps the hook
    // approach repeatable, and tight turns shed a little more energy.
    const drag = 3.5 * Math.sin(this.bank) ** 2 + 1.5 * Math.abs(this.pitchRate)
    const load = assisted ? 0 : 11 * Math.sin(this.pitch) + drag
    // On return, use enough throttle to keep the usual closing speed
    // over a faster deck. Cancelling assist restores normal free cruise.
    const reserve = this.guide ? Math.max(0, this.carrierSpeed - carrierSpeed) : 0
    const cruise = Math.min(topSpeed, cruiseSpeed + reserve)
    // A brake press in free flight mustn't double as a boost. Once
    // closing on the hook, let the governor follow changes of order.
    let target
    if (brake) {
      const matching = this.guide || (this.armed && this.linedUp && this.closure >= 1)
      target = matching ? this.brakeSpeed : Math.min(brakeSpeed, this.brakeSpeed)
    } else target = M.clamp((boost ? topSpeed : cruise) - load, brakeSpeed, topSpeed)
    this.speed = M.damp(this.speed, target, brake ? 1.68 : 0.87, dt)
    const throttle = M.lerp(0.64, 1, (cruise - cruiseSpeed) / (topSpeed - cruiseSpeed))
    const demand = brake ? 0.16 : boost ? 1 : Math.min(1, throttle + 0.17 * Math.sin(this.pitch))
    this.power = M.damp(this.power, demand, 5, dt)
    this.rpm = M.damp(this.rpm, 0.33 + 0.49 * this.power + 0.002 * this.speed, 2.4, dt)
    if (manual) this.reframe(this.carrier.toDeck)
    this.advance(dt, d, assisted)
  }
  assist(dt, final, d, height) {
    this.rolling = this.aerobatic = false
    this.pullTime = this.rollTime = this.pitchRate = this.trimRate = 0
    this.coordination = 1
    this.rudderRate = M.damp(this.rudderRate, 0, 9, dt)
    if (this.guide === 'home') {
      this.carrier.intercept(this)
      this.steer(dt, this.carrier.course, this.carrier.pitch)
      return
    }
    const out = this.guide === 'out' && !final
    // At higher matching speeds the scout crosses the centreline before
    // its wings can level. Look farther along the keel to ease that turn.
    const lead = final && this.carrier ? 14 + 2 * Math.max(0, this.speed - brakeSpeed) : 14
    const course = out
      ? -this.turnSide * Math.PI * 0.96
      : Math.atan2(this.position.z, Math.max(lead, d * 0.53))
    // Level off a few seconds before the hook. There is less time to
    // settle over a slow ship, particularly while she is climbing.
    const level = this.carrier ? 3 * (this.brakeSpeed - this.carrierSpeed) : 7
    const glide = out ? -30 : -Math.min(16, Math.max(0, d - level) * 0.09)
    // Stay above the envelope until clear if return was engaged overhead.
    const target = out && this.position.y > 0 && d < 145 ? 54 - this.home.y : glide
    const trim = this.carrier
      ? Math.asin(M.clamp(-this.carrier.hookDrift.y / this.speed, -0.5, 0.5))
      : 0
    const correction = clamp((target - height) * 0.068 - (this.pitch - trim) * 0.66)
    this.steer(dt, course, trim + correction * 0.86)
  }
  steer(dt, course, pitch) {
    const turn = clamp(wrap(course - this.yaw) * 1.8 - this.bank * 0.5)
    const previous = this.pitch
    const desired = M.damp(this.pitch, pitch, 4.2, dt)
    this.pitch += M.clamp(desired - previous, -loopSpeed * dt, loopSpeed * dt)
    const rollRate = M.clamp((turn * turnBank - this.bank) * 3.8, -maxBankRate, maxBankRate)
    this.bankRate = M.damp(this.bankRate, rollRate, 13, dt)
    this.bank = wrap(this.bank + this.bankRate * dt)
    this.yaw = wrap(
      this.yaw + ((Math.sin(this.bank) * (0.75 + 19 / this.speed) + this.rudderRate) / this.turnRadius) * dt,
    )
    const aileron = turn * 0.53 + (this.bankRate / maxBankRate) * 0.47
    this.deflect(dt, aileron, (this.pitch - previous) / (dt * pitchSpeed), turn * 0.32)
  }
  advance(dt, d, assisted) {
    const p = this.position
    // The airframe leads the trajectory slightly. Apply carrier motion
    // after filtering so a turn never adds or removes airspeed.
    const horizontal = Math.cos(this.pitch)
    this.axis.set(
      -Math.cos(this.yaw) * horizontal,
      Math.sin(this.pitch),
      -Math.sin(this.yaw) * horizontal,
    )
    this.track.lerp(this.axis, 1 - Math.exp(-(assisted ? 14 : 7) * dt)).normalize()
    p.addScaledVector(this.track, this.speed * dt)
    if (this.carrier) p.addScaledVector(this.carrier.drift, dt)
    else p.x += carrierSpeed * dt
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
        Math.abs(this.pitchRate) < 0.25
      if (aligned && this.matched) {
        this.course = null
        this.aerobatic = false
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
        if (this.carrier && this.guide === 'in') {
          // A sudden change of pitch under reserve lift can tip the bar
          // past the capture angle. Keep flying clear of the keel.
          this.guide = 'out'
          this.turnSide = Math.sign(p.z || -Math.sin(this.yaw)) || 1
          this.notice = 'Missed hook · Going around'
        } else this.notice = 'Missed hook · Go around'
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
      ].some(
        ([sx, sz, sy]) => Math.abs(station - sx) < 6 && Math.hypot(Math.abs(z) - sz, y - sy) < 5,
      )
    )
      return this.crash('Airframe strike')
    if (Math.abs(x - this.home.x) < 1.9 && Math.abs(z) < 4 && y > this.home.y + 2.4 && y < -19)
      return this.crash('Hoist cable strike')
    if (this.carrier && this.clearance < 2) return this.crash('Ground strike')
    const altitude = this.altitudeMSL
    if (altitude < 0 || altitude > this.altitude + 2400)
      return this.crash(altitude < 0 ? 'Below flight floor' : 'Above flight ceiling')
    return false
  }
}
