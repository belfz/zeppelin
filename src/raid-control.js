import { Vector3 } from 'three'
import { Raid, forward } from './raid.js'
import { raidSound } from './raid-sound.js'
import { raidView } from './raid-view.js'
import './raid.css'

const $ = (s) => document.querySelector(s)
export function encounters(world, scout, walk, camera, ambience, setMode, touch) {
  const f = scout.flight
  const { circuits, emergency } = world.deckLighting
  const sound = raidSound(ambience)
  const menu = $('dialog'),
    entry = $('#attack')
  const root = document.createElement('section')
  document.body.append(root)
  root.id = 'raid'
  root.hidden = true
  root.innerHTML = `
    <div id="integrity">
      <div><strong>Aurelia</strong><span></span></div>
      <meter aria-label="Aurelia health" min="0"></meter>
      <div><b></b><small></small></div>
    </div>
    <div id="guns">
      <i id="sight"></i><i id="foe"></i>
      <span class="pirate-health" role="meter" aria-label="Pirate health" hidden><i></i></span>
      <div><button id="pursuit">${touch ? 'Track' : 'X · Track'}</button>
      <button id="fire">${touch ? 'Fire' : 'Space · Fire'}</button></div>
    </div>
    <output id="raid-call"></output>
    <div class="flight-menu" hidden><div><small>AURELIA &nbsp; / &nbsp; LARK</small>
      <h2></h2><p></p><button id="again">Retry raid</button><button id="leave">Exit raid</button>
    </div></div>`
  const bar = $('#integrity'),
    meter = $('#integrity meter'),
    call = $('#raid-call')
  const guns = $('#guns'),
    sight = $('#sight'),
    foe = $('#foe'),
    health = $('#guns .pirate-health'),
    result = $('#raid .flight-menu')
  const point = new Vector3(),
    axis = new Vector3()
  let view,
    firing = false,
    tracking = false,
    until = 0
  function hold(button, set) {
    button.onpointerdown = (e) => {
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      set(true)
    }
    button.onlostpointercapture = () => set(false)
    button.oncontextmenu = (e) => e.preventDefault()
  }
  hold($('#fire'), (v) => (firing = v))
  hold($('#pursuit'), (v) => (tracking = v))
  function release() {
    firing = tracking = false
    walk.keys.delete('Space')
    walk.keys.delete('KeyX')
  }
  window.addEventListener('blur', release)
  function announce(message, seconds) {
    call.textContent = message
    until = f.raid.elapsed + seconds
  }
  function integrity(r) {
    bar.hidden = r.state !== 'attack'
    if (
      meter.max !== r.maxHealth ||
      meter.value !== r.health ||
      bar.dataset.count !== String(r.remaining) ||
      bar.dataset.warning !== String(r.warning)
    ) {
      meter.max = r.maxHealth
      meter.value = r.health
      meter.setAttribute('aria-valuetext', r.healthPercent + '%')
      bar.dataset.count = r.remaining
      bar.dataset.warning = r.warning
      bar.querySelector('span').textContent = r.healthPercent + '%'
      bar.querySelector('b').textContent =
        r.remaining + (r.remaining === 1 ? ' pirate' : ' pirates')
      bar.querySelector('small').textContent = ['Raid', 'Damage', 'Critical'][r.warning]
    }
  }
  function messages(r) {
    for (const e of r.events) {
      if (e.type === 'friendly') announce('Cease fire · You hit Aurelia', 1.4)
      if (e.type === 'kill') announce('Pirate down · ' + r.remaining + ' left', 1.45)
      if (e.type === 'warning')
        announce(r.warning === 2 ? 'Critical · Defend Aurelia' : 'Aurelia taking heavy fire', 4)
    }
  }

  // Freight owns simulation time and recovery. Present its existing
  // enemies through the rifle or the same gunsight used by the sandbox.
  function present(r, lens, dt) {
    view ??= raidView(world.scene)
    root.hidden = false
    result.hidden = true
    if (f.campaign && r.state === 'attack') messages(r)
    guns.hidden = !f.campaign || r.state !== 'attack' || f.phase !== 'flying' || f.paused
    if (!guns.hidden) aim(r)
    call.hidden = guns.hidden || r.elapsed >= until
    if (f.campaign && (f.paused || r.state !== 'attack')) release()
    integrity(r)
    circuits.blackout(r.state === 'attack')
    emergency.update(r.state === 'attack' ? r.elapsed : null)
    world.deckLighting.burnAge.value = r.state === 'burning' ? r.ending : -1
    sound.update(r, lens, f, walk, dt)
    view.draw(r, lens, dt)
    r.events.length = 0
  }
  function clearEffects() {
    until = 0
    release()
    root.hidden = result.hidden = true
    sound.stop()
    world.deckLighting.burnAge.value = -1
    view?.reset()
    emergency.update(null)
    circuits.blackout(false)
  }
  function start(seed = crypto.getRandomValues(new Uint32Array(1))[0]) {
    if (!controller.available) return false
    menu.close()
    if (f.paused) scout.action('resume')
    if (!walk.active && !f.active) setMode('interior', 'Starboard window')
    else if (walk.active && !walk.looking && !touch && import.meta.env.MODE !== 'baseline')
      walk.lookAround()
    release()
    const r = new Raid(world.nav, seed)
    f.raid = r
    ambience.combat = true
    ambience.sync()
    view ??= raidView(world.scene)
    root.hidden = false
    guns.hidden = true
    result.hidden = true
    result.querySelector('h2').textContent = ''
    $('#berth').disabled = true
    circuits.blackout(true)
    announce(
      'Pirates · ' +
        (r.side === 1 ? 'Port' : 'Starboard') +
        ' quarter' +
        (f.active ? '' : '  /  Scramble from Scout bay'),
      6,
    )
    return true
  }
  function stop() {
    if (!f.raid) return
    release()
    clearEffects()
    document.body.classList.remove('raid-loss')
    ambience.combat = false
    ambience.sync()
    f.raid = null
    $('#berth').disabled = false
  }
  function leave(retry) {
    const seed = f.raid.seed
    stop()
    if (f.active) {
      walk.go('Scout bay')
      scout.action('end')
    } else setMode('interior', 'Scout bay')
    if (retry) start(seed)
  }
  $('#again').onclick = () => leave(true)
  $('#leave').onclick = () => leave(false)
  entry.onclick = () => {
    if (!f.raid) return start()
    stop()
    menu.close()
  }
  function place(el, x, y, rotation = 0) {
    el.style.transform =
      'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%) rotate(' + rotation + 'rad)'
  }
  function aim(r) {
    const w = innerWidth / 2,
      h = innerHeight / 2
    forward(f, axis)
    point.copy(f.position).addScaledVector(axis, 180).project(camera)
    // The guns always point along the nose, even from a head-on orbit.
    sight.hidden = point.z > 1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1
    if (!sight.hidden) place(sight, w * (1 + point.x), h * (1 - point.y))
    const target = r.focus(f)
    const { target: lock, hull } = r.sight(f)
    sight.className = hull ? 'unsafe' : r.hit ? 'hit' : lock ? 'ready' : ''
    guns.classList.toggle('danger', r.danger > 0)
    $('#fire').classList.toggle('held', firing || walk.keys.has('Space'))
    $('#pursuit').classList.toggle('held', tracking || walk.keys.has('KeyX'))
    point.copy(target.position).project(camera)
    const behind = point.z > 1
    const x = (behind ? -1 : 1) * point.x * w,
      y = (behind ? 1 : -1) * point.y * h
    const edge = behind || Math.abs(x) > w - 28 || Math.abs(y) > h - 74
    foe.className = edge ? 'edge' : lock ? 'ready' : ''
    health.hidden = !f.campaign || edge
    if (!health.hidden) {
      place(health, w + x, h + y)
      const remaining = target.hp / target.maxHp
      health.setAttribute('aria-valuenow', Math.round(100 * remaining))
      health.style.setProperty('--remaining', remaining)
    }
    const angle = Math.atan2(y, x)
    if (edge) place(foe, w + 0.72 * w * Math.cos(angle), h + 0.62 * h * Math.sin(angle), angle)
    else place(foe, w + x, h + y, Math.PI / 4)
  }
  function lossCamera(r) {
    const a = Math.min(1, r.ending / 7)
    camera.clearViewOffset()
    camera.up.set(0, 1, 0)
    camera.position.set(123 - 92 * a, 16 + 55 * a, Math.max(216, 193 / camera.aspect))
    camera.fov = 55
    camera.near = 0.48
    camera.far = 7500
    camera.lookAt(0, 9 * a, 0)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  function update(dt) {
    if (f.campaign) return
    if (menu.open) {
      const label = f.raid
        ? 'Exit raid'
        : world.nav.access.moored
          ? 'Requires flight'
          : 'Pirate attack'
      if (entry.textContent !== label) entry.textContent = label
      const disabled = !f.raid && !controller.available
      if (entry.disabled !== disabled) entry.disabled = disabled
    }
    const r = f.raid
    if (!r) return
    r.paused = menu.open || document.hidden || !$('#voyage').hidden || f.paused
    if (r.paused) release()
    r.update(dt, f, firing || walk.keys.has('Space'))
    const attack = r.state === 'attack'
    emergency.update(attack ? r.elapsed : null)
    if (!attack && !r.resolved) {
      r.resolved = true
      release()
      if (r.state === 'won') {
        circuits.blackout(false)
        announce('Skies clear · Aurelia saved', 3)
      } else {
        walk.active = false
        walk.releaseMouse()
        walk.keys.clear()
        ambience.fly(null)
        document.body.classList.add('raid-loss')
        if (r.state === 'burning') world.configure('exterior')
      }
    }
    if (attack) messages(r)
    if (controller.lost) {
      if (r.state === 'burning') {
        world.deckLighting.burnAge.value = r.ending
        if (f.phase !== 'flying' || r.ending > 0.9) lossCamera(r)
      }
      result.hidden = r.ending < (r.state === 'burning' ? 6 : 0.65)
      if (!result.hidden && !result.querySelector('h2').textContent) {
        result.querySelector('h2').textContent =
          r.state === 'burning' ? 'Aurelia lost' : 'Lark down'
        result.querySelector('p').textContent =
          (r.state === 'crash' ? f.notice + ' · ' : '') + r.remaining + ' attackers left'
      }
    }
    if (r.state === 'won' && r.ending >= 3) return stop()
    integrity(r)
    guns.hidden = !attack || f.phase !== 'flying' || r.paused
    if (!guns.hidden) aim(r)
    call.hidden = controller.lost || r.elapsed > until || r.paused
    const step = r.paused ? 0 : dt
    sound.update(r, camera, f, walk, step)
    view.draw(r, camera, step)
  }
  const controller = {
    start,
    stop,
    present,
    clearEffects,
    update,
    get firing() {
      return firing
    },
    get tracking() {
      return tracking
    },
    get lost() {
      return ['burning', 'crash'].includes(f.raid?.state)
    },
    get available() {
      return (
        !ambience.passage &&
        !f.raid &&
        !world.nav.access.moored &&
        !f.course &&
        !f.guide &&
        (!f.active || f.phase === 'flying')
      )
    },
  }
  f.encounter = controller
  return controller
}
