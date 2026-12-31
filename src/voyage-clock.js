// Fictional departure, independent of the computer's date and time zone.
export const departure = Date.UTC(1936, 5, 1, 12)
export const dayMs = 86400000
export const calendarYears = Object.freeze([1700, 2200])

// Keep signed records and incident appointments on the original timeline.
// Both live clocks and older JSON snapshots can be read before restoration.
export const missionTime = ({ utcMs, calendarOffsetMs = 0 }) => utcMs - calendarOffsetMs
export const calendarTime = ({ calendarOffsetMs = 0 }, stamp) => stamp + calendarOffsetMs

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

  constructor({ utcMs = departure, calendarOffsetMs = 0, rate = 1, observer = origin, midnightAt } = {}) {
    this.setTime(utcMs, calendarOffsetMs)
    this.midnightAt = midnightAt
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

  setTime(utcMs, calendarOffsetMs = 0) {
    if (
      !Number.isSafeInteger(utcMs) ||
      !Number.isSafeInteger(calendarOffsetMs) ||
      !Number.isFinite(new Date(utcMs).getTime()) ||
      !Number.isFinite(new Date(utcMs - calendarOffsetMs).getTime())
    )
      throw new RangeError('Invalid voyage time')
    this.utcMs = utcMs
    this.midnightAt = undefined
    this.calendarOffsetMs = calendarOffsetMs
    this.disconnect()
  }

  setCalendar(utcMs) {
    const [first, last] = calendarYears
    if (!Number.isSafeInteger(utcMs) || utcMs < Date.UTC(first, 0) || utcMs >= Date.UTC(last + 1, 0))
      throw new RangeError('Invalid calendar time')
    this.setTime(utcMs, utcMs - missionTime(this))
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
    return {
      utcMs: this.utcMs,
      ...(this.midnightAt != null ? { midnightAt: this.midnightAt } : {}),
      ...(this.calendarOffsetMs ? { calendarOffsetMs: this.calendarOffsetMs } : {}),
      rate: this.#rate,
      observer: { ...this.observer },
    }
  }
}
