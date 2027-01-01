import { Quaternion, Vector3 } from 'three'
import { clamp } from './route.js'

// Offsets in airfield.mp3. Positions are metres in the same frame as the
// hangar, loading docks and goods siding in port-art, mirrored at Valdora.
const hoist = { start: 0, length: 10, x: 16, y: 8, z: 135, gain: 0.18, reach: 185, rest: [0.5, 2.5] }
const trolley = { start: 10, length: 6, x: 89, y: 1, z: -77, gain: 0.16, reach: 130, rest: [13, 27] }
const steam = { start: 16, length: 13, x: -315, y: 4, z: 71, gain: 0.2, reach: 385, rest: [4, 12] }
const plane = { start: 29, length: 12, x: 110, y: 145, z: 0, gain: 0.34, reach: 190, rest: [3, 8] }
const starter = { start: 41, length: 8, x: 29, y: 3, z: 122, gain: 0.2, reach: 200, rest: [9, 23] }

// The loading docks work between the louder sounds from the hangar and
// passing traffic. Both schedules use audio time even at 20× cruise.
export function airfieldAudio(play, stop) {
  const tracks = [
    { cues: [hoist, plane, steam, starter], delay: 0.35 },
    { cues: [trolley, { ...trolley, x: 230 }, { ...trolley, x: 136 }], delay: 21 },
  ]
  const eye = new Vector3()
  const right = new Vector3()
  const offset = new Vector3()
  const inverse = new Quaternion()
  let site

  function reset() {
    if (!site) return
    for (const track of tracks) {
      stop(track.voice)
      track.voice = null
    }
    site = null
  }

  function begin(track, now, daylight) {
    const cue = track.cues[track.index++ % track.cues.length]
    const pitch = 0.9 + 0.16 * Math.random()
    const duration = cue.length / pitch
    const [min, max] = cue.rest
    const gap = min + (max - min) * Math.random()
    track.next = now + duration + gap * (1.9 - 0.9 * daylight)
    track.voice = play(cue)
    track.cue = cue
    track.pitch = pitch
    track.speed = cue === plane ? (Math.random() < 0.5 ? -1 : 1) * (64 + 15 * Math.random()) : 0
    track.midpoint = now + duration / 2
  }

  function update(airport, camera, now, { proximity: fieldLevel, daylight }) {
    if (airport !== site) {
      reset()
      if (!airport || !camera) return
      site = airport
      for (const track of tracks) {
        track.index = 0
        track.next = now + track.delay
      }
    }
    if (!site) return
    if (!camera) {
      // An existing pass can finish quietly indoors. A quick camera
      // change should neither restart nor queue up several sounds.
      for (const track of tracks) {
        if (track.voice && !track.voice.ended) track.voice.gain.setTargetAtTime(0, now, 0.07)
        track.next = Math.max(track.next, now + track.delay)
      }
      return
    }
    site.root.worldToLocal(eye.copy(camera.position))
    site.root.getWorldQuaternion(inverse).invert()
    right.set(1, 0, 0).applyQuaternion(camera.quaternion).applyQuaternion(inverse)
    for (const track of tracks) {
      if (now >= track.next) begin(track, now, daylight)
      const { voice, cue, speed, midpoint, pitch } = track
      if (!voice || voice.ended) continue
      const travel = (now - midpoint) * speed
      offset.set(cue.x + 0.8 * travel, cue.y, cue.z * site.side + 0.6 * travel).sub(eye)
      const distance = Math.max(1, offset.length())
      const proximity = 1 / (1 + (distance / cue.reach) ** 2)
      // Only the component of velocity along the line of sight changes
      // pitch. Turning the camera changes stereo direction alone.
      const radial = speed * (0.8 * offset.x + 0.6 * offset.z) / distance
      const spread = speed ? 0.86 : 0.65
      voice.source.playbackRate.setTargetAtTime((pitch * 343) / (343 + radial), now, 0.08)
      voice.pan.setTargetAtTime(clamp(right.dot(offset) / distance, -spread, spread), now, 0.08)
      voice.cutoff.setTargetAtTime(750 + 3800 * proximity, now, 0.15)
      voice.gain.setTargetAtTime(cue.gain * proximity * fieldLevel * (0.56 + 0.44 * daylight), now, 0.14)
    }
  }
  return { update, reset }
}
