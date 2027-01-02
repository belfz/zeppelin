import * as T from 'three'
import { hudHidden } from '../../hud-visibility.js'
import { alignSight, sightLine } from './sight-line.js'
import './sight.css'

function reticle() {
  // A light etched stroke over a dark hair stays visible across the white
  // cross, bright river, shadowed grass and the night-time field lights.
  return `<svg viewBox="-100 -100 200 200" aria-hidden="true">
    <defs>
      <path id="s04-arm" d="M0-94V-14 M-3-24h6 M-3-36h6 M-5-48h10 M-3-60h6 M-3-72h6"/>
      <g id="s04-wires">
        <use href="#s04-arm"/><use href="#s04-arm" transform="rotate(90)"/>
        <use href="#s04-arm" transform="rotate(180)"/><use href="#s04-arm" transform="rotate(270)"/>
        <path d="M-7 0H7M0-7V7"/>
      </g>
    </defs>
    <circle r="94" fill="none" stroke="#ffe8bdbc" stroke-width="4" stroke-dasharray="1.2 11.105" transform="rotate(-.36)"/>
    <g class="finder" fill="none">
      <circle r="9" stroke="#1b231f" stroke-width="2.6" stroke-dasharray="6.14 8"/>
      <circle r="9" stroke="#ffdb8d" stroke-width="1.1" stroke-dasharray="6.14 8"/>
    </g>
    <use href="#s04-wires" stroke="#0d181b" stroke-width="2.4" opacity=".92"/>
    <use href="#s04-wires" stroke="#fff4d6" stroke-width="1"/>
    <path d="M-8-96 -5-91 0-96 5-91 8-96" fill="none" stroke="#ffda91" stroke-width="2"/>
    <path class="rim" d="M-9-74 0-87 9-74 0-77Z" fill="#ffcc5e" stroke="#171e1d" stroke-width="1.8"/>
  </svg>`
}

function optics(renderer, terrain) {
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 8000)
  camera.name = 'S04 · vertical'
  // Stay on the GPU. A circular blit leaves colour and depth outside
  // the glass intact. No second canvas, readback or full ship redraw.
  const target = new T.WebGLRenderTarget(384, 384, { colorSpace: T.SRGBColorSpace })
  target.texture.name = 'S04 Drop Sight'
  const lens = new T.Mesh(
    new T.CircleGeometry(1, 96),
    new T.MeshBasicMaterial({
      map: target.texture,
      toneMapped: false,
      depthTest: false,
      depthWrite: false,
    }),
  )
  const screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  screen.position.z = 1
  const viewport = new T.Vector4()
  return (run, frame, rect) => {
    alignSight(camera, run.ship, frame)
    const previous = renderer.getRenderTarget()
    const { autoClear } = renderer
    const reset = renderer.info.autoReset
    renderer.getViewport(viewport)
    try {
      renderer.info.autoReset = false
      renderer.setRenderTarget(target)
      terrain.renderField(camera)
      renderer.setRenderTarget(previous)
      renderer.setViewport(rect.left, viewport.w - rect.bottom, rect.width, rect.height)
      renderer.autoClear = false
      renderer.render(lens, screen)
    } finally {
      if (renderer.getRenderTarget() !== previous) renderer.setRenderTarget(previous)
      renderer.setViewport(viewport)
      renderer.autoClear = autoClear
      renderer.info.autoReset = reset
    }
  }
}

export function dropSight(parent, renderer) {
  const el = document.createElement('div')
  el.id = 'drop-sight'
  el.hidden = true
  el.role = 'img'
  el.setAttribute('aria-label', 'S04 Drop Sight · Bow up · Crosshair under the hatch')
  el.innerHTML = reticle()
  parent.append(el)
  const rim = el.querySelector('.rim')
  const finder = el.querySelector('.finder')
  let draw, rect
  window.addEventListener('resize', () => {
    rect = null
  })
  return (run, terrain) => {
    const frame = sightLine(run)
    if (!frame || hudHidden()) {
      if (!el.hidden) el.hidden = true
      return
    }
    if (el.hidden || !rect) {
      el.hidden = false
      rect = el.getBoundingClientRect()
    }
    const { right, down, radius } = frame
    const distance = Math.hypot(right, down)
    const off = distance > 0.94
    rim.style.display = off ? '' : 'none'
    if (off) rim.style.rotate = Math.atan2(right, -down) + 'rad'
    // Bracket the little painted disc on a wide view. Retire the marks
    // when the real cross is large enough, or under the centre wire.
    const find = radius > 340 && distance < 0.9 && distance > 0.14
    finder.style.display = find ? '' : 'none'
    if (find) finder.setAttribute('transform', 'translate(' + 100 * right + ' ' + 100 * down + ')')
    draw ??= optics(renderer, terrain)
    draw(run, frame, rect)
  }
}
