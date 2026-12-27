import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createDeckLighting } from './deck-lighting.js'
import { createSky } from './sky.js'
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
export async function makeWorld(renderer, progress) {
  const scene = new T.Scene()
  const [gltf, map, clouds, nav, moonMap, catalog] = await Promise.all([
    new GLTFLoader().loadAsync('/aurelia.glb', (e) => {
      if (e.total) progress.value = e.loaded / e.total
    }),
    new T.TextureLoader().loadAsync('/alps.jpg'),
    new T.TextureLoader().loadAsync('/clouds.jpg'),
    fetch('/deck.json').then((r) => r.json()),
    new T.TextureLoader().loadAsync('/moon.jpg'),
    fetch('/stars.json').then((r) => r.json()),
  ])
  const ship = gltf.scene
  const sky = createSky(map, clouds, moonMap, catalog)
  const { backdrop } = sky
  scene.add(ship, backdrop)
  const environment = new T.WebGLCubeRenderTarget(64, { type: T.HalfFloatType })
  const skyProbe = new T.CubeCamera(0.1, 1500, environment)
  scene.environment = environment.texture
  const rotors = [],
    panels = [],
    inside = [],
    glazing = new Set()
  for (const node of ship.children) {
    if (node.name.startsWith('Rotor')) rotors.push(node)
    if (node.name.startsWith('Removable')) panels.push(node)
    if (/^(Cell|Ring|Cargo)/.test(node.name) || node.name.includes('Lining')) inside.push(node)
  }
  const deckLighting = createDeckLighting(renderer, ship, captureLounge)
  const reflective = new Set()
  ship.traverse((node) => {
    if (!node.isMesh) return
    const m = node.material
    for (const map of [m.map, m.normalMap, m.roughnessMap]) {
      if (map) map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    }
    if (m.userData.loungeReflection) reflective.add(m)
    if (m.name === 'Glazing') m.envMapIntensity = 1.6
    if (m.name === 'Panorama glass' || m.name === 'Bridge glass') {
      m.depthWrite = false
      glazing.add(m)
    }
    if (m.name === 'Doped linen') {
      m.bumpMap = m.map
      m.bumpScale = 0.014
      m.onBeforeCompile = linen
    }
  })
  const sun = new T.DirectionalLight(0xffe6c6, 3)
  sun.position.set(-102, 118, 64)
  const ambient = new T.HemisphereLight(0xe1ecff, 0xd4c0ac, 1)
  const edge = new T.DirectionalLight(0xffe2b9, 0.65)
  edge.position.set(1, 1, -1)
  const moonlight = new T.DirectionalLight(0xbcdcff, 0)
  const local = new T.PointLight(0xffdb9e, 2.1, 5, 1.7)
  scene.add(sun, ambient, edge, moonlight, local)
  const lamps = []
  for (const y of [-7.8, 0, 7.8]) {
    const light = new T.PointLight(0xffde9d, 3, 7, 1.8)
    light.position.set(-46, -13.32, y)
    lamps.push(light)
    scene.add(light)
  }
  // Refresh only on first entry and committed light changes. Exclude the old
  // probe during capture so returning to a preset never accumulates reflections.
  let radiance = null
  function captureLounge() {
    for (const m of reflective) m.envMap = null
    const target = new T.WebGLCubeRenderTarget(128)
    const probe = new T.CubeCamera(0.05, 1650, target)
    probe.position.set(-49, nav.floor + 1.26, 7.8)
    backdrop.position.copy(probe.position)
    local.visible = false
    probe.update(renderer, scene)
    local.visible = true
    const filter = new T.PMREMGenerator(renderer)
    radiance = filter.fromCubemap(target.texture, radiance)
    for (const m of reflective) {
      m.envMap = radiance.texture
      m.envMapIntensity = 0.84
      m.needsUpdate = true
    }
    target.dispose()
    filter.dispose()
  }
  function configure(mode) {
    const walk = mode === 'interior'
    deckLighting.enable(mode !== 'exterior')
    for (const node of inside) node.visible = mode !== 'exterior'
    for (const node of panels) node.visible = mode !== 'exterior' || !node.name.includes('Lining')
    for (const pane of glazing) {
      const seeInside = walk || (mode === 'cutaway' && pane.name === 'Panorama glass')
      pane.opacity = seeInside ? 0.12 : 0.89
    }
    local.visible = walk
    lamps.forEach((light) => (light.visible = walk))
    previousSky = null
  }
  const warm = new T.Color(0xff9451)
  const noon = new T.Color(0xffeed9)
  const cool = new T.Color(0x9ebaea)
  const skyWhite = new T.Color(0xe1ecff)
  let previousSky, capturedLight, reflectedLight, capturedHeading

  // Keep the distant lighting cheap during accelerated time. Both probes
  // are static between appreciable changes in brightness or colour.
  function changed(a, b) {
    return !b || ['diffuse', 'lunar', 'sunset'].some((key) => Math.abs(a[key] - b[key]) > 0.12)
  }
  function illuminate(sample, mode) {
    const walk = mode === 'interior'
    const light = naturalLight(sample)
    const { daylight, diffuse, solar, lunar } = light
    sky.update(sample, light, renderer.getPixelRatio())
    sun.position.fromArray(sample.sun.direction)
    sun.color.copy(warm).lerp(noon, daylight)
    sun.intensity = (walk ? 0.18 : 3.27) * solar
    moonlight.position.fromArray(sample.moon.direction)
    moonlight.intensity = 0.135 * lunar
    edge.intensity = (walk ? 0.1 : 0.64) * diffuse
    ambient.color.copy(cool).lerp(skyWhite, diffuse)
    ambient.intensity = walk ? 0.58 + 0.87 * diffuse : 0.031 + 0.7 * diffuse + 0.054 * lunar
    scene.environmentIntensity = walk ? 0.28 : 0.65
    for (const pane of glazing) {
      const power = pane.name === 'Panorama glass' ? deckLighting.settings.lamps / 100 : 0.26
      pane.emissive.setHex(0xffbf73)
      pane.emissiveIntensity = mode === 'exterior' ? power * (1 - diffuse) * 0.78 : 0
    }
    const headingChanged = capturedHeading !== sample.heading
    if (headingChanged || changed(light, capturedLight)) {
      ship.visible = false
      skyProbe.position.copy(backdrop.position)
      skyProbe.update(renderer, scene)
      ship.visible = true
      capturedLight = light
      capturedHeading = sample.heading
      if (headingChanged) reflectedLight = null
    }
    deckLighting.follow(sample, light, sun.color)
    if (walk && changed(light, reflectedLight)) {
      captureLounge()
      reflectedLight = light
    }
  }
  function update(mode, camera, dt, sample) {
    if (previousSky !== sample) {
      illuminate(sample, mode)
      previousSky = sample
    }
    backdrop.position.copy(camera.position)
    for (const rotor of rotors) rotor.rotation.x += dt * 2.85
    if (mode === 'cutaway') {
      for (const node of panels)
        node.visible = node.name.endsWith('Port') ? camera.position.z < 0 : camera.position.z >= 0
    }
    if (mode === 'interior') {
      local.position.copy(camera.position)
      local.position.y += 0.63
      const inCar = camera.position.y < nav.floor && camera.position.x < -76
      lamps.forEach((lamp, i) => {
        if (inCar) lamp.position.set([41.3, 44, 46.2][i] - 125, -18.72, 0)
        else lamp.position.set(T.MathUtils.clamp(camera.position.x, -59, -33), -13.32, (i - 1) * 7.8)
      })
    }
  }
  const hubs = rotors.map(({ position }) => ({ x: position.x + 125, y: -position.z }))
  return { scene, nav, hubs, configure, update, deckLighting }
}
