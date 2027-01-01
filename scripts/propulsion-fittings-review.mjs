// Run with Node for the in-game mounting and reveal checks. Append --publish
// to refresh the four comparisons from the actual ship, sky and lamp shaders.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { createServer } from 'vite'
import { passageBrowser } from './passage-browser.mjs'

const embedded = process.argv.includes('--embedded')
const inline = embedded
  ? '<script id="propulsion-gzip" type="application/octet-stream">' +
    gzipSync(readFileSync('public/propulsion.glb')).toString('base64') +
    '</script>'
  : ''
const out = 'artifacts/lounge/propulsion'
mkdirSync(out, { recursive: true })

async function inspect() {
  const { Box3, PerspectiveCamera, Raycaster, Vector3 } = await import('three')
  const { makeRenderer } = await import('/src/airframe-view.js')
  const { makeWorld } = await import('/src/world.js')
  const { canStand } = await import('/src/walk.js')
  const { skyAt } = await import('/src/astronomy.js')
  const { VoyageClock } = await import('/src/voyage-clock.js')
  const { Eyes, meter } = await import('/src/exposure.js')
  const { propulsionFittings, propulsionShots } = await import('/src/passage/propulsion-fittings.js')
  const renderer = makeRenderer(document.querySelector('canvas'), { preserveDrawingBuffer: true })
  renderer.setSize(innerWidth, innerHeight)
  const camera = new PerspectiveCamera(45, innerWidth / innerHeight, 0.04, 1650)
  const world = await makeWorld(renderer)
  world.access.express(true)
  world.access.apply(true, 5, {})
  const fittings = propulsionFittings(world)
  const eyes = new Eyes()
  const day = skyAt(new VoyageClock())
  const night = skyAt(new VoyageClock({ utcMs: Date.UTC(1936, 5, 1, 21) }))
  const initial = world.ship.children.slice()
  const resources = new Set()
  const { walls, furniture } = world.nav
  const mounted = () =>
    world.ship.children
      .map((o) => o.userData.fitting)
      .filter(Boolean)
      .sort()
  const rotor = initial.find((o) => o.name.startsWith('Rotor_'))
  async function mount(ids) {
    await fittings.sync(ids)
    return mounted()
  }
  let mode
  function draw(id, frame, blackout = false, mirror = false) {
    const [eye, aim, angle] = propulsionShots[id === 'stock' ? 'engine-1' : id][frame]
    const next = id.startsWith('tank-') ? 'interior' : 'exterior'
    if (mode !== next) {
      mode = next
      world.configure(mode)
    }
    const side = mirror ? -1 : 1
    camera.position.set(eye[0], eye[1], eye[2] * side)
    camera.lookAt(aim[0], aim[1], aim[2] * side)
    const sample = blackout ? night : day
    world.deckLighting.circuits.setMaster(!blackout)
    camera.fov = angle
    camera.updateProjectionMatrix()
    const walk = { x: eye[0] + 125, y: -eye[2], yaw: 0, pitch: 0 }
    world.update(mode, camera, 0, sample)
    fittings.update({ fuel: 3200, ship: { airspeed: 0 } })
    renderer.toneMappingExposure = eyes.update(
      meter(mode, walk, sample, world.deckLighting.circuits),
      0,
      true,
    )
    renderer.render(world.scene, camera)
  }
  function check(id) {
    if (walls !== world.nav.walls || furniture !== world.nav.furniture)
      throw Error('A fitting changed the walk map')
    for (const x of [51, 56, 61, 97, 102, 104, 106]) {
      if (!canStand(world.nav, x, 0)) throw Error('Service aisle obstructed at ' + x)
    }
    world.ship.updateWorldMatrix(true, true)
    if (id === 'stock') return
    const frames = propulsionShots[id]
    const ray = new Raycaster()
    ray.layers.enableAll()
    const meshes = []
    world.ship.traverseVisible((node) => {
      if (node.isMesh && !node.material.transparent) meshes.push(node)
    })
    const blockers = new Set()
    for (let i = 0; i <= 40; i++) {
      const j = i < 20 ? 0 : 1
      const at = (key) =>
        new Vector3()
          .fromArray(frames[j][key])
          .lerp(new Vector3().fromArray(frames[j + 1][key]), i / 20 - j)
      const origin = at(0)
      const delta = at(1).sub(origin)
      ray.far = delta.length() - 0.02
      ray.set(origin, delta.normalize())
      const hit = ray.intersectObjects(meshes, false)[0]
      if (!hit) continue
      let root = hit.object
      while (root.parent && root.parent !== world.ship) root = root.parent
      if (!root.userData.fitting) blockers.add(root.name)
    }
    const obj = fittings.get(id)
    const tank = id.startsWith('tank-')
    let draws = 0,
      triangles = 0
    obj.traverse((node) => {
      if (!node.isMesh) return
      resources.add(node.geometry)
      resources.add(node.material)
      resources.add(node.material.map)
      draws++
      triangles += node.geometry.index.count / 3
      if (Boolean(node.material.defines.ENCLOSED) !== tank) throw Error(node.name + ' lighting')
    })
    if (tank) {
      const glasses = obj.children.filter((node) => node.userData.fuelLevel)
      const second = id === 'tank-2'
      if (glasses.length !== (second ? 2 : 1)) throw Error('Wrong number of sight glasses')
      for (const fraction of [0, 0.35, 1]) {
        fittings.update({ fuel: (second ? 5300 : 4500) * fraction })
        for (const glass of glasses) {
          if (
            glass.visible !== Boolean(fraction) ||
            (fraction && Math.abs(glass.scale.y - fraction) > 1e-6)
          )
            throw Error('Tank level incorrect')
          if (!glass.material.emissiveMap || !glass.material.defines.KEEL_LAMPS)
            throw Error('Unlit sight glass')
        }
      }
      const { min, max } = new Box3().setFromObject(obj, true)
      if (max.z > -2.04 || max.x > -18.9 || min.x < -23.1 || min.y < -15.26 || max.y > -12.1)
        throw Error('Tank escaped the pipe rack ' + JSON.stringify({ min, max }))
    } else {
      const cars = obj.children
      if (cars.length !== 4 || !rotor) throw Error('Missing power cars')
      for (const car of cars) {
        const { min, max } = new Box3().setFromObject(car, true)
        const { x, z } = car.position
        const hub = world.hubs.find((h) => Math.abs(h.x - x - 128.48) < 0.001 && Math.abs(h.y + z) < 0.001)
        if (!hub || max.x > x + 2.95 || min.x < x - 4.1) throw Error(id + ' power car alignment')
        if (car.children[0].geometry !== cars[0].children[0].geometry)
          throw Error('Clones did not share the original mesh')
      }
    }
    if (id === 'clutch') {
      for (const rpm of [0, 0.25, 1, 0]) {
        fittings.update({ ship: { rpm } })
        for (const car of obj.children) {
          const lever = car.getObjectByName('Clutch_selector').rotation.z
          if (lever !== (rpm ? -0.47 : 0)) throw Error('Clutch disconnected from the drive')
        }
      }
    }
    if (id === 'governor') {
      const previous = rotor.rotation.x
      rotor.rotation.x = 1.4
      fittings.update({ ship: { airspeed: 30 } })
      for (const car of obj.children) {
        const angle = car.getObjectByName('Governor_needle').rotation.z
        const weights = car.getObjectByName('Governor_flyweights').rotation.y
        if (Math.abs(angle * car.scale.z + 0.06 * Math.PI) > 0.001 || weights !== 1.4)
          throw Error('Governor disconnected from the shaft')
      }
      rotor.rotation.x = previous
      fittings.update()
    }
    return { draws, triangles, blockers: Array.from(blockers) }
  }
  function remove() {
    fittings.clear()
    return !mounted().length && initial.every((o, i) => world.ship.children[i] === o)
  }
  async function compare(variants, frame) {
    const sheet = document.createElement('canvas')
    const width = variants.length === 3 ? 960 : 1120
    const height = (width * innerHeight) / innerWidth
    sheet.width = width * variants.length
    sheet.height = height
    const ctx = sheet.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    for (const [j, [id, ids]] of variants.entries()) {
      await mount(ids)
      draw(id, frame)
      ctx.drawImage(renderer.domElement, j * width, 0, width, height)
    }
    return sheet.toDataURL('image/webp', 0.92).split(',')[1]
  }
  async function dispose() {
    const freed = []
    for (const item of resources) item.addEventListener('dispose', () => freed.push(item))
    await fittings.dispose()
    return freed.length === resources.size && new Set(freed).size === resources.size
  }
  window.rig = { mount, draw, check, compare, remove, dispose }
}

const server = await createServer({
  plugins: [
    {
      name: 'propulsion-inspection',
      transformIndexHtml: {
        order: 'pre',
        handler: () =>
          inline +
          '<link rel="icon" href="/mark.svg"><style>body{margin:0}</style><canvas></canvas><script type="module">(' +
          inspect.toString() +
          ')()</script>',
      },
    },
  ],
  server: { host: '127.0.0.1', port: 0, open: false, hmr: false, watch: null },
  logLevel: 'error',
})
const { browser } = await passageBrowser()
try {
  await server.listen()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  let requests = 0
  const errors = []
  page.on('request', (req) => {
    if (req.url().endsWith('/propulsion.glb')) requests++
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForFunction(() => window.rig, undefined, { timeout: 60000 })
  const sync = (ids) => page.evaluate((ids) => rig.mount(ids), ids)
  assert.deepEqual(await sync(['sight', 'lens', 'cradle']), [])
  assert.equal(await page.locator('#propulsion-gzip').count(), embedded ? 1 : 0)
  assert.equal(requests, 0)
  assert.deepEqual(
    await page.evaluate(async () => {
      const pending = rig.mount(['engine-1'])
      rig.remove()
      return pending
    }),
    [],
  )
  const base = ['tank-1', 'engine-2']
  const variants = {
    stock: [],
    'engine-1': ['engine-1'],
    'engine-2': base,
    kestrel: [...base, 'kestrel'],
    clutch: [...base, 'kestrel', 'clutch'],
    albatross: [...base, 'albatross'],
    governor: [...base, 'albatross', 'governor'],
    'tank-1': ['tank-1'],
    'tank-2': ['tank-2'],
  }
  const ids = process.argv.slice(2).filter((a) => !a.startsWith('--'))
  const blockers = {}
  for (const id of ids.length ? ids : Object.keys(variants)) {
    const active = variants[id]
    assert.deepEqual(await sync(active), active.slice().sort())
    for (const n of [0, 1, 2]) {
      await page.evaluate(([id, n]) => rig.draw(id, n), [id, n])
      await page.screenshot({ path: out + '/' + id + '-' + n + '.png' })
    }
    if (['governor', 'tank-1', 'tank-2'].includes(id)) {
      await page.evaluate((id) => rig.draw(id, 2, true), id)
      await page.screenshot({ path: out + '/' + id + '-blackout.png' })
      await page.evaluate((id) => rig.draw(id, 2), id)
    }
    if (['engine-2', 'kestrel', 'governor'].includes(id)) {
      await page.evaluate((id) => rig.draw(id, 2, false, true), id)
      await page.screenshot({ path: out + '/' + id + '-starboard.png' })
    }
    const result = await page.evaluate((id) => rig.check(id), id)
    if (result?.blockers.length) blockers[id] = result.blockers
    console.log(id, result)
  }
  if (process.argv.includes('--publish')) {
    const docs = 'docs/market/propulsion'
    mkdirSync(docs, { recursive: true })
    for (const [name, ids, frame] of [
      ['engines', ['stock', 'engine-1', 'engine-2'], 1],
      ['nacelles', ['kestrel', 'albatross'], 2],
      ['accessories', ['clutch', 'governor'], 2],
      ['tanks', ['tank-1', 'tank-2'], 2],
    ]) {
      const list = ids.map((id) => [id, variants[id]])
      const data = await page.evaluate((args) => rig.compare(...args), [list, frame])
      writeFileSync(docs + '/' + name + '.webp', Buffer.from(data, 'base64'))
    }
  }
  for (const ids of [variants.governor, variants.albatross, base, variants['tank-1'], variants.stock]) {
    assert.deepEqual(await sync(ids), ids.slice().sort())
  }
  assert.equal(requests, embedded ? 0 : 1)
  assert.equal(await page.locator('#propulsion-gzip').count(), 0)
  assert.equal(await page.evaluate(() => rig.remove()), true)
  assert.equal(await page.evaluate(() => rig.dispose()), true)
  assert.deepEqual(errors, [])
  assert.deepEqual(blockers, {})
} finally {
  await browser.close()
  await server.close()
}
