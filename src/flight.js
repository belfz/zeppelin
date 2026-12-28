import { Sortie, boardPrompt } from './sortie.js'
import { scoutRig } from './scout-rig.js'
import { instruments } from './flight-hud.js'

export function flightDeck(world, walk, camera, ambience, voyage, touch, restore) {
  const flight = new Sortie(world.nav)
  const rig = scoutRig(world)
  const joystick = document.querySelector('#joystick')
  const hud = instruments(touch, action)
  let lastCue,
    drag = null
  const canvas = document.querySelector('#view')
  canvas.addEventListener('pointerdown', (e) => {
    if (!flight.active || flight.paused) return
    canvas.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, y: e.clientY, turn: 0, climb: 0 }
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || !canvas.hasPointerCapture(e.pointerId)) return
    const scale = Math.min(150, innerWidth / 5)
    drag.turn = (e.clientX - drag.x) / scale
    drag.climb = (drag.y - e.clientY) / scale
  })
  canvas.addEventListener('lostpointercapture', () => (drag = null))
  function action(k) {
    if (k === 'mute') return ambience.toggle()
    if (k === 'raid') return flight.encounter.start()
    if (k === 'course' && flight.raid) return
    if (k === 'end') {
      flight.encounter.stop()
      flight.stow()
    }
    if (k === 'pause' || k === 'resume') {
      if (flight.phase === 'crash') return
      flight.paused = k === 'pause'
      drag = null
      walk.keys.clear()
    }
    if (k === 'retry') walk.keys.clear()
    if (!flight.paused) flight.command(k)
    if (!flight.active) finish()
  }
  function finish() {
    rig.view(flight, camera, 0, 0)
    hud.draw(flight)
    ambience.fly(null)
    document.body.classList.remove('flying')
    walk.keys.clear()
    walk.stick.set(0, 0)
    drag = lastCue = null
    restore()
  }
  function board() {
    if (!boardPrompt(walk)) return false
    if (!flight.launch()) return true
    walk.active = false
    walk.releaseMouse()
    walk.keys.clear()
    flight.altitude = Math.max(100, voyage.observer.altitude)
    world.configure('flight')
    document.body.classList.add('flying')
    return true
  }
  function keydown(e) {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
    if (e.repeat) return
    if (e.code === 'Escape') action(flight.paused ? 'resume' : 'pause')
    if (e.code === 'KeyM') action('mute')
    if (flight.paused) return
    if (e.code === 'KeyR') action(flight.phase === 'crash' ? 'retry' : 'return')
    if (e.code === 'KeyC') action('course')
    walk.keys.add(e.code)
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && flight.active && !flight.paused && !flight.encounter.lost) action('pause')
  })
  function update(dt, sky) {
    const held = (k) => Number(walk.keys.has(k))
    const axis = (v) => (Math.abs(v) < 0.055 ? 0 : Math.min(1, Math.max(-1, v)))
    flight.update(dt, {
      pursue: held('KeyX') || flight.encounter.tracking,
      rudder: axis(
        held('KeyE') - held('KeyQ') + Number(hud.held.has('right')) - Number(hud.held.has('left')),
      ),
      turn: axis(
        held('KeyD') +
          held('ArrowRight') -
          held('KeyA') -
          held('ArrowLeft') +
          walk.stick.x +
          (drag?.turn || 0),
      ),
      climb: axis(held('ArrowDown') - held('ArrowUp') - walk.stick.y + (drag?.climb || 0)),
      brake: held('KeyS') || hud.held.has('brake'),
      boost: held('KeyW') || hud.held.has('boost'),
    })
    if (!flight.active) return finish()
    const point = rig.view(flight, camera, flight.paused ? 0 : dt, sky.sun.geometric)
    hud.draw(flight, point, sky.heading, ambience.muted)
    joystick.hidden = !touch || flight.phase !== 'flying' || flight.paused
    const cue =
      flight.phase +
      ':' +
      (flight.phase === 'launch' && flight.time >= 7.7) +
      ':' +
      (flight.course?.index || 0)
    ambience.fly(flight, cue !== lastCue)
    lastCue = cue
  }
  return { flight, board, update, keydown, action }
}
