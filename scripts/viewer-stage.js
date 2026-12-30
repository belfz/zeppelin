// Matched asset review build only. Use the same camera, lights, sky,
// exposure and exposure discs for both sides of each comparison.
import * as T from 'three'
import { makeWorld } from '../src/world.js'
import { VoyageClock } from '../src/voyage-clock.js'
import { skyAt } from '../src/astronomy.js'
import { propellers } from '../src/propellers.js'
import { runningLights } from '../src/position-lights.js'
import { viewingModel, openPanels } from '../src/viewer/model.js'

const canvas = document.querySelector('canvas')
const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
renderer.toneMapping = T.LinearToneMapping
const camera = new T.PerspectiveCamera(30, canvas.width / canvas.height, 0.08, 1700)
const [world, ship, interior] = await Promise.all([
  makeWorld(renderer, {}),
  viewingModel('exterior'),
  viewingModel('cutaway'),
])
const { scene } = world
const signal = runningLights(ship)
const rotors = ship.children.filter((n) => n.userData.rotor)
propellers(rotors)(0)
const bounds = (part) => new T.Box3().setFromObject(part)
const rig = ship.children.filter((n) => n.userData.rotor || n.userData.sector || n.userData.tailSurface)
for (const n of rig) {
  const original = world.ship.getObjectByName(n.name)
  if (
    !original ||
    n.position.distanceTo(original.position) > 1e-5 ||
    n.quaternion.angleTo(original.quaternion) > 1e-4
  )
    throw Error('Pivot ' + n.name)
}
const inspect = (group) => {
  const stats = { triangles: 0, materials: [], bounds: bounds(group) }
  group.traverse((o) => {
    if (!o.isMesh || o.name === 'Airscrew exposure') return
    const { index, attributes } = o.geometry
    const p = attributes.position
    if (index.count % 3 || !p.count || !attributes.normal) throw Error(o.name)
    for (const n of index.array) if (n >= p.count) throw Error('Index ' + o.name)
    for (let i = 0; i < p.count; i++) {
      if (!Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))) throw Error('Position ' + o.name)
      const normal = new T.Vector3().fromBufferAttribute(attributes.normal, i)
      if (Math.abs(normal.length() - 1) > 0.003) throw Error('Normal ' + o.name)
    }
    stats.triangles += index.count / 3
    stats.materials.push(o.material.name)
  })
  return stats
}
const deck = inspect(interior)
window.inspection = { exterior: inspect(ship), cutaway: deck, pivots: rig.length }
// Render a separate depth silhouette without the terrain or sky. Use
// identical transformed cameras on both scenes to catch seams in the hull.
const mask = new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false })
const buffer = new T.WebGLRenderTarget(canvas.width, canvas.height)
let original
function compare(mesh) {
  const review = new T.Scene()
  review.overrideMaterial = mask
  review.add(mesh)
  renderer.setRenderTarget(buffer)
  renderer.render(review, camera)
  const pixels = new Uint8Array(canvas.width * canvas.height * 4)
  renderer.readRenderTargetPixels(buffer, 0, 0, canvas.width, canvas.height, pixels)
  renderer.setRenderTarget(null)
  scene.add(mesh)
  if (mesh === world.ship) original = pixels
  else {
    let overlap = 0,
      union = 0
    for (let i = 0; i < pixels.length; i += 4) {
      if (original[i] && pixels[i]) overlap++
      if (original[i] || pixels[i]) union++
    }
    window.overlap = overlap / union
  }
}
scene.add(ship, interior)
window.draw = ({ eye, aim = [0, 0, 0], width, open = false, kind, utcMs }) => {
  const sky = skyAt(new VoyageClock({ utcMs }))
  camera.position.fromArray(eye)
  camera.near = camera.position.length() > 150 ? 0.55 : 0.08
  const target = new T.Vector3().fromArray(aim)
  camera.lookAt(target)
  camera.fov =
    2 *
    T.MathUtils.radToDeg(Math.atan((0.5 * width) / camera.position.distanceTo(target) / camera.aspect))
  camera.updateProjectionMatrix()
  ship.visible = interior.visible = false
  world.ship.visible = true
  const mode = open ? 'cutaway' : 'exterior'
  world.configure(mode)
  world.update(mode, camera, 0, sky)
  const side = open ? (eye[2] >= 0 ? 'Port' : 'Starboard') : null
  world.ship.visible = kind === 'desktop'
  ship.visible = kind === 'viewer'
  signal(camera, mode, sky.sun.geometric)
  openPanels(ship, interior, side)
  if (kind === 'desktop') interior.visible = false
  if (kind !== 'desktop') camera.layers.enableAll()
  if (kind === 'cutaway') {
    interior.visible = true
    for (const node of interior.children) node.visible = !node.userData.panel
  }
  if (!open) compare(kind === 'desktop' ? world.ship : ship)
  renderer.render(scene, camera)
  return canvas.toDataURL('image/jpeg', 0.92).split(',')[1]
}
