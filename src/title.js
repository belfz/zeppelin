import { PerspectiveCamera, MathUtils } from 'three'
import { device, preference } from './experience.js'
import { skySampler } from './astronomy.js'
import { origin, VoyageClock } from './voyage-clock.js'
import { meter } from './exposure.js'
import './title.css'

const $ = (s) => document.querySelector(s)

export function titleFrame(world, renderer, eyes) {
  const ratio = innerWidth / innerHeight
  const portrait = ratio <= 0.91
  const camera = new PerspectiveCamera(
    2 * MathUtils.radToDeg(Math.atan((portrait ? 0.462 : Math.max(0.655, ratio * 0.221)) / ratio)),
    ratio,
    0.48,
    Math.max(1650, 1200 / ratio),
  )
  camera.position.setFromSphericalCoords(278, Math.PI / 2 + 0.16, -0.73)
  camera.lookAt(0, 0, 0)
  camera.setViewOffset(
    innerWidth,
    innerHeight,
    -(portrait ? 0.098 : 0.237) * innerWidth,
    (portrait ? 0.33 : 0.003) * innerHeight,
    innerWidth,
    innerHeight,
  )
  const sky = skySampler()(
    new VoyageClock({
      utcMs: Date.UTC(1936, 5, 1, 3, 55),
      rate: 0,
      observer: { ...origin, heading: 298 },
    }),
  )
  world.update('exterior', camera, 0, sky)
  renderer.toneMappingExposure = 1.16 * eyes.update(meter('exterior', null, sky), 0, true)
  renderer.render(world.scene, camera)
}

// This screen owns focus whenever a passage or Sandbox is not running.
// The title camera is a still pose. Its clock never advances the player's sky.
export function titleScreen({ passage, ambience, standby, play, redraw }) {
  const panel = $('#opening')
  const pages = $('#title-page')
  const menu = $('#options')
  const help = $('#guide')
  const feedback = $('#menu-status')
  const resume = $('[data-title=continue]')
  // The download selector is a served feature. A portable file should
  // never navigate away to a viewer that it doesn't contain.
  if (document.body.dataset.experience === 'desktop') {
    const optedIn = new URL(location.href).searchParams.get('experience') === 'desktop'
    $('[data-title=model]').hidden = !(device() || optedIn || preference().read() === 'desktop')
  }
  function returnToModel() {
    const url = new URL(location.href)
    url.searchParams.set('experience', 'viewer')
    if (passage.hasSession()) {
      // Keep the game tab open if quota or storage permissions prevented a
      // save reaching disk. Its in-memory copy stays available in Load Game.
      window.open(url.href, '_blank', 'noopener')
      feedback.textContent =
        'This tab holds a temporary save. Use Load Game → Export JSON before closing it.'
      return
    }
    preference().write('viewer')
    location.assign(url)
  }
  const bindings = ['volume-control', 'render-control', 'adapt-control', 'exposure-control', 'aurora-control'].map(
    (id) => {
      const node = document.getElementById(id)
      const home = document.createComment(id)
      node.before(home)
      return { node, home }
    },
  )
  // Use one set of controls across Settings and the in-game guide.
  for (const id of ['adaptation', 'render-scale', 'exposure', 'aurora']) {
    const control = document.getElementById(id)
    const slider = control.type === 'range'
    const event = slider ? 'input' : 'change'
    const key = 'aurelia.' + id
    try {
      const value = localStorage.getItem(key)
      if (
        value != null &&
        (slider
          ? value.trim() !== '' && Number.isFinite(+value) && +value >= +control.min && +value <= +control.max
          : [...control.options].some((o) => o.value === value))
      ) {
        control.value = value
        control.dispatchEvent(new Event(event))
      }
    } catch {
      /* Preferences still work for this session. */
    }
    control.addEventListener(event, () => {
      try {
        localStorage.setItem(key, control.value)
      } catch {
        /* Session only. */
      }
      redraw()
    })
  }
  let selected,
    available,
    busy = false,
    active = false
  const items = () => [...menu.querySelectorAll('button:not([hidden])')]
  function highlight(choice, focus = true) {
    selected = choice
    for (const b of items()) {
      b.tabIndex = b === choice ? 0 : -1
      b.classList.toggle('selected', b === choice)
    }
    if (focus) {
      choice?.focus({ preventScroll: true })
      choice?.scrollIntoView({ block: 'nearest' })
    }
  }
  function focus() {
    if (!active) return
    const list = items()
    highlight(list.includes(selected) ? selected : list[0])
  }
  function failed(message) {
    feedback.textContent = message
    highlight($('[data-title=load]'))
  }
  async function home() {
    const returning = active
    active = true
    busy = true
    if (!returning) standby()
    document.body.classList.add('at-title')
    panel.hidden = false
    feedback.textContent = ''
    menu.inert = true
    resume.hidden = true
    try {
      available = await passage.latestSave()
      resume.hidden = !available
    } catch {
      feedback.textContent = 'Could not check the saved passages. Select Load Game to retry.'
    } finally {
      menu.inert = busy = false
    }
    if (!returning) selected = null
    focus()
  }
  function leave() {
    panel.hidden = true
    document.body.classList.remove('at-title')
    active = false
    play()
  }
  function audioLabel() {
    const sound = $('#audio-pref')
    sound.disabled = ambience.failed
    sound.setAttribute('aria-checked', String(!ambience.failed && !ambience.muted))
    sound.lastElementChild.textContent = ambience.failed ? 'Unavailable' : ambience.muted ? 'Off' : 'On'
  }
  $('#audio-pref').onclick = () => {
    ambience.toggle()
    audioLabel()
  }
  $('#volume').addEventListener('input', audioLabel)
  function detail(settings) {
    $('#page-name').textContent = settings ? 'Settings' : 'About'
    $('#preferences').hidden = !settings
    $('#about-story').hidden = settings
    if (settings) {
      audioLabel()
      for (const { node } of bindings) $('#game-settings').append(node)
    }
    pages.showModal()
  }
  $('#menu-back').onclick = () => pages.close()
  pages.addEventListener('close', () => {
    for (const { node, home } of bindings) home.after(node)
    if (active) home()
  })
  help.addEventListener('close', () => {
    if (active) home()
  })
  menu.addEventListener('pointermove', (e) => {
    const el = e.target.closest('button')
    if (el && selected !== el && e.pointerType === 'mouse') highlight(el)
  })
  menu.addEventListener('focusin', (e) => highlight(e.target, false))
  menu.addEventListener('click', async (e) => {
    const el = e.target.closest('button')
    if (!el || busy) return
    highlight(el)
    feedback.textContent = ''
    const which = el.dataset.title
    if (which === 'sandbox') return leave()
    if (which === 'model') return returnToModel()
    // Native dialogs restore focus before firing close. Keep the menu
    // inert until that event has rechecked saves and restored the controls.
    busy = menu.inert = true
    if (which === 'help') return help.showModal()
    if (which === 'settings' || which === 'about') return detail(which === 'settings')
    const notice = setTimeout(() => {
      feedback.textContent = 'Opening the chart…'
    }, 250)
    try {
      const ok = await passage.enter(which, available)
      feedback.textContent = ''
      if (!ok) {
        resume.hidden = true
        failed(
          'That save is no longer available. Choose Load Game to check the other slot or import a file.',
        )
      }
    } catch {
      feedback.textContent = 'The chart could not open. Check the game files and try again.'
    } finally {
      clearTimeout(notice)
      busy = menu.inert = false
      if (active && !$('#logbook')?.open) focus()
    }
  })
  function keydown(event) {
    if (!active || $('#logbook')?.open) return false
    if (pages.open || help.open) return true
    if (!busy && !event.altKey && !event.metaKey && !event.ctrlKey) {
      const list = items()
      const i = list.indexOf(selected)
      const delta = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
      if (delta) highlight(list[(i + delta + list.length) % list.length])
      else if (['Enter', ' '].includes(event.key)) {
        if (!event.repeat) selected?.click()
      } else return true
      event.preventDefault()
    }
    return true
  }
  return {
    home,
    leave,
    keydown,
    get active() {
      return active
    },
  }
}
