import * as T from 'three'

// All lighting coordinates are in the ship's rest frame (Three.js Y up, port +Z).
// Only opaque passenger fittings participate in the sun depth pass. This leaves the
// glass open to light and keeps the removable envelope out of the window openings.
export const defaultLight = {
  daylight: 80,
  lamps: 75,
  fromBow: true,
  automatic: import.meta.env.MODE !== 'baseline',
}

const declarations = /* glsl */ `
  varying vec3 shipPosition;
  uniform bool onDeck;
  uniform float lampPower;
  uniform float daylight;
  uniform vec3 beamColor;
  uniform vec3 toSun;
  uniform mat4 lightProjection;
  uniform highp sampler2DShadow deckDepth;
  uniform mat4 shipWorld;

  float sunVisibility(vec3 position, vec3 n) {
    vec3 uvz = (lightProjection * vec4(position + n * .018, 1.)).xyz * .5 + .5;
    uvz.z -= .00012;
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
  if (onDeck) {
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

    // Replace the viewer's moving service light with fixed light sources.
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
  if (onDeck) {
    vec3 top = max(outgoingLight - .66, vec3(0.));
    outgoingLight = min(outgoingLight,vec3(.66)) + top / (1.+top/.34);
  }
`

export function createDeckLighting(renderer, ship, captureLounge) {
  const size = Math.min(renderer.capabilities.maxTextureSize, 4096)
  const depth = new T.DepthTexture(size, size / 4)
  depth.compareFunction = T.LessEqualCompare
  depth.minFilter = depth.magFilter = T.LinearFilter
  const target = new T.WebGLRenderTarget(size, size / 4, {
    format: T.RedFormat,
    depthTexture: depth,
  })
  const camera = new T.OrthographicCamera(-21, 21, 5.8, -5.8, 0.2, 58)
  const centre = new T.Vector3(-46, -14.5, 0)
  const blockers = new T.Scene()
  const opaque = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide })
  const settings = { ...defaultLight }
  const uniforms = {
    onDeck: { value: false },
    daylight: { value: settings.daylight / 100 },
    beamColor: { value: new T.Color() },
    lampPower: { value: settings.lamps / 100 },
    toSun: { value: new T.Vector3() },
    lightProjection: { value: new T.Matrix4() },
    deckDepth: { value: depth },
    shipWorld: { value: ship.matrixWorld },
  }

  function compile(shader) {
    Object.assign(shader.uniforms, uniforms)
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
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + lighting)
        .replace('#include <opaque_fragment>', highlights + '\n#include <opaque_fragment>')
  }

  ship.updateMatrixWorld(true)
  const materials = new Map()
  for (const root of ship.children) {
    if (!root.userData.passengerDeck) continue
    root.traverse((node) => {
      if (!node.isMesh || node.material.transparent) return
      const original = node.material
      // Clone only once per finish. A few metals and opal glass are shared with other decks.
      if (!materials.has(original)) {
        const finish = original.clone()
        finish.onBeforeCompile = compile
        materials.set(original, finish)
      }
      node.material = materials.get(original)
      const caster = new T.Mesh(node.geometry, opaque)
      caster.applyMatrix4(node.matrixWorld)
      blockers.add(caster)
    })
  }

  let sampled, projectedManual
  const projected = new T.Vector3()
  function projectSun(direction, manual) {
    if (manual === projectedManual && projected.distanceToSquared(direction) < 0.000012) return
    projectedManual = manual
    projected.copy(direction)
    uniforms.toSun.value.copy(direction)
    // Keep the original framing for manual comparisons. At high solar
    // elevations the whole width of the deck projects onto the vertical axis.
    camera.top = manual ? 5.8 : 2 + 22 * Math.abs(direction.y)
    camera.bottom = -camera.top
    camera.updateProjectionMatrix()
    camera.position.copy(centre).addScaledVector(direction, 29)
    camera.lookAt(centre)
    camera.updateMatrixWorld()
    uniforms.lightProjection.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    const previous = renderer.getRenderTarget()
    renderer.setRenderTarget(target)
    renderer.render(blockers, camera)
    renderer.setRenderTarget(previous)
  }

  const direction = new T.Vector3()
  function apply() {
    const beam = uniforms.beamColor.value
    if (settings.automatic && sampled) {
      const { sky, light, color } = sampled
      uniforms.daylight.value = 0.8 * light.diffuse + 0.035 * light.lunar
      if (light.solar > 0) {
        beam.copy(color).multiplyScalar(4.8 * light.solar)
        projectSun(direction.fromArray(sky.sun.direction), false)
      } else {
        beam.setHex(0xbcdcff).multiplyScalar(0.14 * light.lunar)
        if (light.lunar > 0) projectSun(direction.fromArray(sky.moon.direction), false)
      }
    } else {
      uniforms.daylight.value = settings.daylight / 100
      beam.setRGB(1, 0.844, 0.63).multiplyScalar(6 * uniforms.daylight.value)
      projectSun(direction.set(settings.fromBow ? -0.54 : 0.54, 0.225, 1).normalize(), true)
    }
    uniforms.lampPower.value = settings.lamps / 100
  }

  function follow(sky, light, color) {
    sampled = { sky, light, color }
    if (settings.automatic && uniforms.onDeck.value) apply()
  }

  function update(patch, commit = true) {
    Object.assign(settings, patch)
    apply()
    if (commit) captureLounge()
  }

  function enable(enabled) {
    uniforms.onDeck.value = enabled
    if (enabled) apply()
  }
  apply()
  return { enable, update, follow, settings }
}
