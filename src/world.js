import { panorama } from './saloon-light.js'
import { inspectCabin } from './airframe-view.js'
import { loadArt } from './passage/load-art.js'
import { propellers } from './propellers.js'
import { boarding } from './boarding.js'
import { cabinMirror } from './cabin-mirror.js'
import * as T from 'three'
import { loadModel } from './model-loader.js'
import { createDeckLighting } from './deck-lighting.js'
import { attitude } from './ship-shadows.js'
import { curtains } from './curtains.js'
import { daylightRig, loadSky } from './daylight.js'
import band from '../assets/milky-way.webp?inline'
import binocularStars from '../assets/binocular-stars.bin?url&inline'
import { runningLights } from './position-lights.js'
import { assignLayers, cockpitLayer, countrysideLayer, distantExterior, horizonLayer, visibleLayers } from './visibility.js'
import { batchSeating } from './seating.js'
import { naturalLight } from './natural-light.js'
import { linen } from './linen.js'
import { helmPosition } from './walk.js'
import { masterSwitch } from './master-switch.js'

export async function makeWorld(renderer, progress) {
  const scene = new T.Scene()
  const lighting = daylightRig(scene)
  const display = curtains(lighting.edge)
  const [gltf, sky, nav] = await Promise.all([
    loadModel('/aurelia.glb', 'model-gzip', progress),
    loadSky(band, { curtains: display, binocularStars }),
    fetch('/deck.json').then((r) => r.json()),
  ])
  const ship = gltf.scene
  batchSeating(ship)
  masterSwitch(ship, nav)
  const compass = ship.getObjectByName('Helm_compass_card')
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
  const deckLighting = createDeckLighting(renderer, ship, nav, invalidate)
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
      m.onBeforeCompile = panorama(glow, deckLighting.holdFeed, deckLighting.watchLight, { value: ship.matrixWorld })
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

  const { sun, moonlight } = lighting
  const reflectCabin = cabinMirror(renderer, scene, ship, stats, nav)

  // Reuse the cube and PMREM scratch buffers. Relight one room at a time
  // with the physical hull closed and without sampling its own previous image.
  const target = new T.WebGLCubeRenderTarget(128)
  const probe = new T.CubeCamera(0.05, 1650, target)
  const filter = new T.PMREMGenerator(renderer)
  function room(x, y, z) {
    return { position: new T.Vector3(x, y, z), materials: new Set(), radiance: null, dirty: true }
  }
  // Retrofits arrive after the initial walk through the GLB. Keep their
  // polished surfaces on the same reflection probe as the wheel and gauges.
  function prepareInstrument(root) {
    deckLighting.prepare(root)
    root.traverse((node) => {
      if (!node.isMesh) return
      node.layers.set(cockpitLayer)
      if (node.material.metalness >= 0.15) helm.materials.add(node.material)
    })
    // A retrofit can be fitted between two otherwise identical sky samples.
    helm.dirty = true
  }
  function invalidate() {
    for (const room of rooms) room.dirty = true
    previousSky = null
  }
  let preparedField = false
  function prepareField(landscape, camera) {
    if (preparedField || !renderer.extensions.has('KHR_parallel_shader_compile')) return
    preparedField = true
    // The first view from the mast includes the unfolded stage, freight
    // rig, and a wheelhouse reflection. Prepare each new finish once per
    // output space. The reflection cube uses linear output.
    const jobs = new T.Group()
    const seen = new Set()
    function include(node) {
      if (!(node.isMesh || node.isSprite) || seen.has(node.material)) return
      seen.add(node.material)
      jobs.add(node.clone(false))
    }
    for (const root of ship.children) {
      if (
        root.userData.berthState === 'moored' ||
        /^(S04_|Helm_|Cargo_crane|Cargo_gyro)/.test(root.name)
      ) root.traverse(include)
    }
    // Local consignments use a different finish from the inspection load.
    // Even an empty hold may take one on the first order. Link its main and
    // reflection variants here, before the first view down the open aisle.
    for (const load of freightArt.finishes()) include(load)
    renderer.compile(jobs, camera, scene)
    landscape.traverse((node) => {
      if (node.layers.isEnabled(horizonLayer)) include(node)
    })
    prepareReflection(jobs)
  }
  // Start linking the two long terrain programs while the model
  // builder is assembling the settlements and the three airfields.
  function prepareSurface(surface, camera) {
    if (!renderer.extensions.has('KHR_parallel_shader_compile')) return
    renderer.compile(surface, camera, scene)
    prepareReflection(surface)
  }
  function prepareReflection(jobs) {
    const previous = renderer.getRenderTarget()
    const face = renderer.getActiveCubeFace()
    const mip = renderer.getActiveMipmapLevel()
    const view = probe.children[0]
    const mask = view.layers.mask
    try {
      view.layers.mask = visibleLayers('interior', helm.position)
      view.layers.enable(horizonLayer)
      renderer.setRenderTarget(target)
      renderer.compile(jobs, view, scene)
    } finally {
      view.layers.mask = mask
      renderer.setRenderTarget(previous, face, mip)
    }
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
      if (m.name !== 'Bridge glass') m.envMapIntensity = m.transparent ? 0.43 : 0.84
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
    // At the cut to the receiving platform, the working case has already
    // moved through S04. Keep it visible on that first exterior frame.
    for (const node of inside)
      node.visible = mode !== 'exterior' ||
        (nav.access.moored && !!node.userData.orderId && node.position.y < nav.access.secured[2])
    for (const node of panels) node.visible = mode !== 'exterior' || !node.name.includes('Lining')
    for (const pane of glazing) {
      pane.opacity = mode === 'exterior' ? 0.89 : 0.12
    }
    previousSky = null
  }
  let previousBlackout, previousSky, capturedLight, capturedSky, lastDensity, previousOpenAir
  const access = boarding(ship, nav, deckLighting)
  const freightArt = loadArt(ship, nav, freight, deckLighting)
  let nextProbe = 0,
    lastProbe
  const lastDirection = new T.Vector3()
  let capturedArc = false

  // Keep the distant lighting cheap during accelerated time. Both probes
  // are static between appreciable changes in brightness or colour.
  function eclipsePhase({ sun, moon }) {
    if (sun.eclipse?.obscuration) return sun.eclipse.obscuration === 1 ? 'total' : 'partial'
    if (moon.shadow) return moon.shadow.transmission === 0 ? 'umbra' : 'penumbra'
  }
  function changed(a, b, sample) {
    if (!b) return true
    // Always catch the last step into totality and the return to normal
    // light, even when the brightness change alone is below threshold.
    const eclipse = eclipsePhase(sample)
    if (eclipse !== eclipsePhase(capturedSky)) return true
    const threshold = eclipse ? 0.045 : 0.12
    return ['diffuse', 'lunar', 'sunset'].some((key) => Math.abs(a[key] - b[key]) > threshold)
  }
  function illuminate(sample, mode, openAir, arc, aurora) {
    const walk = mode === 'interior'
    const shelter = walk ? 1 - openAir : 0
    const light = naturalLight(sample)
    const { diffuse, solar } = light
    sky.update(sample, light, renderer.getPixelRatio())
    const tilt = attitude(sample)
    backdrop.quaternion.copy(tilt)
    lighting.set(sample, light, tilt, shelter)
    display.aim(sample, light, tilt, shelter)
    display.update(aurora)
    const { settings, circuits } = deckLighting
    if (settings.override && circuits.powered) glow.value.setScalar(settings.lamps / 100)
    else glow.value.set(0.75 * circuits.level('lounge'), 0.75 * circuits.level('dining'))
    for (const pane of glazing) {
      // The glass shader applies each room’s switch to its side of the panorama.
      const power = pane.name === 'Panorama glass' ? Number(circuits.powered) : 0.75 * circuits.level('bridge')
      if (pane.name === 'Bridge glass' && walk) {
        // Use the room probe for a faint return from the illuminated glass.
        // Keep the landscape clear even when the ceiling lamps are on.
        const lit = (1 - diffuse) * power
        pane.opacity = .035 + .085 * diffuse + .026 * lit
        pane.envMapIntensity = .08 + .35 * diffuse + .52 * lit
      } else pane.envMapIntensity = 1
      pane.emissive.setHex(0xffbf73)
      pane.emissiveIntensity = mode === 'exterior' ? power * (1 - diffuse) * 0.78 : 0
    }
    const direction = solar > 0 ? sun.position : moonlight.position
    const rotated =
      !capturedSky ||
      ['heading', 'pitch', 'roll'].some((key) => Math.abs(capturedSky[key] - sample[key]) >= 3)
    if (arc !== capturedArc || rotated || changed(light, capturedLight, sample) || lastDirection.distanceToSquared(direction) > 0.025) {
      ship.visible = false
      skyProbe.position.copy(backdrop.position)
      skyProbe.update(renderer, scene)
      ship.visible = true
      stats.sky++
      capturedLight = light
      capturedArc = arc
      capturedSky = sample
      lastDirection.copy(direction)
      for (const room of rooms) room.dirty = true
    }
    deckLighting.follow({ light, walk, color: sun.color, sun: sun.position, moon: moonlight.position })
  }
  function update(mode, camera, dt, sample, shipState, openAir = 0, aurora, tune) {
    // The real sliding leaves move even when the voyage clock stands still.
    if (mode === 'interior') deckLighting.updateDoors()
    // Refresh the static reflection probes once at the end of a fade.
    const arc = aurora?.visibility > (capturedArc ? 0.01 : 0.96)
    signals(camera, mode, deckLighting.circuits.tripped ? 90 : sample.sun.geometric)
    transfers.emissiveIntensity = .42 * deckLighting.circuits.level('instruments')
    compass.rotation.x = T.MathUtils.degToRad(sample.heading)
    const distance = camera.position.length()
    camera.layers.mask = visibleLayers(mode, camera.position, distance)
    // Resolve the real instruments through the glass until the fade ends.
    const inspection = mode === 'exterior' && inspectCabin(camera, glazing)
    if (inspection) camera.layers.enable(cockpitLayer)
    if (shipState) camera.layers.enable(countrysideLayer)
    const station = camera.position.x + 125
    const onDeck = station >= 55 && station <= 103
    const atHelm = station < 67
    // During the yard turn the near interior projections would otherwise
    // redraw almost every frame even with those rooms outside the view.
    const distant = shipState && mode === 'exterior' && distantExterior(camera.position, distance)
    deckLighting.updateHold()
    deckLighting.setView(
      !distant && (mode !== 'interior' || onDeck),
      inspection || (!distant && (mode !== 'interior' || atHelm)),
    )
    if (arc !== capturedArc || previousBlackout !== deckLighting.circuits.tripped || previousSky !== sample ||
        previousOpenAir !== openAir || lastDensity !== renderer.getPixelRatio()) {
      lastDensity = renderer.getPixelRatio()
      illuminate(sample, mode, openAir, arc, aurora)
      previousOpenAir = openAir
      previousSky = sample
      previousBlackout = deckLighting.circuits.tripped
    } else display.update(aurora)
    // The room reflections must see the same airscrew state as the main
    // view, including the first warm-up capture before the title sky changes.
    spin(dt, shipState, nav.access.moored, tune)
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
  function prepareInterior(sample, { passage, preview } = {}) {
    configure('interior')
    const camera = new T.PerspectiveCamera(85, 2, 0.04, 1650)
    const viewport = renderer.getViewport(new T.Vector4())
    try {
      // Only the main view is tiny. The probes use their own render targets.
      renderer.setViewport(0, 0, 8, 4)
      const aftRoom = Math.max(...nav.passengerRooms.map((room) => room.station))
      // One material on the washstand side of the WC is unique to the
      // mirror pass. Looking down a corridor of closed doors never links it.
      // Look from inside the room once, independently of saved door state.
      const bath = nav.passengerRooms.find(r => r.type === 'bathroom' && r.side === 'port')
      const glass = ship.children.find(n => n.userData.lookingGlass === bath.number)
      // Opening the aisle reveals local cargo and the boarding stair.
      // From the gallery the aft glazing and bracing also overlap. Draw
      // both views once here. Metal can defer native pipeline creation
      // until the first draw even after a successful compile().
      const positions = passage
        ? [[171], [67, nav.floor, 0, -1], [helmPosition.x, nav.bridge.floor, -helmPosition.y]]
        : [[103], [bath.station, nav.floor, glass.position.z, -1], [aftRoom + 1.5]]
      for (const [station, floor = nav.floor, z = 0, facing = 1] of positions) {
        if (passage) nextProbe = 0
        camera.rotation.y = facing * Math.PI / 2
        camera.position.set(station - 125, floor + 1.66, z)
        update('interior', camera, 0, sample, passage)
        // Add the extra finishes only after capturing the room reflections.
        if (preview && station === positions.at(-1)[0]) scene.add(preview)
        renderer.render(scene, camera)
      }
    } finally {
      preview?.removeFromParent()
      renderer.setViewport(viewport)
    }
  }
  const hubs = rotors.map(({ position }) => ({ x: position.x + 125, y: -position.z }))
  return { scene, ship, nav, access, freightArt, hubs, configure, prepareInterior, prepareInstrument, prepareField, prepareSurface, update, deckLighting, setLoaded, textureQuality }
}
