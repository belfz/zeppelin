// A continuous camera move over the fourth save. Both views use the
// very same scene, time, sky and exposure. The inset is a second camera
// for the review film only. Use --record for all 26 seconds at 30 Hz.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { watch, captureLoop } from './night-watch-fixture.mjs'

const record = process.argv.includes('--record')
const out = 'artifacts/lounge/eclipse/' + (record ? 'film' : 'proofs')
mkdirSync(out, { recursive: true })

function rig() {
  const { T, camera, renderer, controls, passage, ship, eyes } = lounge
  const scene = ship.parent
  const { clock } = passage.trip
  const field = document.querySelector('#adaptation')
  field.value = 'adaptive'
  field.dispatchEvent(new Event('change'))
  renderer.setAnimationLoop(null)
  controls.enableDamping = false
  let backdrop
  scene.traverse((node) => {
    if (node.material?.uniforms?.shipToGalactic) backdrop = node.parent
  })
  const view = renderer.domElement
  const { width: w, height: h } = view
  const ctx = document.createElement('canvas').getContext('2d')
  ctx.canvas.width = w
  ctx.canvas.height = h
  ctx.imageSmoothingQuality = 'high'
  const scope = new T.PerspectiveCamera(2.6, w / h, 0.5, 1650)
  const ray = new T.Vector3()
  let stamp = performance.now()
  const draw = () => window.frameCallback((stamp += 1000 / 30))
  const noon = Date.parse('1999-08-11T10:38:00Z')
  window.take = (t) => {
    const dt = t * 2 - 1
    // Slow down at the two internal contacts, without skipping any phase.
    const ms = noon + Math.round(1000 * (117 * dt + 3300 * dt ** 7))
    clock.setCalendar(ms)
    const a = -0.78 + 1.57 * (0.5 - 0.5 * Math.cos(t * Math.PI))
    const y = Math.sin(t * Math.PI)
    const d = 280 - 20 * y
    controls.target.set(0, 4, 0)
    camera.position.set(d * Math.sin(a), 56 - 60 * y, d * Math.cos(a))
    controls.update()
    if (!t) for (let i = 0; i < 36; i++) draw()
    draw()
    if (clock.utcMs !== ms || eyes.mode !== 'adaptive')
      throw Error('Capture drift ' + (clock.utcMs - ms) + ' ms, ' + eyes.mode)
    ctx.drawImage(view, 0, 0)
    ray.fromArray(lounge.sky.sun.direction).applyQuaternion(backdrop.quaternion)
    scope.position.copy(camera.position)
    scope.up.set(0, 1, 0).applyQuaternion(backdrop.quaternion)
    scope.lookAt(ray.add(scope.position))
    renderer.render(scene, scope)
    // Keep the UTC stamp and optical inset clear of the ship.
    ctx.save()
    ctx.scale(w / 1600, w / 1600)
    ctx.beginPath()
    ctx.arc(1440, 158, 118, 0, Math.PI * 2)
    ctx.fillStyle = '#091626'
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = '#e2c896'
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(1440, 158, 112, 0, Math.PI * 2)
    ctx.clip()
    ctx.drawImage(view, (w - h) / 2, 0, h, h, 1328, 46, 224, 224)
    ctx.restore()
    ctx.save()
    ctx.scale(w / 1600, w / 1600)
    ctx.fillStyle = 'rgba(7,22,35,.87)'
    ctx.beginPath()
    ctx.roundRect(42, 40, 238, 84, 12)
    ctx.fill()
    ctx.fillStyle = '#f2d293'
    ctx.font = '800 14px "Manrope Variable"'
    ctx.letterSpacing = '1px'
    ctx.fillText('HOCHGRAT  ·  11 AUG 1999', 61, 69)
    ctx.font = '700 25px "Manrope Variable"'
    ctx.fillStyle = '#fff9e9'
    ctx.fillText(new Date(ms).toISOString().slice(11, 19) + ' UTC', 60, 103)
    ctx.restore()
    return [
      ctx.canvas.toDataURL('image/jpeg', 0.97).split(',')[1],
      lounge.sky.sun.eclipse?.obscuration ?? 0,
    ]
  }
}

await watch(
  async (page) => {
    await page.keyboard.press('1')
    await page.waitForSelector('[data-mode=exterior][aria-pressed=true]')
    await page.evaluate(rig)
    const count = record ? 780 : 15
    const coverage = []
    for (let i = 0; i < count; i++) {
      const [image, fraction] = await page.evaluate((t) => take(t), i / (count - 1))
      writeFileSync(out + '/' + String(i).padStart(4, '0') + '.jpg', Buffer.from(image, 'base64'))
      coverage.push(fraction)
      if (i % 90 === 0 || i === count - 1) console.log(i + 1, count, fraction.toFixed(5))
    }
    assert.ok(coverage[0] < 0.35 && coverage.at(-1) < 0.35 && coverage[Math.floor(count / 2)] === 1)
  },
  { setup: captureLoop, save: 'docs/sky/eclipse/04-hochgrat.json' },
)
