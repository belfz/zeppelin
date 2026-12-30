import * as T from 'three'
import { mapDisplay } from '../exposure.js'
import { naturalLight } from '../natural-light.js'
import { attitude } from '../ship-shadows.js'
import { shipDirection } from '../voyage-clock.js'
import { countrysideLayer, horizonLayer, sightLayer } from '../visibility.js'
import { deg, ports, route } from './route.js'
import { serviceYard } from './depot.js'
import { streets, townSurface } from './basin.js'
import { yardSample } from './yard-shade.js'
import { falkenau } from './falkenau.js'
import { portArt } from './port-art.js'
import { outpostArt } from './drop/field.js'
import { villages } from './villages.js'
import { cloudbank } from './cloudbank.js'
import { wayside } from './wayside.js'
import { grid, groundStep, railway, towpath } from './relief.js'

// Seven nested square grids. The moving outer edge collapses odd vertices
// onto the next grid, shared even across negative chart coordinates. No
// per-frame mesh uploads, skirts, tile requests or floating point world drift.
function rings(half = 64, first = groundStep, last = 768) {
  const points = [],
    indices = []
  for (let size = first; size <= last; size *= 2) {
    const start = points.length / 3
    for (let j = -half; j <= half; j++) {
      for (let i = -half; i <= half; i++) {
        const a = points.length / 3,
          b = a - (half * 2 + 1)
        points.push(i, j, size)
        if (a === start || i === -half || j === -half) continue
        if (size > first && Math.max(Math.abs(i - 0.5), Math.abs(j - 0.5)) < half / 2) continue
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
  float land(vec2 st) { return textureLod(relief, texel(st), 0.).r; }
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
  ${yardSample}
  ${townSurface}
  ${serviceYard}
  uniform float diffuse, solar, sunset, lunar, day, time;
  uniform vec4 bridge, packet;
  uniform vec3 outpost;
  uniform vec2 span;
  vec4 noiseAt(vec2 st, float metres) {
    return texture2D(grain, st / (512. * metres));
  }
  // Integrate narrow lines across a pixel, including oblique views of a
  // distant bank. A fixed world-space width alone makes the rails sparkle.
  float stroke(float d, float halfWidth, float pixel) {
    return smoothstep(-pixel,pixel,d+halfWidth) - smoothstep(-pixel,pixel,d-halfWidth);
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
    float height = post.r;
    float water = post.g;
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
    // Break the uniform grey faces into tilted strata, gullies and scree.
    // Limit the high frequencies on distant snow so it stays still in motion.
    float crag = (1.-angle)*.39 + .06;
    float stratum = height + p.x*.09 - p.y*.13 + 36.*fold.a + 9.*tuft.r;
    vec4 seam = noiseAt(vec2(p.x-p.y*.48+mottle*53.,stratum*6.),98.);
    vec2 rough = (tuft.rg-.5)*.65 + (seam.gb-.5)*.75 + (detail.rg-.5)*.48;
    vec3 n = normalize(vec3(slope.x + crag*rough.x,1.,slope.y + crag*rough.y));
    float vegetation = 1.-smoothstep(1670.,2030.,height + mottle*730.);
    float snow = smoothstep(2040.,2240.,height + mottle*580. + 115.*n.x - 440.*grade + 132.*seam.g);
    float wood = vegetation * smoothstep(.24,.52,fold.x*.22 + wide.g*.48 + tuft.b*.14 + grade - .12);
    float field = (1. - smoothstep(.05,.24,grade))*vegetation*(1.-smoothstep(1220.,1580.,height+180.*mottle));
    // The cultivated valley floor follows two oblique cadastral grids.
    vec2 uv = mat2(.88,.47,-.47,.88) * p / vec2(216.,92.) + wide.xy*.35;
    uv.x += texture2D(grain,vec2(.5,floor(uv.y)+.5)/512.).b * 2.;
    vec4 crop = texture2D(grain,(floor(uv)+.5)/512.);
    vec2 edge = abs(fract(uv)-.5);
    float verge = smoothstep(.474,.5,max(edge.x,edge.y)) * (1.-smoothstep(2800.,8500.,distanceM));
    float rows = sin(dot(p, crop.g>.58 ? vec2(-.652,.347) : vec2(.37,.697)))*.045;
    vec3 meadow = mix(vec3(.47,.51,.28),vec3(.69,.64,.405),fold.r*.62 + .18);
    vec3 farm = mix(vec3(.33,.435,.235),vec3(.78,.68,.39),crop.x*.73+crop.y*.22);
    farm *= 1.-.29*verge + rows*(1.-smoothstep(700.,2100.,distanceM));
    vec3 ground = mix(meadow, farm, field);
    ground = mix(ground,vec3(.091,.215,.151) + vec3(.093,.084,.032)*tuft.g, wood);
    vec3 stone = mix(vec3(.21,.245,.31), vec3(.65,.598,.533), wide.a*.53+fold.g*.24+seam.r*.23);
    stone *= 1. + .14*(seam.b-.5) - .18*smoothstep(.71,.91,seam.r);
    ground = mix(stone,ground,angle * vegetation);
    ground = mix(ground,mix(vec3(.68,.785,.914),vec3(.975,.992,1.),.24+.76*n.y),snow);
    float textureGain = mix(.36,1.,vegetation)+.33*wood;
    ground *= 1. + textureGain*(mottle*.69 + .17*(detail.b-.5) + .10*(speck.a-.5));
    // At ground level break up the broad terrain samples with windrows,
    // cleaved stone and a finer grain. Use mipmapped world-space detail
    // and fade it out well before leaving the innermost terrain ring.
    float closeUp = 1.-smoothstep(165.,510.,distanceM);
    if(closeUp>0. && water>-16.) {
      vec2 furrow = mat2(.88,.47,-.47,.88) * p;
      vec4 blades = noiseAt(furrow*vec2(.52,1.3)+speck.rg*.18,.22);
      vec4 grit = noiseAt(p+blades.ra*.055,.085);
      vec4 split = noiseAt(vec2(p.x-p.y*.52,height*2.+p.x*.33-p.y*.18)+speck.rg*.22,.57);
      float grass = (blades.g-.5)*.49+(grit.x-.5)*.68+(speck.g-.5)*.275;
      float fissure = 1.-smoothstep(.06,.32,split.x*.71+speck.b*.25+grit.r*.04);
      float veins = smoothstep(.57,.98,split.y*.73+grit.g*.27)*.49;
      float rock = veins-fissure*.57+(grit.z-.5)*.59+(speck.r-.5)*.22;
      ground *= 1.+closeUp*mix(rock,grass,angle*vegetation)*(1.-snow*.8);
      n = normalize(n+vec3(split.r-.5,grit.x*.24,blades.b-.5)*closeUp*mix(.56,.16,angle));
    }
    // Meadow, scrub and intermittent gravel between the fields and the
    // water. Vary the width of the strand, never the surveyed waterline.
    float pixel = clamp(.62*fwidth(water),.7,44.);
    if (water > -pixel && water < 270.) {
      float apron = 69. + 112.*wide.b + 62.*(fold.g-.5) + 36.*(tuft.r-.5);
      float brush = smoothstep(.18,.82,.59*fold.r+.31*tuft.g+.1*detail.r);
      vec3 bank = mix(vec3(.12,.25,.16),vec3(.49,.54,.27),brush);
      bank *= 1. + mottle*.99 + (detail.b-.5)*.23 + (speck.r-.5)*.16;
      ground = mix(ground,bank,angle*(1.-smoothstep(apron*.29,apron,water)));
      float wash = 3. + 21.*smoothstep(.24,.81,fold.a*.6 + tuft.b*.27 + detail.g*.13);
      float gravel = 1.-smoothstep(wash*.64-pixel,wash+pixel,water);
      vec3 shingle = mix(vec3(.39,.385,.318),vec3(.81,.758,.584),tuft.g*.55+fold.b*.45);
      shingle *= (.67+.33*smoothstep(0.,6.,water))*(1.+(speck.b-.5)*.35+mottle*.63);
      ground = mix(ground,shingle,gravel);
      // The dry offsets leave room for both tracks, even at grazing angles.
      float path = stroke(water-${towpath}.-(tuft.g-.5)*17.,6.,max(pixel,5.));
      float rail = stroke(water-${railway}.,4.,max(pixel,4.));
      ground = mix(ground,vec3(.82,.745,.58),path*angle*.74);
      ground *= 1. - rail*angle*.51;
    }
    ${streets}
    vec2 yard=yardFrame(p);
    bool atField = dot(fieldSite.zw,fieldSite.zw)>.5;
    if(atField && abs(yard.x)<405. && abs(yard.y)<505.)
      ground=serviceRoads(ground,yard,detail,speck,distanceM);
    // Paint the pennants onto the actual relief, including ring seams.
    // The white perimeter is the surveyed limit. The orange disc is a
    // fixed-size aiming reference even on the introductory 350 m field.
    vec2 zone = abs(p - outpost.xy);
    float fieldLights = 0.;
    if (outpost.z > 0. && max(zone.x,zone.y) < outpost.z + 24.) {
      float r = length(zone);
      float edge = 1.-smoothstep(1.7,3.8,abs(r-outpost.z));
      float a = atan(zone.y,zone.x+.001);
      float flags = smoothstep(-.25,.25,cos(a*48.));
      float target = 1.-smoothstep(26.,27.,r);
      float cross = max(max(zone.x,zone.y) - 18., min(zone.x,zone.y) - 5.);
      float stripe = max(1.-smoothstep(-.5,.5,cross),smoothstep(23.,24.,r));
      vec3 linen = mix(vec3(.94,.21,.066),vec3(1.,.98,.85),stripe);
      ground = mix(ground,linen*(.97+.1*mottle),target);
      ground = mix(ground,vec3(1.,.94,.7),flags*edge);
      fieldLights = stripe*target*.48 + flags*edge*.33;
    }
    float sun = max(0., dot(n,lamp)) * vShadow;
    // High, broken shade drifts along the slopes. Leave the lamps and
    // checkerboards at the aerodromes under the same light as the ship.
    float inland = smoothstep(2200.,9400.,min(length(p-city),min(length(p),length(p-vec2(300000.,0.)))));
    vec4 cover = noiseAt(p+fold.ab*265.+vec2(.23,.18)*time, 2220.);
    float overcast = smoothstep(.35,.76,cover.g*.62+wide.g*.29+fold.a*.09);
    sun *= 1. - .62*overcast*inland;
    vec3 colour = ground*(vec3(.044,.075,.132) + lunar*vec3(.16,.231,.32));
    vec3 beam = mix(vec3(1.,.51,.24),vec3(1.,.93,.79),day);
    colour += ground*(vec3(.39,.46,.58)*diffuse + beam*(.96*solar*sun + .15*sunset));
    colour += (fieldLights+streetLight) * vec3(1.,.76,.39) * (1.-day);
    // Keep the visible shoreline on the signed waterline used by the
    // contact probe. Mottling softens the transition on either bank.
    float rim = water * (.82 + .74*tuft.g + .32*detail.r);
    if (water < pixel) {
      vec3 ripple = noiseAt(p*vec2(.36,1.3) + time * vec2(.27,.46), 3.).xyz;
      vec3 normal = normalize(vec3((ripple.x-.5)*.11,1.,(ripple.y-.5)*.14));
      if(closeUp>0.){
        vec4 capillary=noiseAt(p*vec2(.48,1.6)+vec2(.19,.28)*time,.39);
        vec4 chop=noiseAt(p*vec2(.82,1.4)+ripple.xy*.24-vec2(.17,.13)*time,.18);
        vec2 roughness=(capillary.xy-.5)*.14+(chop.yz-.5)*.092;
        normal=normalize(normal+vec3(roughness.x,0.,roughness.y)*closeUp);
      }
      vec3 lake = mix(vec3(.038,.211,.323),vec3(.129,.554,.544),smoothstep(-294.,4.,rim));
      lake += (vec3(.062,.164,.174)*(fold.b-.5) + .066*(tuft.g-.5)) * (1.-smoothstep(-80.,14.,rim));
      lake *= .15 + .85*diffuse + .28*lunar;
      lake += vec3(.21,.17,.1)*smoothstep(-12.,10.,rim)*diffuse;
      float fresnel = pow(1.-clamp(dot(v,normal),0.,1.),3.);
      lake = mix(lake,sky,.10 + .83*fresnel);
      lake += vec3(1.,.85,.56) * pow(max(0.,dot(reflect(-lamp,normal),v)),320.) * solar * vShadow;
      vec2 steamer = p - packet.xy + lamp.xz*5./max(.24,lamp.y);
      float hull = length(vec2(.2*dot(steamer,packet.zw),dot(steamer,vec2(-packet.w,packet.z))));
      lake *= 1. - (.2+.46*solar*vShadow)*(1.-smoothstep(5.,11.,hull));
      colour = mix(lake,colour,smoothstep(-pixel,pixel,water));
    }
    if(abs(p.x-bridge.x)<1770.){
      vec2 d = p - bridge.xy + lamp.xz*max(0.,bridge.w-height)/max(.2,lamp.y);
      float under = abs(d.x - d.y*bridge.z);
      float edge = min(d.y-span.x,span.y-d.y);
      float contact = smoothstep(-8.,12.,edge)*(1.-smoothstep(4.,11.,under));
      colour *= 1. - .54*solar*contact*vShadow;
    }
    // Aurelia's moving shadow stretches downslope at first light.
    vec2 shadow = p - here.xz + lamp.xz*(here.y-height)/max(.11,lamp.y);
    float blur = 6.+.018*max(0.,here.y-height);
    float shade = length(vec2(dot(shadow,forward)*.18, dot(shadow,vec2(-forward.y,forward.x))));
    colour *= 1.-(.5*solar*vShadow)*(1.-smoothstep(15.,25.+blur,shade));
    // The envelope also screens diffuse light even with the sun behind
    // the mountain. Tighten this contact shade under a low keel.
    if(closeUp>0. && here.y-height<84.) {
      vec2 delta=p-here.xz;
      float keel=length(vec2(dot(delta,forward)*.19,dot(delta,vec2(-forward.y,forward.x))));
      float screen=(1.-smoothstep(8.,32.,keel))*(1.-smoothstep(23.,84.,here.y-height));
      colour*=1.-closeUp*.39*screen;
    }
    if(atField && abs(yard.x)<430. && abs(yard.y)<196.){
      colour *= 1.-.52*solar*vShadow*groundShadow(yard);
    }
    // Moist air pools in the lower valleys, especially around sunrise.
    float basin = 1. - smoothstep(1170.,1970.,height+fold.a*160.);
    float veil = basin * (.000023+.000047*sunset)*(.22+wide.a);
    float air = 1. - exp(-distanceM * (.00005 + veil));
    colour = mix(colour,sky,air);
    colour = mix(colour,sky,smoothstep(23000.,43500.,distanceM));
    gl_FragColor = sRGBTransferEOTF(vec4(clamp(colour,0.,1.),1.));
    ${mapDisplay}
    #include <colorspace_fragment>
  }
`

export function countryside(scene, relief, renderer) {
  const { width, height, s, t, step } = grid
  // Keep the compact survey as the sole CPU copy. The renderer reads
  // image.data on upload (also after context restoration). Release the
  // 25 MiB staging array as soon as the half-float texture is resident.
  const data = new T.DataTexture(null, width, height, T.RGFormat, T.HalfFloatType)
  let staging
  data.image = {
    width,
    height,
    get data() {
      return (staging ??= relief.textureData(T.DataUtils.toHalfFloat))
    },
  }
  data.onUpdate = () => {
    staging = null
  }
  data.minFilter = data.magFilter = T.LinearFilter
  data.needsUpdate = true
  const root = new T.Group()
  root.name = 'Alpine districts'
  scene.add(root)
  const uniforms = {
    outpost: { value: new T.Vector3() },
    city: { value: new T.Vector2(ports.falkenau.s, ports.falkenau.t) },
    basin: { value: null },
    fieldSite: { value: new T.Vector4() },
    fieldMask: { value: null },
    grain: { value: grainMap() },
    atlas: { value: new T.Vector4(s - step / 2, t - step / 2, 1 / (width * step), 1 / (height * step)) },
    relief: { value: data },
    forward: { value: new T.Vector2() },
    here: { value: new T.Vector3() },
    lamp: { value: new T.Vector3() },
    raySun: { value: new T.Vector3() },
    bridge: { value: new T.Vector4() },
    span: { value: new T.Vector2() },
    packet: { value: new T.Vector4() },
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
  cloudbank(root, uniforms, relief)
  const station = new T.Group()
  station.name = 'S04 · field and ground'
  root.add(station)
  const field = outpostArt(station, relief, uniforms)
  const settlements = villages(root, relief, uniforms)
  const skyline = falkenau(root, relief, uniforms)
  const fields = portArt(root, uniforms, renderer)
  const traffic = wayside(root, uniforms)
  root.traverse((node) => node.layers.set(countrysideLayer))
  // A single, continuous grid for the six sides of each reflection probe.
  // It shares the live relief, water and lighting with the full-detail view.
  const horizon = new T.Mesh(rings(42, 500, 500), surface.material)
  horizon.layers.set(horizonLayer)
  horizon.frustumCulled = false
  horizon.renderOrder = surface.renderOrder
  root.add(horizon)
  const up = new T.Vector3(0, 1, 0)
  const yaw = new T.Quaternion()
  function update(
    { ship, clock, realSeconds: seconds, elapsed: voyage, port, sealed, impact, job, wind },
    sky,
  ) {
    field(ship, job?.site, wind, voyage)
    settlements(ship)
    skyline(ship, seconds)
    const locomotive = traffic(ship, voyage)
    const light = naturalLight(sky)
    const { sun } = sky
    const [x, y, z] = shipDirection(sun.azimuth, sun.elevation, route.course)
    uniforms.lamp.value.set(-x, y, -z)
    fields(ship, clock.utcMs, seconds, sealed ? null : port)
    uniforms.raySun.value.fromArray(sun.direction).applyQuaternion(attitude(ship))
    const heading = (ship.heading - route.course) * deg
    uniforms.forward.value.set(Math.cos(heading), Math.sin(heading))
    uniforms.here.value.set(ship.s, ship.altitude, ship.t)
    uniforms.time.value = (seconds + (impact?.time ?? 0)) % 65536
    uniforms.day.value = light.daylight
    for (const key of ['solar', 'lunar', 'diffuse', 'sunset']) uniforms[key].value = light[key]
    root.quaternion
      .copy(attitude(ship))
      .multiply(yaw.setFromAxisAngle(up, (ship.heading - route.course) * deg))
    return locomotive
  }
  // Only draw the nearby relief and the real outpost batches into the
  // glass. Crop the same 12 m grid without changing its sample positions
  // or resolution. A close ridge approach needs only 16 × 16 cells.
  let fill, patch, crops
  function renderField(camera, radius) {
    if (!patch) {
      crops = [8, 16, 32, 64].map((half) => ({
        extent: (half - 1) * groundStep,
        geometry: rings(half, groundStep, groundStep),
      }))
      patch = new T.Mesh(crops[0].geometry, surface.material)
      patch.frustumCulled = false
      patch.layers.set(sightLayer)
      fill = new T.AmbientLight(0xfff4e3)
      fill.layers.set(sightLayer)
      station.add(patch, fill, camera)
      camera.layers.set(countrysideLayer)
      camera.layers.enable(sightLayer)
    }
    const reach = radius + Math.hypot(camera.position.x, camera.position.z)
    patch.geometry = crops.find((crop) => crop.extent >= reach).geometry
    fill.intensity = 0.18 + 2.9 * uniforms.diffuse.value
    renderer.render(station, camera)
  }
  return { root, update, renderField, grain: uniforms.grain.value }
}
