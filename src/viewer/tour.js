import { Vector3 } from 'three'
import { inspectionPoints } from '../inspection-points.js'
import { openPanels, viewingModel } from './model.js'

// Framing is specified as visible metres across the focal plane, with
// a small offset from each walking pin to reveal the work done there.
const views = [
  {
    width: 19.5,
    azimuth: -0.64,
    tilt: -0.082,
    up: 0.65,
    aft: -0.5,
    text: 'The pilots steer with two wheels. One turns the rudders, the other works the elevators.',
  },
  {
    width: 35,
    azimuth: -0.31,
    tilt: -0.043,
    up: 0.8,
    aft: 1,
    out: 9,
    text: 'Passengers look down through sloping windows. The lounge and dining room flank the cabins.',
  },
  {
    width: 46,
    azimuth: -0.32,
    tilt: -0.19,
    up: 2.4,
    aft: 4,
    text: 'The crane moves cases into marked bays. Where the load sits changes the ship’s trim.',
  },
  {
    width: 24,
    azimuth: 0.51,
    tilt: -0.135,
    up: 1.11,
    aft: 0,
    text: 'A narrow catwalk leads aft to the inspection bench, beneath the gas cells and their bracing.',
  },
]
const overview = 'Sixteen gas cells fill the upper hull. Pick a stop to explore the decks below.'

export function cutaway(root, orbit, ship, aircraft, hideTime) {
  const button = root.querySelector('#cutaway')
  const label = button.querySelector('span')
  const message = root.querySelector('#tour-message')
  const list = root.querySelector('#tour-stops')
  const caption = root.querySelector('#tour-caption')
  const stops = Array.from(list.querySelectorAll('button'))
  let interior, exterior, side, loading
  let wanted = false,
    focusStops = false
  const near = () => (orbit.camera.position.z >= 0 ? 'Port' : 'Starboard')
  function update() {
    const next = exterior ? near() : null
    if (next === side) return
    side = next
    openPanels(ship, interior, side)
  }
  function describe(index) {
    caption.hidden = false
    for (const [i, stop] of stops.entries()) stop.setAttribute('aria-pressed', String(i === index))
    caption.querySelector('strong').textContent = inspectionPoints[index]?.name ?? 'Inside Aurelia'
    caption.querySelector('span').textContent = views[index]?.text ?? overview
  }
  function visit(index) {
    hideTime()
    const sign = near() === 'Port' ? 1 : -1
    const view = views[index]
    const { station, height } = inspectionPoints[index]
    orbit.glide({
      point: new Vector3(station - 125 + view.aft, height + view.up, (view.out || 0) * sign),
      radius: view.width / 1.2,
      theta: sign === 1 ? view.azimuth : Math.PI - view.azimuth,
      phi: Math.PI / 2 + view.tilt,
    })
    describe(index)
  }
  function fullView() {
    describe()
    orbit.glide(
      {
        point: new Vector3(),
        radius: 232,
        theta: near() === 'Port' ? -0.16 : Math.PI + 0.16,
        phi: Math.PI / 2 + 0.096,
      },
      0.86,
    )
  }
  function showTour(active) {
    button.setAttribute('aria-expanded', String(active))
    label.textContent = active ? 'Exterior' : 'Cutaway'
    list.hidden = caption.hidden = !active
    root.classList.toggle('touring', active)
    root.classList.remove('opening')
    message.hidden = true
    update()
  }
  function reveal() {
    exterior = orbit.pose()
    showTour(true)
    fullView()
    if (focusStops && document.activeElement === button) stops[0].focus({ preventScroll: true })
  }

  // At most one request and one decoded interior. Cancel can race the
  // decoder, or the user can ask to reopen before the abort has settled.
  async function fetchDeck() {
    if (loading) return
    loading = new AbortController()
    try {
      interior = await viewingModel(
        'cutaway',
        (e) => {
          if (wanted && e.total)
            label.textContent = 'Cancel · ' + Math.floor((100 * e.loaded) / e.total) + '%'
        },
        loading.signal,
      )
      interior.visible = false
      aircraft.add(interior)
    } catch {
      if (!loading.signal.aborted) {
        wanted = false
        showTour(false)
        message.textContent = 'Couldn’t load the interior.'
        message.hidden = false
        label.textContent = 'Retry cutaway'
      }
    } finally {
      loading = null
    }
    if (!wanted) return
    if (interior) reveal()
    else fetchDeck()
  }
  function toggle(event) {
    hideTime()
    focusStops = !event?.detail
    wanted = !wanted
    if (wanted) {
      if (interior) return reveal()
      root.classList.add('opening')
      message.textContent = 'Loading cutaway…'
      message.hidden = false
      label.textContent = 'Cancel'
      fetchDeck()
    } else {
      loading?.abort()
      if (exterior) orbit.glide(exterior)
      exterior = null
      showTour(false)
    }
  }

  button.onclick = toggle
  for (const [index, stop] of stops.entries()) {
    stop.dataset.stop = index
    stop.querySelector('span').textContent = inspectionPoints[index].name
    stop.onclick = () => visit(index)
  }
  function manual() {
    if (!exterior) return
    for (const stop of stops) stop.setAttribute('aria-pressed', 'false')
    caption.hidden = true
  }
  function reset() {
    if (exterior) fullView()
    else orbit.reset()
  }
  function key(e) {
    const k = e.key.toLowerCase()
    if (k === 'c' || (k === 'escape' && wanted)) {
      if (!e.repeat) {
        button.focus({ preventScroll: true })
        toggle()
      }
    } else if (exterior && /^[1-4]$/.test(k)) {
      if (!e.repeat) visit(Number(k) - 1)
    } else if (k === 'r' || k === 'home') {
      hideTime()
      if (!e.repeat) reset()
    } else return false
    return true
  }
  return { update, key, reset, manual }
}
