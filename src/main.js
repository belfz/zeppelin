import { binoculars } from './binoculars.js'
import { showHud, toggleHud } from './hud-visibility.js'
import { galleySimmer } from './galley-simmer.js'
import { dumbwaiter } from './dumbwaiter.js'
import { inspectionPoints } from './inspection-points.js'
import { titleScreen, titleFrame } from './title.js'
import { passageControl } from './passage/controller.js'
import { driveFor } from './passage/drive.js'
import { encounters } from './raid-control.js'
import { flightDeck } from './flight.js'
import { boardPrompt } from './sortie.js'
import { arrivals, inspectionControls } from './boarding.js'
import { fieldStops, outboard } from './passage/apron.js'
import { Eyes, meter } from './exposure.js'
import { RenderScale } from './render-scale.js'
import './style.css'
import * as T from 'three'
import { makeRenderer, shipOrbit, horizontalShift } from './airframe-view.js'
import game from './game.html?raw'
import {
  createIcons,
  RotateCcw,
  CircleHelp,
  Clock3,
  House,
  Maximize,
  Orbit,
  Layers,
  Footprints,
  MapPin,
  ChevronDown,
  ChevronsUp,
  X,
  Mouse,
  Move,
  ZoomIn,
  Keyboard,
  Volume2,
  VolumeX,
} from 'lucide'
import { Ambience } from './ambience.js'
import { roomDoors } from './room-doors.js'
import { shipSwitches } from './switches.js'
import { makeWorld } from './world.js'
import { skySampler } from './astronomy.js'
import { Aurora, sandboxSeed } from './aurora.js'
import { VoyageClock } from './voyage-clock.js'
import { voyagePanel } from './voyage-panel.js'
import { chronometer } from './chronometer.js'
import { Walk, pilots, stops } from './walk.js'

document.querySelector('#loading').insertAdjacentHTML('beforebegin', game)
const $ = (sel) => document.querySelector(sel)
const icons = {
  RotateCcw,
  CircleHelp,
  Clock3,
  House,
  Maximize,
  Orbit,
  Layers,
  Footprints,
  MapPin,
  ChevronDown,
  ChevronsUp,
  X,
  Mouse,
  Move,
  ZoomIn,
  Keyboard,
  Volume2,
  VolumeX,
}
const refreshIcons = () => createIcons({ icons })
const canvas = $('#view')
const touch = matchMedia('(pointer:coarse)').matches
const help = $('#guide')
const list = $('#list'),
  location = $('#location'),
  joystick = $('#joystick')
const buttons = [...document.querySelectorAll('nav button')]
const walkLabel = $('nav button[data-mode="interior"] span')
const modes = buttons.map((b) => b.dataset.mode)

async function start() {
  const renderer = makeRenderer(canvas)
  const eyes = new Eyes()
  const adaptation = $('#adaptation')
  const trim = $('#exposure')
  let resetExposure = true
  if (import.meta.env.MODE === 'baseline') eyes.mode = adaptation.value = 'fixed'
  adaptation.onchange = () => {
    eyes.mode = adaptation.value
    resetExposure = true
  }
  trim.oninput = () => {
    eyes.offset = Number(trim.value)
    $('#exposure-value').textContent = eyes.offset.toFixed(1) + ' EV'
  }
  const aurora = new Aurora(import.meta.env.MODE === 'baseline' ? 0 : sandboxSeed())
  const chance = $('#aurora')
  chance.oninput = () => {
    aurora.chance = chance.valueAsNumber
    $('#aurora-value').textContent = aurora.chance + '%'
    chance.setAttribute('aria-valuetext', aurora.chance + '%')
  }
  chance.value = import.meta.env.MODE === 'baseline' ? 0 : aurora.chance
  chance.oninput()
  const camera = new T.PerspectiveCamera(42, 1, 0.04, 1650)
  const controls = shipOrbit(camera, canvas)
  const world = await makeWorld(renderer, $('progress'))
  const walk = new Walk(world.nav, canvas, joystick, updateTips)
  const glasses = binoculars(camera, walk, touch)
  inspectionControls(world.access, walk)
  const sound = $('#sound')
  const volume = $('#volume')
  const ambience = new Ambience(world.hubs, updateSound)
  walk.onFootfall = (speed, kind) => ambience.footfall(walk, speed, kind)
  function updateSound() {
    const silent = ambience.muted || ambience.failed
    const action = ambience.failed
      ? 'Sound unavailable'
      : silent
        ? 'Unmute interior sound'
        : 'Mute interior sound'
    sound.disabled = volume.disabled = ambience.failed
    sound.title = action
    sound.setAttribute('aria-label', action)
    sound.innerHTML = silent ? '<i data-lucide="volume-x"></i>' : '<i data-lucide="volume-2"></i>'
    volume.value = silent ? 0 : Math.round(100 * ambience.volume)
    $('#volume-control output').value = volume.value + '%'
    createIcons({ icons, root: sound })
  }
  sound.onclick = () => ambience.toggle()
  volume.oninput = () => ambience.setVolume(volume.valueAsNumber / 100)
  updateSound()
  const ladder = $('#ladder')
  const marker = $('#focus-point')
  const screenPoint = new T.Vector3()
  function mark(position) {
    if (marker.hidden !== !position) marker.hidden = !position
    if (!position) return
    camera.updateMatrixWorld()
    const p = screenPoint.copy(position).project(camera)
    if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1 || p.z > 1) {
      marker.hidden = true
      return
    }
    marker.style.transform = `translate(${(p.x + 1) * innerWidth / 2}px,${(1 - p.y) * innerHeight / 2}px)`
  }
  const jumpButton = $('#jump')
  const { circuits } = world.deckLighting
  const doors = roomDoors(world.ship, world.nav, walk)
  const switches = shipSwitches(world.ship, circuits)
  const simmer = galleySimmer(world.ship, ambience, circuits)
  const lift = dumbwaiter(world.ship, ambience)
  let previousTrip
  const relay = (station, on) => ambience.relay(station, walk, on)
  const voyage = new VoyageClock({ rate: import.meta.env.MODE === 'baseline' ? 0 : 1 })
  const scout = flightDeck(world, walk, camera, ambience, voyage, touch, () => {
    camera.up.set(0, 1, 0)
    setMode('interior', null)
  }, (action, sheet) => passage.sortieAction(action, sheet))
  const { flight } = scout
  function firstPerson() {
    return walk.active && !walk.climb && !flight.active && !encounter.lost && !passage.cameraBusy &&
      list.hidden && $('#voyage').hidden && !help.open
  }
  function available() {
    return firstPerson() && !passage.trip?.helm
  }
  function jump() {
    if (available()) walk.jump()
  }
  // Fire on contact so the other thumb can keep steering the stick.
  jumpButton.onpointerdown = (event) => {
    if (event.button !== 0) return
    event.preventDefault()
    jump()
  }
  jumpButton.onclick = (event) => {
    if (event.detail === 0) jump() // keyboard or assistive activation
  }
  // Match the prompt and the action, including when a second target is
  // behind the furniture. During a sit the only possible action is to rise.
  function nearby() {
    const target = !walk.seat && !circuits.tripped && switches.focus(camera)
    if (target) {
      const setting = circuits.setting(target.id)
      let label = `Turn ${setting ? 'off' : 'on'} · ${target.title}`
      if (target.id === 'instruments')
        label = setting === 1 ? 'Dim · Instruments' : setting ? 'Turn off · Instruments' : 'Brighten · Instruments'
      return {
        label,
        use() {
          circuits.toggle(target.id)
          ambience.click(target.position, walk, !!circuits.setting(target.id), target.id === 'master')
        },
      }
    }
    const door = !walk.seat && doors.focus(camera, walk)
    if (door) return {
      label: door.label,
      occupied: door.occupied,
      use() {
        if (door.occupied) return
        door.use()
        ambience.click(door.position, walk, true)
      },
    }
    const seat = walk.chairFocus(camera)
    if (seat) return { label: seat.label, position: seat.position, use: () => walk.useChair(seat) }
    if (!walk.seat) return simmer.focus(camera, walk) ?? lift.focus(camera, walk)
  }
  function interact() {
    if (!available() || walk.air || outboard(walk.level)) return
    const action = nearby()
    if (action) return action.use()
    if (walk.seat) return
    if (!passage.trip && scout.board()) {
      jumpButton.hidden = ladder.hidden = true
    } else if (passage.prompt()) {
      passage.interact()
      if (flight.active) jumpButton.hidden = ladder.hidden = true
    } else walk.useLadder()
  }
  ladder.onclick = interact
  ladder.querySelector('kbd').hidden = touch
  let mode, homeDistance, exteriorSession, passage, title, fieldView = false, previousTour = null
  let titleDirty = true
  const resolution = new RenderScale()
  const quality = $('#render-scale')
  function resetDensity() {
    renderer.setPixelRatio(resolution.reset(quality.value, window.devicePixelRatio, innerWidth * innerHeight))
  }
  quality.onchange = () => {
    resetDensity()
    world.textureQuality(quality.value === 'economy')
  }
  function resize() {
    titleDirty = true
    resetDensity()
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    if (flight.active) return
    camera.far = passage?.trip ? 75000 : Math.max(1650, 1200 / camera.aspect)
    const halfWidth = Math.min(0.59, 0.87 * camera.aspect)
    const previous = homeDistance
    homeDistance = 134 / halfWidth
    // At the wheel the lower part of the frame belongs to the controls.
    // Leave room for the near tail fin in the aft-quarter default view.
    if (passage?.trip?.helm && mode === 'exterior') {
      const reserved = innerHeight <= 510 ? 190 : innerWidth <= 625 ? 385 : 310
      const height = Math.max(0.45, 1 - reserved / innerHeight)
      homeDistance = Math.max(homeDistance, 87 + (45 * camera.aspect) / (height * halfWidth))
    }
    if (previous && !walk.active)
      camera.position
        .sub(controls.target)
        .multiplyScalar(homeDistance / previous)
        .add(controls.target)
    controls.maxDistance = homeDistance * 2.8
    camera.fov = walk.active
      ? Math.max(69, Math.min(89, 80 / camera.aspect))
      : 2 * T.MathUtils.radToDeg(Math.atan(halfWidth / camera.aspect))
    camera.updateProjectionMatrix()
  }
  const sampleSky = skySampler()
  const panel = voyagePanel(voyage, () => {
    closeMenus()
    ladder.hidden = true
    walk.keys.clear()
    walk.releaseMouse()
  })
  function closeMenus() {
    panel.close()
    list.hidden = true
    location.setAttribute('aria-expanded', 'false')
  }
  function reset() {
    passage?.cancelShot()
    closeMenus()
    if (walk.active) {
      resetExposure = true
      if (passage.trip?.helm) passage.centre()
      else walk.go(passage.trip ? pilots : 'Scout bay')
      return
    }
    controls.enableDamping = false
    controls.update()
    controls.enableDamping = true
    controls.target.set(0, 0, 0)
    const cut = mode === 'cutaway'
    const trip = passage?.trip
    const basin = trip?.helm && trip.to === 'falkenau' && !trip.dropTarget
    camera.position.setFromSphericalCoords(
      homeDistance,
      Math.PI / 2 + (trip ? (cut ? -.09 : basin ? -.2 : -.24) : cut ? 0.058 : 0.151),
      cut ? -0.21 : basin ? 1.65 : trip?.helm ? 2.18 : -0.75,
    )
    controls.update()
  }
  // Back the orbit camera out along its viewing ray when the long bow or
  // tail would cross the near plane. Keep the requested orbit target intact.
  function avoidHull() {
    const profile = world.nav.hull
    function inside(p) {
      const x = p.x + 125
      if (x < 0 || x >= 250) return false
      const i = Math.floor(x)
      const r = T.MathUtils.lerp(profile[i], profile[i + 1], x - i)
      return p.y * p.y + p.z * p.z < (r + 2) ** 2
    }
    if (!inside(camera.position)) return
    const direction = camera.position.clone().sub(controls.target).normalize()
    const test = new T.Vector3()
    let lo = 0,
      hi = 255
    for (let i = 0; i < 14; i++) {
      const d = (lo + hi) / 2
      if (inside(test.copy(camera.position).addScaledVector(direction, d))) lo = d
      else hi = d
    }
    camera.position.addScaledVector(direction, hi + 1)
  }
  // Compensate for perspective foreshortening while preserving the pan target.
  function centerShip() {
    const shift = horizontalShift(camera, controls)
    const lift = mode === 'exterior' && passage?.trip?.helm ? Math.min(66, innerHeight * 0.088) : 0
    camera.setViewOffset(innerWidth, innerHeight, -shift * innerWidth, lift, innerWidth, innerHeight)
  }
  // Going to a station or handing control to the yard releases the wheel.
  // A camera selection alone keeps the current operator and flight orders.
  function setMode(next, stop, look) {
    passage?.standDown()
    // The title, yard and recovery sequences set up their own opening shot.
    if (next === 'exterior') exteriorSession = null
    setView(next, stop, look)
  }
  function onField() {
    return world.nav.access.field && outboard(walk.level)
  }
  // Walk keeps the ship-relative pose throughout an orbit. Only an explicit
  // destination moves the walker. The helm has its own fixed return position.
  function setView(next, stop, look = true) {
    glasses.clear()
    passage?.cancelShot()
    const driving = passage?.trip?.helm
    // Both views share one helm. Keyup still ends each order independently.
    // Walking and repair inputs never carry over to another view.
    if (!driving) passage?.clearInputs()
    // The world moves around the ship. Save the orbit in that local frame
    // before the shared camera becomes the walker's eyes or the cutaway.
    const session = passage?.trip ?? voyage
    if (exteriorSession !== session) exteriorSession = null
    else if (mode === 'exterior') controls.saveState()
    resetExposure = true
    mode = next
    walk.land()
    jumpButton.hidden = true
    walk.clearInput()
    walk.active = mode === 'interior'
    if (import.meta.env.MODE !== 'baseline') {
      ambience.interior = walk.active
      ambience.sync()
    }
    controls.enabled = !walk.active
    camera.clearViewOffset()
    camera.near = walk.active ? 0.04 : 0.48
    fieldView = false
    world.configure(mode)
    resize()
    closeMenus()
    if (walk.active) {
      if (driving) passage.centre()
      else if (stop) {
        walk.go(stop)
        passage?.arrive(stop)
      }
      $('#location span').textContent = walk.update(camera, 0)
      if (look && !driving && !touch && import.meta.env.MODE !== 'baseline') walk.lookAround()
    } else {
      walk.releaseMouse()
      // OrbitControls.reset restores the saved eye and pan target and
      // discards any drag inertia. The player's Reset still goes home.
      if (mode === 'exterior' && exteriorSession) controls.reset()
      else reset()
      if (mode === 'exterior') exteriorSession = session
    }
    $('#locations').hidden = !walk.active
    ladder.hidden = true
    joystick.hidden = !walk.active || driving || !touch
    $('#pins').hidden = mode !== 'cutaway'
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)))
    updateTips()
  }
  function updateTips() {
    if (!walk.looking) glasses.releaseCursor()
    else if (buttons.includes(document.activeElement)) document.activeElement.blur()
    canvas.classList.toggle('walking', walk.active)
    let tips
    if (!walk.active) {
      tips = [['move', 'Drag to orbit'], ['mouse', touch ? 'Pinch to zoom' : 'Scroll to zoom']]
    } else if (touch) {
      tips = [['keyboard', 'Joystick to walk'], ['move', 'Drag to look']]
    } else {
      tips = walk.looking
        ? passage?.trip ? [['mouse', 'Tab for cursor'], ['keyboard', 'Esc to pause']] : []
        : [['mouse', 'Click to look']]
    }
    $('#tips').hidden = !tips.length
    $('#tips').innerHTML = tips
      .map(([icon, label]) => '<span><i data-lucide="' + icon + '"></i>' + label + '</span>')
      .join('')
    refreshIcons()
  }
  buttons.forEach((b) => {
    b.onclick = () => {
      if (mode !== b.dataset.mode) setView(b.dataset.mode)
    }
  })
  let cabinButton
  for (const name of Object.keys({ ...fieldStops, ...stops, ...arrivals })) {
    const b = document.createElement('button')
    b.textContent = name
    if (name === 'Cabin 01') cabinButton = b
    if (fieldStops[name]) b.hidden = true
    b.onclick = () => {
      const stop = b.textContent
      if (!walk.stopPoint(stop)) return
      resetExposure = true
      passage?.standDown()
      walk.go(stop)
      passage?.arrive(stop)
      closeMenus()
      if (!touch) walk.lookAround()
    }
    list.append(b)
  }
  const pins = inspectionPoints.map(({ name: stop, station, height }) => {
    const b = document.createElement('button')
    b.className = 'pin'
    b.textContent = stop
    b.title = 'Walk here'
    b.onclick = () => setMode('interior', stop)
    $('#pins').append(b)
    return { b, pos: new T.Vector3(station - 125, height, 0) }
  })
  function updatePins() {
    camera.updateMatrixWorld()
    let last = -Infinity
    const projects = pins
      .map(({ b, pos }) => ({ b, p: pos.clone().project(camera) }))
      .sort((a, b) => a.p.x - b.p.x)
    projects.forEach(({ b, p }) => {
      const x = ((p.x + 1) * innerWidth) / 2,
        y = ((1 - p.y) * innerHeight) / 2
      const stem = Math.min(innerHeight * 0.105, 88)
      b.hidden =
        p.z > 1 || x < 65 || x > innerWidth - 65 || x - last < 110 || y + stem > innerHeight - 157 || y < 78
      if (!b.hidden) {
        last = x
        b.style.left = x + 'px'
        b.style.top = y + stem + 21 + 'px'
        b.style.setProperty('--stem', stem + 'px')
      }
    })
  }
  location.onclick = () => {
    passage.clearInputs()
    walk.releaseMouse()
    const opening = list.hidden
    closeMenus()
    list.hidden = !opening
    if (opening) ladder.hidden = true
    location.setAttribute('aria-expanded', String(!list.hidden))
    cabinButton.textContent = walk.vacantCabin?.name ?? 'Cabin 01'
    for (const b of list.children) {
      b.hidden = !walk.stopPoint(b.textContent)
      b.setAttribute('aria-current', String(b.textContent === $('#location span').textContent))
    }
  }
  window.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('#locations, #clock-toggle, #voyage')) closeMenus()
    else if (e.target.closest('#locations')) panel.close()
  })
  const encounter = encounters(world, scout, walk, camera, ambience, setMode, touch)
  passage = passageControl({
    home: () => title?.home(),
    play: () => title?.leave(),
    world, walk, ambience, flight, scout, glasses, encounter, setMode, setView, closeMenus, touch, camera, controls, doors, renderer, editClock, view: () => mode,
  })
  // A nested dialog keeps the chart, freight offer or suspended lift intact.
  // Stop frame time here so opening it never changes the activity's own
  // pause state, including the Lark's already-paused flight chart.
  const dial = chronometer()
  function editClock() {
    if (dial.active) return
    const clock = passage.trip?.clock ?? voyage
    const looking = walk.active && walk.looking
    const quiet = ambience.silenced
    walk.clearInput()
    walk.releaseMouse()
    passage.clearInputs()
    if (flight.active) scout.clearInput()
    if (!quiet) {
      ambience.silenced = true
      ambience.sync()
    }
    function resume(afterEscape = false) {
      clock.disconnect()
      last = performance.now()
      if (!quiet && !passage.trip?.paused) {
        ambience.silenced = false
        ambience.sync()
      }
      if (looking) walk.lookAround({ afterEscape })
    }
    dial.open(clock.utcMs, (instant) => {
      clock.setCalendar(instant)
      resetExposure = true
      if (passage.trip) passage.refreshCalendar()
      else panel.refresh()
      resume()
    }, resume)
  }
  $('#voyage [data-action=date-time]').onclick = editClock
  $('#scout-map [data-action=date-time]').onclick = editClock
  $('#reset').onclick = reset
  $('#help').onclick = () => {
    ladder.hidden = true
    walk.keys.clear()
    walk.releaseMouse()
    help.showModal()
  }
  $('#close').onclick = () => help.close()
  help.onclick = (e) => {
    if (e.target === help && !help.matches(':hover')) help.close()
  }
  $('#full').hidden = !document.fullscreenEnabled
  $('#full').onclick = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
  document.addEventListener(
    'fullscreenchange',
    () => ($('#full').title = document.fullscreenElement ? 'Exit full screen (F)' : 'Full screen (F)'),
  )
  window.addEventListener('keydown', (e) => {
    if (dial.active || encounter.lost || help.open || e.altKey || e.ctrlKey || e.metaKey) return
    if (title?.keydown(e)) return
    if (e.code === 'F2') return toggleHud(e, closeMenus)
    if (e.code === 'Digit5' || e.key === '5') return passage.quicksave(e)
    if (e.code === 'KeyM' || e.code === 'KeyT') return passage.navigationShortcut(e)
    if (flight.active) return scout.keydown(e)
    if (passage.keydown(e)) return
    if (!$('#voyage').hidden && e.key !== 'Escape') return
    if (e.code === 'KeyB') {
      if (!e.repeat && firstPerson() && !e.target.closest?.('input, textarea, select, [contenteditable]'))
        ambience.fieldGlasses(glasses.toggle())
      return
    }
    if (e.code === 'Space') {
      if (!walk.active || !list.hidden) return
      if (!walk.looking && e.target.closest('button, input, select, summary')) return
      e.preventDefault()
      if (!e.repeat) jump()
      return
    }
    if (e.target.matches('input[type=range]') && e.key.startsWith('Arrow')) return
    if (!e.repeat) {
      if (e.key === 'Escape') {
        closeMenus()
        walk.releaseMouse()
      }
      // Keep Shift+3 as an alias even on layouts where it produces a symbol.
      if (e.key === '3' || (e.shiftKey && e.code === 'Digit3')) {
        if (!walk.active) setView('interior')
        return
      }
      if (['1', '2'].includes(e.key)) setView(modes[Number(e.key) - 1])
      if (e.code === 'KeyR') reset()
      if (e.code === 'KeyE') interact()
      if (e.code === 'KeyF') $('#full').click()
    }
    if (walk.active && !(passage.trip && e.repeat)) walk.keys.add(e.code)
  })
  window.addEventListener('resize', resize)
  world.prepareInterior(sampleSky(voyage), { preview: scout.launchPreview() })
  // Only the dedicated measurement build exposes the camera and render counters.
  if (import.meta.env.MODE === 'baseline') {
    setMode('interior', 'Promenade')
    window.lounge = {
      walk, camera, renderer, eyes, voyage, aurora, controls, passage, doors, simmer, lift, lighting: world.deckLighting,
      flight, scout, encounter, ambience, ship: world.ship, setLoaded: world.setLoaded, freightArt: world.freightArt, switches, T,
    }
  } else {
    title = titleScreen({
      passage, ambience,
      standby() {
        showHud()
        simmer.reset()
        lift.reset()
        ambience.silenced = true
        ambience.sync()
        encounter.stop()
        eyes.bridgeEV = 0
        world.deckLighting.bridgeGain.value = 1
        walk.go('Scout bay')
        setMode('exterior')
        controls.enabled = false
        voyage.disconnect()
      },
      play() {
        voyage.disconnect()
        ambience.silenced = false
        ambience.sync()
        setMode('exterior')
      },
      redraw() { titleDirty = true },
    })
    $('#to-menu').hidden = false
    $('#to-menu').onclick = () => title.home()
    await title.home()
  }
  document.addEventListener('visibilitychange', () => voyage.disconnect())
  let last = performance.now()
  let preparedBridge = false
  renderer.setAnimationLoop((time) => {
    if (dial.active) return
    if (title?.active) {
      last = time
      if (titleDirty) {
        titleFrame(world, renderer, eyes)
        titleDirty = false
        $('#loading').hidden = true
      }
      return
    }
    const scale = resolution.sample(time - last, flight.phase === 'flying')
    if (scale) renderer.setPixelRatio(scale)
    const dt = T.MathUtils.clamp((time - last) / 1000, 0, 0.06)
    last = time
    const clock = passage.beforeFrame(time)
    if (previousTrip !== passage.trip) {
      previousTrip = passage.trip
      showHud()
      simmer.reset()
      lift.reset()
    }
    if (clock || document.hidden) voyage.disconnect()
    else voyage.tick(time)
    const observer = flight.carrier?.skyClock(clock) ?? clock ?? voyage
    const sky = sampleSky(observer)
    aurora.update(observer, sky, passage.trip, dt)
    if (clock) passage.refresh(sky)
    else panel.refresh(sky)
    if (!passage.trip?.paused) {
      circuits.advance(dt, relay)
      switches.update(dt)
      doors.update(dt, walk)
    }
    const tour = passage.tour
    let focus
    const tune = driveFor(passage.trip)
    ambience.tune = tune
    if (tour.active) {
      // Both the walking pose and the orbit remain exactly where the
      // captain left them while the purchase camera borrows the renderer.
    } else if (encounter.lost) {
      // The loss sequence owns the camera until retry or exit.
    } else if (flight.active) {
      scout.update(dt, sky)
    } else if (passage.trip?.impact) {
      ambience.update(walk, passage.trip.ship, (passage.target() ?? camera).position)
    } else if (walk.active) {
      if (import.meta.env.MODE === 'baseline') window.lounge.beforeStep?.(dt)
      const label = walk.update(camera, passage.blocked ? 0 : dt)
      const exteriorEar = passage.belowHatch ? passage.target().position : onField() ? camera.position : null
      // Stowing the stairs closes access before the ship actually leaves the mast.
      const moored = passage.trip ? !!passage.trip.port : world.nav.access.moored
      ambience.update(walk, passage.trip?.ship, exteriorEar, moored)
      if ($('#location span').textContent !== label) $('#location span').textContent = label
      const ready = available()
      if (touch) {
        jumpButton.hidden = !ready || !(walk.canJump || walk.air)
        jumpButton.disabled = !!walk.air
      }
      const canInteract = ready && !walk.air && !outboard(walk.level)
      focus = canInteract && nearby()
      const action = focus?.label ||
        (!walk.seat && ((passage.trip ? passage.prompt() : boardPrompt(walk)) || walk.ladderAction))
      ladder.hidden = !canInteract || !action
      const readOnly = !!focus?.occupied
      if (ladder.disabled !== readOnly) {
        ladder.disabled = readOnly
        ladder.querySelector('kbd').hidden = readOnly || touch
      }
      if (action && ladder.lastElementChild.textContent !== action)
        ladder.lastElementChild.textContent = action
    } else {
      controls.update()
      if (mode === 'exterior') avoidHull()
      passage.orbitFloor()
      // A sandbox raid can keep the mixer awake outside a voyage.
      ambience.update(walk, passage.trip?.ship, camera.position)
      centerShip()
      if (mode === 'cutaway') updatePins()
    }
    // Project the mast marker through the same optics as the terrain.
    if (firstPerson() && !passage.defence.raised) glasses.update(dt, sky)
    else glasses.clear()
    const frameCamera = passage.target() ?? camera
    mark(focus?.position)
    if (import.meta.env.MODE === 'baseline') window.lounge.beginRender?.()
    encounter.update(dt)
    passage.defence.update(frameCamera, dt)
    const outside = flight.raid?.state === 'burning' || (flight.active && flight.lift > 0.32)
    // Keep the walk camera (including its near plane) while the field
    // uses the complete exterior hull, sky reflections and exposure.
    const foot = onField()
    const nextLabel = foot ? 'On foot' : 'Interior'
    if (walkLabel.textContent !== nextLabel) walkLabel.textContent = nextLabel
    const ashore = walk.active && foot && walk.level !== 'boarding'
    // Let the eyes and skylight adjust during the walk down the steps.
    const openAir = !tour.mode && walk.active && foot
      ? T.MathUtils.smoothstep(-walk.y, -world.nav.access.threshold[1], -world.nav.access.foot)
      : 0
    const fieldCamera = ashore || passage.belowHatch
    const view = tour.mode || (outside || fieldCamera ? 'exterior' : mode)
    if (fieldView !== fieldCamera || previousTour !== tour.mode) {
      if (previousTour !== tour.mode) resetExposure = true
      previousTour = tour.mode
      fieldView = fieldCamera
      // The winch camera looks back up into an open bay, just like
      // the Lark launch. Keep the lining and ribs behind the doors.
      world.configure(fieldCamera && passage.trip?.deployment ? 'flight' : view)
    }
    if (passage.trip && !preparedBridge) {
      // Prepare cockpit materials while the freight office is still open.
      // Inspection never pays for loading the Alpine scene.
      world.prepareInterior(sky, { passage: passage.trip.ship })
      world.configure(view)
      preparedBridge = true
    }
    const elapsed = passage.trip?.paused ? 0 : dt
    const aboard = view === 'interior' && !tour.mode
    simmer.update(elapsed, frameCamera, aboard)
    lift.update(elapsed, frameCamera, aboard)
    world.update(view, frameCamera, elapsed, sky, passage.trip?.ship, openAir, aurora, tune)
    const observerPose = tour.mode ? tour.observer : walk
    const eyeTime = passage.trip?.paused || document.hidden ? 0 : dt
    renderer.toneMappingExposure = eyes.update(meter(view, observerPose, sky, circuits, openAir), eyeTime, resetExposure)
    const { automatic, override } = world.deckLighting.settings
    const gain = eyes.watchGain(
      view === 'interior' && automatic && !override ? observerPose : null,
      sky,
      circuits,
      eyeTime,
    )
    world.deckLighting.bridgeGain.value = observerPose.onBridge || observerPose.climb ? gain : 1
    world.deckLighting.watchLight.value.z = gain
    resetExposure = false
    renderer.render(world.scene, frameCamera)
    passage.renderSight(glasses.active)
    passage.defence.render(sky)
    if (import.meta.env.MODE === 'baseline') window.lounge.endRender?.(sky)
    if (import.meta.env.MODE === 'baseline' && !$('#loading').hidden) {
      performance.mark('first-interior-render')
    }
    $('#loading').hidden = true
  })
}
start().catch((e) => {
  console.error(e)
  $('#loading span').textContent = 'Unable to load the airship. Check WebGL or reload.'
  $('progress').hidden = true
})
