import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// Project the wide alpine panorama around the camera, with soft sky at the poles.
function sky(map, clouds) {
  clouds.colorSpace = T.SRGBColorSpace
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = T.MirroredRepeatWrapping
  const mesh = new T.Mesh(
    new T.SphereGeometry(1100, 64, 32),
    new T.ShaderMaterial({
      uniforms: { sky: { value: map }, clouds: { value: clouds } },
      vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      uniform sampler2D sky;
      uniform sampler2D clouds;
      varying vec3 ray;
      void main(){
        vec3 dir=normalize(ray);
        float a=atan(dir.x,-dir.z)/3.14159265;
        float el=asin(dir.y);
        float v=.485+.53*tanh(el*1.96);
        // Feather the panorama ends and avoid a derivative spike at atan's seam.
        float u=fract(a-.055)*.92+.08;
        vec2 uv=vec2(u,max(.002,v));
        vec3 c=mix(textureLod(sky,uv,0.).rgb,
                   textureLod(sky,uv-vec2(.92,0.),0.).rgb,
                   smoothstep(.92,1.,u));
        c=mix(c,vec3(.014,.064,.175),smoothstep(.72,1.52,el));
        vec2 ground=.5+.46*dir.xz/(1.-min(dir.y,0.))*1.34;
        c=mix(c,texture2D(clouds,ground).rgb,smoothstep(.32,.68,-el));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
      side: T.BackSide,
      depthWrite: false,
    }),
  )
  mesh.renderOrder = -10
  return mesh
}
// Soften the contact between the deck, walls and posts. Repeating pools of
// warm light align with the fixed lamp rows without dozens of GPU lights.
function deckLight(shader) {
  shader.vertexShader =
    'varying vec3 station;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nstation = (modelMatrix * vec4(position, 1.)).xyz;',
    )
  shader.fragmentShader =
    'varying vec3 station;\n' +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    vec3 p=vec3(station.x+125.,station.y+16.,abs(station.z));
    float low=1.-smoothstep(.0,.52,p.y);
    float wall=step(67.92,p.x)*step(p.x,90.08)*(1.-smoothstep(.0,.72,abs(p.z-5.7)));
    float edge=1.-smoothstep(.0,.45,abs(p.z-1.42));
    float a=mod(p.x-64.+1.5,3.)-1.5;
    float b=min(min(p.z,abs(p.z-3.55)),min(abs(p.z-7.36),abs(p.z-10.36)));
    float glow=exp(-1.9*(a*a+b*b))*smoothstep(2.33,3.,p.y);
    float light=exp(-.51*a*a)*smoothstep(.12,1.9,p.y);
    outgoingLight*=vec3(1.11,1.015,.91)+vec3(.49,.295,.13)*light;
    outgoingLight*=1.-.44*low*max(wall,edge);
    outgoingLight+=vec3(.94,.56,.18)*glow;
    #include <opaque_fragment>`,
    )
}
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
  const [gltf, map, clouds, nav] = await Promise.all([
    new GLTFLoader().loadAsync('/aurelia.glb', (e) => {
      if (e.total) progress.value = e.loaded / e.total
    }),
    new T.TextureLoader().loadAsync('/alps.jpg'),
    new T.TextureLoader().loadAsync('/clouds.jpg'),
    fetch('/deck.json').then((r) => r.json()),
  ])
  const ship = gltf.scene
  const backdrop = sky(map, clouds)
  scene.add(ship, backdrop)
  const env = map.clone()
  env.mapping = T.EquirectangularReflectionMapping
  env.needsUpdate = true
  scene.environment = env
  const rotors = [],
    panels = [],
    inside = [],
    glazing = new Set()
  for (const node of ship.children) {
    if (node.name.startsWith('Rotor')) rotors.push(node)
    if (node.name.startsWith('Removable')) panels.push(node)
    if (/^(Cell|Ring|Cargo)/.test(node.name) || node.name.includes('Lining')) inside.push(node)
  }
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
    if (/^(Velour|Parchment|Ivory silk|Chestnut)/.test(m.name)) m.onBeforeCompile = deckLight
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
  const local = new T.PointLight(0xffdb9e, 2.1, 5, 1.7)
  scene.add(sun, ambient, edge, local)
  const lamps = []
  for (const y of [-7.8, 0, 7.8]) {
    const light = new T.PointLight(0xffde9d, 3, 7, 1.8)
    light.position.set(-46, -13.32, y)
    lamps.push(light)
    scene.add(light)
  }
  // Capture the cabin once. Prefilter the six faces for roughness, then discard the source.
  function captureLounge() {
    const target = new T.WebGLCubeRenderTarget(128)
    const probe = new T.CubeCamera(0.05, 1650, target)
    probe.position.set(-49, nav.floor + 1.26, 7.8)
    backdrop.position.copy(probe.position)
    local.visible = false
    probe.update(renderer, scene)
    local.visible = true
    const filter = new T.PMREMGenerator(renderer)
    const radiance = filter.fromCubemap(target.texture).texture
    for (const m of reflective) {
      m.envMap = radiance
      m.envMapIntensity = 0.84
      m.needsUpdate = true
    }
    target.dispose()
    filter.dispose()
    reflective.clear()
  }
  function configure(mode) {
    const walk = mode === 'interior'
    for (const node of inside) node.visible = mode !== 'exterior'
    for (const node of panels) node.visible = mode !== 'exterior' || !node.name.includes('Lining')
    for (const pane of glazing) {
      const seeInside = walk || (mode === 'cutaway' && pane.name === 'Panorama glass')
      pane.opacity = seeInside ? 0.12 : 0.89
    }
    sun.intensity = walk ? 0.18 : 3.27
    edge.intensity = walk ? 0.1 : 0.64
    ambient.intensity = walk ? 1.45 : 0.73
    scene.environmentIntensity = walk ? 0.28 : 0.65
    local.visible = walk
    lamps.forEach((light) => (light.visible = walk))
    if (walk && reflective.size) captureLounge()
  }
  function update(mode, camera, dt) {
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
  return { scene, nav, hubs, configure, update }
}
