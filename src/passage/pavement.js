import * as T from 'three'
import { sunlit } from './highlands.js'
import { apron } from './apron.js'
import { apronPools, windowCast } from './apron-pools.js'
import { yardSample } from './yard-shade.js'

// Local metres keep the repair and rubber marks fixed to the concrete as
// the ship approaches. Filter edges by their footprint at grazing angles.
const markings = /* glsl */ `
  varying vec3 yard, inShip;
  uniform sampler2D aggregate;
  uniform vec3 raySun, rayMoon;
  uniform vec3 shipWindows, gallery;
  uniform float powerSun, powerMoon, yardDay, boarding, mastUp;
  ${windowCast}

  float padEdge(vec2 p, vec2 extent){
    vec2 d=abs(p)-extent;
    return max(d.x,d.y);
  }
  float ink(float d,float w){return 1.-smoothstep(-w,w,d);}
  float contactAt(vec2 p,vec2 extent,float blur){
    vec2 gap=max(abs(p)-extent,0.);
    return 1.-smoothstep(0.,blur,length(gap));
  }
  float tyres(float d,float blur){
    float track=abs(abs(d)-.91);
    return .21*(1.-smoothstep(.05,.46+blur,track))
        +.28*ink(track-.113,.022+blur)
        +.095*ink(abs(track-.064)-.015,.009+blur);
  }
`

const finish = /* glsl */ `
  vec2 st = yard.xz;
  vec2 site=st+vec2(122.,0.);
  vec2 road=vec2(site.x,abs(site.y));
  float px=max(.003,length(fwidth(st))*.47);
  vec2 slab=st/vec2(12.,9.);
  vec4 batch=textureLod(aggregate,(floor(slab)+.5)/512.,0.);
  vec4 dust=texture2D(aggregate,st/173.);
  vec4 chip=texture2D(aggregate,st/19.);
  vec4 grit=texture2D(aggregate,st/5.3);
  vec2 joint=abs(fract(slab-.5)-.5)*vec2(12.,9.);
  float seam=min(joint.x,joint.y);
  float near=1.-smoothstep(.027,.47,px);
  float gritLine=(1.-smoothstep(.02,.47,seam))*near;
  float seal=ink(seam-.016,px+.011)*(1.-smoothstep(.04,.17,px));
  float wear=(dust.g-.5)*.24+(chip.g-.5)*.28+(grit.r-.5)*.23;
  float sand=smoothstep(.72,.93,grit.b)-smoothstep(.68,.87,grit.g);
  float repair=smoothstep(.52,.83,batch.r)*(1.-smoothstep(.055,.108,
      abs(seam-.099)+wear*.12+.086*(dust.a-.5)))*near;
  float berm=smoothstep(47.,55.,road.y+3.*wear);
  vec3 concrete=vec3(.87,.916,.98)*(1.02+.25*(batch.g-.5)+wear+.24*sand);
  concrete*=1.-.62*seal-.16*gritLine-.32*repair-berm*(.06+.35*abs(wear));
  concrete+=vec3(.07,.073,.061)*smoothstep(.86,.94,batch.a);
  // Rubber collects in pairs around the freight turn, on the two tow
  // lanes and where the tug swings round at the boarding crossing.
  float traffic=0.;
  float paintLoss=0.;
  if(near>0.){
    // At the last visible mip a track reaches at most 1.84 m beyond
    // its centre line. Don't evaluate five tread patterns on bare slabs.
    float tug=0.;
    if(abs(road.y-22.3)<3.7){
      float track=road.y-22.3+.38*sin(site.x*.048);
      tug=tyres(track,px)+.48*tyres(track+.36+.027*site.y,px);
    }
    vec2 circle=road-vec2(111.,10.);
    if(max(abs(circle.x),abs(circle.y))<14.3)
      tug+=tyres(length(circle)-12.3,px)*smoothstep(-3.,6.,circle.x)*smoothstep(-5.,3.,circle.y);
    vec2 turn=road-vec2(81.,29.);
    if(max(abs(turn.x),abs(turn.y))<11.6)
      tug+=.62*tyres(length(turn)-9.6,px)*smoothstep(81.,92.,site.x);
    if(road.y<5.)tug+=.39*tyres(road.y-3.1,px);
    traffic=min(.73,tug)*(.62+.52*chip.b+.5*(dust.a-.5))*near;
    paintLoss=clamp(.17+.37*traffic+wear*.73+gritLine*.14+
       .75*smoothstep(.54,.91,chip.b+.44*(grit.a-.5)),0.,1.)*near;
    concrete *= 1.-.41*traffic;
  }
  // Apply the painted lines to the surface itself. No floating strips,
  // coplanar faces or abrupt ends where the apron meets the runway.
  vec2 stripe=vec2(mod(site.x,24.)-12.,road.y-25.);
  float white=ink(padEdge(stripe,vec2(6.,.265)),px);
  float yellow=ink(padEdge(vec2(abs(stripe.x)-12.,stripe.y),vec2(4.5,.16)),px)*step(site.x,270.);
  vec2 moor=vec2(mod(site.x-6.,18.)-9.,road.y-16.);
  white=max(white,ink(padEdge(moor+vec2(0.,10.),vec2(5.,.11)),px)*step(site.x,273.));
  float route=ink(padEdge(vec2(abs(site.x-93.)-1.3,mod(site.y-15.65,3.1)-1.55),vec2(.052,.91)),px);
  white=max(white,boarding*route*step(15.6,site.y)*step(site.y,46.6));
  float pigment=(1.-paintLoss)*(1.-.61*seal)*smoothstep(-.1,6.,site.x);
  diffuseColor.rgb*=concrete;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.79,.731,.59)*(1.+wear),white*pigment);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.81,.39,.069)*(1.+wear),yellow*pigment);
  vec3 p=inShip/vec3(125.,21.,21.);
  vec3 source = powerSun>0. ? raySun : rayMoon;
  vec3 d=normalize(source/vec3(125.,21.,21.));
  float separation=length(p+max(0.,dot(-p,d))*d);
  float occlusion=1.-smoothstep(.87,1.08,separation);
  float contact=(1.-smoothstep(0.,12.,length(site-vec2(-8.,0.))))*.34
      +.29*(1.-smoothstep(1.,2.,length(p)));
  vec2 lantern=vec2(stripe.x,road.y-31.);
  float pool=dot(lantern,lantern);
  float row=step(0.,site.x);
  contact+=row*(.53*contactAt(lantern,vec2(.63),.39)+.23*exp(-.51*pool));
  float anchor=length(moor);
  contact+=step(6.,site.x)*step(site.x,276.)*(.54*(1.-smoothstep(.25,.55,anchor))+.19*exp(-1.6*anchor));
  vec2 boundary=vec2(mod(site.x+40.+162./39.,324./39.)-162./39.,road.y-50.);
  contact+=.59*exp(-9.*dot(boundary,boundary))*step(-41.,site.x)*step(site.x,285.);
  vec2 foot=site-vec2(93.,13.2);
  if(boarding>0. && abs(site.y)<18.){
    float ramp=max(contactAt(foot-vec2(0.,1.24),vec2(1.34,1.19),.39),
        contactAt(foot+vec2(0.,2.5),vec2(3.41,2.52),.55));
    float stand=contactAt(site-vec2(126.,-4.55),vec2(2.42,3.47),.55);
    float jack=contactAt(vec2(abs(site.x-130.)-87.,site.y),vec2(.96,.54),.54);
    contact+=.62*max(ramp,max(stand,jack))+.16*contactAt(foot+vec2(0.,1.45),vec2(3.4,3.58),1.2);
  }
  ${apronPools}
  // The lunar shadow follows the tilted ship. The deep shade directly
  // under the gas cells is diffuse and remains even on a moonless night.
  float projected=max(occlusion,groundShadow(site));
  float covered=1.-smoothstep(.78,1.35,length(p.xz));
  float shade=dusk*covered*(1.-smoothstep(24.,48.,-inShip.y));
  diffuseColor.rgb *= max(.1,1.-contact)*(1.-.57*projected*powerSun);
  diffuseColor.rgb *= 1.-.31*dusk-.43*shade;
  // A floor of cool light at the clear edge of the yard. Keep the
  // light from the windows and shore lamps out of this sky shadow.
  totalEmissiveRadiance+=diffuseColor.rgb*vec3(.015,.023,.042)*dusk*powerMoon*(1.-projected);
`

export function pavement(root, uniforms) {
  const material = new T.MeshStandardMaterial({ color: 0xb1a28e, roughness: 0.88 })
  const boarding = { value: 0 }
  material.onBeforeCompile = (shader) => {
    sunlit(shader)
    Object.assign(shader.uniforms, {
      aggregate: uniforms.grain,
      raySun: uniforms.raySun,
      powerSun: uniforms.solar,
      rayMoon: uniforms.rayMoon,
      powerMoon: uniforms.lunar,
      shipWindows: uniforms.shipWindows,
      gallery: uniforms.gallery,
      mastUp: uniforms.mast,
      yardDay: uniforms.diffuse,
      boarding,
      fieldMask: uniforms.fieldMask,
    })
    shader.vertexShader =
      'varying vec3 yard, inShip;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        yard=position;
        inShip=(modelMatrix*vec4(position,1.)).xyz;
        #include <project_vertex>`,
      )
    shader.fragmentShader =
      yardSample +
      markings +
      shader.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + finish)
        .replace(
          '#include <lights_fragment_end>',
          `
        #include <lights_fragment_end>
        // A rising Moon can add light or be obscured. It cannot remove
        // diffuse sky light or darken a patch lit by a shore lamp.
        float lunarShade=projected*smoothstep(0.,.04,powerMoon)*(1.-step(.0001,powerSun));
        reflectedLight.directDiffuse*=1.-lunarShade;
        reflectedLight.directSpecular*=1.-lunarShade;
        // Wet aggregate still picks up the sky, but the warm underside
        // of a cloud in the sky probe is not an apron-sized light source.
        vec3 ambient=vec3(.035,.044,.063)+powerMoon*vec3(.017,.024,.034);
        float night=1.-smoothstep(.007,.15,yardDay);
        reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,
          diffuseColor.rgb*ambient,night*.93);
        reflectedLight.indirectSpecular*=1.-.78*night;
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor-.24*traffic-.13*(white+yellow)*pigment+.19*wear,.42,1.);
      `,
        )
  }
  const { centre, length, width } = apron.concrete
  const pad = new T.Mesh(new T.BoxGeometry(length, 0.435, width), material)
  pad.position.set(centre, apron.surface - 0.435 / 2, 0)
  root.add(pad)
  return boarding
}
