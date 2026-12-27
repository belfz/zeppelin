import * as T from 'three'
import { shipShadows } from './ship-shadows.js'

export const defaultLight = {
  daylight: 80,
  lamps: 75,
  fromBow: true,
  automatic: import.meta.env.MODE !== 'baseline',
}

const declarations = /* glsl */ `
  varying vec3 shipPosition;
  uniform vec2 shadowOffset;
  uniform float lampPower;
  uniform float daylight;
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
// porcelain respond differently. Evaluate the nearest lamp in the regular ceiling grid.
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
    float bounce = .12 + lampPower*.33 + daylight*(.15 + .18*outerRoom + .20*sky);
    reflectedLight.indirectDiffuse *= bounce * occlusion;
    reflectedLight.indirectSpecular *= .18 + .47*daylight + .49*lampPower;
    totalEmissiveRadiance *= lampPower;

    // Broad cool skylight and a narrower shaft through the sloped glazing.
    float facing = max(0., n.z*sign(p.z)*.76 + .42*n.y);
    reflectedLight.indirectDiffuse += material.diffuseColor * vec3(.32,.43,.58)
      * daylight * facing * (.33*outerRoom + .83*sky) * occlusion;
    directLight.direction = shipView * toSun;
    directLight.color = beamColor * sunVisibility(shipPosition,n);
    RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);

    float row = port < 1.775 ? 0. : port < 5.455 ? 3.55 : port < 8.86 ? 7.36 : 10.36;
    float column = 64. + 3.*clamp(floor((p.x-64.)/3.+.5),0.,9.);
    vec3 toLamp = vec3(column,2.78,sign(p.z)*row) - p;
    float radius2 = dot(toLamp.xz, toLamp.xz);
    // Taper to zero before the next fixture takes over.
    float beam = exp(-.83*radius2) * (1.-smoothstep(1.,2.25,radius2));
    vec3 warm = vec3(1.,.622,.30) * lampPower;
    directLight.direction = shipView * normalize(toLamp);
    directLight.color = warm * (14. * beam / (2.7 + dot(toLamp,toLamp)));
    RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    reflectedLight.indirectDiffuse += warm * material.diffuseColor *
      (.115 + .44*exp(-2.7*radius2)*smoothstep(2.45,3.,p.y)) * occlusion;

    // Fluted wall lights on either side of the lake print.
    vec3 sconce = vec3(p.x < 76. ? 73.8 : 78.2, 1.865, 6.13) - p;
    float d2 = dot(sconce,sconce);
    directLight.direction = shipView * normalize(sconce);
    directLight.color = warm * (.54 / (.13 + d2)) * (1.-smoothstep(1.,4.,d2));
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
    reflectedLight.indirectDiffuse *= .55;
  #endif
  float visibility = sunVisibility(shipPosition,n);
  reflectedLight.directDiffuse *= visibility;
  reflectedLight.directSpecular *= visibility;
  #ifdef ENCLOSED
    reflectedLight.indirectDiffuse += material.diffuseColor * vec3(.092,.066,.04);
  #endif
  #ifdef HELM
    vec3 lamp = vec3(clamp(round((shipPosition.x+81.)/2.5),-1.,1.)*2.5-81.,-18.72,0.) - shipPosition;
    directLight.direction = shipView * normalize(lamp);
    directLight.color = vec3(3.,2.15,1.15) / (1. + dot(lamp,lamp));
    RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  #endif
`

export function createDeckLighting(renderer, ship, invalidate) {
  const { projections, stats, rebuild } = shipShadows(renderer, ship)
  const settings = { ...defaultLight }
  const uniforms = {
    daylight: { value: settings.daylight / 100 },
    beamColor: { value: new T.Color() },
    lampPower: { value: settings.lamps / 100 },
    toSun: { value: new T.Vector3() },
    shipWorld: { value: ship.matrixWorld },
  }

  function compile(shader, zone) {
    const deck = zone === 'deck'
    const region = projections[zone] ?? projections.hull
    Object.assign(shader.uniforms, uniforms, region.uniforms)
    shader.vertexShader =
      'varying vec3 shipPosition;\nuniform mat4 shipWorld;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 worldPoint = (modelMatrix * vec4(position,1.)).xyz;
        shipPosition = transpose(mat3(shipWorld)) * (worldPoint - shipWorld[3].xyz);`,
      )
    shader.fragmentShader =
      declarations +
      shader.fragmentShader
        .replace(
          '#include <lights_fragment_end>',
          '#include <lights_fragment_end>\n' + (deck ? lighting : shipLight),
        )
        .replace('#include <opaque_fragment>', (deck ? highlights : '') + '\n#include <opaque_fragment>')
  }

  const finishes = new Map()
  function prepare(root) {
    const zone = root.userData.passengerDeck
      ? 'deck'
      : /^(Control_car|Rudder_elevator|Navigation_gondola)/.test(root.name)
        ? 'bridge'
        : /^(Cargo|Cell|Ring|Keel|FORWARD|CONTROL)|Lining/.test(root.name)
          ? 'inside'
          : 'hull'
    root.traverse((node) => {
      if (!node.isMesh || !node.material.isMeshStandardMaterial) return
      const original = node.material
      if (original.transparent) return
      const key = zone + ':' + original.uuid
      if (!finishes.has(key)) {
        const finish = original.clone()
        if (zone === 'inside') finish.defines.ENCLOSED = 1
        if (zone === 'bridge') finish.defines.HELM = 1
        finish.onBeforeCompile = (shader) => compile(shader, zone)
        finish.customProgramCacheKey = () => 'ship-' + zone
        finishes.set(key, finish)
      }
      node.material = finishes.get(key)
    })
  }
  for (const root of ship.children) prepare(root)
  let sampled,
    interior = false
  const direction = new T.Vector3()
  function apply() {
    if (!sampled) return
    const { light, color, sun, moon } = sampled
    const beam = uniforms.beamColor.value
    const source = light.solar > 0 ? sun : moon
    projections.hull.render(source, false)
    projections.bridge.render(source, false)
    uniforms.lampPower.value = settings.lamps / 100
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
    projections.deck.render(direction, !settings.automatic && interior)
  }

  function follow(sample) {
    sampled = sample
    apply()
  }

  function update(patch, commit = true) {
    Object.assign(settings, patch)
    apply()
    if (commit) invalidate()
  }

  function geometryChanged() {
    rebuild()
    apply()
    invalidate()
  }
  return {
    enable: (enabled) => {
      interior = enabled
    },
    update,
    follow,
    settings,
    geometryChanged,
    prepare,
    stats,
  }
}
