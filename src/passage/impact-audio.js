import { decode } from '../ambience.js'

// Only requested once Crash is in use, never a dependency of flying.
// The portable build substitutes all three paths with local data.
const paths = {
  ground: '/audio/impact-ground.mp3',
  ridge: '/audio/impact-ridge.mp3',
  water: '/audio/impact-water.mp3',
}
const recordings = new Map()
export function prepareImpact(ambience) {
  if (!ambience.context || ambience.muted || recordings.size) return
  for (const [kind, path] of Object.entries(paths)) {
    const take = {}
    recordings.set(kind, take)
    decode(ambience.context, path)
      .then((buffer) => (take.buffer = buffer))
      .catch(() => {
        // Engine fade and the visual sequence work without a decoder.
      })
  }
}

// Pausing, hiding the page or muting stops this voice. Start at the film
// offset on return so the first impact can never play a second time.
export function impactAudio(film, ambience) {
  let voice
  function stop() {
    if (!voice) return
    const { source, gain } = voice
    const now = ambience.context.currentTime
    gain.gain.setTargetAtTime(0, now, 0.008)
    source.stop(now + 0.04)
    voice = null
  }
  function update(paused) {
    const ctx = ambience.context
    if (paused || film.done || !ambience.audible || ctx?.state !== 'running') return stop()
    if (voice) return
    prepareImpact(ambience)
    const buffer = recordings.get(film.kind)?.buffer
    if (!buffer || film.time >= buffer.duration) return
    const source = ctx.createBufferSource(),
      gain = ctx.createGain()
    source.buffer = buffer
    const level = (0.24 + 0.47 * film.force) * (film.kind === 'water' ? 1.16 : 0.88)
    gain.gain.value = 0
    gain.gain.linearRampToValueAtTime(level, ctx.currentTime + 0.012)
    source.connect(gain).connect(ambience.master)
    source.onended = () => gain.disconnect()
    source.start(ctx.currentTime, film.time)
    voice = { source, gain }
  }
  return { update, dispose: stop }
}
