// Test the printed insert behind the stock crystal, without requiring a save.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'
import { passageBrowser } from './passage-browser.mjs'

const out = 'artifacts/lounge/propulsion'
mkdirSync(out, { recursive: true })

async function inspect() {
  const { PerspectiveCamera, Vector3 } = await import('three')
  const { makeRenderer } = await import('/src/airframe-view.js')
  const { makeWorld } = await import('/src/world.js')
  const { skyAt } = await import('/src/astronomy.js')
  const { VoyageClock } = await import('/src/voyage-clock.js')
  const { Eyes, meter } = await import('/src/exposure.js')
  const { speedDial } = await import('/src/passage/speed-dial.js')
  const renderer = makeRenderer(document.querySelector('canvas'), { preserveDrawingBuffer: true })
  renderer.setSize(innerWidth, innerHeight)
  const camera = new PerspectiveCamera(28, 1, 0.04, 1650)
  const world = await makeWorld(renderer)
  world.configure('interior')
  const ship = world.ship,
    scale = speedDial(ship)
  const panel = ship.getObjectByName('Helm_consoles_and_binnacles')
  const prints = panel.children.find((node) => node.material?.name === 'Navigation transfers')
  const stock = prints.geometry,
    source = prints.material
  const chart = ship.getObjectByName('Helm_navigation_chart').material
  const maps = [chart.map, chart.emissiveMap, source.map, source.emissiveMap]
  const needle = ship.getObjectByName('Helm_airspeed_needle')
  const [x, y, z] = needle.userData.controlAxis
  const axis = new Vector3(x, z, -y)
  const neutral = needle.quaternion.clone()
  const day = skyAt(new VoyageClock())
  const night = skyAt(new VoyageClock({ utcMs: Date.UTC(1936, 5, 1, 21) }))
  const eyes = new Eyes()
  const walk = { onBridge: true, x: 40.62, y: -0.433, yaw: -Math.PI / 2, pitch: 0 }
  camera.position.copy(needle.position).addScaledVector(axis, 0.413)
  camera.lookAt(needle.position)
  let last,
    previous,
    previousVersion,
    released = 0

  function draw(limit, speed, dim = false) {
    const end = scale(limit)
    const angle = (Math.min(1, Math.abs(speed) / end) - 0.5) * 1.5 * Math.PI
    needle.quaternion.copy(neutral)
    needle.rotateOnAxis(axis, 0.83 - angle)
    const sample = dim ? night : day
    const circuits = world.deckLighting.circuits
    circuits.setMaster(!dim)
    circuits.setLevel('instruments', dim ? 0.24 : 1)
    circuits.setLevel('bridge', dim ? 0 : 1)
    world.update('interior', camera, 0, sample)
    renderer.toneMappingExposure = eyes.update(meter('interior', walk, sample, circuits), 0, true)
    renderer.render(world.scene, camera)
    const card = ship.getObjectByName('Helm_airspeed_200')
    if ([chart.map, chart.emissiveMap, source.map, source.emissiveMap].some((item, i) => item !== maps[i]))
      throw Error('Shared chart changed')
    if (!(limit > 160)) {
      if (end !== 160 || card || prints.geometry !== stock) throw Error('Stock was not restored')
      if (last && released !== 4) throw Error('Leaked insert resources')
      last = previous = null
      return end
    }
    if (end !== 200 || !card || card.layers.mask !== prints.layers.mask)
      throw Error('Missing 200 km/h insert')
    if (!card.material.defines.HELM || card.material.onBeforeCompile !== source.onBeforeCompile)
      throw Error('Insert did not follow the instrument circuit')
    const texture = card.material.map
    if (last) {
      if (texture !== last || (previous === limit && texture.version !== previousVersion))
        throw Error('Redundant insert upload')
    } else {
      const remaining = prints.geometry
      if (
        card.geometry.index.count !== 186 ||
        remaining.index.count + card.geometry.index.count !== stock.index.count
      )
        throw Error('Incorrect face count')
      const combined = [...card.geometry.index.array, ...remaining.index.array].sort()
      if (
        Array.from(stock.index.array)
          .sort()
          .some((i, j) => i !== combined[j])
      )
        throw Error('Changed original instrument geometry')
      released = 0
      for (const resource of [texture, card.material, card.geometry, remaining])
        resource.addEventListener('dispose', () => released++)
    }
    const ctx = texture.image.getContext('2d')
    const mark = (v, r) => {
      const a = (v / 200 - 0.5) * Math.PI * 1.5
      return ctx.getImageData(256 + r * Math.sin(a), 256 - r * Math.cos(a), 1, 1).data
    }
    const [red, green] = mark(limit, 209)
    const [r, g] = mark(108, 195)
    if (red < 240 || green > 150 || r > 165 || g < 185) throw Error('Wrong speed marks')
    last = texture
    previous = limit
    previousVersion = texture.version
    return end
  }

  function plate() {
    const sheet = document.createElement('canvas')
    sheet.width = 4 * 520
    sheet.height = 520
    const ctx = sheet.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    for (const [i, limit] of [122.4, 172.4, 192.4, 162.4].entries()) {
      draw(limit, limit)
      ctx.drawImage(renderer.domElement, i * 520, 0, 520, 520)
    }
    scale()
    return sheet.toDataURL('image/webp', 0.92).split(',')[1]
  }
  window.rig = { draw, plate }
}

const server = await createServer({
  plugins: [
    {
      name: 'speed-dial',
      transformIndexHtml: {
        order: 'pre',
        handler: () =>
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
  const page = await browser.newPage({ viewport: { width: 720, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForFunction(() => window.rig, undefined, { timeout: 60000 })
  for (const [name, limit, speed, dim] of [
    ['stock', 122.4, 122.4],
    ['mk1', 147.4, 147.4],
    ['mk2', 172.4, 172.4],
    ['cruise', 172.4, 108],
    ['kestrel', 192.4, 192.4],
    ['albatross', 162.4, 162.4],
    ['dim', 162.4, 108, true],
    ['downgrade', 147.4, 147.4],
    ['refit', 172.4, 130],
    ['restore', undefined, 122.4],
  ]) {
    const scale = await page.evaluate((args) => rig.draw(...args), [limit, speed, dim])
    assert.equal(scale, limit > 160 ? 200 : 160)
    await page.screenshot({ path: out + '/dial-' + name + '.png' })
    console.log(name, scale)
  }
  if (process.argv.includes('--publish')) {
    const docs = 'docs/market/propulsion'
    mkdirSync(docs, { recursive: true })
    writeFileSync(docs + '/speed-dial.webp', Buffer.from(await page.evaluate(() => rig.plate()), 'base64'))
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
