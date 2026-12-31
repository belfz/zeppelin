import { Passage, route, observerAt } from './route.js'
import { equip, fly, hold, limits, motion, winds } from './airship.js'
import { chartEdge, clearance, fix } from './navigation.js'
import { atContact, contactWatch } from './contact.js'
import { groundSurface } from './surface.js'
import { Impact } from './impact.js'

const freeFlight = { ...limits, floor: -Infinity }

// All state here is in metres, seconds and true degrees. Nothing depends
// on which camera is active, on audible sound or on the rendering loop.
export class Crossing extends Passage {
  #watch
  #surface
  #terrain
  #previous = {}
  #nextWarning = 0

  constructor({ weather = 'calm', crash = false, ...options } = {}, terrain) {
    super(options)
    this.#terrain = typeof terrain === 'function' ? { elevation: terrain } : terrain
    this.resetContact()
    this.crash = crash
    this.weather = weather
    this.phase = 'practice'
    this.helm = false
    this.openDeckSeconds = 0
    this.distance = 0
    this.assisting = false
    equip(this.ship)
    hold(this.ship, 'heading', true)
    hold(this.ship, 'altitude', true)
  }

  get terrain() {
    return this.#terrain
  }

  // The altimeter and contact watch share the same triangles and apron.
  // Reading the dial alone needn't allocate the swept hull buffers.
  get #ground() {
    return (this.#surface ??= groundSurface(this.terrain))
  }

  get #contacts() {
    return (this.#watch ??= contactWatch(this.terrain, this.#ground))
  }

  heightAt(s, t) {
    return this.#ground.height(s, t)
  }
  slopeAt(s, t) {
    return this.#ground.sample(s, t)
  }

  // Vertical distance below the ship's centre, independent of attitude.
  // A wheel, fin or the bow can have considerably less clearance.
  get heightAGL() {
    const { altitude, s, t } = this.ship
    return altitude - this.#ground.height(s, t)
  }

  resetContact() {
    this.impact = this.warning = null
    this.#nextWarning = 0
  }

  setCompression(value) {
    if (this.impact) return
    super.setCompression(value)
    // The old warning horizon may now be off by a factor of twenty.
    this.#nextWarning = 0
  }

  setCrash(enabled) {
    if (this.impact) return
    this.crash = enabled
    this.assisting = false
    this.resetContact()
  }

  // Only requested when the pause sheet is opened or changed. Use the
  // same wheel and fin clearances as the flight, even before the first tick.
  get clearance() {
    return this.#contacts.clearance(this.ship)
  }

  // Both airborne practice and loaded flights take this path. Yard
  // manoeuvres have their own bounded trajectory and never enter it.
  pilot(dt, voyage, input, load, protect = clearance) {
    const a = this.ship
    if (this.crash) Object.assign(this.#previous, a)
    const controls = this.helm ? input : {}
    fly(a, controls, this.wind, dt, voyage, this.crash ? freeFlight : limits, load)
    const v = motion(a, this.wind)
    if (!this.crash) {
      this.assisting = protect(a, v, this.terrain.elevation, voyage)
      return
    }
    this.assisting = false
    const watch = this.#contacts
    const hit = watch.sweep(this.#previous, a)
    if (hit) {
      Object.assign(a, atContact(this.#previous, a, hit.fraction))
      this.impact = new Impact(hit, a, motion(a, this.wind), watch)
      this.impact.advance(a, 0)
      this.phase = 'impact'
      this.helm = a.holdHeading = a.holdAltitude = false
      this.warning = null
      this.rate = 1
      return
    }
    if (this.steps >= this.#nextWarning) this.refreshWarning(controls, load, v)
  }

  refreshWarning(controls, load, velocity = motion(this.ship, this.wind)) {
    if (!this.crash || this.impact) return
    this.warning = this.#contacts.forecast(this, velocity, controls, load)
    this.#nextWarning = this.steps + 8
  }

  advance(seconds, step) {
    if (!this.impact) return super.advance(seconds, step)
    if (this.paused || !(seconds > 0) || !Number.isFinite(seconds)) return
    this.impact.advance(this.ship, seconds)
    this.clock.setObserver(observerAt(this.ship))
    if (this.impact.done) {
      this.phase = 'wreck'
      this.pause(true)
    }
  }

  get wind() {
    return winds[this.weather]
  }

  get fix() {
    return fix(this, this.wind)
  }

  // Return a reason on rejection. Plot is a single bearing set from this
  // position and order, not a waypoint follower. Changing speed, weather
  // or trim can take the ship off the original ground track.
  order(action) {
    const a = this.ship
    if (!this.helm) return 'Take the helm in the pilots’ cabin.'
    if (action === 'stop') a.order = 0
    else if (action === 'cruise') a.order = route.cruise
    else if (['plot', 'heading', 'altitude'].includes(action)) {
      if (!a.gyro) return 'Gyropilot offline. Steer by hand.'
      if (action === 'plot') {
        const { steer } = this.fix
        if (steer == null) return 'Order more airspeed to counter the wind.'
        hold(a, 'heading', true, steer)
      } else hold(a, action, action === 'heading' ? !a.holdHeading : !a.holdAltitude)
    } else return 'No such order.'
    return ''
  }

  step(dt, voyage, input) {
    if (this.impact) return
    if (!this.helm) this.openDeckSeconds += dt
    const a = this.ship
    const { s, t } = a
    this.pilot(dt, voyage, input)
    this.distance += Math.hypot(a.s - s, a.t - t)
    if (this.impact) return
    if (chartEdge(a) <= 0) this.phase = 'outside'
    else if (this.fix.range < 1000) this.phase = 'arrived'
    if (this.phase !== 'practice') this.pause(true)
  }

  update(time, input) {
    this.frame(time, (dt, voyage) => this.step(dt, voyage, input))
  }
}
