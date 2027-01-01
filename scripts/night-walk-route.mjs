// Uncut night route for the measurement build. Import nightWalkSave(), let
// the game draw the apron, then page.evaluate(installNightWalk, {fps: 30}).
// Call nightWalk.step() once BEFORE each fixed-rate frame, until false.
// Use the game's regular clock, footfalls, obstacles, door and ladder timers.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fitEquipment } from '../src/passage/fitting.js'
import { commitPlacement } from '../src/passage/stowage.js'
import { plan } from './dispatch-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'

export function nightWalkSave() {
  const trip = restore(readFileSync('docs/scout/freight/01-workshop.json', 'utf8'))
  trip.clock.setCalendar(Date.parse('1936-06-03T22:30:00Z'))
  trip.setCompression(1)
  assert.equal(fitEquipment(trip, 'lark'), '')
  assert.equal(trip.book('machinery', plan), '')
  for (const [i, id] of trip.job.manifest.entries())
    assert.equal(commitPlacement(plan, trip, id, i ? 'S05' : 'P03', 0), '')
  trip.helm = false
  const packet = JSON.parse(record(trip))
  packet.cabin.mode = 'interior'
  packet.cabin.walk = { x: 89.5, y: -27.8, yaw: -0.74, pitch: 0.35, level: 'apron', onBridge: false }
  for (const door of packet.cabin.doors) door.phase = door.goal = Number(door.number !== 1)
  packet.cabin.lights.off = ['cabin-01', 'cabin-04', 'cabin-07', 'cabin-11', 'forward', 'bridge', 'keel']
  packet.cabin.lights.levels.instruments = 0.24
  const save = JSON.stringify(packet)
  assert.equal(restore(save).port, 'seeburg')
  return save
}

// Self-contained for Playwright. Points are input targets in ship-local metres.
// The analog stick lets us glance sideways without changing our walking line.
export function installNightWalk({ fps = 30 } = {}) {
  const { walk, passage } = window.lounge
  const { PI, sin, cos, hypot } = Math
  const shortest = (angle) => Math.atan2(sin(angle), cos(angle))
  const speed = 2.4
  const cues = [],
    events = []
  const framesFor = (sec) => Math.ceil(sec * fps)
  let frames = 0
  let pose = [walk.x, walk.y, walk.yaw, walk.pitch]
  let section
  function mark(name, action = false) {
    if (!action) section = name
    events.push({ frame: frames, t: frames / fps, name, action })
  }
  function move(x, y, yaw, pitch, seconds = 0, action) {
    const [u, v, h, p] = pose
    const turn = shortest(yaw - h)
    // Keep the eye sweep under 105°/s, even at the helm about-face.
    const n = framesFor(Math.max(seconds, Math.abs(turn) * 0.82, Math.abs(pitch - p)))
    const distance = hypot(x - u, y - v)
    const ramp = distance ? Math.min(0.25, distance / speed) : 0
    const count = Math.max(n, framesFor(distance / speed + ramp), 1)
    cues.push({ section, action, start: frames, count, ramp, from: pose, x, y, turn, pitch })
    frames += count
    pose = [x, y, yaw, pitch]
  }
  const look = (yaw, pitch, seconds) => move(pose[0], pose[1], yaw, pitch, seconds)
  function use(action, wait) {
    mark(action, true)
    move(...pose, wait, action)
  }
  function ladder(up) {
    const action = up ? 'Climb to forward service' : 'Descend to pilots’ cabin'
    mark(action, true)
    const count = framesFor(3.48)
    cues.push({ section, action, start: frames, count, ladder: true })
    frames += count
    // The animation owns the walker. Its expected exit pose only defines
    // the start of the next stick movement, with drift checked below.
    pose = [walk.nav.bridge.ladder - 0.08 + (up ? 1.7 : -1.35), 0, ((up ? 1 : -1) * PI) / 2, -0.13]
  }

  mark('Seeburg apron')
  move(92.6, -18, 0.02, -0.04)
  move(93, -12, 0, 0.14)
  mark('Boarding stairs')
  move(93, -9.6, 0, 0.39)
  move(93, -1.16, -0.18, 0.05)
  mark('B Deck and galley')
  move(91.28, 0.45, -0.22, -0.1)
  move(91.26, 3.35, -0.66, -0.16)
  look(-1.83, -0.27, 1.3)
  move(91.08, 0.56, -PI, -0.09, 1.5)
  move(91.05, -5.64, -PI, 0.27)
  move(91.05, -6.8, -2.36, 0.01, 0.9)
  mark('A Deck lounge')
  move(88.55, -8.87, -1.43, -0.09)
  move(82.65, -8.87, -1.09, -0.21)
  move(78.1, -8.9, -2.1, 0.035)
  move(71, -8.85, -1.14, -0.11)
  move(66.45, -8.83, -0.65, -0.07)
  move(66.15, -3, 0.04, -0.11)
  move(66.4, 0, 0.88, -0.05)
  mark('Cabin 01')
  move(69.79, -0.08, 2.52, -0.17)
  look(PI, -0.21, 0.7)
  use('Open · Cabin 01', 0.96)
  move(69.79, -2.78, PI, -0.13, 1.6)
  look(2.42, -0.19, 1)
  look(1.48, -0.11, 1)
  look(0, -0.17, 1.3)
  use('Close and latch · Cabin 01', 1.25)
  look(-0.49, -0.24, 1.35)
  look(0, -0.17, 2.1)
  use('Unlatch and open · Cabin 01', 1.1)
  move(69.79, -0.17, -0.28, -0.04, 1.45)
  mark('Forward service')
  move(64.39, -0.08, -1.55, -0.11)
  move(58.6, 0.03, -1.33, -0.09)
  move(56.42, 0.25, -0.1, -0.12)
  look(0.11, -0.14, 0.68)
  move(52.3, 0.04, -1.67, -0.11)
  move(49.55, 0, -PI / 2, -0.61, 1.5)
  mark('Control car ladder')
  ladder(false)
  mark('The helm')
  move(41.37, 0.34, -PI / 2, -0.052, 2.6)
  use('Take helm', 1.85)
  use('Leave helm', 0.15)
  look(-1.79, -0.31, 0.9)
  look(-0.15, -0.03, 1.4)
  look(1.51, -0.08, 1.5)
  move(46.43, 0, PI / 2, 0.27)
  mark('Up to the keel')
  ladder(true)
  move(56.1, 0, 1.21, -0.13)
  move(63.65, 0.03, 1.55, -0.08)
  mark('Cabin aisle')
  move(73.72, 0.02, 1.95, -0.1)
  move(77.16, 0.06, 3.01, -0.15)
  move(80.5, 0, 1.47, -0.09)
  move(90.5, 0, 1.66, -0.04)
  mark('Service walkway')
  move(98, 0, 1.55, -0.14)
  move(104.48, -1.42, 1.77, 0.075)
  mark('Hold and gallery lights')
  use('Turn off · Hold & gallery', 3.88)
  use('Turn on · Hold & gallery', 0.8)
  move(109, 0, 1.55, 0.09)
  mark('Cargo hold')
  move(118.2, -0.06, 2.0, -0.3)
  move(125.1, 0, 1.07, -0.14)
  move(132.5, 0, 1.57, 0.14)
  mark('Scout bay')
  move(137, 0, 1.65, 0.3)
  move(142.5, 0, 1.56, 0.36)
  move(148, 0, 1.51, -0.11)
  mark('Aft gallery')
  move(152, -0.33, 0.16, -0.15)
  move(156.1, 0, 1.57, 0.07)
  move(164, 0, 1.68, -0.08)
  move(172, 0.14, PI, -0.25)
  look(-PI / 2, -0.08, 1.85)
  look(-PI / 2, 0.04, 1.4)

  function interact(action) {
    const prompt = document.querySelector('#ladder')
    const actual = passage.trip.helm
      ? 'Leave helm'
      : prompt.hidden
        ? ''
        : prompt.lastElementChild.textContent
    if (actual !== action)
      throw Error('Expected ' + action + ', found ' + actual + ' at ' + [walk.x, walk.y])
    for (const type of ['keydown', 'keyup'])
      document.body.dispatchEvent(
        new KeyboardEvent(type, { bubbles: true, cancelable: true, key: 'e', code: 'KeyE' }),
      )
  }

  // Ease to rest at stops. While moving, blend adjacent velocities over
  // 400 ms to walk smoothly around corners and through changes of gaze.
  for (const [i, cue] of cues.entries()) {
    if (cue.ladder) continue
    cue.enter = cues[i - 1]?.ramp ? 0 : cue.ramp
    cue.leave = cues[i + 1]?.ramp ? 0 : cue.ramp
    const cruise = cue.count / fps - (cue.enter + cue.leave) / 2
    cue.vx = (cue.x - cue.from[0]) / cruise
    cue.vy = (cue.y - cue.from[1]) / cruise
  }
  const blend = (t) => Math.max(0, 0.2 - t) ** 2 / 0.8
  function position(cue, i) {
    const t = i / fps,
      left = (cue.count - i) / fps
    const { from, enter, leave, vx, vy } = cue
    if (t < enter) return [from[0] + (vx * t * t) / (2 * enter), from[1] + (vy * t * t) / (2 * enter)]
    if (left < leave)
      return [cue.x - (vx * left * left) / (2 * leave), cue.y - (vy * left * left) / (2 * leave)]
    const s = t - enter / 2
    const a = enter ? 0 : blend(t),
      b = leave ? 0 : blend(left)
    const prev = cues[index - 1],
      next = cues[index + 1]
    return [
      from[0] + vx * s + a * (vx - (prev?.vx ?? 0)) + b * ((next?.vx ?? 0) - vx),
      from[1] + vy * s + a * (vy - (prev?.vy ?? 0)) + b * ((next?.vy ?? 0) - vy),
    ]
  }
  let frame = 0,
    index = 0
  function step() {
    walk.stick.set(0, 0)
    if (frame === frames) return false
    if (!walk.active || passage.trip.paused) throw Error('Route interrupted at frame ' + frame)
    const cue = cues[index]
    const { action, start, count, ladder, from, turn, pitch } = cue
    if (frame === start && action) interact(action)
    const i = frame - start + 1
    if (ladder) {
      if (!walk.climb) throw Error('Ladder interrupted at frame ' + frame)
    } else {
      const [, , h, p] = from
      const t = i / count
      const eased = t * t * (3 - 2 * t)
      walk.turn(shortest(h + turn * eased - walk.yaw), walk.pitch - (p + (pitch - p) * eased))
      const [x, y] = cue.ramp ? position(cue, i) : from
      const dx = ((x - walk.x) * fps) / speed
      const dy = ((y - walk.y) * fps) / speed
      if (hypot(dx, dy) > 1.01 || walk.climb)
        throw Error('Route blocked at ' + [frame, cue.section, walk.x, walk.y, walk.level])
      const c = cos(walk.yaw),
        s = sin(walk.yaw)
      walk.stick.set(dx * c - dy * s, -dx * s - dy * c)
    }
    window.nightWalk.section = cue.section
    if (i === count) index++
    frame++
    return true
  }
  window.nightWalk = { frames, events, section: cues[0].section, step }
  return { frames, events }
}
