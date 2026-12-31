import { MathUtils, Quaternion, Vector3 } from 'three'
import { decode, encode } from '../passage/snapshot.js'
import { print } from '../passage/readings.js'
import { larkReason } from './lark.js'
import { formation, pirateReason, resolveRaid } from './patrol.js'
import { cycle, rifleRange } from './raid.js'
import { aperture, atWindow, eye, normalYaw, sideName, stance, station, sweep } from './window.js'
import { sashes } from './sashes.js'
import { tacticalPlot } from './plot.js'
import { rifleView } from './rifle-view.js'
import './defence.css'

const $ = (selector) => document.querySelector(selector)
const turn = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle))
const magnification = 1.6
const rifleSensitivity = 0.53

export function defence({ world, walk, camera, renderer, glasses, encounter, run, cabin, alertCrew, begin }) {
  const { nav } = world
  const root = document.createElement('section')
  root.id = 'defence'
  root.hidden = true
  root.innerHTML = `
    <div id="lookout"><strong></strong><span></span></div>
    <div id="rifle" hidden>
      <div id="bead"></div><div id="contact" class="pirate-health" role="meter" aria-label="Pirate health"><i></i></div>
      <div id="strike" hidden></div>
      <div class="rifle-keys">
        <span></span><span class="aim-hint"></span><button><kbd>E</kbd> Lower rifle</button>
      </div>
    </div>`
  document.body.append(root)
  const call = $('#lookout strong'),
    hint = $('#lookout span')
  const sight = $('#rifle'),
    bead = $('#bead'),
    strike = $('#strike')
  const contact = $('#contact'),
    bars = $('#contact i')
  const view = $('#view'),
    aimHint = $('.aim-hint')
  const trigger = $('#test-pirates'),
    size = $('#patrol-size')
  const openSash = sashes(world.ship)
  const plot = tacticalPlot($('#integrity'), nav.hull, camera)
  const gun = rifleView(renderer, world.scene)
  const ray = new Vector3(),
    point = new Vector3(),
    facing = new Quaternion()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let post,
    retreat,
    retry,
    lastHit = -Infinity,
    focus = 0,
    slide = 0,
    opening = 0

  function reason() {
    return pirateReason(run()) || (walk.air || walk.climb ? 'Finish moving first' : '')
  }
  function guide() {
    const why = reason()
    trigger.disabled = size.disabled = !!why
    print($('#pirate-hint'), why || 'Test event')
  }
  function start(setup) {
    const r = run()
    if (reason()) return
    // A one-use retry point in memory, separate from both player slots.
    // Restore the ship, cargo and clock rather than paying or moving twice.
    retry = { raw: encode(r, cabin.read(r)), setup }
    r.beginRaid(nav, setup)
    alertCrew()
    root.hidden = false
    document.body.classList.add('under-attack')
    gun.prepare()
  }
  trigger.onclick = () => {
    if (!$('#guide').open || reason()) return
    $('#guide').close()
    start({ count: Number(size.value), seed: 189, side: 1 })
  }
  function consider() {
    const r = run()
    if (walk.air || walk.climb || !resolveRaid(r, world.deckLighting.circuits.master)) return
    start(formation(r))
  }
  function restart() {
    const { raw, setup } = retry
    const saved = decode(raw, { nav, plan: world.freightArt.plan, terrain: run().terrain })
    begin(true, saved)
    start(setup)
  }
  function project(amount) {
    if (amount === focus) return
    focus = amount
    camera.zoom = MathUtils.lerp(1, magnification, focus)
    camera.updateProjectionMatrix()
  }
  function lower(immediate = false) {
    if (post) {
      if (slide && !immediate && !reduced.matches)
        retreat = { origin: post.origin.clone().lerp(post.eye, slide), amount: slide, focus, time: 0 }
      walk.lookScale = 1
      walk.clearInput()
      document.body.classList.remove('rifle-up')
      sight.hidden = true
      post = null
    }
    if (immediate || reduced.matches) {
      project(0)
      slide = 0
      retreat = null
    }
  }
  $('.rifle-keys button').onclick = () => lower()
  function clear() {
    const r = run()
    if (!retry) return
    lower(true)
    retry = null
    lastHit = -Infinity
    opening = 0
    openSash(0)
    document.body.classList.remove('under-attack')
    root.hidden = true
    encounter.clearEffects()
    r.endRaid()
  }
  function windowSide() {
    const r = run()
    if (r?.raid?.state !== 'attack' || r.helm || r.paused || r.phase !== 'cruise') return 0
    return atWindow(walk)
  }
  function prompt() {
    const side = windowSide()
    if (side) return post ? 'Lower rifle' : 'Raise rifle · ' + sideName(side)
  }
  function raise() {
    const side = windowSide()
    if (!side) return
    glasses.clear()
    walk.clearInput()
    walk.land()
    project(0)
    retreat = null
    post = {
      side,
      time: 0,
      aimed: false,
      progress: 0,
      origin: camera.position.clone(),
      rotation: camera.quaternion.clone(),
      eye: eye(nav, side),
      yaw: normalYaw(side),
    }
    walk.x = station
    walk.y = -side * stance
    walk.yaw = post.yaw
    walk.pitch = 0.079
    walk.lookScale = rifleSensitivity
    if (!walk.looking) walk.lookAround()
    document.body.classList.add('rifle-up')
    run().raid.event('raise')
  }
  function keydown(event) {
    if (!post) return false
    if (event.code === 'KeyE') {
      if (!event.repeat) lower()
      return true
    }
    if (['KeyB', 'Space'].includes(event.code)) {
      event.preventDefault()
      return true
    }
    if (!event.repeat && ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(event.code)) lower()
    return false
  }
  function canAim() {
    return (
      post &&
      windowSide() === post.side &&
      walk.looking &&
      !walk.lockOnEscapeUp &&
      !document.hidden &&
      !$('#guide').open &&
      $('#list').hidden &&
      !$('dialog[open]')
    )
  }
  // Mouse events report each button independently. A second pointerdown
  // never arrives for a left click while the right button is already held.
  function press(event) {
    if (!canAim()) return
    if (event.button === 2) {
      post.aimed = true
      event.preventDefault()
    } else if (event.button === 0 && !event.ctrlKey) {
      // The captain can start aiming while leaning out, but the glass
      // and the muzzle must both clear the opening before the first shot.
      if (slide < 1 || opening < 1 || camera.position.distanceToSquared(post.eye) >= 0.0001) return
      const raid = run().raid
      if (raid.shoot(post.side, camera.position, camera.getWorldDirection(ray), post.aimed))
        event.preventDefault()
    }
  }
  function releaseAim() {
    if (post) post.aimed = false
  }
  view.addEventListener('mousedown', press)
  view.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse' && event.isPrimary && event.button === 0) press(event)
  })
  view.addEventListener('contextmenu', (event) => {
    if (post && walk.looking) event.preventDefault()
  })
  window.addEventListener('mouseup', (event) => {
    if (event.button === 2) releaseAim()
  })
  window.addEventListener('blur', releaseAim)
  view.addEventListener('pointercancel', releaseAim)
  document.addEventListener('visibilitychange', releaseAim)
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement !== view) releaseAim()
  })

  function instructions(r) {
    const won = r.raid.state === 'won'
    const ready = !larkReason(r)
    call.parentNode.hidden = !won && (!!post || (walk.active && walk.onBridge && !!windowSide()))
    print(call, won ? 'All clear · Aurelia ' + Math.ceil(r.raid.health) + '%' : 'Pirate attack')
    print(
      hint,
      won
        ? r.helm
          ? 'Raid repelled'
          : 'H · Return to helm'
        : r.helm
          ? ready
            ? 'E · Leave the helm for the rifle or scout bay'
            : 'E · Leave the helm to defend Aurelia'
          : walk.active && walk.onBridge
            ? 'Step to either side window'
            : ready
              ? 'Scout bay · E beside the Lark'
              : 'H · Return to the pilots’ cabin',
    )
  }

  function aim(raid, dt) {
    const { side, yaw } = post
    post.time += dt
    // The hinges have to clear first, even if the player was already
    // standing at this window when the alarm sounded.
    slide = reduced.matches
      ? 1
      : Math.min(MathUtils.smoothstep(post.time, 0, 0.53), MathUtils.smoothstep(opening, 0.12, 1))
    walk.yaw = yaw + MathUtils.clamp(turn(walk.yaw - yaw), -sweep, sweep)
    walk.pitch = MathUtils.clamp(walk.pitch, -1.32, 0.77)
    camera.position.lerpVectors(post.origin, post.eye, slide)
    camera.rotation.set(walk.pitch, -walk.yaw, 0, 'YXZ')
    facing.copy(camera.quaternion)
    camera.quaternion.slerpQuaternions(post.rotation, facing, slide)
    camera.updateMatrixWorld()

    // Let go immediately on pause or cursor release. Optical easing never
    // grants extra range after the player releases the button.
    const interrupted = !walk.looking || run().paused || document.hidden
    if (interrupted || raid.state !== 'attack') releaseAim()
    post.progress =
      reduced.matches || interrupted
        ? Number(post.aimed)
        : MathUtils.clamp(post.progress + (post.aimed ? dt / 0.22 : -dt / 0.16), 0, 1)
    project(MathUtils.smoothstep(post.progress, 0, 1) * slide)
    walk.lookScale = rifleSensitivity / camera.zoom
    sight.classList.toggle('aimed', post.aimed)
    aimHint.hidden = !walk.looking || raid.state !== 'attack'
    print(aimHint, post.aimed ? magnification + '× aim' : 'Hold right click to aim')
    const shot = raid.sight(side, camera.position, camera.getWorldDirection(ray), post.aimed)
    const wait = raid.next - raid.elapsed
    sight.hidden = slide < 1
    bead.className = !shot ? 'blocked' : wait > 0 ? 'cycling' : shot.target ? 'on-target' : ''
    strike.hidden = raid.elapsed - lastHit > 0.18
    bead.hidden = raid.state === 'won'
    print(
      $('.rifle-keys span'),
      !walk.looking
        ? 'Click to aim'
        : wait > 0
          ? 'Cycling'
          : raid.state === 'won'
            ? 'All clear'
            : !shot
              ? 'Frame in the way'
              : 'Click to fire',
    )
    const p = raid.planes.find((p) => p.hp && Math.sign(p.position.z) === side)
    contact.hidden = true
    if (!p) return
    point.subVectors(p.position, camera.position)
    if (point.length() > rifleRange(post.aimed) || !aperture(side, camera.position, point.normalize())) return
    point.copy(p.position).project(camera)
    if (point.z > 1 || Math.abs(point.x) > 0.97 || Math.abs(point.y) > 0.94) return
    contact.hidden = false
    contact.style.left = (point.x + 1) * 50 + '%'
    contact.style.top = (1 - point.y) * 50 + '%'
    contact.setAttribute('aria-valuenow', Math.round((100 * p.hp) / p.maxHp))
    bars.style.setProperty('--remaining', p.hp / p.maxHp)
  }

  function update(lens, dt) {
    const r = run()
    if (!r?.raid) return
    const raid = r.raid
    const attack = raid.state === 'attack'
    if (
      (!r.sortie && !attack && raid.ending >= 4 && raid.state === 'won') ||
      (r.phase !== 'cruise' && r.impact?.kind !== 'pirates')
    )
      return clear()
    if (r.paused || document.hidden) dt = 0
    // Keep both windows open while crossing the cabin. Finish the last
    // bolt cycle before the rifle comes down and the crew shut the sashes.
    opening = Math.min(1, raid.elapsed / 1.14) * (1 - MathUtils.clamp((raid.ending - 1.25) / 1.2, 0, 1))
    if (reduced.matches) opening = raid.ending < 1.25 ? 1 : 0
    openSash(opening)
    if (
      (post || slide) &&
      (!walk.active || !walk.onBridge || r.helm || lens !== camera || raid.state === 'burning')
    )
      lower(true)
    if (post && !attack && raid.ending >= cycle) lower()
    if (!attack && raid.state === 'burning') root.hidden = true
    for (const e of raid.events) {
      if (e.type === 'hit' || e.type === 'kill') lastHit = raid.elapsed
    }
    if (!root.hidden && !r.sortie) instructions(r)
    if (post) aim(raid, dt)
    else if (retreat) {
      // Blend back to the walk camera, even if the player has already
      // started backing across the cabin. Never move the collision body
      // beyond the sill or hold a movement key during this transition.
      retreat.time += dt
      const blend = 1 - MathUtils.smoothstep(retreat.time, 0, 0.32)
      slide = retreat.amount * blend
      if (glasses.active) retreat.focus = focus = 0
      else project(retreat.focus * blend)
      camera.position.lerp(retreat.origin, blend)
      camera.updateMatrixWorld()
      if (!blend) retreat = null
    }
    if (attack) plot(r, walk, post)
    encounter.present(raid, lens, dt)
  }
  function render(sky) {
    const raid = run()?.raid
    if (raid && slide) gun.draw(camera, sky, slide, raid.elapsed, raid.elapsed - raid.firedAt, cycle, focus)
  }
  return {
    guide,
    consider,
    restart,
    prepare: gun.prepare,
    update,
    render,
    clear,
    lower,
    keydown,
    prompt,
    raise,
    get raised() {
      return !!post
    },
  }
}
