import * as T from 'three'
import { apron } from './apron.js'
import { berthHeight, pin } from './mooring.js'

// Yard coordinates are identical at all three masts. Keep the small shore
// lamps in this frame, including on the boarding stage exported with Aurelia.
const [left, right, , head] = apron.ramp
export const boardingLights = {
  centre: (left + right) / 2,
  gate: [(right - left) / 2 + 0.22, 1.941, -head],
  first: [0.77, 5.52, 2.08],
  pitch: [0, -0.72, 0.96],
  pairs: 7,
}
const { centre, gate, first, pitch, pairs } = boardingLights
const vec = (v) => 'vec3(' + v.map((x) => x.toFixed(3)).join(',') + ')'
const amber = 'vec3(1.,.58,.26)'
const green = 'vec3(.27,1.,.735)'

// In pavement's colour fragment. The existing base contacts include the
// small pedestal, ramp, capstans and wheel cradles. Keep their weight in
// artificial light, especially beneath the rim of a low approach lamp.
export const apronPools = /* glsl */ `
  float dusk=1.-smoothstep(.025,.56,yardDay);
  if(dusk>0.){
    vec3 spill=vec3(0.);
    if(row>0. && pool<49.){
      vec3 glass=mix(${amber},${green},step(144.,site.x));
      float rim=smoothstep(.35,1.9,pool);
      float falloff=1./(1.+.42*pool);
      spill=glass*(.21+.53*rim)*falloff*falloff*(1.-smoothstep(25.,49.,pool));
    }
    // Warm pole lights and every third rope post. There are 39 spans on
    // the long edges and 12 on the short ones, shared at the four corners.
    vec2 side=vec2(abs(site.x-122.)-162.,mod(site.y+12.5,25.)-12.5);
    if(road.y>45. || abs(side.x)<4.){
      float pitch=324./13.;
      vec2 end=vec2(mod(site.x+40.+.5*pitch,pitch)-.5*pitch,road.y-50.);
      float posts=dot(side,side);
      if(site.x>=-40. && site.x<=284.) posts=min(posts,dot(end,end));
      vec2 pole=vec2(mod(site.x+12.,48.)-24.,road.y-55.);
      float pole2=dot(pole,pole);
      float edge=step(0.,site.x)*exp(-.037*pole2)*(1.-smoothstep(49.,100.,pole2));
      contact+=step(0.,site.x)*.59*exp(-15.*pole2)*dusk;
      spill+=${amber}*.175*exp(-.56*posts)+vec3(1.,.742,.546)*.13*edge;
    }
    if(site.x<15. && road.y<23.){
      vec2 cage=site+vec2(8.,0.);
      vec2 base=abs(cage)-4.2;
      float footings=max(contactAt(base,vec2(.94),.82),contactAt(cage,vec2(.82),.95));
      contact+=.59*footings*dusk*mastUp;
      vec2 chequer=road-vec2(-5.,5.);
      float mast=.071*exp(-.025*dot(chequer,chequer))+.032*exp(-.012*dot(base,base));
      spill+=${amber}*mastUp*mast*(1.-smoothstep(13.,21.,length(cage)));
    }
    if(boarding>0. && abs(foot.x)<10. && abs(foot.y)<9.){
      vec2 distances=vec2(foot.x)-vec2(${gate[0].toFixed(3)},-${gate[0].toFixed(3)});
      vec2 r2=distances*distances+foot.y*foot.y;
      vec2 falloff=1./(1.+.207*r2);
      spill+=${green}*dot(falloff*sqrt(falloff),.51*(1.-smoothstep(25.,64.,r2)));
    }
    spill+=windowCast(inShip);
    totalEmissiveRadiance+=spill*diffuseColor.rgb*dusk*max(.08,1.-contact);
  }
`

// A bracket shades each little amber pilot lamp from above. On the
// stair, only two consecutive lamps on the nearer handrail can contribute.
// The two green lanterns overlap in the middle of the ramp.
const board = /* glsl */ `
  if(p.z>5.){
    for(int side=-1;side<=1;side+=2){
      vec3 delta=${vec(gate)}*vec3(float(side),1.,1.)-p;
      float d2=dot(delta,delta);
      float facing=max(0.,dot(n,delta)*inversesqrt(max(d2,.001)));
      float falloff=1./(1.+.375*d2);
      light+=${green}*(.32+1.79*facing)*falloff*sqrt(falloff)*(1.-smoothstep(32.,64.,d2));
    }
  }
  if(p.z<9.5 && abs(p.x)<1.9){
    vec3 first=${vec(first)}, pitch=${vec(pitch)};
    float index=min(${pairs - 1}.,floor((p.z-first.z)/pitch.z));
    for(int i=0;i<2;++i){
      float lamp=index+float(i);
      if(lamp<0. || lamp>=${pairs}.) continue;
      vec3 delta=first+lamp*pitch-vec3(abs(p.x),p.yz);
      float d2=dot(delta,delta);
      float facing=max(0.,dot(n*vec3(sign(p.x),1.,1.),delta)*inversesqrt(max(d2,.001)));
      // The final lamp also reaches the oak below the last tread.
      float span=pitch.z+.68*step(${pairs - 1}.,lamp);
      float shade=smoothstep(-.26,.04,delta.y)*(1.-smoothstep(.18,span,abs(delta.z)))
                 *(1.-smoothstep(.93,1.9,abs(p.x)));
      light+=vec3(1.,.683,.331)*(.08+.27*facing)*shade/(.43+d2);
    }
  }
`

// Instanced shore ironwork, in yard metres before the port rotation.
export const apronFittings = /* glsl */ `
  {
    float night=1.-smoothstep(.025,.56,skylight);
    if(night>0.){
      vec3 light=vec3(0.);
      vec3 p=yardPost-vec3(${centre.toFixed(3)},0.,0.);
      vec3 face=cross(dFdx(yardPost),dFdy(yardPost));
      vec3 n=face*inversesqrt(max(dot(face,face),1.e-20));
      if(abs(p.x)<4. && p.z>1. && p.z<16.){
        ${board}
      }else if(abs(abs(p.z)-31.)<1. && p.y<1. && yardPost.x>0.){
        vec3 delta=vec3(mod(yardPost.x,24.)-12.,p.y-.142,abs(p.z)-31.);
        float side=max(0.,-dot(n*vec3(1.,1.,sign(p.z)),delta));
        light=mix(${amber},${green},step(144.,yardPost.x))*(.19+1.93*side)*exp(-2.2*dot(delta,delta));
      }else if(abs(yardPost.x+8.)<7. && abs(p.z)<8.){
        vec3 board=vec3(yardPost.x+5.,p.y-10.,abs(p.z)-5.);
        vec3 rim=vec3(abs(yardPost.x+8.),p.y,abs(p.z))-vec3(3.111,23.81,3.111);
        light=${amber}*(.49/(1.+.33*dot(board,board))+.34/(1.+.62*dot(rim,rim)));
      }
      outgoingLight+=light*diffuseColor.rgb*night;
    }
  }
`

// The three hinged flights and oak platform use the ship's own materials.
// Seat the posts in the deck, and darken the back of each 24 cm tread.
export const boardingPools = /* glsl */ `
  {
    float night=1.-smoothstep(.035,.448,daylight);
    if(night>0.){
      vec3 p=shipPosition+${vec([pin - centre, berthHeight, 0])};
      vec3 n=transpose(mat3(viewMatrix)*mat3(shipWorld))*normal;
      vec3 light=vec3(0.);
      ${board}
      float ao=0.;
      if(p.z<8.8 && p.y>.025){
        vec2 post=vec2(abs(p.x)-.77,mod(p.z-1.6+.24,.48)-.24);
        float back=mod(p.z-1.6,.24);
        ao=.33*(1.-smoothstep(.0,.093,back))+.46*exp(-98.*dot(post,post));
      }else{
        vec2 leg=vec2(abs(p.x),p.z)-${vec(gate)}.xz;
        vec2 post=vec2(abs(p.x)-3.45,mod(p.z-8.79+.55125,1.1025)-.55125);
        vec2 gate=vec2(abs(abs(p.x)-1.56)-.63,p.z-8.79);
        float rails=min(dot(post,post),dot(gate,gate));
        float underside=(1.-smoothstep(.76,.98,abs(p.x)))*(1.-smoothstep(8.66,9.14,p.z));
        ao=.59*(1.-smoothstep(.05,.35,length(leg)))+.47*exp(-77.*rails)+.5*underside;
      }
      outgoingLight=(outgoingLight+light*diffuseColor.rgb*night)*(1.-ao*night*max(n.y,0.));
    }
  }
`

// Map the foot of the sloping panes onto the ground in the ship frame.
// None of the kernels straddle the keel. Extend and soften the footprints
// as Aurelia climbs, then hand back to the baked apron details.
export const windowCast = /* glsl */ `
  vec3 windowCast(vec3 receiver) {
    float station=receiver.x+125.;
    float height=-receiver.y;
    if(height>54. || station<26. || station>183.) return vec3(0.);
    float lift=max(0.,height-24.28);
    float side=abs(receiver.z);
    float light=0.;
    float fade=1.-smoothstep(1.,29.,lift);
    float across=0.;
    float span=0.;
    if(station>54. && station<104. && side>13.) {
      // The port promenade is the lounge. The dining room is to starboard.
      light=receiver.z>0.?shipWindows.x:shipWindows.y;
      float fromEdge=max(abs(station-79.)-14.,0.);
      float bars=abs(fract((station-64.)/1.5)-.5);
      float post=smoothstep(.30,.5,bars)*(1.-smoothstep(.0,7.,lift));
      across=(side-22.-.72*lift)/(5.1+.4*lift);
      span=.058*exp(-.20*fromEdge*fromEdge)*(1.-.26*post);
      light*=smoothstep(13.,18.5,side);
    }else if(station<54.){
      // Front glazing faces forward, the two pilot windows face outboard.
      light=shipWindows.z;
      float pane=abs(station-43.);
      float sideWindow=exp(-.15*max(pane-3.5,0.)*max(pane-3.5,0.))*smoothstep(1.7,3.8,side);
      across=(side-6.2-lift*.77)/(3.4+.3*lift);
      vec2 bow=vec2(station-34.7+.62*lift,side)*vec2(.26,.41);
      float fore=exp(-dot(bow,bow))*(1.-smoothstep(36.,38.,station));
      return vec3(1.,.58,.27)*.11*fade*light*(fore+sideWindow*exp(-across*across));
    }else if(station>153. && side>8.){
      light=gallery.z*(1.-smoothstep(gallery.x,gallery.y,receiver.x));
      across=(side-18.-.77*lift)/(4.6+.3*lift);
      float beyond=max(abs(station-168.)-4.9,0.);
      span=.047*exp(-.15*beyond*beyond)*smoothstep(9.,14.,side);
    }
    return vec3(1.,.56,.235)*fade*light*span*exp(-across*across);
  }
`

// A little scatter around the glass. One depth-tested batch on the active
// apron, in the same local metres as the posts. The core stays behind the
// physical cage, so walking up to a light still reveals the brass guard.
export function lanterns(root, boarding, day) {
  const pos = []
  const coords = []
  const indices = []
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]
  const { start, interval, offset, end } = apron.lamps
  function bulb(x, y, z, kind) {
    const index = pos.length / 3
    for (const [u, v] of corners) {
      pos.push(x, y, z)
      coords.push(u, v, kind)
    }
    for (const i of [0, 1, 2, 0, 2, 3]) indices.push(index + i)
  }
  for (const s of [-1, 1]) {
    bulb(centre + s * gate[0], gate[1], gate[2], 2)
    for (let x = start; x <= end; x += interval) bulb(x, 0.142, s * offset, x < 144 ? 0 : 1)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('corner', new T.Float32BufferAttribute(coords, 3))
  geo.setIndex(indices)
  geo.computeBoundingSphere()
  geo.boundingSphere.radius += 3
  const mesh = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms: { boarding, day },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      attribute vec3 corner;
      uniform float day, boarding;
      varying vec2 uvLamp;
      varying vec3 colour;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        float d=length(mv.xyz);
        bool paired=corner.z>1.5;
        float on=paired?boarding:1.;
        float dusk=1.-smoothstep(.025,.56,day);
        on*=dusk*smoothstep(.42,1.7,d)*(1.-smoothstep(320.,680.,d));
        colour=corner.z<.5 ? vec3(1.,.51,.18) : vec3(.22,1.,.71);
        colour*=on*(paired?.37:.248);
        float radius=(paired?.84:1.55)+smoothstep(18.,180.,d)*1.32;
        mv.xy+=radius*corner.xy;
        uvLamp=corner.xy;
        gl_Position=projectionMatrix*mv;
      }`,
      fragmentShader: `
      varying vec2 uvLamp;
      varying vec3 colour;
      void main(){
        float rr=dot(uvLamp,uvLamp);
        float glow=.68*exp(-19.*rr)+.32*exp(-5.*rr);
        gl_FragColor=vec4(colour,glow*(1.-smoothstep(.66,1.,rr)));
      }`,
    }),
  )
  mesh.name = 'Boarding pair and apron lanterns'
  root.add(mesh)
  return mesh
}
