import { Vector3 } from 'three'

// Each appliance has a single, short, mono take. Keep the playhead with the
// mechanism even if sound is first enabled halfway through its movement.
export function galleySound(ambience, makeBuffer) {
  const delta = new Vector3()
  const right = new Vector3()
  let buffer, voice

  function stop() {
    if (!voice) return
    const now = ambience.context.currentTime
    voice.gain.setTargetAtTime(0, now, 0.003)
    voice.source.stop(now + 0.018)
    voice = null
  }

  function update(dt, camera, position, elapsed) {
    const ctx = ambience.context
    if (!dt || !ambience.audible || ctx?.state !== 'running') return stop()
    buffer ??= makeBuffer(ctx)
    if (elapsed >= buffer.duration) return stop()
    const now = ctx.currentTime
    // Audio runs on a separate clock. Catch up after a long, clamped frame.
    if (voice && Math.abs(now - voice.start - elapsed) > 0.14) stop()
    const distance = delta.subVectors(position, camera.position).length()
    right.set(1, 0, 0).applyQuaternion(camera.quaternion)
    const pan = 0.84 * delta.dot(right) / Math.max(distance, 0.4)
    if (!voice) {
      const source = ctx.createBufferSource()
      const level = ctx.createGain()
      const side = ctx.createStereoPanner()
      level.gain.value = 0
      side.pan.value = pan
      source.buffer = buffer
      source.connect(level).connect(side).connect(ambience.master)
      source.start(now, elapsed)
      voice = { source, gain: level.gain, pan: side.pan, start: now - elapsed }
    }
    voice.pan.setTargetAtTime(pan, now, 0.035)
    voice.gain.setTargetAtTime(1 / (1 + (distance / 2.5) ** 2), now, 0.025)
  }

  return { update, stop }
}
