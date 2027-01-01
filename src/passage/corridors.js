import * as T from 'three'
import { block, extent, pitch, clearance, shoulder, roadSurvey } from './roadbed.js'
import { grid, railway, towpath } from './relief.js'

const detourSlots = 16

export const bridgeBank = /* glsl */ `
  // Keep the crossing's own train on its original deck. The railway
  // along the water passes between the masonry supports well below it.
  vec3 bendBelowBridge(vec2 p) {
    vec2 d=p-bridge.xy;
    if(bridge.z<=0.||d.y<span.x||d.y>span.y)return vec3(0.);
    float x=d.x-bridge.z*d.y;
    float u=clamp(abs(x)/${shoulder}.,0.,1.);
    float derivative=-30.*u*u*(1.-u)*(1.-u)*sign(x)/${shoulder}.;
    return landmarks.x*${clearance}.*vec3(1.-u*u*u*(10.-u*(15.-6.*u)),derivative,-bridge.z*derivative);
  }
`

// The survey stores an implicit waterline. Read the nearby cell explicitly
// when an individual rail head can be resolved. The hardware's fractional
// UV precision alone can move a sub-metre line by several pixels.
export const corridorInk = /* glsl */ `
  #ifdef EARTHWORK
    varying vec4 fittings;
  #endif

  ${bridgeBank}

  float lineWidthM(vec2 axis,vec2 dx,vec2 dy) {
    return clamp(.61*(abs(dot(dx,axis))+abs(dot(dy,axis))),.027,44.);
  }

  void crossingEnd(float a,float b,float start,float width,inout vec2 ends) {
    if((a<0.)!=(b<0.)){
      float u=start+width*a/(a-b);
      ends=vec2(min(ends.x,u),max(ends.y,u));
    }
  }

  uniform vec4 railJoints[${detourSlots}];
  // Match tieLine's whole number of sleepers per chart cell. This is
  // only needed in the narrow band where sleepers subtend whole pixels.
  float sleeperLine(vec4 mark,vec2 run,vec2 f,vec2 site){
    vec2 len=run*(${grid.step}./${pitch});
    float u=dot(f,len);
    if(bridge.z>0. && abs(site.x-bridge.x)<880.){
      for(int i=0;i<${detourSlots};i++){
        vec4 joint=railJoints[i];
        if(all(equal(site,joint.xy)))return joint.z+joint.w*u;
      }
    }
    vec2 ends=vec2(1e4,-1e4);
    crossingEnd(mark.x,mark.y,0.,len.x,ends);
    crossingEnd(mark.z,mark.w,len.y,len.x,ends);
    crossingEnd(mark.x,mark.z,0.,len.y,ends);
    crossingEnd(mark.y,mark.w,len.x,len.y,ends);
    float n=ends.y-ends.x;
    return n>.0001 ? (u-ends.x)*floor(n+.5)/n : u;
  }

  // Crushed limestone and smaller grit. Keep a stable texture phase
  // even when the Lark is 300 km from the chart origin. The offset is
  // measured from the aircraft before rasterisation.
  float chippings(vec2 dx,vec2 dy,vec2 drift){
    vec2 uv=mod(here.xz,8.)+vChartOffset+.21*(drift-.5);
    vec3 chips=textureGrad(shingle,uv/8.,dx/8.,dy/8.).rgb;
    vec3 grit=textureGrad(shingle,uv.yx/2.,dx.yx/2.,dy.yx/2.).rgb;
    float shade=dot(chips.gb-.5+(.57*grit.bg-.285),lamp.xz);
    return clamp(.84*(chips.r-.41)+.55*(grit.r-.41)-.74*shade,-.61,.66);
  }

  vec3 corridors(vec3 soil,vec2 p,vec2 dx,vec2 dy,float water,float grade,
                 float pixel,vec4 speck,vec4 detail,inout float roughness) {
    float cover=1.-smoothstep(.18,.49,grade);
    vec3 bend=bendBelowBridge(p);
    float rail=water-${railway}.-bend.x;
    float path=water-${towpath}.;
    if(cover<=0. || min(abs(rail),abs(path))>pixel+8.)return soil;
    // Preserve narrow edges when looking down the route. One pixel
    // can cover metres along the track but a few centimetres across it.
    float fine=1.-smoothstep(.78,2.4,pixel);
    float across=pixel;
    float phase=0.,along=1.,shadow=0.;
    if (fine>0.) {
      // Keep sub-pixel coverage stable even at the far end of the map.
      // Interpolate the offset from the observer, then add whole cells.
      vec2 origin=floor(here.xz/${grid.step}.)*${grid.step}.;
      vec2 ij=(here.xz-origin+vChartOffset)/${grid.step}.;
      ivec2 cell=ivec2((origin-atlas.xy)/${grid.step}.-.5)+ivec2(floor(ij));
      ivec2 i=clamp(cell,ivec2(0),textureSize(relief,0)-2);
      vec2 f=fract(ij);
      float a=texelFetch(relief,i,0).g, b=texelFetch(relief,i+ivec2(1,0),0).g;
      float c=texelFetch(relief,i+ivec2(0,1),0).g, d=texelFetch(relief,i+ivec2(1,1),0).g;
      vec2 slope=vec2(mix(b-a,d-c,f.y),mix(c-a,d-b,f.x))/${grid.step}.;
      if(abs(rail)<abs(path))slope-=bend.yz;
      float scale=max(length(slope),.61);
      float mark=mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
      rail=mix(rail,(mark-${railway}.-bend.x)/scale,fine);
      path=mix(path,(mark-${towpath}.)/scale,fine);
      vec2 normal=slope/scale;
      across=mix(pixel,lineWidthM(normal,dx,dy),fine);
      shadow=dot(normal,lamp.xz)*.26/max(.23,lamp.y);
      // The centre gradient of the whole chart cell is also used to
      // station the physical timbers. The repeat never follows the eye.
      vec2 run=.5*vec2(c+d-a-b,a+c-b-d);
      run/=max(1.,length(run));
      // The timbers sit perpendicular to the local bend. Project the
      // pixel and its filter footprint onto the rail centreline before
      // evaluating the common phase across the width of a sleeper.
      along=lineWidthM(run-normal*dot(normal,run),dx,dy);
      if(along<.36 && abs(rail)<across+2.){
        vec2 centre=f-normal*((mark-${railway}.-bend.x)/(scale*${grid.step}.));
        phase=sleeperLine(vec4(a,b,c,d)-${railway}.,run,centre,origin+floor(ij)*${grid.step}.);
      }
    }
    vec4 chip=textureGrad(grain,p/48.,dx/48.,dy/48.);
    float chips=0.;
    if (fine>0.) chips=chippings(dx,dy,speck.xy)*fine;
    if(abs(path)<across+7.) {
      // Two compacted wheel lines and a pale, intermittent central ridge.
      // Worn-off shoulders merge into grass beside short drainage cuts.
      float x=path+.58*(detail.a-.5)+.19*(speck.g-.5)+.095*chips;
      float lane=abs(x);
      float berm=stroke(x,4.35+.79*(speck.x-.5),across+.32);
      float road=stroke(x,2.52+.71*(detail.g-.5)+.26*(speck.z-.5)+chips*.63,across+.19);
      float rut=stroke(lane-1.08,.244,across+.064);
      float worn=stroke(lane-1.08,.086,across+.026)*(1.-smoothstep(.06,.32,across));
      float hump=stroke(x,.46,across+.31)*smoothstep(.24,.76,detail.b);
      float drain=stroke(lane-3.68,.37,across+.18)*smoothstep(.34,.7,detail.x);
      float grit=1.+.139*(detail.r-.5)+.165*(speck.z-.5)+.294*(chip.a-.5);
      vec3 gravel=mix(vec3(.505,.411,.283),vec3(.817,.729,.551),road);
      gravel=mix(gravel,vec3(.494,.526,.232),.61*hump);
      gravel*=grit*(1.-.33*rut+.09*worn-.42*drain)*(1.+chips*(.54-.25*rut));
      soil=mix(soil,gravel,cover*max(berm*.52,road*.93));
    }
    if(abs(rail)<across+5.) {
      // Slate shoulders and ash ballast. Give the profile, rails and
      // sleepers independent coverage across and along the embankment.
      float a=abs(rail);
      float bed=stroke(rail,3.52+.56*(speck.x-.5),across+.22);
      float crown=stroke(rail,1.98,across+.13);
      float crushed=1.+.23*(detail.a-.5)+.26*(speck.b-.5)+.47*(chip.z-.5);
      vec3 ballast=mix(vec3(.455,.386,.30),vec3(.354,.332,.307),crown)*crushed*(1.+chips);
      float railShade=stroke(a-1.012,.21,across+.04);
      float railShadow=stroke(abs(rail+shadow)-1.012,.11,across+.038);
      ballast*=1.-.28*railShade-.27*railShadow*solar*vShadow*fine;
      float timberRun=(fract(phase)-.5)*${pitch};
      float wood=stroke(rail,1.59,across)*(1.-smoothstep(.10,.36,along));
      float tie=stroke(timberRun,.129,along)*wood;
      ballast*=1.-.26*stroke(timberRun,.19,along+.063)*wood;
      float fitting=1.,paint=1.;
      #ifdef EARTHWORK
        paint-=fittings.y;
        fitting-=fittings.y*(1.-smoothstep(.128,.46,max(length(dx),length(dy))));
      #endif
      vec3 timber=vec3(.198,.13,.087)*(.68+.53*chip.b);
      ballast=mix(ballast,timber,tie*fitting);
      float glint=stroke(a-1.012,.066,across)*(1.-smoothstep(.26,1.,across));
      ballast=mix(ballast,vec3(.732,.697,.616),glint*paint);
      roughness=mix(roughness,.41,glint*paint);
      soil=mix(soil,ballast,cover*max(.81*bed,.97*crown));
    }
    return soil;
  }

  #ifdef EARTHWORK
  void fasteners(inout vec3 ground,inout vec3 n,inout float roughness,vec4 speck,
                 vec3 dx,vec3 dy,vec3 eye){
    vec2 woodUV=fittings.zw*(fittings.x<3.5?vec2(.31,.035):vec2(.052,.227));
    vec2 woodDx=dFdx(woodUV),woodDy=dFdy(woodUV);
    vec3 rayX=dFdx(eye),rayY=dFdy(eye);
    if(fittings.y<=0.)return;
    vec3 surface=cross(dx,dy);
    surface*=inversesqrt(max(dot(surface,surface),1e-14));
    if(dot(surface,eye)<0.)surface=-surface;
    // Resolve the ground footprint even on the thin vertical faces.
    // Grazing views see many sleeper ends per pixel before their sides
    // become subpixel. Lose their highlights together with their colour.
    // Measure against the bed plane. A perturbed grass normal can
    // change from one chip to the next, even along the same rail.
    float metres=length(vView);
    vec3 dir=eye/max(.01,abs(eye.y));
    float spanM=metres*max(length(rayX-dir*rayX.y),length(rayY-dir*rayY.y));
    // A continuous rail still resolves along the line after the
    // individual ties have merged. Retire only the transverse repeats.
    float detail=fittings.y;
    if(fittings.x>3.5)detail*=1.-smoothstep(.115,.47,spanM);
    // The buried skirt is only a seal. Blend back to the hillside's
    // normal before its sharp face can draw a line through the verge.
    float shoulder=1.-smoothstep(2.89,3.18,abs(fittings.z));
    n=normalize(mix(n,surface,.84*(fittings.x<.5?fittings.y*shoulder:detail)));
    if(fittings.x<.5)return;
    // Bright running strip, weathered rail web and foot. Read the
    // sleepers along their own grain across each curve. Two dark
    // plates with raised spike heads sit on top of each timber.
    float x=abs(fittings.z)-1.012;
    float aa=clamp(.65*spanM,.002,.26);
    vec4 fleck=textureGrad(grain,woodUV,woodDx,woodDy)-.5;
    float rust=clamp(.36+.77*fleck.g+.57*(speck.r-.5),.05,.86);
    vec3 iron=mix(vec3(.175,.128,.097),vec3(.397,.192,.088),rust);
    vec3 colour;
    if(fittings.x<1.5){
      float tread=stroke(x,.044,clamp(fwidth(fittings.z)*.62,.002,.22));
      colour=mix(vec3(.512,.473,.406),vec3(.81,.8,.767),tread);
      colour*=1.+.26*fleck.a;
      roughness=mix(roughness,mix(.58,.26,tread),detail);
    }else if(fittings.x<3.5){
      colour=iron*(fittings.x<2.5?1.:.74);
      colour*=1.+.23*fleck.r+.24*fleck.a;
    }else {
      float z=fract(fittings.w)-.5;
      float fibre=1.+.57*fleck.g+.31*fleck.b+.22*fleck.r;
      float worn=stroke(z,.137,aa)*stroke(fittings.z,1.56,aa);
      vec3 oak=mix(vec3(.122,.078,.049),vec3(.313,.216,.141),worn);
      colour=oak*fibre*(fittings.x<4.5?.7:1.);
      if(fittings.x>4.5){
        float plate=stroke(x,.196,aa)*stroke(z,.135,aa);
        vec2 stud=vec2(abs(x)-.15,abs(z)*.82-.062);
        float rim=1.-smoothstep(.017-aa,.031+aa,length(stud));
        float head=1.-smoothstep(.01-aa,.019+aa,length(stud+vec2(.004,.008)));
        vec3 shoe=iron*.54+vec3(-.052*rim+.53*head);
        colour=mix(colour,shoe,plate*(1.-smoothstep(.033,.13,aa)));
      }
    }
    colour*=.81+.38*speck.b;
    ground=mix(ground,colour,detail);
  }
  #endif
`

// A section's endpoints and the transverse grade at each are shared by
// the ballast, both iron rails and every timber. On the way out lower
// the entire profile through the painted line before recycling its slot.
export const corridorVertex = /* glsl */ `
  attribute vec4 firstPost,lastPost,firstGrade,lastGrade;
  attribute float face;
  varying vec4 fittings;
  void main() {
    // At most four metres per section. Avoid eight shadow samples per
    // vertex once all of a section has retracted below the contour.
    vec3 offset=firstPost.xyz-here;
    if(dot(offset,offset)>214.*214.) {
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }
    float u=position.z;
    if(face>3.5){
      float along=floor(firstPost.w+.5-.129/${pitch})+u;
      float centre=floor(along)+.5;
      if(centre+.129/${pitch} <=firstPost.w||centre-.129/${pitch}>=lastPost.w){
        gl_Position=vec4(2.,2.,2.,1.);
        return;
      }
      u=clamp((along-firstPost.w)/max(.0001,lastPost.w-firstPost.w),0.,1.);
    }
    // Form the section relative to the observer. Adding the head to
    // an absolute east coordinate can lose 31 mm at the far airfield.
    vec3 local=mix(offset,lastPost.xyz-here,u);
    vec4 grade=mix(firstGrade,lastGrade,u);
    float grow=(1.-smoothstep(106.,206.,length(local)))*grade.w;
    float h=local.y+here.y+grade.z*position.x+mix(-.58,position.y,grow);
    vec2 section=local.xz+grade.xy*position.x;
    fittings=vec4(face,smoothstep(.6,.9,grow),position.x,mix(firstPost.w,lastPost.w,u));
    vDetailSlope=vec2(0.);
    vFoldHeight=0.;
    vBankLift=0.;
    projectGround(here.xz+section,h,section);
  }
`

const capacity = 1024
function bed(track) {
  const pos = [],
    face = [],
    index = [],
    corners = new Map()
  function corner(kind, p) {
    const key = [kind, ...p].join()
    if (!corners.has(key)) {
      corners.set(key, face.length)
      pos.push(...p)
      face.push(kind)
    }
    return corners.get(key)
  }
  const quad = (kind, ...points) => {
    const [a, b, c, d] = points.map((p) => corner(kind, p))
    index.push(a, b, c, a, c, d)
  }
  const span = (kind, l, h, r, k) => quad(kind, [l, h, 0], [r, k, 0], [r, k, 1], [l, h, 1])
  for (const sign of [-1, 1]) {
    // Close the skirt well inside the hillside. Give the dirt crown
    // two compacted channels and a softer hump between the wheels.
    span(0, 3.18 * sign, 0.036, 3.57 * sign, -0.41)
    if (!track) {
      span(0, 0, 0.195, 0.59 * sign, 0.167)
      span(0, 0.59 * sign, 0.167, 1.08 * sign, 0.103)
      span(0, 1.08 * sign, 0.103, 1.55 * sign, 0.147)
      span(0, 1.55 * sign, 0.147, 2.54 * sign, 0.092)
      span(0, 2.54 * sign, 0.092, 3.18 * sign, 0.036)
      continue
    }
    span(0, 0, 0.408, 1.83 * sign, 0.408)
    span(0, 1.83 * sign, 0.408, 3.18 * sign, 0.036)
    // Match the broad gauge of the express, with rusty webs, a lower
    // flange and a polished head above the creosoted sleepers.
    const x = 1.012 * sign
    span(1, x - 0.064, 0.688, x + 0.064, 0.688)
    for (const edge of [-1, 1]) {
      const head = x + edge * 0.064,
        web = x + edge * 0.036,
        foot = x + edge * 0.108
      span(2, head, 0.688, web, 0.629)
      span(2, web, 0.629, web, 0.548)
      span(3, web, 0.548, foot, 0.527)
      span(3, foot, 0.527, foot, 0.492)
    }
  }
  // Up to five ties can touch a 3.2 m section. Clip the first and last
  // at the joint. Unused slots collapse outside the frustum.
  if (track)
    for (let i = 0; i < 5; i++) {
      const a = i + 0.5 - 0.129 / pitch,
        b = i + 0.5 + 0.129 / pitch
      const l = -1.59,
        r = 1.59,
        h = 0.499,
        f = 0.386
      quad(5, [l, h, a], [l, h, b], [r, h, b], [r, h, a])
      for (const z of [a, b]) quad(4, [l, f, z], [l, h, z], [r, h, z], [r, f, z])
      for (const x of [l, r]) quad(4, [x, f, a], [x, h, a], [x, h, b], [x, f, b])
    }
  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('face', new T.Float32BufferAttribute(face, 1))
  geo.setIndex(index)
  const rows = new T.InstancedInterleavedBuffer(new Float32Array(16 * capacity), 16).setUsage(
    T.DynamicDrawUsage,
  )
  for (const [i, name] of ['firstPost', 'lastPost', 'firstGrade', 'lastGrade'].entries())
    geo.setAttribute(name, new T.InterleavedBufferAttribute(rows, 4, i * 4))
  geo.instanceCount = 0
  return geo
}

export function riverLines(parent, uniforms, vertexShader, fragmentShader, relief) {
  const joints = []
  const trace = roadSurvey(relief, joints)
  const data = new Float32Array(detourSlots * 4).fill(-1e6)
  data.set(joints)
  uniforms.railJoints = { value: data }
  const mat = new T.ShaderMaterial({
    uniforms,
    defines: { EARTHWORK: 1 },
    side: T.DoubleSide,
    vertexShader,
    fragmentShader,
  })
  function batch(track) {
    const mesh = new T.Mesh(bed(track), mat)
    mesh.name = track ? 'Valley line · permanent way' : 'Towpath and customs road'
    mesh.geometry.boundingSphere = new T.Sphere()
    mesh.renderOrder = 19
    parent.add(mesh)
    return { mesh, box: new T.Box3() }
  }
  const point = new T.Vector3()
  const rail = batch(true),
    road = batch(false)
  const lines = [rail, road]
  let lastS, lastT, peak, ready
  function save(buffer, at, p, phase) {
    const a = buffer.array
    a[at] = p.s
    a[at + 1] = p.h
    a[at + 2] = p.t
    a[at + 3] = phase
    a[at + 8] = p.nx
    a[at + 9] = p.ny
    a[at + 10] = p.tilt
    a[at + 11] = p.grow
  }
  function add(a, b, phase) {
    const { mesh, box } = phase ? rail : road
    const geo = mesh.geometry
    if (geo.instanceCount === capacity) return
    box.expandByPoint(point.set(a.s, a.h, a.t))
    box.expandByPoint(point.set(b.s, b.h, b.t))
    const buffer = geo.attributes.firstPost.data
    const i = geo.instanceCount++ * 16
    const u = phase ? phase(a.s, a.t) : 0,
      v = phase ? phase(b.s, b.t) : 0
    if (u <= v) {
      save(buffer, i, a, u)
      save(buffer, i + 4, b, v)
    } else {
      save(buffer, i, b, v)
      save(buffer, i + 4, a, u)
    }
  }
  return (here) => {
    const s = block * Math.round(here.s / block),
      t = block * Math.round(here.t / block)
    if (s !== lastS || t !== lastT) {
      lastS = s
      lastT = t
      ready = false
      peak = relief.ceiling(s - extent, t - extent, s + extent, t + extent)
    }
    if (here.altitude > peak + 208) {
      for (const { mesh } of lines) mesh.visible = false
      return
    }
    if (!ready) {
      ready = true
      for (const { mesh, box } of lines) {
        mesh.geometry.instanceCount = 0
        box.makeEmpty()
      }
      trace(s, t, add)
      for (const {
        mesh: { geometry: g },
      } of lines) {
        if (!g.instanceCount) continue
        const update = g.attributes.firstPost.data
        update.clearUpdateRanges()
        update.addUpdateRange(0, g.instanceCount * 16)
        update.needsUpdate = true
      }
    }
    // Vertices arrive in chart space. Keep frustum bounds in the same
    // moving frame as projectGround, including the off-ship Lark view.
    point.set(here.s, here.altitude, here.t)
    for (const { mesh, box } of lines) {
      mesh.visible = !box.isEmpty() && box.distanceToPoint(point) < 214
      if (!mesh.visible) continue
      const sphere = box.getBoundingSphere(mesh.geometry.boundingSphere)
      const p = sphere.center
      p.set(here.s - p.x, p.y - here.altitude, here.t - p.z)
      sphere.radius += 6
    }
  }
}
