// Fictional departure, independent of the computer's date and time zone.
export const departure = Date.UTC(1936, 5, 1, 12)

export class VoyageClock {
  #lastFrame
  #rate

  constructor({ utcMs = departure, rate = 1 } = {}) {
    if (!Number.isSafeInteger(utcMs) || !Number.isFinite(new Date(utcMs).getTime()))
      throw new RangeError('Invalid voyage time')
    this.utcMs = utcMs
    this.rate = rate
  }

  get rate() {
    return this.#rate
  }

  // Zero pauses the voyage. Positive integer multiples keep the clock exact.
  set rate(value) {
    if (!Number.isInteger(value) || value < 0 || value > 86400)
      throw new RangeError('Invalid voyage rate')
    this.#rate = value
  }

  disconnect() {
    this.#lastFrame = undefined
  }

  tick(frameMs) {
    // Round absolute timestamps, so fractional frame intervals never accumulate drift.
    const now = Math.round(frameMs)
    const elapsed = now - this.#lastFrame
    this.#lastFrame = now
    // Treat a long gap as sleep, even if the browser never hid the tab.
    if (elapsed > 0 && elapsed <= 2000) this.utcMs += elapsed * this.#rate
  }

  toJSON() {
    return { utcMs: this.utcMs, rate: this.#rate }
  }
}
