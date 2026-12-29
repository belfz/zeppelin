// Fictional departure, independent of the computer's date and time zone.
export const departure = Date.UTC(1936, 5, 1, 12)

export const origin = Object.freeze({
  latitude: 47.65,
  longitude: 9.48,
  altitude: 1500,
  heading: 240,
  pitch: 0,
  roll: 0,
})

// Azimuth and heading clockwise from true north. Three.js bow -X, up +Y, port +Z.
export function shipDirection(azimuth, elevation, heading) {
  const bearing = ((azimuth - heading) * Math.PI) / 180
  const height = (elevation * Math.PI) / 180
  const horizontal = Math.cos(height)
  return [-horizontal * Math.cos(bearing), Math.sin(height), -horizontal * Math.sin(bearing)]
}

export class VoyageClock {
  #lastFrame
  #rate

  constructor({ utcMs = departure, rate = 1, observer = origin } = {}) {
    this.setTime(utcMs)
    this.rate = rate
    this.setObserver(observer)
  }

  setObserver({ latitude, longitude, altitude, heading, pitch = 0, roll = 0 }) {
    if (
      ![latitude, longitude, altitude, heading, pitch, roll].every(Number.isFinite) ||
      Math.abs(latitude) > 90
    )
      throw new RangeError('Invalid observer')
    const wrap = (degrees) => ((degrees % 360) + 360) % 360
    if (Math.abs(pitch) > 90 || Math.abs(roll) > 180) throw new RangeError('Invalid attitude')
    this.observer = {
      pitch,
      roll,
      latitude,
      longitude: longitude >= -180 && longitude < 180 ? longitude : wrap(longitude + 180) - 180,
      altitude,
      heading: heading >= 0 && heading < 360 ? heading : wrap(heading),
    }
  }

  setTime(utcMs) {
    if (!Number.isSafeInteger(utcMs) || !Number.isFinite(new Date(utcMs).getTime()))
      throw new RangeError('Invalid voyage time')
    this.utcMs = utcMs
    this.disconnect()
  }

  get rate() {
    return this.#rate
  }

  // Zero pauses the voyage. Positive integer multiples keep the clock exact.
  set rate(value) {
    if (!Number.isInteger(value) || value < 0 || value > 86400) throw new RangeError('Invalid voyage rate')
    this.#rate = value
  }

  disconnect() {
    this.#lastFrame = undefined
  }

  frameDelta(frameMs) {
    // Round absolute timestamps, so fractional frame intervals never accumulate drift.
    const now = Math.round(frameMs)
    const elapsed = now - this.#lastFrame
    this.#lastFrame = now
    // Treat a long gap as sleep, even if the browser never hid the tab.
    return elapsed > 0 && elapsed <= 2000 ? elapsed : 0
  }

  tick(frameMs) {
    this.utcMs += this.frameDelta(frameMs) * this.#rate
  }

  toJSON() {
    return { utcMs: this.utcMs, rate: this.#rate, observer: { ...this.observer } }
  }
}
