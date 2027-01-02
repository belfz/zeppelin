import { railLight } from './passage/rail-light.js'
import { beacons, beaconUniforms, redSweep } from './beacons.js'
import * as T from 'three'
import { bridgeContact, bridgeShade } from './bridge-contact.js'
import { bridgeNatural, bridgeUniforms, reflectLamps } from './bridge-light.js'
import { saloonContact, saloonShade } from './saloon-contact.js'
import { serviceContact, serviceShade } from './service-contact.js'
import { holdContact, holdShade } from './hold-contact.js'
import { boardingPools } from './passage/apron-pools.js'
import { holdNatural } from './hold-light.js'
import { serviceNatural, serviceUniforms } from './service-light.js'
import { saloonNatural } from './saloon-light.js'
import { cabinLighting, cabinSpill, cabinUniforms } from './cabin-spill.js'
import { bridgeDay, mapDisplay } from './exposure.js'
import { Circuits } from './circuits.js'
import { fixtureLight, fixtureUniforms, electric } from './fixture-light.js'
import { workShadows, workVisibility } from './work-shadows.js'
import { shipShadows } from './ship-shadows.js'

export const defaultLight = {
  daylight: 80,
  lamps: 75,
  override: false,
  fromBow: true,
  automatic: import.meta.env.MODE !== 'baseline',
}

const declarations = /* glsl */ `
  varying vec3 shipPosition;
  uniform vec2 shadowOffset;
  uniform float daylight;
  uniform vec4 watchLight; // night fraction, lunar irradiance, eye gain, bridge lamp power
  uniform float burnAge;
  uniform vec3 beamColor;
  uniform vec3 toSun;
  uniform mat4 lightProjection;
  uniform highp sampler2DShadow deckDepth;
  uniform mat4 shipWorld;

  float sunVisibility(vec3 position, vec3 n) {
    vec3 uvz = (lightProjection * vec4(position + n * shadowOffset.x, 1.)).xyz * .5 + .5;
    uvz.z -= shadowOffset.y;
    vec2 texel = 1. / vec2(textureSize(deckDepth, 0));
    float result = 0.;
    for (int i = -1; i <= 1; ++i)
      for (int j = -1; j <= 1; ++j)
        result += texture(deckDepth, uvz + vec3(vec2(float(i),float(j))*texel*1.35, 0.));
    return result / 9.;
  }
`

// Use the material's physical BRDF for direct light so polished frames, cloth and
// porcelain respond differently.
const lighting = /* glsl */ `
  {
    vec3 p = shipPosition + vec3(125.,16.,0.);
    mat3 shipView = mat3(viewMatrix) * mat3(shipWorld);
    vec3 n = transpose(shipView) * geometryNormal;
    float port = abs(p.z);
    float outerRoom = smoothstep(5.5, 6., port);
    float sky = smoothstep(5.7, 13., port);
    float low = 1. - smoothstep(.0,.48,p.y);
    float wall = step(67.92,p.x)*step(p.x,90.08)*(1.-smoothstep(.0,.68,abs(port-5.77)));
    float edge = 1.-smoothstep(.0,.45,abs(port-1.42));
    float occlusion = 1. - .54*low*max(wall,edge);

    reflectedLight.directDiffuse = vec3(0.);
    reflectedLight.directSpecular = vec3(0.);
    float bounce = .115 + daylight*(.15 + .18*outerRoom + .20*sky);
    reflectedLight.indirectDiffuse *= bounce * occlusion;
    reflectedLight.indirectSpecular *= .51 + .47*daylight;

    // Broad cool skylight and a narrower shaft through the sloped glazing.
    float facing = max(0., n.z*sign(p.z)*.76 + .42*n.y);
    reflectedLight.indirectDiffuse += material.diffuseColor * vec3(.32,.43,.58)
      * daylight * facing * (.33*outerRoom + .83*sky) * occlusion;
    directLight.direction = shipView * toSun;
    directLight.color = beamColor * sunVisibility(shipPosition,n);
    RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  }
`

// Compress bright window reflections without changing the exposure of the panorama.
const highlights = /* glsl */ `
  {
    vec3 top = max(outgoingLight - .66, vec3(0.));
    outgoingLight = min(outgoingLight,vec3(.66)) + top / (1.+top/.34);
  }
`

// The other decks use the same physical shell but distinct depth resolution.
// Keep only a small amount of diffuse fill inside the opaque gas envelope.
const shipLight = /* glsl */ `
  mat3 shipView = mat3(viewMatrix) * mat3(shipWorld);
  vec3 n = transpose(shipView) * geometryNormal;
  #ifdef ENCLOSED
    reflectedLight.indirectDiffuse *= .085;
    reflectedLight.indirectSpecular *= .12;
  #endif
  #ifdef HELM
    ${bridgeNatural}
  #endif
  ${serviceNatural}
  ${holdNatural}
  // Skip the nine depth taps only where the night masks above have
  // already removed all directional light. This matters on the long
  // sightline through overlapping ribs, railings and loaded skids.
  float visibility = 1.;
  #ifdef ENCLOSED
    if (watchLight.x < 1. || (watchLight.y > 0. && station > 146.))
  #endif
      visibility = sunVisibility(shipPosition,n);
  reflectedLight.directDiffuse *= visibility;
  reflectedLight.directSpecular *= visibility;
`

// A moving front along the envelope avoids recompiling all of the ship's
// materials for a new scene light at the moment of ignition.
const firelight = /* glsl */ `
  if (burnAge>=0.) {
    float x=shipPosition.x;
    float front=burnAge-abs(x-42.)/35.;
    float wave=.7+.18*sin(18.*burnAge+x*.32)+.12*sin(31.*burnAge+shipPosition.y);
    float intensity=smoothstep(-.55,.18,front)*(1.-smoothstep(8.,39.,x-42.));
    totalEmissiveRadiance+=vec3(1.,.165,.009)*intensity*wave*1.65;
  }
`

export function createDeckLighting(renderer, ship, nav, invalidate) {
  const plan = nav.electrical
  const apertures = cabinSpill(nav)
  const { projections, stats, rebuild, hold } = shipShadows(renderer, ship)
  const settings = { ...defaultLight }
  const holdFeed = { value: new T.Vector3() }
  function updateFeed() {
    const { cargoRows, litRows, cargoOutput } = circuits
    const front = cargoRows[litRows - 1] ?? -22
    const next = cargoRows[litRows] ?? 55
    holdFeed.value.set(litRows === cargoRows.length ? next - 1 : front, next, cargoOutput)
  }
  const circuits = new Circuits(plan, ({ sequencing } = {}) => {
    fixtures.refresh(settings.override ? settings.lamps / 100 : null)
    updateFeed()
    // The hold has no local probe. Refresh distant reflections once at the end.
    if (!sequencing) invalidate()
  })
  updateFeed()
  const emergency = beacons(ship)
  const fixtures = fixtureLight(plan, circuits)
  const work = workShadows(renderer, ship, fixtures.workLamps, stats)
  const helm = {
    bridgeNight: { value: new T.Vector4() },
    bridgeShade: { value: bridgeShade() },
    bridgeGain: { value: 1 },
  }
  const deckNight = {
    ...apertures.uniforms,
    saloonShade: { value: saloonShade() },
  }
  const passage = {
    holdFeed,
    holdShade: { value: holdShade() },
    boardLamp: { value: false },
    servicePower: { value: new T.Vector4() },
    serviceShade: { value: serviceShade() },
  }
  const uniforms = {
    watchLight: { value: new T.Vector4(0, 0, 1, 0) },
    daylight: { value: settings.daylight / 100 },
    burnAge: { value: -1 },
    atField: { value: false },
    beamColor: { value: new T.Color() },
    toSun: { value: new T.Vector3() },
    shipWorld: { value: ship.matrixWorld },
  }

  function compile(shader, zone) {
    const wired = zone !== 'hull'
    const deck = zone === 'deck'
    const region = projections[zone] ?? projections.hull
    Object.assign(shader.uniforms, uniforms, region.uniforms, wired && fixtures.uniforms, wired && emergency.uniforms)
    if (zone === 'inside') Object.assign(shader.uniforms, work.uniforms, hold.uniforms)
    if (deck) Object.assign(shader.uniforms, deckNight)
    else if (wired) Object.assign(shader.uniforms, passage)
    if (zone === 'bridge') Object.assign(shader.uniforms, helm)
    if (shader.defines.DIFFUSER) {
      shader.vertexShader =
        'attribute float _fixture; varying float fixtureIndex;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nfixtureIndex = _fixture;',
        )
    }
    if (shader.defines.BOARDING) {
      shader.fragmentShader = 'uniform bool atField;\n' +
        shader.fragmentShader.replace('#include <opaque_fragment>', `
          if (atField) ${boardingPools}
          #include <opaque_fragment>
        `)
    }
    if (shader.defines.GANGWAY) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        { ${railLight} }
        #include <opaque_fragment>
      `)
    }
    shader.vertexShader =
      'varying vec3 shipPosition;\nuniform mat4 shipWorld;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 objectPoint = vec4(position,1.);
        #ifdef USE_INSTANCING
          objectPoint = instanceMatrix * objectPoint;
        #endif
        vec3 worldPoint = (modelMatrix * objectPoint).xyz;
        shipPosition = transpose(mat3(shipWorld)) * (worldPoint - shipWorld[3].xyz);`,
      )
    // At full night the opaque service and hold interiors replace both
    // indirect terms entirely. Skip the sky probe and BRDF lookups together,
    // keeping Three's original path through dusk and in manual comparisons.
    const indoor = zone === 'inside'
    const light = deck ? lighting + saloonNatural : shipLight
    const lamps = wired ? electric + (deck ? cabinLighting : '') + redSweep : firelight
    shader.fragmentShader =
      declarations +
      (zone === 'bridge' ? bridgeUniforms + bridgeContact : '') +
      (deck ? saloonContact + cabinUniforms : wired ? serviceUniforms + serviceContact : '') +
      (zone === 'inside' ? holdContact : '') +
      (wired ? fixtureUniforms + workVisibility + beaconUniforms : '') +
      shader.fragmentShader
        .replace(
          '#include <lights_fragment_maps>',
          (indoor ? 'if (watchLight.x < 1.) {\n' : '') + '#include <lights_fragment_maps>',
        )
        .replace(
          '#include <lights_fragment_end>',
          '#include <lights_fragment_end>\n' + (indoor ? '}\n' : '') + light + lamps,
        )
        .replace('#include <tonemapping_fragment>', mapDisplay)
        .replace('#include <opaque_fragment>', (deck ? highlights : '') + '\n#include <opaque_fragment>')
  }

  const lamps = plan.fixtures.filter((f) => f.circuit === 'bridge')
  const glaze = reflectLamps(lamps, helm.bridgeNight, uniforms.shipWorld)
  const finishes = new Map()
  function prepare(root) {
    const zone = root.userData.passengerDeck
      ? 'deck'
      : root.userData.bridgeSwitch || /^(Control_car|Helm_)/.test(root.name)
        ? 'bridge'
        : root.userData.switchCircuit ||
            root.userData.galley || (root.userData.scoutPart && !root.userData.scoutPart.startsWith('shell')) ||
            /^(S04|B_deck|Saloon_stair|Landing_balustrade|Boarding_storm)/.test(root.name) ||
            /^(Cargo|Cell|Ring|Keel|FORWARD|CONTROL)|Lining/.test(root.name)
          ? 'inside'
          : 'hull'
    root.traverse((node) => {
      if (!node.isMesh || !node.material.isMeshStandardMaterial) return
      const original = node.material
      if (original.transparent) {
        if (original.name === 'Bridge glass') original.onBeforeCompile = glaze
        return
      }
      const diffuser = original.name === 'Opal' && node.geometry.hasAttribute('_fixture')
      // The outdoor steps share the saloon's brass. Keep them on the
      // sky probe on both sides of the last step.
      const onApron = zone === 'hull' && root.userData.berthState === 'moored' &&
        original.userData.loungeReflection
      const stairs = /^Boarding (?:stair [123]|stage)$/.test(root.userData.accessPart)
      const key = zone + ':' + original.uuid + ':' + diffuser + (onApron ? ':apron' : '') +
        (stairs ? ':stairs' : '')
      if (!finishes.has(key)) {
        const finish = original.clone()
        if (onApron) {
          delete finish.userData.loungeReflection
          if (original.name === 'Satin brass') {
            finish.defines.GANGWAY = 1
            finish.roughness *= 0.56
          }
        }
        if (stairs) finish.defines.BOARDING = 1
        if (diffuser) finish.defines.DIFFUSER = 1
        if (zone === 'deck') finish.defines.SALOON = 1
        if (zone === 'inside') finish.defines.ENCLOSED = 1
        if (zone === 'bridge') {
          finish.defines.HELM = 1
          if (original.name === 'Navigation transfers') finish.defines.WATCH_PRINT = 1
        }
        finish.onBeforeCompile = (shader) => compile(shader, zone)
        finish.customProgramCacheKey = () => 'ship-' + zone
        finishes.set(key, finish)
      }
      node.material = finishes.get(key)
    })
  }
  for (const root of ship.children) prepare(root)
  let deckVisible = true, bridgeVisible = true
  let sampled,
    interior = false
  const direction = new T.Vector3()
  function apply() {
    if (!sampled) return
    const { light, color, sun, moon, walk } = sampled
    const natural = walk && settings.automatic && !settings.override
    const night = natural ? 1 - bridgeDay(light.diffuse) : 0
    const watch = uniforms.watchLight.value
    watch.set(night, light.lunar, watch.z, circuits.level('bridge'))
    passage.servicePower.value.set(
      circuits.level('forward'), circuits.level('aisle'), circuits.level('galley'), circuits.level('keel'),
    )
    helm.bridgeNight.value.set(
      night,
      light.lunar,
      circuits.level('instruments'),
      circuits.level('bridge'),
    )
    const beam = uniforms.beamColor.value
    const source = light.solar > 0 ? sun : moon
    projections.hull.render(source, false)
    projections.bridge.render(source, false, bridgeVisible)
    if (settings.automatic || !interior) {
      uniforms.daylight.value = 0.8 * light.diffuse + 0.035 * light.lunar
      if (light.solar > 0) beam.copy(color).multiplyScalar(4.8 * light.solar)
      else beam.setHex(0xbcdcff).multiplyScalar(0.14 * light.lunar)
      direction.copy(source)
    } else {
      uniforms.daylight.value = settings.daylight / 100
      beam.setRGB(1, 0.844, 0.63).multiplyScalar(6 * uniforms.daylight.value)
      direction.set(settings.fromBow ? -0.54 : 0.54, 0.225, 1).normalize()
    }
    uniforms.toSun.value.copy(direction)
    projections.deck.render(direction, !settings.automatic && interior, deckVisible)
  }

  function follow(sample) {
    sampled = sample
    apply()
  }

  function update(patch, commit = true) {
    Object.assign(settings, patch)
    fixtures.refresh(settings.override ? settings.lamps / 100 : null)
    apply()
    if (commit) invalidate()
  }

  function geometryChanged() {
    rebuild()
    work.bake()
    apply()
    invalidate()
  }
  return {
    setView(deck, bridge) {
      if (deckVisible === deck && bridgeVisible === bridge) return
      deckVisible = deck
      bridgeVisible = bridge
      // Even at a paused clock a newly reached compartment needs a current map.
      apply()
    },
    enable: (enabled) => {
      interior = enabled
    },
    update,
    follow,
    settings,
    bridgeGain: helm.bridgeGain,
    watchLight: uniforms.watchLight,
    holdFeed,
    ...(import.meta.env.MODE === 'baseline' && { hold: hold.uniforms, load: work.uniforms }),
    boardLamp: passage.boardLamp,
    updateDoors: apertures.update,
    updateHold() {
      uniforms.atField.value = !!nav.access.field
      if (hold.update()) apply()
    },
    emergency,
    burnAge: uniforms.burnAge,
    circuits,
    geometryChanged,
    movingLoad: work.moving,
    liftPendants: fixtures.liftPendants,
    setScoutLight: fixtures.setScoutLight,
    craneLamp: work.uniforms.craneLamp.value,
    prepare,
    stats,
  }
}
