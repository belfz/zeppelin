import {
  createIcons,
  FolderDown,
  Layers,
  Package,
  ShipWheel,
  Lamp,
  Binoculars,
  Orbit,
  LoaderCircle,
  RotateCcw,
  Info,
  Clock3,
  ChevronUp,
  Sun,
  Sunrise,
  Sunset,
  Moon,
  X,
  ArrowUpRight,
} from 'lucide'
import layout from './panel.html?raw'
import { offerTransfers, showTransfer } from './transfer.js'
import { cutaway } from './tour.js'
import './panel.css'
import './tour.css'

const digits = (n) => String(n).padStart(2, '0')
const stamp = (m) => digits(Math.floor(m / 60)) + ':' + digits(m % 60) + ' UTC'

export function panel() {
  const root = document.createElement('main')
  root.id = 'viewer'
  root.hidden = true
  root.innerHTML = layout
  document.body.append(root)
  createIcons({
    icons: {
      FolderDown,
      Layers,
      Package,
      ShipWheel,
      Lamp,
      Binoculars,
      Orbit,
      LoaderCircle,
      RotateCcw,
      Info,
      Clock3,
      ChevronUp,
      Sun,
      Sunrise,
      Sunset,
      Moon,
      X,
      ArrowUpRight,
    },
    root,
  })
  const $ = (q) => root.querySelector(q)
  const guide = $('#viewer-guide')
  offerTransfers($('#viewer-saves'))
  $('#local-files').onclick = showTransfer
  const dial = $('#sun-dial')
  const toggle = $('#show-time')
  const time = $('#viewer-time')
  const canvas = $('#view')
  const hint = $('#gesture-hint')
  const presets = Array.from(root.querySelectorAll('[data-time]'))
  function show(open, focus = false) {
    dial.hidden = !open
    hint.hidden = true
    toggle.setAttribute('aria-expanded', String(open))
    if (focus) (open ? time : toggle).focus({ preventScroll: true })
  }
  function bind(orbit, lighting, ship, aircraft) {
    const tour = cutaway(root, orbit, ship, aircraft, () => show(false))
    const set = () => {
      const minutes = time.valueAsNumber
      const label = stamp(minutes)
      time.setAttribute('aria-valuetext', label)
      toggle.setAttribute('aria-label', 'Time of day, ' + label)
      $('#time-readout').textContent = label
      for (const button of presets)
        button.setAttribute('aria-pressed', String(+button.dataset.time === minutes))
      lighting.setTime(minutes)
    }
    time.oninput = set
    for (const button of presets)
      button.onclick = () => {
        time.value = button.dataset.time
        set()
      }
    set()
    toggle.onclick = (e) => show(dial.hidden, !e.detail)
    $('#reset-view').onclick = () => {
      show(false)
      tour.reset()
    }
    $('#viewer-info').onclick = () => guide.showModal()
    guide.onclick = (e) => {
      if (e.target !== guide) return
      const r = guide.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        guide.close()
    }
    orbit.controls.addEventListener('start', () => {
      show(false)
      tour.manual()
    })
    window.addEventListener('keydown', (e) => {
      if (
        document.querySelector('dialog[open]') ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.defaultPrevented
      )
        return
      if (e.key === 'Escape' && !dial.hidden) show(false, true)
      else if (e.key.toLowerCase() === 't') show(dial.hidden, true)
      else if (e.target === time) return
      else if (!tour.key(e)) {
        if (!orbit.key(e)) return
        show(false)
        tour.manual()
      }
      e.preventDefault()
    })
    root.hidden = false
    return tour
  }
  const moving = $('#moving')
  moving.checked = !matchMedia('(prefers-reduced-motion: reduce)').matches
  return { canvas, bind, moving }
}
