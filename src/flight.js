import { Sortie, boardPrompt } from './sortie.js'
import { scoutRig } from './scout-rig.js'
import { instruments } from './flight-hud.js'

export function flightDeck(world, walk, camera, ambience, voyage, touch, restore, campaignAction) {
  const flight = new Sortie(world.nav)
  const rig = scoutRig(world)
  const joystick = document.querySelector('#joystick')
  const hud = instruments(touch, action)
  let lastCue,
    drag = null
  const canvas = document.querySelector('#view')
  const canPilot = () => flight.phase === 'flying' && !flight.paused && !flight.encounter.lost
  function releaseDrag() {
    if (!drag) return
    const { id } = drag
    drag = null
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
  }
  function chase() {
    if (!canPilot()) return
    if (drag?.orbit) releaseDrag()
    rig.orbit.reset()
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (!canPilot() || drag || (e.button !== 0 && e.button !== 2)) return
    const orbit = e.pointerType === 'mouse' && e.button === 0
    canvas.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, orbit, x: e.clientX, y: e.clientY, turn: 0, climb: 0 }
  })
  canvas.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId || !canvas.hasPointerCapture(e.pointerId)) return
    if (!canPilot()) return releaseDrag()
    if (drag.orbit) {
      rig.orbit.rotate(e.clientX - drag.x, e.clientY - drag.y, canvas.clientHeight)
      drag.x = e.clientX
      drag.y = e.clientY
      return
    }
    const scale = Math.min(150, innerWidth / 5)
    drag.turn = (e.clientX - drag.x) / scale
    drag.climb = (drag.y - e.clientY) / scale
  })
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(event, (e) => {
      if (drag?.id === e.pointerId) releaseDrag()
    })
  window.addEventListener('blur', releaseDrag)
  canvas.addEventListener('contextmenu', (e) => {
    if (flight.active) e.preventDefault()
  })
  canvas.addEventListener('dblclick', chase)
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!canPilot() || e.ctrlKey || e.metaKey) return
      e.preventDefault()
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1
      rig.orbit.zoom(e.deltaY * unit)
    },
    { passive: false },
  )
  function action(k) {
    if (k === 'mute') return ambience.toggle()
    if (flight.campaign) {
      if (k === 'chart') {
        if (hud.map.open) return action('resume')
        action('pause')
        hud.map.showModal()
        campaignAction('chart', hud.map.querySelector('.sheet'))
        return
      }
      if (k === 'close-chart') return action('resume')
      if (k === 'resume') {
        hud.confirmExit(false)
        hud.map.close()
      }
      if (k === 'leave') return hud.confirmExit(true)
      if (k === 'discard') return campaignAction('exit')
      // Training resets and instant landing are only for Sandbox.
      if (['course', 'retry', 'end', 'raid'].includes(k)) return
    }
    if (k === 'raid') return flight.encounter.start()
    if (k === 'course' && flight.raid) return
    if (k === 'end') {
      flight.encounter.stop()
      flight.stow()
    }
    if (k === 'pause' || k === 'resume') {
      if (flight.phase === 'crash') return
      flight.paused = k === 'pause'
      if (flight.campaign) campaignAction(k)
      clearInput()
    }
    if (k === 'retry') walk.keys.clear()
    if (!flight.paused) flight.command(k)
    if (!flight.active) finish()
  }
  function finish(returnToBay = true) {
    rig.view(flight, camera, 0, 0)
    hud.draw(flight)
    ambience.fly(null)
    document.body.classList.remove('flying')
    clearInput()
    walk.stick.set(0, 0)
    lastCue = null
    if (returnToBay) restore()
  }
  function board(run) {
    if (!boardPrompt(walk)) return false
    if (run) {
      if (!run.launchLark(flight)) return false
    } else {
      if (!flight.launch()) return true
      flight.altitude = Math.max(100, voyage.observer.altitude)
    }
    walk.active = false
    walk.releaseMouse()
    walk.clearInput()
    world.configure('flight')
    document.body.classList.add('flying')
    return true
  }
  function keydown(e) {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
    if (e.repeat) return
    if (e.code === 'Escape' || (flight.campaign && e.code === 'KeyP')) {
      e.preventDefault()
      return action(flight.paused ? 'resume' : 'pause')
    }
    if (flight.campaign && e.code === 'KeyT') return action('chart')
    if (e.code === 'KeyM') action('mute')
    if (flight.phase === 'crash' && e.code === 'KeyR') return action('retry')
    if (flight.paused) return
    if (e.code === 'KeyV') return chase()
    if (e.code === 'KeyR') action('return')
    if (e.code === 'KeyC') action('course')
    walk.keys.add(e.code)
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && flight.active && !flight.paused && !flight.encounter.lost) action('pause')
  })
  function clearInput() {
    releaseDrag()
    hud.held.clear()
    walk.keys.clear()
  }
  function input() {
    const held = (k) => Number(walk.keys.has(k))
    const axis = (v) => (Math.abs(v) < 0.055 ? 0 : Math.min(1, Math.max(-1, v)))
    return {
      fire: held('Space') || flight.encounter.firing,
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
    }
  }
  function update(dt, sky) {
    if (!flight.campaign) flight.update(dt, input())
    if (!flight.active) return finish()
    if (drag && !canPilot()) releaseDrag()
    const point = rig.view(flight, camera, flight.paused ? 0 : dt, sky.sun.geometric)
    hud.draw(flight, point, sky.heading, ambience.muted, rig.orbit.displaced)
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
  return {
    flight, board, finish, input, clearInput, update, keydown, action,
    setFitted: rig.setFitted, launchPreview: rig.launchPreview,
  }
}
