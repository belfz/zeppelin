import { Group } from 'three'
import lines from '../../model/lines.json' with { type: 'json' }
import { loadModel } from '../model-loader.js'
import { itemById } from './catalogue.js'

// [eye, aim, vertical field of view], in ship-local Three axes. Both grades
// approach the same forward port car. The two kit paths end at the same
// angle to make their silhouettes easy to compare.
// prettier-ignore
const bank = [
  [[-26.36, -11.86, 29.83], [-19.32, -13.1, 21.4], 41],
  [[-24.23, -12.63, 24.34], [-19.21, -12.94, 21.4], 34],
  [[-23.09, -13.21, 22.43], [-19.49, -12.94, 21.4], 39],
]
// prettier-ignore
const cowl = [
  [[-25.27, -11.56, 31.64], [-16.52, -12.98, 21.4], 41],
  [[-21.51, -12.54, 29.11], [-16.23, -13.27, 21.4], 39],
  [[-19.64, -13.72, 28.6], [-16.7, -13.2, 21.93], 37.5],
]
// prettier-ignore
const service = [
  [[-21.8, -12.28, 27.56], [-17.4, -12.85, 22.1], 41],
  [[-19.28, -12.28, 25.32], [-18.16, -12.54, 22.77], 37],
]
// prettier-ignore
export const propulsionShots = {
  'engine-1': bank,
  'engine-2': bank,
  kestrel: cowl,
  albatross: cowl,
  clutch: [...service, [[-17.48, -12.3, 24.09], [-18.16, -12.48, 22.91], 41]],
  governor: [...service, [[-17.54, -12.17, 24.365], [-18.22, -12.4, 22.8], 40]],
  'tank-1': [
    [[-23.67, -14.36, 0.44], [-21, -14.41, -2.81], 46],
    [[-21.85, -14.12, -0.12], [-21, -14.41, -2.81], 43],
    [[-20.44, -14.1, 0], [-21, -14.31, -2.85], 43],
  ],
  'tank-2': [
    [[-23.67, -14.36, 0.84], [-21, -13.89, -2.81], 48],
    [[-21.85, -13.87, 0.55], [-21, -13.81, -2.81], 47],
    [[-20.64, -13.74, 0.61], [-21, -13.84, -2.81], 45.5],
  ],
}

// Keep the stock car, braces and airscrews intact. The four copies share
// geometry and materials. The service side faces outboard at each station.
function engineSet(model) {
  const root = new Group()
  root.name = model.name
  root.userData.fitting = model.userData.fitting
  delete model.userData.fitting
  for (const [station, offset, z] of lines.engines) {
    for (const side of [-1, 1]) {
      const car = model.clone()
      car.position.set(station - 125, z, -side * offset)
      car.scale.z = -side
      const scale = car.getObjectByName('Governor_card')
      if (scale) scale.scale.x = -side
      root.add(car)
    }
  }
  return root
}

// These two shielded lamps face the tank, beyond the reach of the ceiling
// lights. Use the same keel circuit, BRDF and exposure as the nearby fixtures.
// Only the shared tank finish receives their light.
function inspectionLamps(material, lights, circuits) {
  if (material.defines.KEEL_LAMPS) return
  const bulbs = new Float32Array(lights)
  const base = material.onBeforeCompile
  material.defines.KEEL_LAMPS = 1
  material.onBeforeCompile = (shader) => {
    shader.uniforms.keelLamps = { value: bulbs }
    shader.uniforms.keelPower = {
      get value() {
        return circuits.level('keel')
      },
    }
    shader.fragmentShader =
      'uniform vec3 keelLamps[2]; uniform float keelPower;\n' +
      shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        /* glsl */ `
        #include <lights_fragment_end>
        for (int i=0; i<2; ++i) {
          vec3 delta = keelLamps[i] - shipPosition;
          float d2 = dot(delta, delta);
          vec3 warm = vec3(1.,.75,.46)*keelPower;
          float power = 2.25/(.55+d2);
          directLight.direction = mat3(viewMatrix)*mat3(shipWorld)*normalize(delta);
          directLight.color = warm*power;
          RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
          reflectedLight.indirectDiffuse += material.diffuseColor*warm*(.076*power);
          // The opal sleeve is 98 mm across, inside the wire cage.
          if (length(delta.xz) < .054 && abs(delta.y) < .057)
            totalEmissiveRadiance += warm*1.7;
        }
      `,
      )
    // Install the native lighting first in the compiled shader so that
    // the hull shadow affects the sun, leaving these local lamps intact.
    base(shader)
  }
}

export function propulsionFittings(world) {
  const parts = new Map()
  const rotor = world.ship.children.find((o) => o.name.startsWith('Rotor_'))
  let revision = 0,
    loading,
    disposed = false

  function get(id) {
    const root = parts.get(id)
    return root?.parent === world.ship ? root : null
  }

  // Read the existing transmission angle, including its rundown at berth.
  // Never run a second clock or write to the ship's propulsion state.
  function update(run) {
    const tank = get('tank-1') ?? get('tank-2')
    if (tank && Number.isFinite(run?.fuel)) {
      const capacity = itemById(tank.userData.fitting).effect.capacity
      const fill = Math.min(1, Math.max(0, run.fuel / capacity))
      for (const part of tank.children) {
        if (!part.userData.fuelLevel) continue
        part.visible = fill > 0
        part.scale.y = fill || 1
      }
    }
    const clutch = get('clutch')
    if (clutch) {
      // The selector takes up its short throw as the drive engages.
      const throwAngle = -0.47 * Math.min(1, Math.abs(run?.ship?.rpm || 0) * 4)
      for (const car of clutch.children) car.getObjectByName('Clutch_selector').rotation.z = throwAngle
    }
    const governor = get('governor')
    if (!governor) return
    const speed = Math.min(200, 3.6 * Math.abs(run?.ship?.airspeed || 0))
    const angle = (0.5 - speed / 200) * 1.5 * Math.PI
    for (const car of governor.children) {
      car.getObjectByName('Governor_needle').rotation.z = angle * car.scale.z
      car.getObjectByName('Governor_flyweights').rotation.y = rotor?.rotation.x ?? 0
    }
  }

  async function load() {
    const { scene } = await loadModel('/propulsion.glb', 'propulsion-gzip')
    for (const model of scene.children) {
      const id = model.userData.fitting
      const root = id.startsWith('tank-') ? model : engineSet(model)
      world.deckLighting.prepare(root)
      if (root.userData.inspectionLights) {
        for (const { material } of root.children)
          inspectionLamps(material, root.userData.inspectionLights, world.deckLighting.circuits)
      }
      parts.set(id, root)
    }
    scene.clear()
  }

  function apply(active) {
    let changed = false
    for (const [id, root] of parts) {
      if (active.has(id) === (root.parent === world.ship)) continue
      if (active.has(id)) world.ship.add(root)
      else root.removeFromParent()
      changed = true
    }
    if (changed) {
      update()
      world.deckLighting.geometryChanged()
    }
  }

  async function sync(ids = []) {
    if (disposed) return
    const serial = ++revision
    const active = new Set([...ids].filter((id) => Object.hasOwn(propulsionShots, id)))
    if (active.size && !parts.size) {
      loading ??= load().finally(() => {
        loading = null
      })
      await loading
    }
    if (serial === revision) apply(active)
  }

  function clear() {
    revision++
    apply(new Set())
  }

  async function dispose() {
    disposed = true
    clear()
    await loading
    const resources = new Set()
    for (const root of parts.values()) {
      root.traverse(({ geometry, material }) => {
        if (!geometry) return
        for (const item of [
          geometry,
          material,
          material.map,
          material.emissiveMap,
          material.normalMap,
          material.roughnessMap,
          material.metalnessMap,
        ])
          if (item) resources.add(item)
      })
    }
    for (const resource of resources) resource.dispose()
    parts.clear()
  }

  return { sync, get, update, clear, dispose }
}
