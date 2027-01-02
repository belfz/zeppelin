import * as T from 'three'
import { RenderScale } from '../render-scale.js'
import { makeRenderer } from '../airframe-view.js'
import { tailRig } from '../airframe-rig.js'
import { loadSky } from '../daylight.js'
import band from '../../assets/milky-way-viewer.webp?inline'
import { propellers } from '../propellers.js'
import { viewingModel } from './model.js'
import { previewSky } from './lighting.js'
import { orbit } from './orbit.js'
import { showTransfer } from './transfer.js'
import { panel } from './panel.js'

export async function start(cover) {
  const ui = panel()
  const { canvas } = ui
  const label = cover.querySelector('span')
  const bar = cover.querySelector('progress')
  const renderer = makeRenderer(canvas, { powerPreference: 'default' })
  label.textContent = 'Loading exterior'
  const [ship, sky] = await Promise.all([
    viewingModel('exterior', (e) => {
      if (!e.total) return
      bar.value = e.loaded / e.total
      label.textContent =
        bar.value >= 1 ? 'Preparing the sky' : 'Loading exterior · ' + Math.floor(bar.value * 100) + '%'
    }),
    loadSky(band),
  ])
  const navigation = orbit(canvas)
  const scene = new T.Scene()
  const aircraft = new T.Group()
  aircraft.add(ship)
  scene.add(aircraft)
  const lighting = previewSky(scene, renderer, sky, ship, aircraft)
  const spin = propellers(ship.children.filter((n) => n.userData.rotor))
  const steer = tailRig(ship)
  const tour = ui.bind(navigation, lighting, ship, aircraft)
  const resolution = new RenderScale({ maxRatio: 1.65, maxPixels: 1200000, slowFrame: 35 })
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    const ratio = resolution.reset('auto', devicePixelRatio, w * h)
    renderer.setDrawingBufferSize(w, h, ratio)
    navigation.resize(w, h)
  }
  resize()
  new ResizeObserver(resize).observe(canvas)
  window.addEventListener('resize', resize)

  const engine = { rpm: 0.41, airspeed: 14, order: 14 }
  let frame = 0,
    previous,
    seconds = 0
  function draw(now) {
    const elapsed = previous === undefined ? 0 : now - previous
    previous = now
    const scale = resolution.sample(elapsed)
    if (scale) renderer.setDrawingBufferSize(canvas.clientWidth, canvas.clientHeight, scale)
    const dt = Math.min(0.09, Math.max(0, elapsed / 1000))
    if (ui.moving.checked) seconds += dt
    navigation.update(dt)
    tour.update()
    lighting.update(navigation.camera, now)
    spin(dt, engine, !ui.moving.checked)
    if (ui.moving.checked) steer(0.43 * Math.sin(seconds * 0.69), 0.35 * Math.sin(seconds * 0.53 + 0.81))
    renderer.render(scene, navigation.camera)
    frame = requestAnimationFrame(draw)
  }
  let lost = false
  function visibility() {
    cancelAnimationFrame(frame)
    previous = undefined
    if (!document.hidden && !lost) frame = requestAnimationFrame(draw)
  }
  canvas.addEventListener('webglcontextlost', () => {
    lost = true
    visibility()
    cover.hidden = false
    cover.innerHTML =
      '<span>Graphics interrupted</span><button>Reload viewer</button><button>Saved passages</button>'
    cover.lastElementChild.onclick = showTransfer
    cover.querySelector('button').onclick = () => location.reload()
  })
  if (document.hidden)
    await new Promise((resolve) =>
      document.addEventListener('visibilitychange', resolve, { once: true }),
    )
  document.addEventListener('visibilitychange', visibility)
  draw(performance.now())
  cover.hidden = true
  document.body.dataset.ready = 'viewer'
}
