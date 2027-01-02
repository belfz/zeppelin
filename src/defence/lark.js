import { Euler, Quaternion, Vector3 } from 'three'
import { Sortie, wrap } from '../sortie.js'
import { fly } from '../passage/airship.js'
import { chartEdge } from '../passage/airway.js'
import { split } from '../passage/breakage.js'
import { driveFor } from '../passage/drive.js'
import { project } from '../passage/drop/station.js'
import { bearing, deg, observerAt, route } from '../passage/route.js'
import { response } from '../passage/trim.js'

// Also read by the paused alarm sheet. The pilot needn't engage either
// hold, but the ship must keep enough way on for an airborne recovery.
export function larkReason(run) {
  if (!run?.upgrades?.lark) return 'Lark not fitted'
  if (run.job?.key === 'survey') return 'The Lark returns when you dock'
  if (run.sortie) return 'Lark away'
  if (run.raid && run.raid.state !== 'attack') return 'Wait for the all-clear'
  if (run.phase !== 'cruise' || run.port || run.impact) return 'Wait for cruise'
  if (run.airCrane || run.freight.some((c) => c.location === 'hook' || c.location === 'falling'))
    return 'Finish the lift first'
  if (split(run)) return 'Repair the crate first'
  if (!run.ship.gyro || run.gyropilot.action) return 'Restore the gyropilot first'
  if (run.heightAGL < 100) return 'Climb to 100 m clear of the ground'
  if (run.warning || run.assisting) return 'Clear the terrain warning first'
  const { ship } = run
  if (ship.airspeed < 8 || ship.order < 8) return 'Keep Aurelia at 29 km/h airspeed or more'
  // Play the standing orders forward on a copy, including turns. Allow
  // for full power and wind throughout the ten seconds, plus the 50 m
  // around the ship in which the Lark is lowered and released.
  const drive = driveFor(run)
  const wind = run.wind
  if (chartEdge(ship) <= 50 + 10 * (drive.ahead + Math.hypot(wind.s, wind.t))) {
    const projected = { ...ship }
    const load = response(run.trim)
    for (let t = 0; t <= 10; t += 0.25) {
      if (chartEdge(projected) <= 50) return 'Turn back from the chart edge before launch'
      fly(projected, {}, wind, 0.25, 0.25, drive, load)
    }
  }
  return ''
}

// Same chart-to-deck transform as terrain.root. The Lark, raiders, guns
// and hook all live in ship coordinates, with the ship at the origin.
const rotation = new Euler(0, 0, 0, 'XZY')
function deck(ship, q) {
  return q.setFromEuler(
    rotation.set(ship.roll * deg, (ship.heading - route.course) * deg, ship.pitch * deg),
  )
}

export class MovingCarrier {
  constructor(run) {
    this.run = run
    this.toChart = deck(run.ship, new Quaternion()).invert()
    this.toDeck = new Quaternion()
    this.change = new Quaternion()
    this.point = new Vector3()
    this.drift = new Vector3(run.ship.airspeed, 0, 0)
    this.hookDrift = this.drift.clone()
    this.attached = true
    this.remember()
  }
  // Read the current position even after a partial final tick or a
  // camera change. The station projection uses starboard and height.
  get observer() {
    const { x, y, z } = this.run.sortie.position
    return project(this.run.ship, [125 + x, -z, y])
  }
  // The scene stays in the carrier's axes, even when the stars, horizon
  // and landscape are observed from a different part of the survey.
  skyClock(clock) {
    const { position } = this.run.sortie
    if (this.sky?.utcMs !== clock.utcMs || !position.equals(this.skyPosition)) {
      const { heading, pitch, roll } = this.run.ship
      this.sky = {
        utcMs: clock.utcMs,
        observer: observerAt({ ...this.observer, heading, pitch, roll }),
      }
      this.skyPosition ??= new Vector3()
      this.skyPosition.copy(position)
    }
    return this.sky
  }
  // Record the scout's horizontal ground track at contact. A caught
  // Lark moves with the hook even after its propeller has stopped.
  loss() {
    const flight = this.run.sortie
    const observer = this.observer
    const wind = this.run.windAt(observer)
    const air = this.attached
      ? this.point.copy(this.hookDrift).negate()
      : this.point.copy(flight.track).multiplyScalar(flight.speed)
    air.applyQuaternion(this.toChart)
    const s = wind.s - air.x,
      t = wind.t - air.z
    const speed = Math.hypot(s, t)
    return {
      kind: 'lark',
      hit: { part: flight.notice, altitude: observer.altitude },
      ground: { s, t, speed, track: speed < 0.05 ? null : bearing(s, t) },
      time: 0,
      duration: 0,
      done: true,
      advance() {},
    }
  }
  remember() {
    const { ship, delivery } = this.run
    this.s = ship.s
    this.t = ship.t
    this.altitude = ship.altitude
    this.localTicks = delivery?.localTicks
  }
  // Called once after the ship has advanced. Subtract the actual motion
  // through the air, not groundspeed. A common crosswind carries both
  // aircraft equally. A turn mustn't swing a distant Lark around the ship.
  follow(flight, dt) {
    const { ship } = this.run
    this.attached = flight.phase === 'recover' || (flight.phase === 'launch' && !flight.speed)
    // At a drop field the scout may be out in the steady wind while
    // the carrier is still in a gust. Sample both at the same tick.
    const offset = this.point.copy(flight.position).applyQuaternion(this.toChart)
    const wind = this.run.windAt({ s: this.s - offset.x, t: this.t - offset.z }, this.localTicks)
    deck(ship, this.toDeck)
    this.drift
      .set(
        (ship.s - this.s) / dt - wind.s,
        (this.altitude - ship.altitude) / dt,
        (ship.t - this.t) / dt - wind.t,
      )
      .applyQuaternion(this.toDeck)
    this.change.multiplyQuaternions(this.toDeck, this.toChart)
    // Include rotation about the ship's centre. The hook is both aft of
    // that centre and well below it.
    this.hookDrift
      .copy(flight.home)
      .applyQuaternion(this.change)
      .sub(flight.home)
      .multiplyScalar(1 / dt)
      .add(this.drift)
    this.toChart.copy(this.toDeck).invert()
    this.remember()
    flight.altitude = ship.altitude
    if (flight.phase !== 'flying') return
    flight.position.applyQuaternion(this.change)
    flight.track.applyQuaternion(this.change)
    flight.reframe(this.change)
  }
  // Evaluate the two turn directions on independent, coarse copies of
  // the flight. The preferred side normally stays clear, so we only fly
  // the opposite trial near a hazard. No clock, events or ledgers advance.
  planTurn(flight, input) {
    if (this.trial || this.stage === flight.guide) return
    this.stage = flight.guide
    this.turnBias = 0
    const far = this.stage === 'home'
    if (!far && this.stage !== 'out') return
    let opposite = 0
    if (far) {
      if (flight.clearance > 500 && chartEdge(this.observer) > 750) return
      this.intercept(flight)
      const delta = wrap(this.course - flight.yaw)
      if (Math.abs(delta) < Math.PI / 2) return
      opposite = -Math.sign(delta)
    }
    const { run } = this
    const drive = driveFor(run)
    const load = response(run.trim)
    const windAt = (point) => run.windAt(point)
    const heightAt = (s, t) => run.heightAt(s, t)
    const dt = 0.1
    const margin = (alternate) => {
      const ship = { ...run.ship }
      const pilot = new Sortie(flight.nav)
      pilot.phase = 'flying'
      pilot.position.copy(flight.position)
      pilot.track.copy(flight.track)
      for (const key of [
        'guide',
        'turnSide',
        'turnRadius',
        'speed',
        'yaw',
        'pitch',
        'bank',
        'bankRate',
        'rudderRate',
        'armed',
      ])
        pilot[key] = flight[key]
      const deck = (pilot.carrier = new MovingCarrier({ ship, sortie: pilot, windAt, heightAt }))
      deck.trial = true
      if (alternate) {
        if (far) deck.turnBias = opposite
        else pilot.turnSide *= -1
      }
      let gap = Infinity
      for (let time = 0; time < (far ? 7 : 36); time += dt) {
        fly(ship, {}, windAt(ship), dt, dt, drive, load)
        deck.follow(pilot, dt)
        pilot.step(dt, input)
        if (pilot.phase === 'crash') return -1
        const edge = chartEdge(deck.observer)
        if (edge < 0) return -1
        gap = Math.min(gap, edge, pilot.clearance)
        if (
          (far && pilot.guide !== 'home') ||
          (pilot.guide === 'in' && pilot.linedUp && pilot.astern < 100)
        )
          break
      }
      return gap
    }
    const gap = margin(false)
    if (gap >= 32 || margin(true) <= gap) return
    if (far) this.turnBias = opposite
    else flight.turnSide *= -1
  }
  // Return to a moving point 600 m astern. Cancel cross-track drift in
  // the air mass, then spend the remaining airspeed closing the gap.
  intercept(flight) {
    const { ship } = this.run
    const here = this.observer
    const heading = (ship.heading - route.course) * deg
    const dx = here.s - ship.s + 600 * Math.cos(heading)
    const dz = here.t - ship.t + 600 * Math.sin(heading)
    const range = Math.max(1, Math.hypot(dx, dz))
    const { x, z } = this.point.copy(this.drift).applyQuaternion(this.toChart)
    const cross = (x * dz - z * dx) / range
    const aim =
      Math.atan2(-dz, -dx) + Math.asin(Math.max(-0.95, Math.min(0.95, cross / flight.speed)))

    // Sample upcoming ridges along the ground track. Cap the scan at
    // the rendezvous and refresh it at 5 Hz while the pilot is turning.
    if (!(this.nextScan > flight.airtime)) {
      this.nextScan = flight.airtime + 0.2
      const wind = this.run.windAt(here)
      const ds = Math.cos(aim) * flight.speed + wind.s
      const dt = Math.sin(aim) * flight.speed + wind.t
      let ground = this.run.heightAt(here.s, here.t)
      for (let t = 1; t <= 32 && t * flight.speed < range + 300; t++)
        ground = Math.max(ground, this.run.heightAt(here.s + ds * t, here.t + dt * t))
      this.returnFloor = ground + 210
    }
    const altitude = Math.min(ship.altitude + 2180, Math.max(ship.altitude + 115, this.returnFloor))
    const climb = Math.max(-0.58, Math.min(0.6, (altitude - here.altitude) / 450))
    const axis = this.point
      .set(-Math.cos(aim), climb, -Math.sin(aim))
      .normalize()
      .applyQuaternion(this.toDeck)
    this.course = Math.atan2(-axis.z, -axis.x)
    // Keep an inward reversal on the chosen side until the target is
    // ahead. The shortest turn may otherwise cross the chart boundary.
    if (this.turnBias) {
      const delta = Math.abs(wrap(this.course - flight.yaw))
      if (delta < Math.PI / 2) this.turnBias = 0
      else this.course = flight.yaw + this.turnBias * Math.min(delta, Math.PI - 0.001)
    }
    this.pitch = Math.asin(axis.y)
  }
  // A tracked crossing shot can leave the bow directly ahead when the
  // last target falls. Finish that pass on the near side of the hull.
  clearPass(flight) {
    const { position, track, speed } = flight
    const v = this.point.copy(track).multiplyScalar(speed).add(this.drift)
    for (let t = 0; t <= 9; t += 0.4) {
      if (
        Math.abs(position.x + v.x * t) < 150 &&
        Math.abs(position.z + v.z * t) < 46 &&
        Math.abs(position.y + v.y * t) < 50
      )
        return position.y > 0 ? 46 : -46
    }
    return 0
  }
  height(position, aboveGround) {
    const offset = this.point.copy(position).applyQuaternion(this.toChart)
    const height = this.altitude + offset.y
    return aboveGround ? height - this.run.heightAt(this.s - offset.x, this.t - offset.z) : height
  }
}
