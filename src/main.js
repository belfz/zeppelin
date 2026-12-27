import './style.css'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import {
  createIcons,
  RotateCcw,
  CircleHelp,
  Clock3,
  Maximize,
  Orbit,
  Layers,
  Footprints,
  MapPin,
  ChevronDown,
  X,
  Mouse,
  Move,
  ZoomIn,
  Keyboard,
  Volume2,
  VolumeX,
  Sun,
} from 'lucide'
import { Ambience } from './ambience.js'
import { circuitPanel } from './circuit-panel.js'
import { defaultLight } from './deck-lighting.js'
import { makeWorld } from './world.js'
import { skySampler } from './astronomy.js'
import { VoyageClock } from './voyage-clock.js'
import { voyagePanel } from './voyage-panel.js'
import { Walk, pilots, stops } from './walk.js'

const $ = (sel) => document.querySelector(sel)
const icons = {
  RotateCcw,
  CircleHelp,
  Clock3,
  Maximize,
  Orbit,
  Layers,
  Footprints,
  MapPin,
  ChevronDown,
  X,
  Mouse,
  Move,
  ZoomIn,
  Keyboard,
  Volume2,
  VolumeX,
  Sun,
}
const refreshIcons = () => createIcons({ icons })
const canvas = $('#view')
const touch = matchMedia('(pointer:coarse)').matches
const help = $('dialog')
const list = $('#list'),
  location = $('#location'),
  joystick = $('#joystick')
const buttons = [...document.querySelectorAll('nav button')]
const modes = buttons.map((b) => b.dataset.mode)

async function start() {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  const camera = new T.PerspectiveCamera(42, 1, 0.04, 1650)
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.dampingFactor = 0.1
  controls.minDistance = 28
  controls.maxDistance = 650
  controls.zoomToCursor = true
  controls.zoomSpeed = 1.2
  controls.rotateSpeed = 0.64
  const world = await makeWorld(renderer, $('progress'))
  const walk = new Walk(world.nav, canvas, joystick, updateTips)
  const sound = $('#sound')
  const volume = $('#volume')
  const ambience = new Ambience(world.hubs, updateSound)
  function updateSound() {
    const silent = ambience.muted || ambience.failed
    const action = ambience.failed
      ? 'Sound unavailable'
      : silent ? 'Unmute interior sound' : 'Mute interior sound'
    sound.disabled = volume.disabled = ambience.failed
    sound.title = ambience.failed ? action : action + ' (M)'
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
  ladder.onclick = () => walk.useLadder()
  ladder.querySelector('kbd').hidden = touch
  let mode, homeDistance
  function resize() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    camera.far = Math.max(1650, 1200 / camera.aspect)
    const halfWidth = Math.min(0.59, 0.87 * camera.aspect)
    const previous = homeDistance
    homeDistance = 134 / halfWidth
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
  const voyage = new VoyageClock({ rate: import.meta.env.MODE === 'baseline' ? 0 : 1 })
  const sampleSky = skySampler()
  const panel = voyagePanel(voyage, () => {
    closeMenus()
    walk.keys.clear()
    walk.releaseMouse()
  })
  const lighting = $('#lighting')
  const toggleLight = $('#light-toggle')
  const levels = lighting.querySelectorAll('#review input[type=range]')
  const refreshCircuits = circuitPanel(world.deckLighting.circuits, setLighting)
  function setLighting(patch, commit) {
    if (patch) world.deckLighting.update(patch, commit)
    const { settings } = world.deckLighting
    for (const input of levels) {
      input.value = settings[input.id]
      input.previousElementSibling.value = input.value + '%'
    }
    $('#follow-sky').checked = settings.automatic
    $('#bow').setAttribute('aria-pressed', String(settings.fromBow))
    $('#stern').setAttribute('aria-pressed', String(!settings.fromBow))
  }
  for (const input of levels) {
    input.oninput = () => {
      const patch = { [input.id]: input.valueAsNumber }
      if (input.id === 'daylight') patch.automatic = false
      if (input.id === 'lamps') patch.override = true
      setLighting(patch, false)
    }
    input.onchange = () => setLighting({ [input.id]: input.valueAsNumber })
  }
  $('#follow-sky').onchange = (e) => setLighting({ automatic: e.target.checked })
  $('#bow').onclick = () => setLighting({ fromBow: true, automatic: false })
  $('#stern').onclick = () => setLighting({ fromBow: false, automatic: false })
  $('#light-reset').onclick = () => setLighting(defaultLight)
  toggleLight.onclick = () => {
    const opening = lighting.hidden
    closeMenus()
    if (!opening) return
    walk.releaseMouse()
    walk.keys.clear()
    refreshCircuits()
    setLighting()
    lighting.hidden = false
    toggleLight.setAttribute('aria-expanded', 'true')
  }
  function closeMenus() {
    panel.close()
    lighting.hidden = true
    toggleLight.setAttribute('aria-expanded', 'false')
    list.hidden = true
    location.setAttribute('aria-expanded', 'false')
  }
  function reset() {
    closeMenus()
    if (walk.active) {
      walk.go('Promenade')
      return
    }
    controls.enableDamping = false
    controls.update()
    controls.enableDamping = true
    controls.target.set(0, 0, 0)
    const cut = mode === 'cutaway'
    camera.position.setFromSphericalCoords(
      homeDistance,
      Math.PI / 2 + (cut ? 0.058 : 0.151),
      cut ? -0.21 : -0.75,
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
    const d = camera.position.distanceTo(controls.target)
    const dir = camera.position.clone().sub(controls.target).normalize()
    const offset =
      (-dir.x * 125 ** 2 * Math.cos(controls.getAzimuthalAngle())) /
      (Math.max(d * d - 125 ** 2 * dir.x ** 2, 1) *
        2 *
        Math.tan(T.MathUtils.degToRad(camera.fov * 0.5)) *
        camera.aspect)
    const weight = T.MathUtils.smoothstep(d, 132, 215)
    const shift = T.MathUtils.clamp(offset * weight * 0.894, -0.235, 0.235)
    camera.setViewOffset(innerWidth, innerHeight, -shift * innerWidth, 0, innerWidth, innerHeight)
  }
  function setMode(next, stop) {
    mode = next
    walk.keys.clear()
    walk.active = mode === 'interior'
    if (import.meta.env.MODE !== 'baseline') {
      ambience.interior = walk.active
      ambience.sync()
    }
    controls.enabled = !walk.active
    camera.clearViewOffset()
    camera.near = walk.active ? 0.04 : 0.48
    world.configure(mode)
    resize()
    closeMenus()
    if (walk.active) {
      if (stop) walk.go(stop)
      $('#location span').textContent = walk.update(camera, 0)
      if (!touch && import.meta.env.MODE !== 'baseline') walk.lookAround()
    } else {
      walk.releaseMouse()
      reset()
    }
    $('#locations').hidden = !walk.active
    ladder.hidden = true
    joystick.hidden = !walk.active || !touch
    $('#pins').hidden = mode !== 'cutaway'
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)))
    updateTips()
  }
  function updateTips() {
    canvas.classList.toggle('walking', walk.active)
    const tips = walk.active
      ? [
          ['keyboard', touch ? 'Joystick to walk' : 'WASD to walk'],
          touch ? ['move', 'Drag to look'] : ['mouse', walk.looking ? 'Esc for cursor' : 'Click to look'],
        ]
      : [
          ['move', 'Drag to orbit'],
          ['mouse', touch ? 'Pinch to zoom' : 'Scroll to zoom'],
        ]
    $('#tips').innerHTML = tips
      .map(([icon, label]) => '<span><i data-lucide="' + icon + '"></i>' + label + '</span>')
      .join('')
    refreshIcons()
  }
  buttons.forEach(
    (b) =>
      (b.onclick = () => {
        if (mode !== b.dataset.mode) setMode(b.dataset.mode)
      }),
  )
  for (const stop of Object.keys(stops)) {
    const b = document.createElement('button')
    b.textContent = stop
    b.onclick = () => {
      walk.go(stop)
      closeMenus()
      if (!touch) walk.lookAround()
    }
    list.append(b)
  }
  const pins = [pilots, 'Promenade', 'Cargo hold', 'Aft gallery'].map((stop, i) => {
    const b = document.createElement('button')
    b.className = 'pin'
    b.textContent = stop
    b.title = 'Walk here'
    b.onclick = () => setMode('interior', stop)
    $('#pins').append(b)
    return { b, pos: new T.Vector3([44, 78, 128, 168][i] - 125, i === 0 ? -20 : -15, 0) }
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
    walk.releaseMouse()
    const opening = list.hidden
    closeMenus()
    list.hidden = !opening
    location.setAttribute('aria-expanded', String(!list.hidden))
    for (const b of list.children)
      b.setAttribute('aria-current', String(b.textContent === $('#location span').textContent))
  }
  window.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('#locations, #clock-toggle, #voyage')) closeMenus()
    else if (e.target.closest('#locations')) panel.close()
  })
  $('#reset').onclick = reset
  $('#help').onclick = () => {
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
    if (help.open || e.altKey || e.ctrlKey || e.metaKey) return
    if (e.code === 'KeyT' && !e.repeat) panel.toggle()
    if (!$('#voyage').hidden && e.key !== 'Escape') return
    if (!lighting.hidden && !['Escape','l','L'].includes(e.key)) return
    if (e.target.matches('input[type=range]') && e.key.startsWith('Arrow')) return
    if (!e.repeat) {
      if (e.code === 'KeyL' && walk.active) toggleLight.click()
      if (e.key === 'Escape') {
        closeMenus()
        walk.releaseMouse()
      }
      if (['1', '2', '3'].includes(e.key)) setMode(modes[Number(e.key) - 1])
      if (e.code === 'KeyR') reset()
      if (e.code === 'KeyM' && !sound.disabled) ambience.toggle()
      if (e.code === 'KeyE' && list.hidden && lighting.hidden) walk.useLadder()
      if (e.code === 'KeyF') $('#full').click()
    }
    if (walk.active) walk.keys.add(e.code)
  })
  window.addEventListener('resize', resize)
  // Only the dedicated measurement build exposes the camera and render counters.
  if (import.meta.env.MODE === 'baseline') {
    setMode('interior')
    window.lounge = { walk, camera, renderer, voyage, lighting: world.deckLighting, ship: world.ship, T }
  } else setMode('exterior')
  document.addEventListener('visibilitychange', () => voyage.disconnect())
  let last = performance.now()
  renderer.setAnimationLoop((time) => {
    const dt = T.MathUtils.clamp((time - last) / 1000, 0, 0.06)
    last = time
    if (!document.hidden) voyage.tick(time)
    const sky = sampleSky(voyage)
    panel.refresh(sky)
    if (walk.active) {
      if (import.meta.env.MODE === 'baseline') window.lounge.beforeStep?.(dt)
      const label = walk.update(camera, dt)
      ambience.update(walk)
      if ($('#location span').textContent !== label) $('#location span').textContent = label
      const action = walk.ladderAction
      ladder.hidden = !action || !list.hidden || !lighting.hidden
      if (action && ladder.lastElementChild.textContent !== action)
        ladder.lastElementChild.textContent = action
    } else {
      controls.update()
      if (mode === 'exterior') avoidHull()
      centerShip()
      if (mode === 'cutaway') updatePins()
    }
    if (import.meta.env.MODE === 'baseline') window.lounge.beginRender?.()
    world.update(mode, camera, dt, sky)
    renderer.render(world.scene, camera)
    if (import.meta.env.MODE === 'baseline') window.lounge.endRender?.()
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
