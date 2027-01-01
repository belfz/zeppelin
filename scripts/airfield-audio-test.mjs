import assert from 'node:assert/strict'
import { Group, PerspectiveCamera } from 'three'
import { airfieldAudio } from '../src/passage/airfield-audio.js'

// Inspect audio targets without a real-time clock or a browser.
const param = () => ({
  setTargetAtTime(value) {
    this.value = value
  },
})
const sounds = []
let now
function play(cue) {
  const voice = { source: { playbackRate: param() }, gain: param(), pan: param(), cutoff: param() }
  sounds.push({ cue, start: now, voice })
  return voice
}
const mix = airfieldAudio(play, (voice) => {
  if (voice) voice.ended = true
})
const camera = new PerspectiveCamera()
camera.position.set(110, 1, 0)
const field = { root: new Group(), side: 1 }
function tick(time, listener = camera, daylight = 1) {
  now = time
  mix.update(field, listener, time, { proximity: 1, daylight })
}
tick(0)
tick(0.5)
const hoist = sounds[0].voice
const gain = hoist.gain.value
const pan = hoist.pan.value
assert.ok(gain > 0 && pan < 0)
camera.rotation.y = Math.PI
tick(0.6, camera, 0)
assert.ok(Math.abs(hoist.pan.value + pan) < 1e-6)
assert.ok(hoist.gain.value > 0 && hoist.gain.value < gain)
tick(0.7, null)
assert.equal(hoist.gain.value, 0)
tick(0.8)
assert.equal(hoist.gain.value, gain)
assert.equal(sounds.length, 1)

// A pass sounds higher on approach, is loudest overhead, then recedes
// on the opposite side, regardless of which way the plane flies.
for (let i = 9; i < 160 && sounds.length === 1; i++) tick(i / 10)
const pass = sounds[1]
assert.equal(pass.cue.start, 29)
function crossing(seconds) {
  tick(pass.start + seconds)
  const { source, gain, pan } = pass.voice
  return { rate: source.playbackRate.value, level: gain.value, side: pan.value }
}
const approach = crossing(1)
const above = crossing(6)
const departure = crossing(10)
assert.ok(approach.rate > departure.rate + 0.15 && approach.side * departure.side < 0)
assert.ok(above.level > approach.level && above.level > departure.level)
for (let time = now + 0.1; time < 70; time += 0.1) tick(time)
const train = sounds.find(({ cue }) => cue.start === 16)
const starter = sounds.find(({ cue }) => cue.start === 41)
assert.ok(starter.start - train.start >= train.cue.length / 1.06 + 4)
assert.ok(sounds.some(({ cue }) => cue.start === 10))
const count = sounds.length
tick(120, null)
tick(150, null)
tick(150.1)
assert.equal(sounds.length, count)
mix.reset()
assert.ok(sounds.at(-1).voice.ended)
