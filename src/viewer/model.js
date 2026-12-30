import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { linen } from '../linen.js'

export const modelFiles = {
  exterior: '/exterior.glb',
  cutaway: '/cutaway.glb',
}

// All static vertices are already in ship coordinates. Approximate the
// bounce from the passenger and cargo lights without a shadow-map pass.
// The shaded upper volume keeps the cells round at broadside scale.
function interiorLight(shader) {
  shader.vertexShader =
    'varying vec3 aboard;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\naboard = position + vec3(125.,16.,0.);',
    )
  shader.fragmentShader =
    'varying vec3 aboard;\n' +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    float deck = 1. - smoothstep(2., 11., abs(aboard.y - 1.));
    float lounge = smoothstep(61., 65., aboard.x) * (1.-smoothstep(92.,96.,aboard.x));
    float amber = .56 + .44 * cos((aboard.x - 106.) * 1.0472);
    float below = smoothstep(-3.,.5,aboard.y);
    float inboard = 1. - smoothstep(13., 18., abs(aboard.z));
    float cabinLamps = .44 + .07*cos((aboard.x-65.)*2.0944);
    float pools = (.16 + .17*amber + lounge*cabinLamps)*inboard;
    vec3 bounced = vec3(1.,.67,.37)*deck*mix(.24,1.,below)*pools;
    vec3 cool = vec3(.12,.19,.26)*deck*smoothstep(7.,14.,abs(aboard.z))*lounge*inboard;
    outgoingLight = outgoingLight * mix(.05,.17,deck)
      + diffuseColor.rgb * (bounced + cool + vec3(.022,.035,.054))
      + .8 * totalEmissiveRadiance;
    #include <opaque_fragment>
  `,
    )
}

export async function viewingModel(part, progress) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene } = await loader.loadAsync(modelFiles[part], progress)
  if (!scene.children.length) throw Error('Empty ship')
  const seen = new Set(),
    shadowed = new Map(),
    glass = []
  for (const root of scene.children) {
    const cabin = part === 'cutaway' || ['Passenger_deck', 'Wheelhouse'].includes(root.name)
    root.traverse((node) => {
      if (!node.isMesh) return
      const m = node.material
      if (m.map) m.map.anisotropy = 4
      if (cabin && !m.transparent) {
        if (!shadowed.has(m)) {
          const finish = m.clone()
          if (m.name === 'Linen backing') finish.color.multiplyScalar(0.23)
          finish.onBeforeCompile = interiorLight
          shadowed.set(m, finish)
        }
        node.material = shadowed.get(m)
        return
      }
      if (seen.has(m)) return
      seen.add(m)
      if (m.name === 'Doped linen') {
        m.bumpMap = m.map
        m.bumpScale = 0.014
        m.onBeforeCompile = linen
      }
      if (m.name === 'Glazing') m.envMapIntensity = 1.6
      if (['Bridge glass', 'Panorama glass', 'Instrument crystal'].includes(m.name)) {
        m.depthWrite = false
        m.forceSinglePass = true
        if (m.name !== 'Instrument crystal') {
          glass.push(m)
          m.opacity = 0.89
          m.emissive.setHex(0xffbf73)
          m.emissiveIntensity = 0
        }
      }
    })
  }
  scene.userData.glass = glass
  return scene
}

export function openPanels(ship, interior, side) {
  if (interior) interior.visible = !!side
  else side = null
  for (const pane of ship.userData.glass) pane.opacity = side ? 0.14 : 0.89
  for (const root of [ship, interior]) {
    if (!root) continue
    for (const node of root.children)
      if (node.userData.panel) node.visible = node.userData.panel !== side
  }
}
