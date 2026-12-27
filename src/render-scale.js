// Adapt only the 3D drawing buffer. UI, camera angles and input use CSS pixels.
export class RenderScale {
  mode = 'auto'
  ceiling = 1
  scale = 1

  reset(mode, density, pixels) {
    this.mode = mode
    const limit = Math.min(density, 2)
    this.ceiling =
      mode === 'auto'
        ? Math.min(limit, 1.5, Math.sqrt(3100000 / pixels))
        : mode === 'economy'
          ? Math.min(limit, 1, Math.sqrt(2100000 / pixels))
          : limit
    this.scale = this.ceiling
    this.good = this.slow = this.frames = this.retries = 0
    return this.scale
  }

  sample(ms) {
    // Ignore tab suspension and isolated stalls. Back off after an unsuccessful
    // recovery so a marginal GPU does not continually resize the canvas.
    if (this.mode !== 'auto' || ms <= 0 || ms > 250) return
    if (ms > 21) this.slow++
    if (++this.frames < 36) return
    const slow = this.slow
    this.frames = this.slow = 0
    const old = this.scale
    if (slow >= 6) {
      this.good = 0
      this.scale = Math.max(this.ceiling * 0.5, old - this.ceiling / 8)
    } else if (slow <= 1 && old < this.ceiling) {
      if (++this.good >= 50 * 2 ** this.retries) {
        this.scale = Math.min(this.ceiling, old + this.ceiling / 8)
        this.good = 0
        this.retries = Math.min(3, this.retries + 1)
      }
    } else this.good = 0
    if (Math.abs(old - this.scale) > 0.001) return this.scale
  }
}
