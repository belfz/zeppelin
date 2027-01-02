import { CustomBlending, OneFactor, OneMinusSrcAlphaFactor, SrcAlphaFactor, Vector3 } from 'three'
import { loadModel } from '../../model-loader.js'
import { deg, ramp, route } from '../route.js'
import { surveying, hasLark } from './contract.js'
import { contactAge, hoistPose } from './deployment.js'
import { surveyHatch, surveyTravel, waterPosition } from './physics.js'

const [x, , y] = surveyHatch
const down = new Vector3(x - 125, y, 0)
const closed = { open: 0, lift: 0 }

// Only the capsule catches the two lamps on the ends of the lifting
// bar. Keep the extra light local to its enamel shader so every other
// material on the ship keeps the same light count during the shot.
function workLamps(material, beam) {
  material.customProgramCacheKey = () => 'bathyscaphe-worklamps'
  material.onBeforeCompile = (shader) => {
    shader.uniforms.workBar = beam
    shader.fragmentShader =
      'uniform vec3 workBar;\n' +
      shader.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `
        #include <roughnessmap_fragment>
        roughnessFactor *= 1. - .32 * workBar.z;
      `,
        )
        .replace(
          '#include <lights_fragment_end>',
          `
        #include <lights_fragment_end>
        for (int i=0; i<2; ++i) {
          vec3 pos = vec3(${down.x}, workBar.x, i==0 ? -1.56 : 1.56);
          vec3 fromHull = (viewMatrix * vec4(pos,1.)).xyz - geometryPosition;
          float d2 = dot(fromHull,fromHull);
          IncidentLight lamp;
          lamp.visible = true;
          lamp.color = vec3(1.,.823,.614) * workBar.y * (3.4/(d2+.42) + .43/(1.+d2*.006));
          lamp.direction = normalize(fromHull);
          RE_Direct(lamp, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
        }
      `,
        )
  }
}

// The model follows the aircraft's real winches, bar, folding deck and
// clamshell doors. The detached slings ride the bar all the way back.
export function scoutBay(world, scout, camera) {
  let boat, rig, rotor, atSea, rigged, lastJob, loading
  const beam = { value: new Vector3() }
  const surfaces = []
  async function build() {
    const { scene } = await loadModel('/bathyscaphe.glb', 'bathyscaphe-gzip')
    rig = scene.getObjectByName('BathyRig')
    rotor = scene.getObjectByName('BathyRotor')
    if (!rig?.isMesh || !rotor?.isMesh) throw new Error('Incomplete bathyscaphe model')
    boat = scene
    boat.name = 'BV-1 · Bathyscaphe'
    boat.userData.scoutPart = 'bathyscaphe'
    boat.traverse((node) => {
      if (!node.isMesh) return
      surfaces.push({ node, exterior: node.material })
    })
    world.deckLighting.prepare(boat)
    for (const part of surfaces) {
      part.interior = part.node.material
      if (part.node.name !== 'BathyGlass') continue
      // Blend the five lenses over the cabin (order 0) before the lake
      // (20). Write their curved depth so water and foam behind the glass
      // fail the depth test, while waves in front can still cover it.
      part.node.renderOrder = 1
      part.exterior = part.exterior.clone()
      part.exterior.setValues({
        transparent: false, // opaque queue, with the original glass alpha
        blending: CustomBlending,
        blendSrc: SrcAlphaFactor,
        blendDst: OneMinusSrcAlphaFactor,
        blendSrcAlpha: OneFactor,
        depthWrite: true,
      })
    }
    workLamps(surfaces.find((p) => p.node === rotor).exterior, beam)
    rig.removeFromParent()
    exposure(true)
    world.prepareSurface(boat, camera)
    exposure(false)
  }

  // Neither opening the freight office nor paging past this offer should
  // fetch the model. A failed transfer leaves booking and ownership alone.
  function prepare() {
    if (boat) return
    loading ??= build().catch((error) => {
      loading = null
      boat = null
      surfaces.length = 0
      throw error
    })
    return loading
  }

  function exposure(outside, bar = outside) {
    for (const part of surfaces)
      part.node.material = (part.node === rig ? bar : outside) ? part.exterior : part.interior
  }

  function fit(run) {
    const hired = surveying(run)
    const aboard = hired && !run.freight[0].drop
    const lark = run?.kind !== 'freight' || hasLark(run)
    scout.setFitted(lark, hired)
    lastJob = run?.job
    if (!boat) return
    if (hired || rigged) scout.winch(closed)
    rigged = hired
    boat.removeFromParent()
    rig.removeFromParent()
    if (hired) {
      rig.position.copy(down)
      world.ship.add(rig)
    }
    if (aboard) {
      exposure(false)
      boat.position.copy(down)
      boat.rotation.set(0, 0, 0)
      rotor.rotation.x = 0
      world.ship.add(boat)
    }
    atSea = false
  }

  function update(run, chart, daylight) {
    if (lastJob !== run.job) fit(run)
    if (!rigged) return
    const pose = hoistPose(run)
    scout.winch(pose)
    const d = run.freight[0].drop
    rig.position.y = y - surveyTravel * pose.lift
    rig.rotation.x = 0
    beam.value.set(rig.position.y + 1.86, 1 - daylight, 0)
    exposure(!!d || pose.lift > 0.39, pose.lift > 0.39)
    if (!d) {
      boat.position.y = rig.position.y
      return
    }
    const age = contactAge(run, d)
    if (Math.hypot(run.ship.s - d.s, run.ship.t - d.t) > 4000) {
      if (atSea) boat.removeFromParent()
      atSea = false
      return
    }
    if (!atSea) {
      chart.add(boat)
      atSea = true
    }
    const t = Math.max(0, age)
    beam.value.z = ramp(0, 0.25, t)
    const elapsed = t + d.seconds
    rig.rotation.x = 0.085 * Math.sin(elapsed * 6.6) * Math.exp(-elapsed * 1.15)
    const point = age < 0 ? waterPosition(d.origin, d.velocity, Math.max(0, d.seconds + age)) : d
    // At first contact the bottom of the skids meets the plane, then
    // inertia carries the hull under its waterline before it bobs up.
    const recoil = Math.exp(-t * 1.32)
    const waterline = 1.35 * Math.cos(5.5 * t) - 1.25 * Math.sin(5.5 * t)
    const sea = ramp(0, 1.6, t)
    const heave = age < 0 ? 0 : (waterline + 0.12) * recoil - 0.12 + sea * 0.055 * Math.sin(t * 2.4)
    boat.position.set(
      run.ship.s - point.s,
      point.altitude + heave - run.ship.altitude,
      run.ship.t - point.t,
    )
    boat.rotation.set(
      Math.sin(4.5 * t) * 0.22 * recoil + sea * 0.034 * Math.sin(1.63 * t),
      -(d.heading - route.course) * deg,
      -Math.sin(5.8 * t) * 0.19 * recoil + sea * 0.019 * Math.sin(2.2 * t),
      'YZX',
    )
    rotor.rotation.x = ramp(0, 1.4, t) * t * 3.2
  }

  return { prepare, fit, update }
}
