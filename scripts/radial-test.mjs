import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { PerspectiveCamera, Vector3 } from 'three'
import { Ambience } from '../src/ambience.js'
import { engineNote } from '../src/engine-note.js'
import { raidSound } from '../src/raid-sound.js'

// Reference loops at 16 bits so tiny differences in Math functions across
// JS engines don't break the check. Web Audio still uses Float32.
function check({ exhaust, propeller }) {
  const pcm = createHash('sha256')
  for (const layer of [exhaust, propeller]) {
    assert.equal(layer.sampleRate, 24000)
    assert.equal(layer.duration, 4)
    pcm.update(Int16Array.from(layer.getChannelData(0), (v) => Math.round(32767 * v)))
  }
  assert.equal(
    pcm.digest('hex'),
    '324dd19103793ab2e353d4977294ccee5df19e5fd84e1bc9393e7a190f28409c',
  )
}

const param = () => ({
  value: 0,
  setTargetAtTime(...args) {
    this.target = args
  },
})
const node = () => ({
  connect(out) {
    this.output = out
    return out
  },
  disconnect() {},
  start(...args) {
    this.started = args
  },
  stop(at) {
    this.stopped = at
  },
  gain: param(),
  playbackRate: param(),
  pan: param(),
  frequency: param(),
  Q: param(),
  threshold: param(),
  ratio: param(),
  attack: param(),
})
function rig() {
  const sources = [],
    buffers = []
  const context = {
    currentTime: 0,
    sampleRate: 48000,
    createGain: node,
    createBiquadFilter: node,
    createStereoPanner: node,
    createDynamicsCompressor: node,
    createBuffer(channels, length, sampleRate) {
      const data = new Float32Array(length)
      const buffer = { sampleRate, duration: length / sampleRate, getChannelData: () => data }
      buffers.push(buffer)
      return buffer
    },
    createBufferSource() {
      const source = node()
      sources.push(source)
      return source
    },
  }
  const audio = Object.create(Ambience.prototype, { audible: { get: () => !audio.muted } })
  Object.assign(audio, {
    context,
    master: node(),
    frame: {},
    relayOn: {},
    wind: param(),
    direction: node(),
    filter: node(),
  })
  const base = { gain: param(), rate: param() }
  audio.motor = engineNote(context, base, audio.filter)
  return { audio, context, sources, buffers, base }
}

// Changing cameras should remove the wind without retuning the four engines.
{
  const { audio, context, base } = rig()
  audio.hubs = []
  const ear = { x: 76, y: 12, yaw: 0 }
  const ship = { rpm: 1, airspeed: 34 }
  audio.update(ear, ship, null)
  const glass = audio.wind.target[0]
  assert.ok(glass > 0.5)
  context.currentTime += 0.1
  audio.update(ear, ship, new Vector3(190, 0, 0))
  assert.equal(audio.wind.target[0], 0)
  assert.equal(base.rate.target[0], 1.07)
  assert.equal(base.gain.target[0], 0.41)
  assert.equal(audio.filter.frequency.target[0], 1820)
  context.currentTime += 0.1
  audio.update(ear, ship, null)
  assert.equal(audio.wind.target[0], glass)
  context.currentTime += 0.1
  audio.update(ear, { rpm: 0, airspeed: 0 }, null, true)
  assert.equal(audio.wind.target[0], 0)
  assert.equal(base.gain.target[0], 0)
}

// A kit adds one source on demand. A stopped car is silent. The stock
// recording and original pitch come back when a specialisation is sold.
{
  const { audio, sources, base } = rig()
  const kit = { grade: 2, ahead: 192.4 / 3.6, kit: 'kestrel' }
  audio.motor(kit, 0, 0.9, 0, true)
  assert.equal(sources.length, 0)
  audio.motor(kit, 1, 0.9, 1, true)
  audio.motor(kit, 1, 0.9, 2, true)
  assert.equal(sources.length, 1)
  assert.ok(base.rate.target[0] > 1.2 && sources[0].output.gain.target[0] > 0)
  audio.motor(kit, 0, 0.9, 3, true)
  assert.equal(base.gain.target[0], 0)
  assert.equal(sources[0].output.gain.target[0], 0)
  audio.motor({ grade: 0 }, 1, 0.9, 4, true)
  assert.equal(sources[0].stopped, 4.2)
  assert.equal(base.rate.target[0], 1.07)
  assert.equal(base.gain.target[0], 0.9)
}

const quiet = { phase: 'launch', rpm: 0, power: 0, speed: 0, distance: 0 }
const flying = { ...quiet, phase: 'flying', rpm: 0.75, power: 0.64 }
const { audio, context, sources } = rig()
const quantum = 128 / context.sampleRate
let offset = 0,
  speed = 1,
  frames = 0
while (!audio.drive) {
  audio.fly(quiet, frames === 0)
  assert.ok(++frames <= 110, 'must finish before ignition at 20 fps')
  if (audio.drive) break
  // Independent k-rate integration for 8 audio quanta per video frame.
  for (let i = 0; i < 8; i++) {
    offset += speed * quantum
    speed = 0.16 + (speed - 0.16) * Math.exp(-quantum / 0.035)
  }
  context.currentTime += 8 * quantum
}
assert.equal(frames, 103)
assert.equal(sources[0].buffer, audio.relayOn)
check(audio.radial)
for (const layer of sources.slice(1)) {
  assert.ok(Math.abs(layer.started[1] - offset) < 1e-10)
  assert.equal(layer.output.gain.target[0], 0)
}
audio.fly(flying)
const gain = sources[1].output.gain
assert.deepEqual(gain.target, [0.055 + 0.18 * flying.power ** 1.6, context.currentTime, 0.06])
audio.fly({ ...flying, paused: true })
assert.equal(gain.target[0], 0)
audio.fly(flying)
assert.ok(gain.target[0] > 0)
audio.fly(null)
assert.equal(sources[1].stopped, context.currentTime + 0.1)
audio.fly(quiet)
assert.deepEqual(sources[3].started, [context.currentTime, 0])
assert.equal(sources[3].buffer, audio.radial.exhaust)

const cold = rig()
cold.audio.muted = true
cold.audio.fly(quiet)
assert.equal(cold.buffers.length, 0)
cold.audio.muted = false
cold.audio.fly(flying)
check(cold.audio.radial)
assert.deepEqual(cold.sources[0].started, [0, 0])

// A campaign raid can take over a partial bake. Stub only the two unrelated
// warning reels. The actual raid mixer must connect the original exhaust.
const raid = rig()
for (let i = 0; i < 17; i++) raid.audio.fly(quiet)
raid.audio.fly(null)
const sound = raidSound(raid.audio)
const plane = { id: 0, position: new Vector3(20, 0, 0), velocity: new Vector3(), hp: 1 }
const attack = { rifle: true, state: 'attack', planes: [plane], events: [], elapsed: 2 }
const fetch = globalThis.fetch
try {
  globalThis.fetch = async () => ({ ok: false })
  sound.update(attack, new PerspectiveCamera(), {}, {}, 1 / 60)
} finally {
  globalThis.fetch = fetch
}
check(raid.audio.radial)
assert.equal(raid.sources[1].buffer, raid.buffers[0])
sound.stop()
console.log('Verified Lark ignition, pause, unmute and shared raid exhaust in', frames, 'slices.')
