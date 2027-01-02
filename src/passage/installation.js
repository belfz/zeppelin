import { CatmullRomCurve3, MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { itemById } from './catalogue.js'
import { inventory } from './fitting.js'
import { missionFittings, missionShots } from './mission-fittings.js'
import { propulsionFittings, propulsionShots } from './propulsion-fittings.js'
import { trimInstruments, trimShots } from './drop/trim-instruments.js'
import { defenceFittings, defenceShots } from './defence-fittings.js'
import { serviceFittings, serviceShots } from './service-fittings.js'

// In ship coordinates, eye, point of interest, and vertical field of view.
// The captain's orbit, walk state and input camera are never repurposed.
const originalShots = {
  lark: [
    [[8.0, -13.1, 2.85], [17.12, -12.06, 0], 43],
    [[10.14, -11.42, -1.96], [16.68, -12.15, 0], 42],
    [[12.56, -11.54, -3.58], [16.42, -12.18, 0], 38],
  ],
  'boreas-1': [
    [[-83.62, -18.96, -0.37], [-84.97, -19.27, 0.02], 48],
    [[-84.13, -19.04, 0.1], [-84.97, -19.23, -0.01], 41],
    [[-84.43, -19.05, 0.25], [-84.94, -19.23, -0.01], 41],
  ],
  'boreas-2': [
    [[-83.87, -19.02, 0.24], [-84.98, -19.23, 0.04], 44],
    [[-84.37, -19.11, 0.05], [-84.97, -19.18, -0.01], 42],
    [[-84.61, -19.08, -0.29], [-84.97, -19.18, -0.01], 38],
  ],
  sight: [
    [[-83.37, -18.92, 0.07], [-84.56, -19.32, -0.58], 48],
    [[-83.95, -19.06, -0.35], [-84.58, -19.31, -0.59], 41],
    [[-84.1, -19.15, -0.76], [-84.61, -19.35, -0.59], 37],
  ],
}

export const installations = {
  ...originalShots, ...missionShots, ...propulsionShots, ...trimShots, ...defenceShots, ...serviceShots,
}

function nacelle(id) {
  return Object.hasOwn(propulsionShots, id) && itemById(id).family !== 'tank'
}

function location(id) {
  if (id === 'lark') return 'Your Lark is ready in the cargo bay.'
  if (id === 'meter') return 'Fault meter fitted beside the helm.'
  if (id === 'spares' || id === 'bench') return itemById(id).name + ' fitted at P04 in the cargo hold.'
  if (id === 'armour') return 'Bridge armour fitted to the pilots’ cabin.'
  if (id === 'helium') return 'Helium conversion · All 16 gas cells refitted.'
  if (id === 'auto-trim' || id === 'gauge') return itemById(id).name + ' fitted at the S04 controls.'
  if (itemById(id).release === 'airframes') return itemById(id).name + ' fitted to the Lark in the cargo bay.'
  if (nacelle(id)) return itemById(id).name + ' fitted to all four engine cars.'
  const site = itemById(id).family === 'tank' ? 'starboard service bay' :
    ['cradle', 'winch', 'sling'].includes(id) ? 'cargo bay' : 'pilots’ cabin'
  return `${itemById(id).name} fitted in the ${site}.`
}

// Hardware stays aboard independently of the inspection. Each optional
// assembly owns its own loading, reuse and clean removal on a later sale.
export function shipFittings(world, scout, scope, regulator) {
  const defence = defenceFittings(world, scout)
  const modules = [
    missionFittings(world), propulsionFittings(world), trimInstruments(world),
    defence, serviceFittings(world),
  ]
  function sync(run, buyer) {
    if (run?.kind !== 'freight') {
      for (const hardware of modules) hardware.clear()
      return
    }
    const ids = new Set()
    for (const [id, state] of inventory(run.upgrades)) if (state.active) ids.add(id)
    return Promise.all(modules.map(async (hardware) => {
      try {
        await hardware.sync(ids, buyer)
        hardware.update?.(run)
      } catch (e) {
        // A missing model cannot undo a purchase or prevent another
        // assembly from finishing its own installation.
        console.warn('Fitting model unavailable', e)
      }
    }))
  }
  function subject(id, run) {
    if (id === 'lark') return scout.airframe
    if (id === 'sight') return scope(run)
    if (id === 'boreas-1' || id === 'boreas-2') return regulator(run, true)
    for (const hardware of modules) {
      const root = hardware.get(id)
      if (root) return root
    }
  }
  function update(run) {
    for (const hardware of modules) hardware.update?.(run)
  }
  return { sync, subject, update, tint: defence.tint }
}

export const orbitSeconds = 4

function path(frames) {
  const curve = (i) => new CatmullRomCurve3(frames.map((frame) => new Vector3(...frame[i])))
  const eye = curve(0), target = curve(1), aim = new Vector3()
  return (camera, t) => {
    const u = MathUtils.smoothstep(t, 0, 1)
    eye.getPoint(u, camera.position)
    camera.lookAt(target.getPoint(u, aim))
    const segment = u * (frames.length - 1)
    const i = Math.min(Math.floor(segment), frames.length - 2)
    camera.fov = MathUtils.lerp(frames[i][2], frames[i + 1][2], segment - i)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
}

export function installationTour(book, hardware, pauseClock) {
  const camera = new PerspectiveCamera(45, 1, 0.025, 75000)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const observer = { x: 0, y: 0, onBridge: false, yaw: 0, pitch: 0 }
  let visit
  function finish(fallback = false) {
    if (!visit) return
    const { panel, notice, focus, run, message, paused } = visit
    visit.animate?.(1)
    visit = null
    document.body.classList.remove('installing')
    notice.remove()
    panel.inert = false
    pauseClock(paused)
    run.clock.disconnect()
    focus?.focus({ preventScroll: true })
    if (fallback) {
      const toast = document.createElement('div')
      toast.className = 'installation-note'
      toast.setAttribute('role', 'status')
      toast.textContent = message
      panel.querySelector('.market-hint').replaceChildren(toast)
    }
  }
  async function play(run, trade, ready) {
    if (trade.action !== 'buy') return
    if (trade.id === 'lark' && run.job?.key === 'survey') {
      book.querySelector('.market-hint').textContent = 'Your Lark will board when you dock after the survey.'
      return
    }
    const id = itemById(trade.id).fitting
    if (!id) return
    const panel = book.querySelector('.market')
    const message = location(trade.id)
    const notice = document.createElement('div')
    notice.id = 'fitting-reveal'
    notice.innerHTML = `<div class="fitting-toast" role="status">${message}</div>
      <button>Skip <kbd>Esc</kbd></button>`
    const shot = visit = { run, panel, message, notice, focus: document.activeElement,
      paused: run.paused, requested: performance.now(), id }
    if (id === 'helium') {
      shot.animate = hardware.tint
      shot.animate(0)
    }
    pauseClock(true)
    panel.inert = true
    book.append(notice)
    notice.querySelector('button').onclick = () => finish()
    notice.querySelector('button').focus({ preventScroll: true })
    try {
      await ready
      if (visit !== shot) return
      const model = hardware.subject(id, run)
      if (!model?.parent || !installations[id]) return finish(true)
      shot.pose = path(installations[id])
      shot.mode = nacelle(id) || id === 'armour' ? 'exterior' : 'interior'
    } catch (e) {
      console.warn('Installation view unavailable', e)
      if (shot === visit) finish(true)
    }
  }
  function update(time) {
    if (!visit) return
    if (!visit.pose) {
      if (time - visit.requested > 3500) finish(true)
      return
    }
    // Draw the opening pose once behind the receipt. The first draw can
    // upload textures and compile a new material. Give the captain four
    // full seconds of motion after that frame has actually been submitted.
    if (visit.framed && visit.started == null) {
      visit.started = time
      document.body.classList.add('installing')
      visit.notice.classList.add('playing')
    }
    const t = visit.started == null ? 0 : (time - visit.started) / (1000 * orbitSeconds)
    if (t >= 1) return finish()
    try {
      visit.pose(camera, reduced.matches ? 0.72 : t)
      visit.animate?.(t)
      visit.framed = true
      observer.x = camera.position.x + 125
      observer.y = -camera.position.z
      observer.onBridge = camera.position.y < -18
    } catch (e) {
      console.warn('Installation camera unavailable', e)
      finish(true)
    }
  }
  return {
    play, update, skip: () => finish(), camera, observer,
    get active() { return !!visit },
    get mode() { return visit?.framed ? visit.mode : null },
  }
}
