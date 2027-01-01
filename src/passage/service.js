import { acknowledge, faultReading, nextOperation, operations, service } from './gyropilot.js'
import { panel, switchboardArt } from './switchboard.js'
import { tick } from './route.js'
import { print } from './readings.js'
import './service.css'

// The E interaction is the same one as doors and switches. The middle of
// the panel operates the next safe part. Aiming at a specific handle or
// socket lets the player try it, including out of order.
function pointAt(w) {
  if (!w.active || w.onBridge || w.level || w.climb) return null
  const gap = panel.y - 0.2 - w.y
  const forward = Math.cos(w.yaw)
  if (forward < 0.25 || gap < 0 || Math.hypot(w.x - panel.x, gap) > 1.77) return null
  const dx = w.x - panel.x + (Math.sin(w.yaw) * gap) / forward
  const dy = 1.66 - panel.height + (Math.tan(w.pitch) * gap) / forward
  if (Math.abs(dx) > 0.58 || Math.abs(dy) > 0.44) return null
  if (dx > 0.16 && dy > -0.29 && dy < 0.23) return 'fuse'
  if (dx >= -0.055 && dx < 0.14 && dy < -0.079) return 'switch'
  return 'board'
}
function selection(part, target) {
  if (target === 'fuse') return 'replace'
  if (target === 'switch') return part.state === 'blown' ? 'isolate' : 'restore'
  return nextOperation(part)
}
export function serviceStation({ world, walk, touch, parent, audio, report, release, setMode, trip }) {
  let hardware, lastPart, lastStage, lastBell
  const hud = document.createElement('aside')
  hud.id = 'gyro-alert'
  hud.hidden = true
  hud.innerHTML = `
    <div role="status"><i></i><strong></strong></div>
    <span>Holds out · Steer by hand</span>
    <output hidden></output>
    <button id="find-fuse" title="Visit switchboard"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M12 21c-1-2-7-7-7-12a7 7 0 1 1 14 0c0 5-6 10-7 12Z"/><circle cx="12" cy="9" r="2.5"/></svg>
      Forward service ${touch ? '' : '<kbd>I</kbd>'}</button>
    <button id="silence-fuse">Silence bell ${touch ? '' : '<kbd>N</kbd>'}</button>`
  parent.append(hud)
  const title = hud.querySelector('strong'),
    meter = hud.querySelector('output'),
    find = hud.querySelector('#find-fuse'),
    silence = hud.querySelector('#silence-fuse')
  function mount(on) {
    if (on) hardware ??= switchboardArt(world)
    hardware?.mount(on)
    lastPart = null
    hud.hidden = true
  }
  function visit() {
    release()
    report('', 0)
    setMode('interior', 'Forward service', false)
    const gap = Math.min(1.65, Math.max(1.05, (0.56 * innerHeight) / innerWidth))
    Object.assign(walk, { x: panel.x, y: panel.y - 0.2 - gap, yaw: 0, pitch: -Math.atan(0.12 / gap) })
  }
  find.onclick = visit
  silence.onclick = () => acknowledge(trip())
  function update(r, final) {
    if (!r.gyropilot) return
    hardware.update(r)
    const part = r.gyropilot,
      stage = part.state
    if (lastPart !== part) {
      lastStage = stage
      lastPart = part
      lastBell = -Infinity
    }
    if (!r.paused && lastStage !== stage) {
      if (stage === 'isolated') audio.sound('snap')
      if (stage === 'replaced') audio.sound('seat')
      if (stage === 'powered') {
        audio.sound('snap')
        audio.sound('ding', 0.68)
        const supply = r.upgrades.meter ? 'Power restored · 24 V' : 'Power restored'
        report(
          supply +
            (touch ? ' · Tap Helm to set the holds' : ' · H for helm · C to steer · J to hold ASL'),
          7,
        )
      }
      lastStage = stage
    }
    hud.hidden = r.ship.gyro || r.phase !== 'cruise'
    if (hud.hidden) return
    const here = !!pointAt(walk)
    const acknowledged = part.acknowledged
    if (!acknowledged && !r.paused && (r.steps - lastBell) * tick >= 15) {
      audio.sound('fault')
      lastBell = r.steps
    }
    const label =
      stage === 'isolated' ? 'Supply isolated' : stage === 'replaced' ? 'Fuse fitted' : 'Gyropilot fuse'
    print(title, label)
    const reading = (r.helm || (walk.active && walk.onBridge)) && faultReading(r)
    meter.hidden = !reading
    if (reading) print(meter, reading.status + '\n' + reading.instruction)
    hud.classList.toggle('noted', acknowledged)
    hud.classList.toggle('at-panel', here)
    hud.classList.toggle('on-final', final)
    silence.hidden = acknowledged
    find.hidden = here
  }
  function keydown(code) {
    const r = trip()
    if (r?.phase !== 'cruise' || !r.gyropilot || r.ship.gyro) return false
    if (code === 'KeyI') visit()
    else if (code === 'KeyN') acknowledge(r)
    else return false
    return true
  }
  function prompt(r) {
    if (!r?.gyropilot || r.helm) return
    const aim = pointAt(walk)
    if (!aim) return
    const part = r.gyropilot
    if (r.ship.gyro) return 'Check gyropilot'
    if (part.action)
      return { isolate: 'Opening isolator…', replace: 'Fitting fuse…', restore: 'Closing isolator…' }[
        part.action.key
      ]
    return operations[selection(part, aim)].label
  }
  function interact(r) {
    const aim = pointAt(walk)
    if (!aim || r.helm || !r.gyropilot) return false
    const key = selection(r.gyropilot, aim)
    const reason = service(r, key)
    if (reason) {
      const help = key !== nextOperation(r.gyropilot) && !r.ship.gyro
      report(reason + (help ? ' Aim at the centre for the next step.' : ''), help ? 5 : 2.4)
    } else {
      report('', 0)
      audio.sound(key === 'replace' ? 'cartridge' : 'ratchet')
    }
    return true
  }
  return { mount, update, keydown, prompt, interact }
}
