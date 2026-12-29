import * as T from 'three'
import { mapDisplay } from '../exposure.js'
import { naturalLight } from '../natural-light.js'
import { attitude } from '../ship-shadows.js'
import { shipDirection } from '../voyage-clock.js'
import { deg, route } from './route.js'
import { portArt } from './port-art.js'
import { villages } from './villages.js'
import { grid } from './relief.js'

// Seven nested square grids. The moving outer edge collapses odd vertices
// onto the next grid, shared even across negative chart coordinates. No
// per-frame mesh uploads, skirts, tile requests or floating point world drift.
function rings(half = 64) {
  const points = [],
    indices = []
  for (let size = 12; size <= 768; size *= 2) {
    const start = points.length / 3
    for (let j = -half; j <= half; j++) {
      for (let i = -half; i <= half; i++) {
        const a = points.length / 3,
          b = a - (half * 2 + 1)
        points.push(i, j, size)
        if (a === start || i === -half || j === -half) continue
        if (size > 12 && Math.max(Math.abs(i - 0.5), Math.abs(j - 0.5)) < half / 2) continue
        indices.push(b - 1, a - 1, b, b, a - 1, a)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setIndex(indices)
  return geo
}

function grainMap() {
  const data = new Uint8Array(512 * 512 * 4)
  let seed = 375967
  for (let i = 0; i < data.length; i++) {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    data[i] = seed & 255
  }
  const map = new T.DataTexture(data, 512, 512)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

const common = /* glsl */ `
  uniform sampler2D relief;
  uniform sampler2D grain;
  uniform vec3 here, lamp;
  uniform vec2 forward;
  uniform vec4 atlas;
  varying vec3 vPoint;
  varying vec3 vView;
  varying float vShadow;
  vec2 texel(vec2 st) { return (st - atlas.xy) * atlas.zw; }
  // Recover the 16-bit value from the bilinearly filtered bytes.
  float metres(vec2 rg) { return dot(rg, vec2(65280.,255.)); }
  float land(vec2 st) { return metres(textureLod(relief, texel(st), 0.).rg); }
`
const vertexShader = /* glsl */ `
  ${common}
  void main() {
    float stepSize = position.z;
    vec2 cell = floor(here.xz / stepSize) + position.xy;
    vec2 d = abs(cell - here.xz / stepSize);
    float seam = smoothstep(44., 62., max(d.x,d.y));
    vec2 st = mix(cell, floor(cell / 2.) * 2., seam) * stepSize;
    float h = land(st);
    // A broad terrain shadow softens across the alpine valleys as the sun rises.
    float slope = 0.;
    vec2 toward = lamp.xz / max(.001, length(lamp.xz));
    float reach = 265.;
    for(int i=0;i<8;i++){
      slope = max(slope, (land(st + reach * toward) - h - 10.) / reach);
      reach *= 1.82;
    }
    vShadow = smoothstep(-.06,.08,lamp.y - slope*length(lamp.xz));
    vPoint = vec3(st.x, h, st.y);
    vec3 local = (vPoint - here) * vec3(-1.,1.,-1.);
    vec3 eye = (cameraPosition * mat3(modelMatrix)) * vec3(-1.,1.,-1.);
    vView = eye + here - vPoint;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(local,1.);
    // The final few depth units belong to the celestial sphere.
    gl_Position.z = min(gl_Position.z,gl_Position.w*.9999994);
  }
`

const fragmentShader = /* glsl */ `
  ${common}
  uniform float diffuse, solar, sunset, lunar, day, time;
  vec4 noiseAt(vec2 st, float metres) {
    return texture2D(grain, st / (512. * metres));
  }
  vec3 haze(vec3 v, float facing) {
    vec3 blue = mix(vec3(.038,.063,.109), vec3(.63,.746,.86), diffuse);
    blue += vec3(.16,.18,.23)*lunar;
    blue += vec3(.3,.26,.18)*facing*diffuse;
    blue += vec3(.34,.094,.027) * sunset * (.4 + facing);
    return blue;
  }
  void main() {
    vec2 p = vPoint.xz;
    float distanceM = length(vView);
    vec3 v = normalize(vView);
    float facing = pow(max(0.,dot(-v,lamp)),3.);
    vec3 sky = haze(v,facing);
    vec4 post = texture2D(relief, texel(p));
    float height = metres(post.rg);
    float water = (post.b * 255. - 128.) * 6.;
    vec4 wide = noiseAt(p,1340.);
    vec4 fold = noiseAt(p + wide.xy * 270., 240.);
    vec4 tuft = noiseAt(p + fold.rg * 24., 37.);
    vec4 detail = noiseAt(p,5.6);
    vec4 speck = noiseAt(p,1.05);
    float mottle = dot(vec4(wide.r,fold.b,tuft.r,detail.r)-.5,vec4(.26,.26,.24,.24));
    vec2 dx = vec2(86.,0.);
    vec2 slope = vec2(land(p-dx.xy)-land(p+dx.xy),land(p-dx.yx)-land(p+dx.yx))/172.;
    float grade = length(slope);
    float angle = 1. - smoothstep(.19,.62,grade + mottle * .45);
    float crag = (1.-angle)*.46 + .08;
    vec2 rough = (tuft.rg-.5)*.8 + (detail.rg-.5) + (speck.rg-.5)*.32;
    vec3 n = normalize(vec3(slope.x + crag*rough.x,1.,slope.y + crag*rough.y));
    float vegetation = 1.-smoothstep(1670.,2030.,height + mottle*730.);
    float snow = smoothstep(2110.,2310.,height + mottle*1000. + 165.*n.x - 390.*grade);
    float wood = vegetation * smoothstep(.2,.52,fold.x*.22 + wide.g*.48 + tuft.b*.14 + grade - .12);
    float field = (1. - smoothstep(.05,.24,grade))*vegetation;
    // The cultivated valley floor follows two oblique cadastral grids.
    vec2 uv = mat2(.88,.47,-.47,.88) * p / vec2(216.,92.) + wide.xy*.35;
    vec4 crop = texture2D(grain,(floor(uv)+.5)/512.);
    vec2 edge = abs(fract(uv)-.5);
    float verge = smoothstep(.47,.5,max(edge.x,edge.y)) * (1.-smoothstep(2800.,8500.,distanceM));
    vec3 meadow = mix(vec3(.47,.51,.28),vec3(.69,.64,.405),fold.r*.62 + .18);
    vec3 farm = mix(vec3(.33,.435,.235),vec3(.78,.68,.39),crop.x*.73+crop.y*.22);
    farm *= 1.-.24*verge;
    vec3 ground = mix(meadow, farm, field);
    ground = mix(ground,vec3(.108,.241,.179) + vec3(.065,.05,.01)*tuft.g, wood);
    vec3 stone = mix(vec3(.29,.295,.33), vec3(.63,.586,.53), wide.a*.69+fold.g*.3);
    ground = mix(stone,ground,angle * vegetation);
    ground = mix(ground,vec3(.91,.947,.985),snow);
    ground *= 1. + mottle*.75 + .17*(detail.b-.5) + .13*(speck.a-.5);
    // A narrow railway and a lighter towpath follow the water on both banks.
    float road = abs(water - 116. - (tuft.g-.5)*17.);
    float rail = abs(water - 57.);
    ground = mix(ground,vec3(.82,.745,.58),(1.-smoothstep(1.,11.,road))*angle*.74);
    ground *= 1. - (1.-smoothstep(1.,7.,rail))*angle*.51;
    float sun = max(0., dot(n,lamp)) * vShadow;
    vec3 colour = ground*(vec3(.044,.075,.132) + lunar*vec3(.16,.231,.32));
    vec3 beam = mix(vec3(1.,.51,.24),vec3(1.,.93,.79),day);
    colour += ground*(vec3(.39,.46,.58)*diffuse + beam*(.96*solar*sun + .15*sunset));
    float rim = water + (tuft.g-.5)*22. + (detail.r-.5)*5.;
    if (rim < 20.) {
      vec3 ripple = noiseAt(p + time * vec2(.5,.2), 3.).xyz;
      vec3 normal = normalize(vec3((ripple.x-.5)*.08,1.,(ripple.y-.5)*.12));
      vec3 lake = mix(vec3(.03,.24,.335),vec3(.186,.536,.578),smoothstep(-184.,4.,rim));
      lake *= .15 + .85*diffuse + .28*lunar;
      lake += vec3(.21,.17,.1)*smoothstep(-12.,10.,rim)*diffuse;
      float fresnel = pow(1.-clamp(dot(v,normal),0.,1.),3.);
      lake = mix(lake,sky,.18 + .72*fresnel);
      lake += vec3(1.,.85,.56) * pow(max(0.,dot(reflect(-lamp,normal),v)),320.) * solar * vShadow;
      colour = mix(lake,colour,smoothstep(-3.,9.,rim));
    }
    // Aurelia's moving shadow stretches downslope at first light.
    vec2 shadow = p - here.xz + lamp.xz*(here.y-height)/max(.11,lamp.y);
    float blur = 6.+.018*max(0.,here.y-height);
    float shade = length(vec2(dot(shadow,forward)*.18, dot(shadow,vec2(-forward.y,forward.x))));
    colour *= 1.-(.5*solar*vShadow)*(1.-smoothstep(15.,25.+blur,shade));
    float air = 1. - exp(-distanceM * (.000052 + .000024*max(0.,1.-height*.0007)));
    colour = mix(colour,sky,air);
    colour = mix(colour,sky,smoothstep(23000.,43500.,distanceM));
    gl_FragColor = sRGBTransferEOTF(vec4(clamp(colour,0.,1.),1.));
    ${mapDisplay}
    #include <colorspace_fragment>
  }
`

export function countryside(scene, relief) {
  const { width, height, s, t, step } = grid
  const data = new T.DataTexture(relief.rgba, width, height)
  data.minFilter = data.magFilter = T.LinearFilter
  data.needsUpdate = true
  const root = new T.Group()
  root.name = 'Lake Constance to Valdora'
  scene.add(root)
  const uniforms = {
    grain: { value: grainMap() },
    atlas: { value: new T.Vector4(s - step / 2, t - step / 2, 1 / (width * step), 1 / (height * step)) },
    relief: { value: data },
    forward: { value: new T.Vector2() },
    here: { value: new T.Vector3() },
    lamp: { value: new T.Vector3() },
    raySun: { value: new T.Vector3() },
    time: { value: 0 },
    day: { value: 0 },
    diffuse: { value: 0 },
    solar: { value: 0 },
    lunar: { value: 0 },
    sunset: { value: 0 },
  }
  const surface = new T.Mesh(rings(), new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader }))
  surface.frustumCulled = false
  surface.renderOrder = 20
  root.add(surface)
  const settlements = villages(root, relief, uniforms)
  const fields = portArt(root, uniforms)
  const up = new T.Vector3(0, 1, 0)
  const yaw = new T.Quaternion()
  function update(ship, sky, seconds) {
    settlements(ship)
    fields(ship)
    const light = naturalLight(sky)
    const { sun } = sky
    const [x, y, z] = shipDirection(sun.azimuth, sun.elevation, route.course)
    uniforms.lamp.value.set(-x, y, -z)
    uniforms.raySun.value.fromArray(sun.direction).applyQuaternion(attitude(ship))
    const heading = (ship.heading - route.course) * deg
    uniforms.forward.value.set(Math.cos(heading), Math.sin(heading))
    uniforms.here.value.set(ship.s, ship.altitude, ship.t)
    uniforms.time.value = seconds % 65536
    uniforms.day.value = light.daylight
    for (const key of ['solar', 'lunar', 'diffuse', 'sunset']) uniforms[key].value = light[key]
    root.quaternion
      .copy(attitude(ship))
      .multiply(yaw.setFromAxisAngle(up, (ship.heading - route.course) * deg))
  }
  return { root, update }
}
