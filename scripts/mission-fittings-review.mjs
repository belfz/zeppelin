// Isolated development fixture. Use the actual airship, stationary freight
// crane, lamps, glass reflections and exposure without opening a campaign.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { createServer } from 'vite'
import { passageBrowser } from './passage-browser.mjs'

const out = 'artifacts/lounge/mission-fittings'
mkdirSync(out, { recursive: true })

async function inspect() {
  const { Box3, PerspectiveCamera, Raycaster, Vector3 } = await import('three')
  const { makeRenderer } = await import('/src/airframe-view.js')
  const { makeWorld } = await import('/src/world.js')
  const { canStand } = await import('/src/walk.js')
  const { skyAt } = await import('/src/astronomy.js')
  const { VoyageClock } = await import('/src/voyage-clock.js')
  const { Eyes, meter } = await import('/src/exposure.js')
  const { missionFittings, missionShots } = await import('/src/passage/mission-fittings.js')
  const { cargoGear } = await import('/src/passage/hoist-art.js')
  const renderer = makeRenderer(document.querySelector('canvas'), { preserveDrawingBuffer: true })
  renderer.setSize(innerWidth, innerHeight)
  const camera = new PerspectiveCamera(45, innerWidth / innerHeight, .04, 1650)
  const world = await makeWorld(renderer)
  world.configure('interior')
  world.access.express(true)
  world.access.apply(true, 5, {})
  const crane = cargoGear(world)
  crane.sync([])
  crane.dock(true)
  const fittings = missionFittings(world)
  const eyes = new Eyes()
  const day = skyAt(new VoyageClock())
  const night = skyAt(new VoyageClock({ utcMs: Date.UTC(1936, 5, 1, 21) }))
  const initial = world.ship.children.slice()
  const { walls, furniture } = world.nav
  const bridge = world.nav.bridge.walls
  const mounted = () => world.ship.children.map((o) => o.userData.fitting).filter(Boolean).sort()
  async function mount(ids) {
    await fittings.sync(ids)
    return mounted()
  }
  function draw(id, frame, dark) {
    const [eye, aim, angle] = missionShots[id][frame]
    camera.position.fromArray(eye)
    camera.lookAt(...aim)
    camera.fov = angle
    camera.updateProjectionMatrix()
    const sample = dark ? night : day
    const walk = { onBridge: eye[0] < -58, x: eye[0] + 125, y: -eye[2], yaw: 0, pitch: 0 }
    world.update('interior', camera, 0, sample)
    renderer.toneMappingExposure = eyes.update(meter('interior', walk, sample, world.deckLighting.circuits), 0, true)
    renderer.render(world.scene, camera)
  }
  function check(id) {
    if (walls !== world.nav.walls || furniture !== world.nav.furniture || bridge !== world.nav.bridge.walls)
      throw Error('A stowed fitting changed the walk map')
    if (!canStand(world.nav, 124.52, 6.9) || !canStand(world.nav, 45, .55, true))
      throw Error('Approach to fitting obstructed')
    world.ship.updateWorldMatrix(true, true)
    const ray = new Raycaster()
    ray.layers.enableAll()
    const meshes = []
    world.ship.traverseVisible((node) => {
      if (node.isMesh && !node.material.transparent) meshes.push(node)
    })
    const frames = missionShots[id]
    // Sample both legs of the path against the actual surrounding geometry.
    for (let i = 0; i <= 40; i++) {
      const j = i < 20 ? 0 : 1
      const at = (key) => new Vector3().fromArray(frames[j][key])
        .lerp(new Vector3().fromArray(frames[j + 1][key]), i / 20 - j)
      const origin = at(0)
      const delta = at(1).sub(origin)
      ray.far = delta.length() - .02
      ray.set(origin, delta.normalize())
      const hit = ray.intersectObjects(meshes, false)[0]
      if (!hit) continue
      let root = hit.object
      while (root.parent && root.parent !== world.ship) root = root.parent
      if (!root.userData.fitting) throw Error(id + ' at step ' + i + ' blocked by ' + root.name)
    }
    const result = {}
    for (const id of mounted()) {
      const obj = fittings.get(id)
      const { min, max } = new Box3().setFromObject(obj, true)
      if (obj.name.startsWith('S04_')) {
        // Deck -16, 2.302 m jumping head height. Maximum transverse reach
        // of a swinging, rotated pallet is 4.58 + .18 + 1.101 m.
        if (min.y < -13.6 || max.z > -6.4 || max.x > .4) throw Error(id + ' too close to freight')
      } else if (min.x < -80.94 || max.x > -79.06 || max.z > -.88 || max.y > -19.871) {
        throw Error(id + ' outside the chart table')
      }
      let triangles = 0, draws = 0
      obj.traverse((node) => {
        if (!node.isMesh) return
        triangles += node.geometry.index.count / 3
        draws++
        const zone = obj.name.startsWith('Helm_') ? 'HELM' : 'ENCLOSED'
        if (!node.material.transparent && !node.material.defines[zone]) throw Error('Wrong lighting ' + node.name)
      })
      result[id] = { min: min.toArray(), max: max.toArray(), triangles, draws }
    }
    return result
  }
  function remove() {
    fittings.clear()
    return !mounted().length && initial.every((o, i) => world.ship.children[i] === o)
  }
  window.rig = { mount, draw, check, remove, dispose: fittings.dispose }
}

const server = await createServer({
  plugins: [{
    name: 'mission-inspection',
    transformIndexHtml: {
      order: 'pre',
      handler: () => '<link rel="icon" href="/mark.svg"><style>body{margin:0}</style><canvas></canvas><script type="module">(' +
        inspect.toString() + ')()</script>',
    },
  }],
  server: { host: '127.0.0.1', port: 0, open: false, hmr: false, watch: null },
  logLevel: 'error',
})
const { browser } = await passageBrowser()
try {
  await server.listen()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  let requests = 0
  page.on('request', (req) => { if (req.url().endsWith('/equipment.glb')) requests++ })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForFunction(() => window.rig, undefined, { timeout: 60000 })
  const sync = (ids) => page.evaluate((ids) => rig.mount(ids), ids)
  assert.deepEqual(await sync(['sight', 'lens', 'cradle']), [])
  assert.equal(requests, 0)
  // An unload during the first lazy fetch must not resurrect hardware.
  assert.deepEqual(await page.evaluate(async () => {
    const pending = rig.mount(['camera'])
    rig.remove()
    return pending
  }), [])
  const ids = process.argv.slice(2).filter((a) => !a.startsWith('--'))
  const variants = {
    winch: ['winch'],
    sling: ['winch', 'sling'],
    cradle: ['winch', 'cradle'],
    camera: ['camera'],
    lens: ['camera', 'lens'],
  }
  for (const id of ids.length ? ids : Object.keys(variants)) {
    const active = variants[id]
    const expected = active.concat(id === 'camera' ? ['standard'] : []).sort()
    assert.deepEqual(await sync(active), expected)
    console.log(id, await page.evaluate((id) => rig.check(id), id))
    for (const frame of [0, 1, 2, ...(active.includes('camera') ? [3] : [])]) {
      await page.evaluate(([id, n]) => rig.draw(id, Math.min(2, n), n === 3), [id, frame])
      await page.screenshot({path: out + '/' + id + '-' + frame + '.png'})
    }
  }
  assert.deepEqual(await sync(['camera', 'lens', 'winch', 'cradle']), ['camera', 'cradle', 'lens', 'winch'])
  assert.deepEqual(await sync(['camera', 'winch', 'sling']), ['camera', 'sling', 'standard', 'winch'])
  assert.deepEqual(await sync(['winch', 'sling', 'cradle']), ['winch'])
  assert.equal(requests, 1)
  assert.equal(await page.evaluate(() => rig.remove()), true)
  await page.evaluate(() => rig.dispose())
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
