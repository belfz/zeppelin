import { loadArt } from './passage/load-art.js'
import { propellers } from './propellers.js'
import { boarding } from './boarding.js'
import { cabinMirror } from './cabin-mirror.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createDeckLighting } from './deck-lighting.js'
import { attitude } from './ship-shadows.js'
import { createSky } from './sky.js'
import { runningLights } from './position-lights.js'
import { assignLayers, countrysideLayer, distantExterior, horizonLayer, visibleLayers } from './visibility.js'
import { batchSeating } from './seating.js'
import { naturalLight } from './natural-light.js'

function linen(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `
    float angle=vMapUv.y*6.2831853;
    float top=cos(angle);
    // Indirect sky light falls off toward the keel.
    outgoingLight*=mix(vec3(.39,.46,.54),vec3(1.15,1.12,1.06),smoothstep(-.96,.5,top));
    outgoingLight*=1.+.037*sin(angle*36.);
    #include <opaque_fragment>`,
  )
}
async function loadShip(progress) {
  const loader = new GLTFLoader()
  const data = document.querySelector('#model-gzip')
  if (!data) return loader.loadAsync('/aurelia.glb', (e) => {
    if (e.total) progress.value = e.loaded / e.total
  })
  // Decode whole base64 quartets in small blocks. Release the DOM copy
  // before parsing the GLB and never construct a second, uncompressed URL.
  const source = data.textContent
  data.remove()
  let offset = 0
  const stream = new ReadableStream({
    pull(controller) {
      const chunk = source.slice(offset, offset + 262144)
      if (!chunk) return controller.close()
      if (Uint8Array.fromBase64) controller.enqueue(Uint8Array.fromBase64(chunk))
      else {
        const bytes = atob(chunk)
        const block = new Uint8Array(bytes.length)
        for (let i = 0; i < bytes.length; i++) block[i] = bytes.charCodeAt(i)
        controller.enqueue(block)
      }
      offset += chunk.length
      progress.value = offset / source.length
    },
  })
  const glb = await new Response(stream.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  return loader.parseAsync(glb, '')
}

export async function makeWorld(renderer, progress) {
  const scene = new T.Scene()
  const [gltf, map, clouds, nav, moonMap, catalog] = await Promise.all([
    loadShip(progress),
    new T.TextureLoader().loadAsync('/alps.jpg'),
    new T.TextureLoader().loadAsync('/clouds.jpg'),
    fetch('/deck.json').then((r) => r.json()),
    new T.TextureLoader().loadAsync('/moon.jpg'),
    fetch('/stars.json').then((r) => r.json()),
  ])
  const ship = gltf.scene
  batchSeating(ship)
  const compass = ship.getObjectByName('Helm_compass_card')
  const sky = createSky(map, clouds, moonMap, catalog)
  const { backdrop } = sky
  scene.add(ship, backdrop)
  const environment = new T.WebGLCubeRenderTarget(64, { type: T.HalfFloatType })
  const skyProbe = new T.CubeCamera(0.1, 1500, environment)
  skyProbe.layers.enable(horizonLayer)
  scene.environment = environment.texture
  const rotors = [],
    panels = [],
    inside = [],
    glazing = new Set(),
    linenMaterials = new Set()
  for (const node of ship.children) {
    if (node.name.startsWith('Rotor')) rotors.push(node)
    if (node.name.startsWith('Removable') || node.name.startsWith('Gallery_windows')) panels.push(node)
    if (/^(Cell|Ring|Cargo)/.test(node.name) || node.name.includes('Lining')) inside.push(node)
  }
  // Keep the shipped manifest intact. Only the live geometry and collision
  // list change when a consignment is taken off the ship.
  const freight = new Map()
  for (const node of ship.children) {
    const id = node.userData.consignment
    if (!id) continue
    const footprint = nav.furniture.find((item) => item.consignment === id)
    if (!footprint || freight.has(id)) throw Error('Invalid load ' + id)
    freight.set(id, { node, footprint })
  }
  function setLoaded(id, loaded) {
    const { node, footprint } = freight.get(id)
    if (loaded === (node.parent === ship)) return
    // Walking bins are keyed by array identity. Publish a new list for both
    // transitions so a reloaded crate blocks the same path immediately.
    if (loaded) {
      ship.add(node)
      nav.furniture = [...nav.furniture, footprint]
    } else {
      ship.remove(node)
      nav.furniture = nav.furniture.filter((item) => item !== footprint)
    }
    deckLighting.geometryChanged()
  }
  const deckLighting = createDeckLighting(renderer, ship, nav.electrical, invalidate)
  const glow = { value: new T.Vector2() }
  const stats = Object.assign(deckLighting.stats, { sky: 0, rooms: 0 })
  const lounge = room(-49, nav.floor + 1.26, 7.8)
  const helm = room(-81, nav.bridge.floor + 1.46, 0)
  const rooms = [lounge, helm]
  ship.traverse((node) => {
    if (!node.isMesh) return
    const m = node.material
    for (const map of [m.map, m.normalMap, m.roughnessMap]) {
      if (map) map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    }
    if (!m.isMeshStandardMaterial) return
    if ((m.userData.loungeReflection && !m.defines.ENCLOSED) || m.name === 'Panorama glass')
      lounge.materials.add(m)
    if ((m.defines.HELM && m.metalness >= 0.15) || m.name === 'Bridge glass') helm.materials.add(m)
    if (m.name === 'Instrument crystal') {
      // The crystal is outside the opaque needle and its recessed card.
      // Reflect the windows in the same local probe as the bezel.
      helm.materials.add(m)
      m.depthWrite = false
      m.forceSinglePass = true
    }
    if (m.name === 'Glazing') m.envMapIntensity = 1.6
    if (m.name === 'Panorama glass' || m.name === 'Bridge glass') {
      m.depthWrite = false
      glazing.add(m)
    }
    if (m.name === 'Panorama glass' && !m.defines.PORT_GLOW) {
      // A single pane material spans both sides of the hull.
      m.defines.PORT_GLOW = 1
      m.onBeforeCompile = (shader) => {
        shader.uniforms.windowGlow = glow
        shader.vertexShader =
          'varying float sideZ;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nsideZ = position.z;',
          )
        shader.fragmentShader =
          'varying float sideZ; uniform vec2 windowGlow;\n' +
          shader.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= sideZ > 0. ? windowGlow.x : windowGlow.y;',
          )
      }
    }
    if (m.name === 'Doped linen') {
      linenMaterials.add(m)
      m.bumpMap = m.map
      m.bumpScale = 0.014
      if (!m.defines.LINEN) {
        m.defines.LINEN = 1
        const base = m.onBeforeCompile
        m.onBeforeCompile = (shader) => {
          base(shader)
          linen(shader)
        }
      }
    }
  })
  // Keep the original in memory for reversible quality changes. Only one
  // resolution is bound on the GPU. No second atlas or decoder in the HTML.
  const full = [...linenMaterials][0].map
  let reduced
  function textureQuality(economy) {
    if (economy && !reduced) {
      const canvas = document.createElement('canvas')
      canvas.width = full.image.width / 2
      canvas.height = full.image.height / 2
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(full.image, 0, 0, canvas.width, canvas.height)
      reduced = full.clone()
      reduced.source = new T.Source(canvas)
      reduced.needsUpdate = true
    }
    const next = economy ? reduced : full
    const old = [...linenMaterials][0].map
    if (next === old) return
    for (const material of linenMaterials) material.bumpMap = material.map = next
    old.dispose()
    if (!economy) reduced = null
    invalidate()
  }
  assignLayers(ship)
  const spin = propellers(rotors)
  const signals = runningLights(ship)
  const transfers = ship.getObjectByName('Helm_navigation_chart').material
  transfers.emissiveMap = transfers.map
  transfers.emissive.setHex(0xff9a52)

  const sun = new T.DirectionalLight(0xffe6c6, 3)
  sun.position.set(-102, 118, 64)
  const ambient = new T.HemisphereLight(0xe1ecff, 0xd4c0ac, 1)
  const edge = new T.DirectionalLight(0xffe2b9, 0.65)
  edge.position.set(1, 1, -1)
  const moonlight = new T.DirectionalLight(0xbcdcff, 0)
  scene.add(sun, ambient, edge, moonlight)
  const reflectCabin = cabinMirror(renderer, scene, ship, stats, nav)

  // Reuse the cube and PMREM scratch buffers. Relight one room at a time
  // with the physical hull closed and without sampling its own previous image.
  const target = new T.WebGLCubeRenderTarget(128)
  const probe = new T.CubeCamera(0.05, 1650, target)
  const filter = new T.PMREMGenerator(renderer)
  function room(x, y, z) {
    return { position: new T.Vector3(x, y, z), materials: new Set(), radiance: null, dirty: true }
  }
  function invalidate() {
    for (const room of rooms) room.dirty = true
    previousSky = null
  }
  function capture(room, mode) {
    const hidden = panels.filter((panel) => !panel.visible)
    for (const panel of hidden) panel.visible = true
    for (const m of room.materials) m.envMap = null
    probe.layers.mask = visibleLayers('interior', room.position)
    probe.layers.enable(horizonLayer)
    probe.position.copy(room.position)
    backdrop.position.copy(probe.position)
    probe.update(renderer, scene)
    room.radiance = filter.fromCubemap(target.texture, room.radiance)
    for (const m of room.materials) {
      m.envMap = room.radiance.texture
      m.envMapIntensity = m.transparent ? 0.43 : 0.84
    }
    for (const panel of hidden) panel.visible = false
    room.mode = mode
    room.dirty = false
    stats.rooms++
  }
  function configure(mode) {
    const walk = mode === 'interior'
    deckLighting.enable(mode !== 'exterior')
    // Exterior glazing uses the sky. Detach the room maps without discarding
    // them. Changes to lighting, geometry and sky still invalidate the cache.
    for (const room of rooms) {
      if (mode === 'exterior') {
        for (const m of room.materials) m.envMap = null
      } else if (walk && room.mode === mode && !room.dirty) {
        for (const m of room.materials) m.envMap = room.radiance.texture
      } else room.dirty = true
    }
    for (const node of inside) node.visible = mode !== 'exterior'
    for (const node of panels) node.visible = mode !== 'exterior' || !node.name.includes('Lining')
    for (const pane of glazing) {
      const seeInside = walk || (mode === 'cutaway' && pane.name === 'Panorama glass')
      pane.opacity = seeInside ? 0.12 : 0.89
    }
    previousSky = null
  }
  const warm = new T.Color(0xff9451)
  const noon = new T.Color(0xffeed9)
  const cool = new T.Color(0x9ebaea)
  const skyWhite = new T.Color(0xe1ecff)
  let previousBlackout, previousSky, capturedLight, capturedSky, lastDensity, previousOpenAir
  const access = boarding(ship, nav, deckLighting)
  const freightArt = loadArt(ship, nav, freight, deckLighting)
  let nextProbe = 0,
    lastProbe
  const lastDirection = new T.Vector3()

  // Keep the distant lighting cheap during accelerated time. Both probes
  // are static between appreciable changes in brightness or colour.
  function changed(a, b) {
    return !b || ['diffuse', 'lunar', 'sunset'].some((key) => Math.abs(a[key] - b[key]) > 0.12)
  }
  function illuminate(sample, mode, openAir) {
    const walk = mode === 'interior'
    const shelter = walk ? 1 - openAir : 0
    const light = naturalLight(sample)
    const { daylight, diffuse, solar, lunar } = light
    sky.update(sample, light, renderer.getPixelRatio())
    const tilt = attitude(sample)
    backdrop.quaternion.copy(tilt)
    sun.position.fromArray(sample.sun.direction).applyQuaternion(tilt)
    sun.color.copy(warm).lerp(noon, daylight)
    sun.intensity = 3.27 * solar
    moonlight.position.fromArray(sample.moon.direction).applyQuaternion(tilt)
    moonlight.intensity = 0.135 * lunar
    edge.intensity = T.MathUtils.lerp(0.64, 0.1, shelter) * diffuse
    ambient.color.copy(cool).lerp(skyWhite, diffuse)
    ambient.intensity = T.MathUtils.lerp(0.031 + 0.7 * diffuse + 0.054 * lunar, 0.58 + 0.87 * diffuse, shelter)
    scene.environmentIntensity = T.MathUtils.lerp(0.65, 0.28, shelter)
    const { settings, circuits } = deckLighting
    if (settings.override && !circuits.tripped) glow.value.setScalar(settings.lamps / 100)
    else glow.value.set(0.75 * circuits.level('lounge'), 0.75 * circuits.level('dining'))
    for (const pane of glazing) {
      const power = pane.name === 'Panorama glass' ? 1 : 0.75 * circuits.level('bridge')
      if (pane.name === 'Bridge glass' && walk) {
        pane.opacity = .035 + .085 * diffuse
        pane.envMapIntensity = .08 + .92 * diffuse
      } else pane.envMapIntensity = 1
      pane.emissive.setHex(0xffbf73)
      pane.emissiveIntensity = mode === 'exterior' && !circuits.tripped ? power * (1 - diffuse) * 0.78 : 0
    }
    const direction = solar > 0 ? sun.position : moonlight.position
    const rotated =
      !capturedSky ||
      ['heading', 'pitch', 'roll'].some((key) => Math.abs(capturedSky[key] - sample[key]) >= 3)
    if (rotated || changed(light, capturedLight) || lastDirection.distanceToSquared(direction) > 0.025) {
      ship.visible = false
      skyProbe.position.copy(backdrop.position)
      skyProbe.update(renderer, scene)
      ship.visible = true
      stats.sky++
      capturedLight = light
      capturedSky = sample
      lastDirection.copy(direction)
      for (const room of rooms) room.dirty = true
    }
    deckLighting.follow({ light, color: sun.color, sun: sun.position, moon: moonlight.position })
  }
  function update(mode, camera, dt, sample, shipState, openAir = 0) {
    signals(camera, mode, deckLighting.circuits.tripped ? 90 : sample.sun.geometric)
    transfers.emissiveIntensity = .42 * deckLighting.circuits.level('instruments')
    compass.rotation.x = T.MathUtils.degToRad(sample.heading)
    const distance = camera.position.length()
    camera.layers.mask = visibleLayers(mode, camera.position, distance)
    if (shipState) camera.layers.enable(countrysideLayer)
    const station = camera.position.x + 125
    const onDeck = station >= 55 && station <= 103
    const atHelm = station < 67
    // During the yard turn the near interior projections would otherwise
    // redraw almost every frame even with those rooms outside the view.
    const distant = shipState && mode === 'exterior' && distantExterior(camera.position, distance)
    deckLighting.setView(!distant && (mode !== 'interior' || onDeck), !distant && (mode !== 'interior' || atHelm))
    if (previousBlackout !== deckLighting.circuits.tripped || previousSky !== sample ||
        previousOpenAir !== openAir || lastDensity !== renderer.getPixelRatio()) {
      lastDensity = renderer.getPixelRatio()
      illuminate(sample, mode, openAir)
      previousOpenAir = openAir
      previousSky = sample
      previousBlackout = deckLighting.circuits.tripped
    }
    // The room reflections must see the same airscrew state as the main
    // view, including the first warm-up capture before the title sky changes.
    spin(dt, shipState, nav.access.moored)
    const now = performance.now()
    if (mode !== 'exterior' && now >= nextProbe) {
      const near = station < 55 ? helm : lounge
      const other = near === helm ? lounge : helm
      const both = mode === 'cutaway' || (onDeck && atHelm)
      const room =
        both && other.dirty && lastProbe === near ? other : near.dirty ? near : other.dirty ? other : null
      // A room with no visible reflective surfaces can wait until approach.
      if (room && (mode === 'cutaway' || (room === helm ? atHelm : onDeck))) {
        capture(room, mode)
        lastProbe = room
        nextProbe = now + 120
      }
    }
    backdrop.position.copy(camera.position)
    reflectCabin(mode, camera)
    if (mode === 'cutaway') {
      for (const node of panels)
        node.visible = node.name.endsWith('Port') ? camera.position.z < 0 : camera.position.z >= 0
    }
  }
  // The first passenger view needs the six-face lounge reflection, material
  // variants for the main framebuffer, and the shared washstand mirror. Submit
  // these under the loading cover instead of stalling the first walk from aft.
  function prepareInterior(sample, passage) {
    configure('interior')
    const camera = new T.PerspectiveCamera(85, 2, 0.04, 1650)
    camera.rotation.y = Math.PI / 2
    const viewport = renderer.getViewport(new T.Vector4())
    try {
      // Only the main view is tiny. The probes use their own render targets.
      renderer.setViewport(0, 0, 8, 4)
      const aftRoom = Math.max(...nav.passengerRooms.map((room) => room.station))
      const positions = passage ? [[42.12, nav.bridge.floor, -.34]] : [[103], [aftRoom + 1.5]]
      if (passage) nextProbe = 0
      for (const [station, floor = nav.floor, z = 0] of positions) {
        camera.position.set(station - 125, floor + 1.66, z)
        update('interior', camera, 0, sample, passage)
        renderer.render(scene, camera)
      }
    } finally {
      renderer.setViewport(viewport)
    }
  }
  const hubs = rotors.map(({ position }) => ({ x: position.x + 125, y: -position.z }))
  return { scene, ship, nav, access, freightArt, hubs, configure, prepareInterior, update, deckLighting, setLoaded, textureQuality }
}
