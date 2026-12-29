import { Passage, route } from './route.js'
import { equip, fly, hold, motion, winds } from './airship.js'
import { chartEdge, clearance, fix } from './navigation.js'

// All state here is in metres, seconds and true degrees. Nothing depends
// on which camera is active, on audible sound or on the rendering loop.
export class Crossing extends Passage {
  #elevation

  constructor({ weather = 'calm', ...options } = {}, elevation) {
    super(options)
    this.#elevation = elevation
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
    if (!this.helm) this.openDeckSeconds += dt
    const a = this.ship
    fly(a, this.helm ? input : {}, this.wind, dt, voyage)
    const v = motion(a, this.wind)
    this.distance += v.speed * voyage
    this.assisting = clearance(a, v, this.#elevation, voyage)
    if (chartEdge(a) <= 0) this.phase = 'outside'
    else if (this.fix.range < 1000) this.phase = 'arrived'
    if (this.phase !== 'practice') this.pause(true)
  }

  update(time, input) {
    this.frame(time, (dt, voyage) => this.step(dt, voyage, input))
  }
}
