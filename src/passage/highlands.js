import * as T from 'three'
import { horizonColour } from '../sky.js'

// The samplers contain unlit values. Leave their samples in the same display
// space as the survey colours until the final lighting/exposure operation.
export async function landscapeMaps() {
  // Decode and flip once alongside the relief, away from the render
  // path. Keep the bitmaps as texture sources for WebGL restoration.
  async function restore(path) {
    if (!globalThis.createImageBitmap) return new T.TextureLoader().loadAsync(path)
    const file = await fetch(path)
    if (!file.ok) throw Error('Missing Alpine surface')
    const image = await createImageBitmap(await file.blob(), {
      imageOrientation: 'flipY',
      colorSpaceConversion: 'none',
      premultiplyAlpha: 'none',
    })
    const texture = new T.Texture(image)
    texture.flipY = false
    texture.needsUpdate = true
    return texture
  }
  const [pasture, groves, shingle] = await Promise.all([
    restore('/pasture.webp'),
    restore('/groves.webp'),
    restore('/shingle.webp'),
  ])
  // Alpha holds cut directions on the survey and unlit relief on the
  // stones. Keep it independent of the RGB data through the mip chain.
  for (const map of [pasture, shingle]) {
    map.colorSpace = T.NoColorSpace
    map.premultiplyAlpha = false
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.anisotropy = 4
  }
  return { pasture: { value: pasture }, groves: { value: groves }, shingle: { value: shingle } }
}

// Keep the water, slopes, distant trees and the windows of towns in the
// same air. Moisture settles below the ridge, especially against the Sun.
export const alpineAir = /* glsl */ `
  ${horizonColour}
  float valleyHaze(float distanceM, float height, float moisture) {
    float basin = 1. - smoothstep(1170.,1970.,height);
    float veil = basin * (.000023+.000047*sunset)*(.22+moisture);
    float transmittance = exp(-distanceM * (.00005 + veil));
    return 1. - transmittance * (1.-smoothstep(23000.,43500.,distanceM));
  }
`

// The daylight rig persists across dusk, so at least one of the three
// direct lights can have zero power. Standard materials multiply both
// terms by max(dot(n,l),0). Skip the BRDF only when its answer is zero.
// Keep the original hemispheric fill and sky reflections in every case.
const directLight = T.ShaderChunk.lights_fragment_begin.replaceAll(
  'RE_Direct( directLight,',
  `if (dot(geometryNormal,directLight.direction)>0. && any(greaterThan(directLight.color,vec3(0.))))
    RE_Direct( directLight,`,
)
export function sunlit(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <lights_fragment_begin>',
    directLight,
  )
}

// A passing train and its bridge need the same haze as the surrounding
// trees. These materials use linear radiance and reserve 'diffuse' for paint.
export function railwayAir(shader, sky) {
  sunlit(shader)
  Object.assign(shader.uniforms, {
    sunlight: sky.raySun,
    diffuseSky: sky.diffuse,
    lunar: sky.lunar,
    sunset: sky.sunset,
  })
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <common>',
    /* glsl */ `
    #include <common>
    uniform float diffuseSky,lunar,sunset;
    uniform vec3 sunlight;
    ${alpineAir.replaceAll('diffuse', 'diffuseSky')}
    vec3 railwayLight(vec3 surface,float height) {
      vec3 eye=normalize(vViewPosition);
      float sunAngle=max(0.,dot(-inverseTransformDirection(eye,viewMatrix),sunlight));
      vec3 veil=horizonColour(sunAngle*sunAngle*sunAngle);
      float mist=valleyHaze(length(vViewPosition),height,.58);
      return mix(surface,sRGBTransferEOTF(vec4(veil,1.)).rgb,mist);
    }
  `,
  )
}

// A pair of spruce stands, larch and deciduous trees share a single batch.
// Three stationary sprays pass through a tapered bole. The sloping top
// carries the overhead projection for the view from the passenger windows.
export function crown() {
  const points = [],
    prints = [],
    index = []
  const vertex = (x, y, z, u, v, kind) => {
    prints.push(u, v, kind)
    return points.push(x, y, z) / 3 - 1
  }
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI) / 3
    const x = 0.5 * Math.cos(a),
      z = 0.5 * Math.sin(a)
    const s = vertex(-x, 0, -z, 0, 0, 0)
    vertex(x, 0, z, 1, 0, 0)
    vertex(x, 1, z, 1, 1, 0)
    vertex(-x, 1, -z, 0, 1, 0)
    index.push(s, s + 1, s + 2, s, s + 2, s + 3)
  }
  const cap = vertex(0, 0.65, 0, 0.5, 0.5, 1)
  for (const [x, z] of [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0.5],
    [-0.5, 0.5],
  ])
    vertex(x, 0.38, z, x + 0.5, 0.5 - z, 1)
  for (let i = 0; i < 4; i++) index.push(cap, cap + i + 1, cap + 1 + ((i + 1) % 4))
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * Math.PI) / 3
    const x = Math.cos(a),
      z = Math.sin(a)
    const s = vertex(x * 0.035, -0.2, z * 0.035, 0, 0, 2)
    vertex(x * 0.008, 0.79, z * 0.008, 0, 0, 2)
    const t = i === 2 ? s - 4 : s + 2
    index.push(s, t, t + 1, s, t + 1, s + 1)
  }
  const shape = new T.BufferGeometry()
  shape.setIndex(index)
  shape.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  shape.setAttribute('spray', new T.Float32BufferAttribute(prints, 3))
  return shape
}

export const woodland = /* glsl */ `
  // A shaft and three continuous sprays share the same highlights from
  // every side. Interpolate a radial normal to hide the flat print faces.
  float breadth=length(basis[0])/length(basis[1]);
  float form=step(.425,breadth)+step(.546,breadth)+step(.692,breadth);
  #ifdef BOUGH
  vPrint=(vec2(4.+256.*form,772.)+248.*spray.xy)/1024.;
  #else
  vec2 scale=vec2(254.,mix(510.,254.,step(.5,spray.z)));
  vec2 start=vec2(1.+256.*form,spray.z>.5 ? 1. : 257.);
  vPrint=(start+scale*spray.xy)/1024.;
  if(spray.z>.5 && spray.z<1.5) {
    // At low angles the side boughs should break up the tree line.
    // Keep the overhead plane inside those boughs.
    vLocal.y=position.y+step(2.5,form)*.071;
    vLocal.xz*=mix(.894,.914,step(2.5,form));
  }
  #endif
  type=vec2(form,spray.z);
  vec3 normalTree=normalize(vec3(position.x, .13+position.y*.25, position.z));
  vec3 radial=normalize(basis*normalTree);
  #ifdef BOUGH
    vec3 n=normalize(basis*(normal/max(vec3(.001), vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])))));
    radial=normalize(mix(radial,n,spray.z>1.5?.92:.35));
    if(spray.z<1.5)tint*=spray.z*(.875+.275*clamp(radial.y,0.,1.));
  #endif
  float beam=dot(radial,lamp*vec3(-1.,1.,-1.));
  beam=.074+.685*max(-.08,beam);
  // Width, yaw and height survive rebasing and zoom exactly. Sampling
  // a rounded chart position here would flicker on integer grid lines.
  float leaf=fract(dot(basis[0].xz,vec2(.473,.064))+basis[1].y*.051);
  vLocal.xz+=vec2(leaf-.5,fract(leaf*5.31)-.5)*.064*max(0.,vLocal.y);
  tint *= vec3(.91+.25*leaf,.79+.22*leaf,.72+.25*leaf)*(.73+.493*clamp(position.y,0.,1.));
  vTint.a=.5+.5*beam;
`

export const needles = /* glsl */ `
  if(type.y>1.5){
    colour=vec3(.317,.223,.126)*(.06+.86*diffuse+.23*lunar)*(.519+.617*vTint.a);
    #ifdef BOUGH
      vec4 grainBark=texture2D(grain,vec2(vLocal.x+vLocal.z*.47,vLocal.y*.67)*vec2(.98,.099));
      colour*=(.73+.54*grainBark.r)*(.69+.57*vTint.a*solar);
      colour*=mix(vec3(.38,.47,.29),vec3(1.),smoothstep(.0,.118,vLocal.y));
    #endif
  } else {
    vec4 spray = texture2D(groves,vPrint,-.34);
    // Mip filtering integrates the tiny gaps between individual needles.
    #ifdef BOUGH
      if(spray.a<.246)discard;
      coverage=smoothstep(.15,.63,spray.a);
    #else
      if(spray.a<.45) discard;
    #endif
    float depth=.55+.626*spray.b;
    float twig=.34+1.079*spray.r;
    #ifdef BOUGH
      float crown=1.02;
    #else
      float crown=1.-.185*step(.5,type.y);
    #endif
    colour *= twig*depth*crown*mix(vec3(1.21,.762,.58),vec3(1.),spray.g);
    colour += vec3(.124,.085,.021)*smoothstep(.59,.98,spray.r)*solar*vTint.a;
  }
`
