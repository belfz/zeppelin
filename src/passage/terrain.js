import * as T from 'three'
import { mapDisplay } from '../exposure.js'
import { naturalLight } from '../natural-light.js'
import { attitude } from '../ship-shadows.js'
import { shipDirection } from '../voyage-clock.js'
import { countrysideLayer, horizonLayer, sightLayer } from '../visibility.js'
import { deg, ports, route } from './route.js'
import { serviceYard } from './depot.js'
import { streets, townSurface } from './basin.js'
import { lanes, laneSurface } from './lanes.js'
import { yardSample } from './yard-shade.js'
import { falkenau } from './falkenau.js'
import { portArt } from './port-art.js'
import { surveyWater } from './survey/water-art.js'
import { contactAge } from './survey/deployment.js'
import { outpostArt } from './drop/field.js'
import { alpineAir } from './highlands.js'
import { margins } from './margins.js'
import { villages } from './villages.js'
import { settlementSites } from './woodlots.js'
import { cloudbank } from './cloudbank.js'
import { localSun, penumbra } from './penumbra.js'
import { gridPatch, groundPatches, groundPosts, tiledPosition } from './ground-patches.js'
import { bridgeShade } from './bridge.js'
import { lakes } from './lake.js'
import { bankWindow, shelfShape } from './shelf-window.js'
import { rockLight, shoreRocks } from './shore-rocks.js'
import { landCover } from './land-cover.js'
import { rollingStock } from './rolling-stock.js'
import { wayside } from './wayside.js'
import { grid } from './relief.js'
import { corridorInk, corridorVertex, riverLines } from './corridors.js'
import { localGround, localWindows } from './local-window.js'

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
  varying vec2 vSunlight;
  varying float vShadow;
  varying vec2 vDetailSlope, vChartOffset;
  varying float vFoldHeight, vBankLift;
  vec2 texel(vec2 st) { return (st - atlas.xy) * atlas.zw; }
  float land(vec2 st) { return textureLod(relief, texel(st), 0.).r; }
`
const projection = /* glsl */ `
  ${common}
  ${localSun}
  void projectGround(vec2 st,float h,vec2 offset){
    // A broad terrain shadow softens across the alpine valleys as the sun rises.
    float slope = 0.;
    vec2 toward = lamp.xz / max(.001, length(lamp.xz));
    float reach = 265.;
    for(int i=0;i<8;i++){
      slope = max(slope, (land(st + reach * toward) - h - 10.) / reach);
      reach *= 1.82;
    }
    vShadow = smoothstep(-.06,.08,lamp.y - slope*length(lamp.xz));
    vChartOffset=offset;
    vPoint = vec3(st.x, h, st.y);
    vSunlight = sunlightOffset(vPoint-here);
    vec3 local = vec3(-offset.x,h-here.y,-offset.y);
    // Work in the local survey frame, even a whole chart from the ship.
    vec3 eye = -modelViewMatrix[3].xyz * mat3(modelViewMatrix);
    vView = (eye-local) * vec3(-1.,1.,-1.);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(local,1.);
    // The final few depth units belong to the celestial sphere.
    gl_Position.z = min(gl_Position.z,gl_Position.w*.9999994);
  }
`
const vertexShader = /* glsl */ `
  ${projection}
  ${tiledPosition}
  ${localGround}
  ${shelfShape}
  ${groundPosts}
  // Ground height and the two components of a slope normal. The normal
  // is sampled in metres, so it remains stable at different mesh steps.
  vec3 localPost(sampler2D heightMap,vec2 st,float spanM){
    vec2 p=groundUV(st,spanM);
    vec2 dx=vec2(12./spanM,0.);
    float lift=textureLod(heightMap,p,0.).r;
    vec2 n=vec2(textureLod(heightMap,p-dx,0.).r-textureLod(heightMap,p+dx,0.).r,
                textureLod(heightMap,p-dx.yx,0.).r-textureLod(heightMap,p+dx.yx,0.).r);
    return vec3(lift,n/24.);
  }
  void main() {
    vec3 address=chartCell();
    float stepSize = address.z;
    vec2 cell = floor(here.xz / stepSize) + address.xy;
    vec2 st = groundPost(cell, stepSize, here.xz);
    float h = position.z==0. ? chartHeight(st, here.xz) : land(st);
    vec3 foldShape=vec3(0.);
    vBankLift=0.;
    // The auxiliary reflection probe keeps its single broad 500 m grid.
    if(position.z==0.){
      vec2 w=groundWeights(st);
      if(w.x>0.) foldShape=w.x*localPost(highGround,st,highSpan);
      if(w.y>0.) foldShape+=w.y*localPost(carrierGround,st,carrierSpan);
      h+=foldShape.x;
      // The shore chart carries measured dry-side steps. Its normals
      // use the same metre spacing and the same blend as the geometry.
      vec2 bankDistance=abs(st-here.xz);
      float r=max(bankDistance.x,bankDistance.y);
      if(r<bankEnd && bankActive){
        float shelf=shorePost(st,r);
        if(shelf>0.){
          vec2 off=vec2(3.,0.);
          foldShape.y+=(shorePost(st-off,r)-shorePost(st+off,r))/6.;
          foldShape.z+=(shorePost(st-off.yx,r)-shorePost(st+off.yx,r))/6.;
          vBankLift=shelf;
          h+=shelf;
        }
      }
    }
    vFoldHeight=foldShape.x;
    vDetailSlope=foldShape.yz;
    projectGround(st,h,st-here.xz);
  }
`

const fragmentShader = /* glsl */ `
  ${common}
  ${yardSample}
  ${townSurface}
  ${laneSurface}
  uniform float diffuse, solar, sunset, lunar, day, time;
  uniform sampler2D pasture;
  ${alpineAir}
  uniform vec4 bridge, packet;
  uniform vec2 landmarks;
  uniform vec3 outpost;
  uniform vec3 airship;
  uniform vec4 span;
  vec4 noiseAt(vec2 st, float metres) {
    return texture2D(grain, st / (512. * metres));
  }
  // Integrate narrow lines across a pixel, including oblique views of a
  // distant bank. A fixed world-space width alone makes the rails sparkle.
  float stroke(float d, float halfWidth, float pixel) {
    return smoothstep(-pixel,pixel,d+halfWidth) - smoothstep(-pixel,pixel,d-halfWidth);
  }
  ${rockLight}
  ${lakes}
  ${landCover}
  ${bridgeShade}
  ${corridorInk}
  ${serviceYard}
  void main() {
    vec2 p = vPoint.xz;
    float distanceM = length(vView);
    vec3 v = normalize(vView);
    float facing = max(0.,dot(-v,lamp));
    vec3 sky = horizonColour(facing*facing*facing);
    // Let adjacent slopes and their haze enter the umbra in turn.
    float beamPower = solar + vSunlight.x;
    float fillPower = diffuse + vSunlight.y;
    sky += vec3(.59,.68,.75)*vSunlight.y*(1.-smoothstep(23000.,43500.,distanceM));
    vec4 post = texture2D(relief, texel(p));
    float height = post.r;
    float water = post.g;
    vec4 wide = noiseAt(p,1340.);
    vec4 fold = noiseAt(p + wide.xy * 270., 240.);
    vec4 tuft = noiseAt(p + fold.rg * 24., 37.);
    vec4 detail = noiseAt(p,5.6);
    // The lightest possible lake bed becomes opaque below 288 m
    // of signed shoreline distance. No pebble grain reaches that limit.
    vec4 speck=vec4(.5);
    if(water> -289.) speck=noiseAt(p,1.05);
    float mottle = dot(vec4(wide.r,fold.b,tuft.r,detail.r)-.5,vec4(.26,.26,.24,.24));
    float pixel = clamp(.62*fwidth(water),.7,44.);
    vec2 shoreUV = vec2(vPoint.x-.55*vPoint.z+detail.w, water+vBankLift*3.);
    vec2 bankDx = dFdx(shoreUV), bankDy = dFdy(shoreUV);
    float pixelM = max(.013,.5*max(length(dFdx(p)),length(dFdy(p))));
    // Keep the distance law for the water and the moving keel shadow.
    float closeUp = 1.-smoothstep(165.,510.,distanceM);
    // Metres per framebuffer pixel on this piece of the slope. Derive
    // locally to retain precision even at the opposite end of the map.
    vec3 px = -dFdx(vView), py = -dFdy(vView);
    float footprint = max(length(px),length(py));
    vec3 resolve = 1.-smoothstep(vec3(.17,.69,3.),vec3(.84,3.8,11.),vec3(footprint));
    mat2 bearing = mat2(.96,-.28,.28,.96);
    vec2 warp = wide.xy*391. + fold.gb*39. + (tuft.rg-.5)*2.1;
    vec2 plotDx = bearing*px.xz + dFdx(warp);
    vec2 plotDy = bearing*py.xz + dFdy(warp);
    // The RG16F sample advances in two-metre steps near the summits.
    // Deriving narrow beds from it leaves dark terraces at arm's length.
    // Recover the continuous regional datum under the displaced surface.
    float rockLevel = mix(vPoint.y-vFoldHeight-vBankLift,height,smoothstep(1000.,2600.,distanceM));
    float stratum = rockLevel + p.x*.09 - p.y*.13 + 36.*fold.a + 9.*tuft.r;
    vec2 beds = vec2(p.x-p.y*.48 + 22.*tuft.g+8.*detail.x,
                     3.8*stratum + 5.4*detail.z + 1.8*speck.g);
    vec2 bedDx = dFdx(beds), bedDy = dFdy(beds);
    vec2 axis = fieldSite.zw;
    vec2 yard = yardFrame(here.xz)-vec2(dot(axis,vChartOffset),dot(vec2(-axis.y,axis.x),vChartOffset));
    bool atField = dot(fieldSite.zw,fieldSite.zw)>.5;
    float cliff = 0., shelter = 0.;
    vec2 slope = vec2(0.);
    if(water>-325.) {
      vec2 dx = vec2(86.,0.);
      vec2 west = textureLod(relief,texel(p-dx.xy),0.).rg;
      vec2 east = textureLod(relief,texel(p+dx.xy),0.).rg;
      vec2 north = textureLod(relief,texel(p-dx.yx),0.).rg;
      vec2 south = textureLod(relief,texel(p+dx.yx),0.).rg;
      vec2 a = west-east, b = north-south;
      // Concave shoulders below a steeper face collect frost and debris.
      shelter = smoothstep(5.,33.,west.r+east.r+north.r+south.r-4.*height);
      slope = vec2(a.x,b.x)/172.;
      if(water<78.) cliff=scarp(p,-vec2(a.y,b.y),height)*smoothstep(-325.,-123.,water);
    }
    // Deep water never needs the fields, street map or stone strata.
    vec3 colour=vec3(0.);
    if (water > -pixel) {
      float grade = length(slope);
      float angle = 1. - smoothstep(.19,.62,grade + mottle * .45);
      // Break the uniform grey faces into tilted strata, gullies and scree.
      // Limit the high frequencies on distant snow so it stays still in motion.
      float crag = (1.-angle)*.39 + .06;
      vec4 seam = noiseAt(vec2(p.x-p.y*.48+mottle*53.,stratum*6.),98.);
      vec2 rough = (tuft.rg-.5)*.65 + (seam.gb-.5)*.75 + (detail.rg-.5)*.48;
      // Keep crop boundaries and stone bands in the fixed regional frame.
      // Only their light follows the finer, locally displaced ground.
      vec2 face = slope + crag*rough + vDetailSlope;
      vec3 n = normalize(vec3(face.x,1.,face.y));
      float vegetation = 1.-smoothstep(1710.,2040.,height + mottle*610. + 160.*grade);
      float below = 1.-smoothstep(1260.,1560.,height + mottle*270.);
      float field = below * (1.-smoothstep(.078,.223,grade + .042*(fold.y-.5)));
      float wood = vegetation * smoothstep(.267,.54,fold.x*.22 + wide.g*.48 + tuft.b*.14 + grade - .12);
      vec3 meadow = mix(vec3(.32,.435,.22),vec3(.69,.645,.364),.64*fold.r + .36*wide.b);
      if (resolve.z>0. && angle*vegetation>0.) {
        vec2 stretch = vec2(.93,.22);
        vec2 drift = (p+tuft.gr*12.+fold.ba*26.)*stretch;
        vec4 sweep = textureGrad(grain,drift/3072.,px.xz*stretch/3072.,py.xz*stretch/3072.);
        meadow = mix(meadow,turf(meadow,sweep,tuft,detail),resolve.z);
      }
      vec3 ground = meadow;
      vec3 drill = vec3(0.);
      vec2 harvest = vec2(0.);
      // Deform adjoining patches together on the valley floor. Leave room
      // for the riverside earthworks, rough pasture and the village streets.
      if(field>.0 && water>50.){
        vec2 survey = bearing*p + warp;
        vec4 farm = textureGrad(pasture,survey/4096.,plotDx/4096.,plotDy/4096.);
        float flush = dot(farm.rg,vec2(.51,.49));
        vec3 crop = farm.rgb * mix(vec3(.83,.96,1.02),vec3(1.09,1.,.88),wide.a);
        crop += (.8*fold.a+.2*tuft.g-.5)*vec3(.076,.062,.025);
        if (resolve.z>0.) {
          float straw = swaths(survey,plotDx,plotDy,farm.a,drill);
          float worked = field*smoothstep(50.,165.,water);
          drill.xy = drill.xy*bearing;
          drill *= worked;
          // The survey palette places straw on warm plots, tilled
          // strips on the darker ochre plots and pasture on green.
          harvest.x = worked*smoothstep(-.046,.048,farm.r-farm.g);
          harvest.y = harvest.x*(1.-smoothstep(.395,.545,farm.g));
          crop += (farm.rgb-vec3(.54,.56,.29))*.16*resolve.z;
          crop *= 1.+straw*mix(.48,1.,smoothstep(.36,.63,flush))*resolve.z;
          crop += vec3(.039,.021,-.007)*resolve.y*(detail.a-.5);
        }
        ground=mix(meadow,crop,field*smoothstep(50.,165.,water)*(.82+.18*below));
      }
      vec3 copse = mix(vec3(.103,.222,.147),vec3(.226,.312,.126),tuft.g);
      ground=mix(ground,copse,wood*(1.-.44*field));

      // Narrow fractures cross broader ledges. The broken fans below them
      // are pale scree, with blue-grey ice in shadow and ridged old snow.
      float loose = 0.;
      float steep = length(slope+vDetailSlope);
      float runout = shelter*smoothstep(1030.,1480.,height)*(1.-smoothstep(.41,.89,steep));
      if(angle*vegetation<1. || runout*resolve.z>0.){
        float cleft=abs(.62*seam.g+.25*tuft.x+.13*detail.b-.49);
        float rock = smoothstep(.071,.33,cleft);
        float ledge=smoothstep(.09,.17,cleft+.055*detail.r);
        float fan=(1.-smoothstep(.17,.55,grade)) * smoothstep(1310.,1740.,height+fold.x*155.);
        vec3 stone = mix(vec3(.225,.247,.296),vec3(.673,.59,.505),wide.a*.49+fold.g*.26+seam.r*.25);
        stone *= .72 + .28*rock + .20*ledge + .245*(seam.x-.5) - .18*smoothstep(.67,.94,tuft.a);
        stone=mix(stone,vec3(.534,.502,.45)*(.62+.52*tuft.x+.27*detail.z),fan*.86);
        if (resolve.z>0.) {
          vec4 layer = textureGrad(grain,beds/11264.,bedDx/11264.,bedDy/11264.);
          vec3 worn = bedding(stone,layer,seam,tuft,detail,steep,max(fan,runout),loose);
          loose *= resolve.z*max(runout,smoothstep(0.,.31,1.-angle*vegetation));
          stone = mix(stone,worn,resolve.z);
        }
        ground=mix(stone,ground,angle*vegetation*(1.-.77*loose));
      }
      float drift = (seam.g-.49)*99. + (tuft.a-.5)*163. + 162.*n.x;
      // Snow settles in hollows of the local relief, then sloughs off
      // exposed walls even when the regional snow line lies far below.
      float hollow = clamp(-vFoldHeight,-15.,15.)*resolve.y;
      float settle = 1.-smoothstep(.68,1.39,steep+.14*(detail.b-.5));
      float snow = settle*smoothstep(1995.,2205.,height + mottle*460. + drift
                                       - grade*346. + 6.*hollow + 74.*shelter);
      if(snow>0.){
        vec3 ice=mix(vec3(.62,.722,.83),vec3(.982,.996,1.),smoothstep(.38,1.,n.y)+.19*(tuft.g-.5));
        ground=mix(ground,ice,snow);
      }
      float textureGain = mix(.51,.95,vegetation)+.33*wood-.19*field;
      ground *= 1. + textureGain*(mottle*.61 + .157*(detail.b-.5) + .11*(speck.a-.5));
      // A broken edge on the clumps and patches of flattened grass. The
      // metre-scale noise has its own mip hierarchy, independent of the
      // very fine blades which drop out earlier on grazing approaches.
      float groundCover = angle*vegetation;
      float stubble = (speck.r-.5)*.24 + (speck.b-.5)*.19;
      float banked = smoothstep(.44,.67,.63*detail.a+.37*speck.g)-.39;
      ground *= 1.+resolve.y*(stubble-.16*banked)*groundCover;
      // Fine light and colour follow the pixel footprint through both
      // binoculars and flight. Leave surveyed water and the yard clear.
      float closeLight = (1.-smoothstep(.36,1.64,footprint))*smoothstep(24.,73.,water);
      if (atField) closeLight *= smoothstep(405.,482.,max(abs(yard.x),.8*abs(yard.y)));
      float meadowGrain = 1., roughness = 1.;
      if (closeLight>0.) {
        // Keep the 160 m stone beds continuous around corners. The
        // cross joints wander at two much longer wavelengths.
        vec3 bend = vec3(51.*fold.a+11.*tuft.g,36.*fold.a+9.*tuft.r,
                         47.*fold.g+13.*tuft.a);
        vec3 chart = vPoint+bend;
        chart.y += dot(p,vec2(.09,-.13));
        // One footprint for all projections, measured before branching.
        // The small sharpening bias keeps the side of a furrow distinct
        // when this conservative footprint spans its long axis.
        float mip = log2(max(footprint,.015)*512.)-.52;
        float green = groundCover*(1.-.77*loose);
        vec4 mass = vec4((1.-green)*(1.-loose),(1.-green)*loose,green,0.)*(1.-snow);
        mass.w = snow;
        vec3 faceNormal = normalize(vec3(slope.x+vDetailSlope.x,1.,slope.y+vDetailSlope.y));
        meadowGrain = groundFinish(ground,n,roughness,faceNormal,chart,mip,
                                   speck,detail,drill,harvest,mass,resolve.x,closeLight);
      }
      // Meadow, scrub and intermittent gravel between the fields and the
      // water. Vary the width of the strand, never the surveyed waterline.
      if (water < 270.) {
        float apron = 69. + 112.*wide.b + 62.*(fold.g-.5) + 36.*(tuft.r-.5);
        float brush = smoothstep(.18,.82,.59*fold.r+.31*tuft.g+.1*detail.r);
        vec3 bank = mix(vec3(.12,.25,.16),vec3(.49,.54,.27),brush);
        bank *= (1. + mottle*.99 + (detail.b-.5)*.27 + (speck.r-.5)*.18)*meadowGrain;
        ground = mix(ground,bank,angle*(1.-smoothstep(apron*.29,apron,water)));
        // The map-wide footprint test leaves at least 48 m between
        // raised tracks and the water. Keep shore shading off the profiles.
        #ifndef EARTHWORK
        float inlet = smoothstep(.18,.84,fold.a*.52 + tuft.b*.31 + detail.g*.17);
        float ragged = 1. + (speck.g-.5)*.29 + (detail.x-.5)*.44;
        float wash = (1.9 + 23.*inlet)*ragged*(1.-.52*cliff);
        float gravel = 1.-smoothstep(wash*.57-pixel,wash+pixel,water);
        if(gravel>.0) {
          vec3 pebbles=stones(vChartOffset,speck);
          vec3 bed=riverBed(pebbles,speck,tuft);
          float wet = 1.-smoothstep(.0,3.8+detail.y*1.67,water+speck.x-.45);
          bed*=mix(vec3(1.13,1.08,1.028),vec3(.39,.46,.48),wet)*(1.+mottle*.67);
          ground=mix(ground,bed,gravel);
        }
        if(water>1. && water<33.){
          float hedge=smoothstep(.43,.64,tuft.g*.55+detail.r*.37+speck.z*.08);
          float moss=smoothstep(.29,.77,detail.b*.63+.37*speck.g);
          float belt=smoothstep(1.,6.,water-wash*.55)*(1.-smoothstep(11.,33.,water));
          ground=mix(ground,mix(vec3(.096,.169,.071),vec3(.391,.41,.154),moss)*meadowGrain,belt*hedge*.73);
        }
        // On the wet side, the old shoal meets the chart at zero.
        // On land, light the lip with the normal from the raised surface
        // and break its stone bedding where the shingle thins.
        // Leave irregular pockets of pale chips between the wet line
        // and the broken face. The grit runs onto the lowest ledge.
        float foot=cliff*smoothstep(1.3,5.1,water)*(1.-smoothstep(8.,16.,water))
                       *(1.-smoothstep(138.,245.,distanceM));
        if (vBankLift>.004 || foot>.001) {
          float cover = smoothstep(.015,.42,vBankLift);
          float bare = smoothstep(.28,.92,cliff+.36*(tuft.b-.5)+.22*(detail.r-.5));
          float edge = smoothstep(.076,.30,length(vDetailSlope));
          vec2 b=mod(here.xz,16.)+vChartOffset;
          vec3 grit=textureGrad(shingle,(b+.37*speck.xy)/8.,px.xz/8.,py.xz/8.).rgb;
          vec4 seams=textureGrad(shingle,shoreUV/49.,bankDx/49.,bankDy/49.);
          float stripe=smoothstep(.15,.55,seams.a+.14*(speck.g-.5));
          vec3 slab=mix(vec3(.244,.225,.198),vec3(.523,.5,.443),stripe);
          slab*=.53+.35*seams.r+.41*detail.a+.27*grit.r;
          float fragments=smoothstep(.12,.83,grit.r*.42+speck.b*.36+seams.r*.25);
          float debris=foot*(.57+.43*fragments);
          vec3 chips=mix(vec3(.185,.174,.155),vec3(.63,.565,.444),grit.r);
          vec3 shale=mix(chips,slab,bare*smoothstep(.04,1.3,vBankLift));
          float scatter=cover*(.18+.48*edge+.27*bare+.07*fragments);
          float mixIn=max(scatter,debris)*(1.-smoothstep(23.,31.,water));
          ground=mix(ground,shale,mixIn);
          n=normalize(n+vec3(grit.g-.5,0.,grit.b-.5)*mixIn*.83);
        }
        #endif
        ground=corridors(ground,p,px.xz,py.xz,water,grade,pixel,speck,detail,roughness);
      }
      ${streets}
      #ifndef EARTHWORK
        streetLight+=ruralPlots(ground,p,water,height,footprint,detail,speck);
      #endif
      if(atField && abs(yard.x)<405. && abs(yard.y)<505.)
        ground=serviceRoads(ground,yard,detail,speck,distanceM,px.xz,py.xz);
      #ifdef EARTHWORK
        fasteners(ground,n,roughness,speck,px,py,v);
      #endif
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
      if(inland>.0){
        vec4 cover = noiseAt(p+fold.ab*265.+vec2(.23,.18)*time, 2220.);
        float overcast = smoothstep(.35,.76,cover.g*.62+wide.g*.29+fold.a*.09);
        sun *= 1. - .62*overcast*inland;
      }
      colour = ground*(vec3(.044,.075,.132) + lunar*vec3(.16,.231,.32));
      vec3 beam = mix(vec3(1.,.51,.24),vec3(1.,.93,.79),day);
      colour += ground*(vec3(.39,.46,.58)*fillPower + beam*(.96*beamPower*sun + .15*sunset));
      if (closeLight>0.) {
        if (sun*beamPower>0.) colour += closeLight*beam*beamPower*sun*sheen(n,v,lamp,roughness);
        // Redistribute the existing moon fill. No light when the Moon
        // is down, and no direct reflection on the back of a slope.
        if (lunar>0.) {
          float moon = max(0.,dot(n,moonbeam));
          vec3 reflected = ground*(moon-.5)*.81 + moon*sheen(n,v,moonbeam,roughness);
          colour += closeLight*lunar*vec3(.16,.231,.32)*reflected;
        }
      }
      colour += (fieldLights+streetLight) * vec3(1.,.76,.39) * (1.-day);
    }
    // No water shader on the raised railway, towpath and port access
    // meshes. Their entire footprints are inland, including the skirts.
    #ifndef EARTHWORK
    // Coverage still uses the survey's signed distance. Bed refraction
    // and the changing width of the shoal cannot move the charted shore.
    float dry = smoothstep(-pixel,pixel,water);
    if (water < pixel) {
      vec3 lake=lakeWater(p,v,water,cliff,distanceM,height,closeUp,pixelM,sky,beamPower,fillPower,
                          wide,fold,tuft,detail,speck);
      colour = mix(lake,colour,dry);
    }
    colour*=1.-rockShade(water,vPoint.y-height);
    #endif
    if(abs(p.x-bridge.x)<1770.){
      float shade=railwayShade(p-bridge.xy,bridge.w-height,pixelM);
      colour*=mix(1.,shade,landmarks.x);
      // The angled masonry returns reach back into each hillside.
      // Ground them even when the sun is behind the ridge.
      vec2 local=p-bridge.xy;
      float shoulder=abs(local.x-local.y*bridge.z);
      float portal=min(local.y-span.x,span.y-local.y);
      if(portal< -9. && portal> -126. && shoulder<14.4){
        float apron=(1.-smoothstep(6.7,10.,height-bridge.w))*(1.-smoothstep(-13.,-9.,portal));
        colour*=1.-.42*apron*(1.-smoothstep(8.7,14.4,shoulder))*smoothstep(-126.,-95.,portal)*landmarks.x;
      }
    }
    // Aurelia's moving shadow stretches downslope at first light.
    float keelHeight=airship.y-vPoint.y;
    vec2 shadow = p - airship.xz + lamp.xz*keelHeight/max(.11,lamp.y);
    float blur = 6.+.018*max(0.,keelHeight);
    float shade = length(vec2(dot(shadow,forward)*.18, dot(shadow,vec2(-forward.y,forward.x))));
    colour *= 1.-(.5*beamPower*vShadow)*(1.-smoothstep(15.,25.+blur,shade));
    // The envelope also screens diffuse light even with the sun behind
    // the mountain. Tighten this contact shade under a low keel.
    if(closeUp>0. && keelHeight<84.) {
      vec2 delta=p-airship.xz;
      float keel=length(vec2(dot(delta,forward)*.19,dot(delta,vec2(-forward.y,forward.x))));
      float screen=(1.-smoothstep(8.,32.,keel))*(1.-smoothstep(23.,84.,keelHeight));
      colour*=1.-closeUp*.39*screen;
    }
    if(atField && abs(yard.x)<430. && abs(yard.y)<196.){
      colour *= 1.-.52*beamPower*vShadow*groundShadow(yard);
    }
    // Moist air pools in the lower valleys, especially around sunrise.
    colour = mix(colour,sky,valleyHaze(distanceM,height+fold.a*160.,wide.a));
    gl_FragColor = sRGBTransferEOTF(vec4(clamp(colour,0.,1.),1.));
    ${mapDisplay}
    #include <colorspace_fragment>
  }
`

export function countryside(scene, relief, renderer, maps, models, prepare) {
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
  let lastMinute
  const plots = lanes(relief.survey)
  const eclipse = penumbra()
  const uniforms = {
    ...eclipse.uniforms,
    ...maps,
    ...plots.uniforms,
    parishClock: { value: new T.Vector4() },
    outpost: { value: new T.Vector3() },
    city: { value: new T.Vector2(ports.falkenau.s, ports.falkenau.t) },
    basin: { value: null },
    fieldSite: { value: new T.Vector4() },
    fieldMask: { value: null },
    grain: { value: grainMap() },
    atlas: {
      value: new T.Vector4(s - step / 2, t - step / 2, 1 / (width * step), 1 / (height * step)),
    },
    relief: { value: data },
    forward: { value: new T.Vector2() },
    here: { value: new T.Vector3() },
    airship: { value: new T.Vector3() },
    lamp: { value: new T.Vector3() },
    raySun: { value: new T.Vector3() },
    rayMoon: { value: new T.Vector3() },
    shipWindows: { value: new T.Vector3() },
    gallery: { value: new T.Vector3(0, 1, 0) },
    bridge: { value: new T.Vector4() },
    landmarks: { value: new T.Vector2(1, 1) },
    span: { value: new T.Vector4() },
    moonbeam: { value: new T.Vector3() },
    sailing: { value: 0 },
    keelTurn: { value: new T.Vector2() },
    packet: { value: new T.Vector4() },
    time: { value: 0 },
    day: { value: 0 },
    diffuse: { value: 0 },
    solar: { value: 0 },
    lunar: { value: 0 },
    sunset: { value: 0 },
  }
  // These two shaders reconstruct chart coordinates from modelMatrix,
  // whose origin stays at the carrier even when the scout is away.
  const follow = localWindows(relief, uniforms)
  const banks = bankWindow(relief, uniforms)
  const shipFrame = { ...uniforms, here: uniforms.airship }
  const fleet = rollingStock(models, shipFrame)
  uniforms.railCut = fleet.rig.tunnel
  const survey = relief.survey
  const surface = groundPatches(
    new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader }),
    survey,
  )
  surface.renderOrder = 20
  root.add(surface)
  const lines = riverLines(surface, uniforms, projection + corridorVertex, fragmentShader, relief)
  const sites = settlementSites()
  const cliffs = shoreRocks(surface, uniforms, relief, sites)
  prepare(surface)
  // Upload the small maps now. Keep the large survey off the GPU
  // until the first frame of an actual flight.
  for (const layer of Object.values(maps)) renderer.initTexture(layer.value)
  // Keep the accepted planting sites, roads and homes fixed between
  // visits. Their vertex shaders lift each foundation with the terrain.
  cloudbank(surface, uniforms, survey)
  const station = new T.Group()
  station.name = 'S04 · field and ground'
  surface.add(station)
  const field = outpostArt(station, relief, uniforms)
  const water = surveyWater(station, uniforms, prepare)
  const settlements = villages(surface, relief, shipFrame, sites, renderer, plots)
  const streetsAt = plots.finish(renderer)
  const detail = margins(surface, uniforms, relief, sites)
  const skyline = falkenau(surface, relief, uniforms)
  const fields = portArt(surface, uniforms, renderer, fleet)
  const traffic = wayside(surface, uniforms, fleet)
  root.traverse((node) => node.layers.set(countrysideLayer))
  // A single, continuous grid for the six sides of each reflection probe.
  // It shares the live relief, water and lighting with the full-detail view.
  const horizon = new T.Mesh(gridPatch(42, 500), surface.material)
  horizon.layers.set(horizonLayer)
  horizon.frustumCulled = false
  horizon.renderOrder = surface.renderOrder
  surface.add(horizon)
  const up = new T.Vector3(0, 1, 0)
  const yaw = new T.Quaternion()
  function update(run, sky, lighting) {
    const { ship, sortie, clock, realSeconds: seconds, elapsed: voyage, port, sealed, impact } = run
    // The highest-resolution terrain rings, cloud banks and local scenery
    // travel together. The root still anchors cargo, the crane and the ship.
    const here = sortie?.carrier.observer ?? ship
    uniforms.here.value.set(here.s, here.altitude, here.t)
    follow(here, ship)
    banks(here)
    lines(here)
    surface.position.set(ship.s - here.s, here.altitude - ship.altitude, ship.t - here.t)
    field(here, run)
    const contact = run.job?.site?.water != null ? run.freight[0]?.drop : null
    water(here, run, contact, contact ? contactAge(run, contact) : -1)
    streetsAt(here)
    settlements(here, run)
    detail(here)
    cliffs(here)
    // Match the airport clock, including after loading an overnight save.
    const minutes = Math.floor(clock.utcMs / 60000) % 720
    if (minutes !== lastMinute) {
      const m = (minutes * Math.PI) / 30,
        h = (minutes * Math.PI) / 360
      uniforms.parishClock.value.set(Math.sin(m), Math.cos(m), Math.sin(h), Math.cos(h))
      lastMinute = minutes
    }
    skyline(here, seconds)
    const locomotive = traffic(here, voyage)
    const light = naturalLight(sky)
    const { sun } = sky
    const [x, y, z] = shipDirection(sun.azimuth, sun.elevation, route.course)
    uniforms.lamp.value.set(-x, y, -z)
    const [mx, my, mz] = shipDirection(sky.moon.azimuth, sky.moon.elevation, route.course)
    uniforms.moonbeam.value.set(-mx, my, -mz)
    eclipse.update(sky, uniforms.lamp.value, uniforms.moonbeam.value)
    uniforms.sailing.value = voyage % 65536
    // One directional imprint serves both the Sun and the Moon. The yard
    // uses chart axes, while the ship shadow on the concrete uses the
    // same light directions as the scene's tilted exterior camera.
    const airport = fields(here, clock.utcMs, seconds, sealed ? null : port, ship, light)
    const rotation = attitude(ship)
    uniforms.raySun.value.fromArray(sun.direction).applyQuaternion(rotation)
    uniforms.rayMoon.value.fromArray(sky.moon.direction).applyQuaternion(rotation)
    if (airport && lighting) {
      const { circuits, holdFeed } = lighting
      uniforms.shipWindows.value.set(
        circuits.level('lounge'), circuits.level('dining'), circuits.level('bridge'),
      )
      uniforms.gallery.value.copy(holdFeed.value)
    }
    const heading = (ship.heading - route.course) * deg
    uniforms.forward.value.set(Math.cos(heading), Math.sin(heading))
    uniforms.airship.value.set(ship.s, ship.altitude, ship.t)
    uniforms.time.value = (seconds + (impact?.time ?? 0)) % 65536
    uniforms.day.value = light.daylight
    for (const key of ['solar', 'lunar', 'diffuse', 'sunset']) uniforms[key].value = light[key]
    root.quaternion
      .copy(attitude(ship))
      .multiply(yaw.setFromAxisAngle(up, (ship.heading - route.course) * deg))
    return { airport, locomotive, daylight: light.daylight }
  }
  // Render the same triangles through S04. Its orthographic frustum
  // clips the outer rings and still reaches the widest 650 m field.
  let fill
  function renderField(camera) {
    if (!fill) {
      const patch = groundPatches(surface.material, survey)
      patch.layers.set(sightLayer)
      fill = new T.AmbientLight(0xfff4e3)
      fill.layers.set(sightLayer)
      station.add(patch, fill, camera)
      camera.layers.set(countrysideLayer)
      camera.layers.enable(sightLayer)
    }
    fill.intensity = 0.18 + 2.9 * uniforms.diffuse.value
    renderer.render(station, camera)
  }
  // The printer can prepare the first copy while the player picks a
  // port. A missing or late worker uses the same packer in the getter.
  function stage(posts) {
    staging = posts
  }
  return { root, update, renderField, stage, grain: uniforms.grain.value }
}
