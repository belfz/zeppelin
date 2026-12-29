import * as T from 'three'
import { vector, clamp } from './route.js'
import { naturalLight } from '../natural-light.js'
import { countrysideLayer } from '../visibility.js'
import { groundStep } from './relief.js'
import { mapDisplay } from '../exposure.js'

// Origins are measured from first contact, in the unbanked chart frame.
// The sequence has two draw calls. Both use the countryside grain map.
const weather = /* glsl */ `
  uniform sampler2D grain;
  uniform float seconds, wet, stone, force;
  uniform vec3 light;
  vec4 noiseAt(vec2 p) { return texture2D(grain, p / 512.); }
`

const particleVertex = /* glsl */ `
  uniform float seconds;
  attribute vec4 origin, flight, shape;
  varying vec2 uv0;
  varying vec4 style;
  void main() {
    float age=seconds-origin.w;
    float u=clamp(age/flight.w,0.,1.);
    float mass=shape.x;
    float fade=smoothstep(0.,.04,u)*(1.-smoothstep(.42,1.,u));
    uv0=uv*2.-1.;
    style=vec4(mass,shape.w,fade,u);
    if(age<0. || u>=1.) {
      gl_Position=vec4(3.,3.,3.,1.);
      return;
    }
    vec3 speed=flight.xyz;
    vec2 quad=position.xy*shape.yz;
    vec3 point=origin.xyz;
    if(mass<.5) {
      // Entrained dust or fine mist slows quickly. The leading edge
      // expands, rises and curls as the heavier debris lands.
      point+=speed*(1.-exp(-age*1.35))*.74;
      point.y+=age*(.54+.8*shape.w);
      quad*=.32+sqrt(u)*1.6;
    } else {
      point+=age*speed;
      point.y-=4.905*age*age;
      speed.y-=9.81*age;
      vec2 projected=(modelViewMatrix*vec4(speed,0.)).xy;
      vec2 tangent=projected/max(.01,length(projected));
      quad.y*=.4+min(1.7,length(projected)*.065);
      quad=mat2(tangent.y,-tangent.x,tangent.x,tangent.y)*quad;
    }
    vec4 eye=modelViewMatrix*vec4(point,1.);
    eye.xy+=quad;
    gl_Position=projectionMatrix*eye;
  }
`
const particleFragment = /* glsl */ `
  ${weather}
  varying vec2 uv0;
  varying vec4 style;
  void main() {
    float type=style.x, seed=style.y, alpha=style.z, age=style.w;
    vec2 p=uv0;
    float d=dot(p,p);
    if(d>1.) discard;
    vec3 rgb;
    if(type<.5) {
      float spin=seed*6.28+.71*age*(seed-.5);
      p=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*p;
      vec2 at=p*2.7+seed*479.;
      vec4 swirl=noiseAt(at+age);
      vec4 mid=noiseAt(at*3.86+swirl.xy*1.57-age);
      vec4 fine=noiseAt(at*13.+mid.yx*2.);
      float cloud=.5*swirl.b+.32*mid.r+.18*fine.g;
      float edge=1.-smoothstep(.18,1.,d+.54*(.5-cloud));
      float relief=.56+.72*cloud+.22*uv0.y;
      vec3 dust=mix(vec3(.39,.227,.098),vec3(.39,.345,.295),stone);
      vec3 plume=mix(vec3(.18,.37,.44),vec3(.9,.98,1.),clamp(.24+seed*.8+uv0.y*.5,0.,1.));
      rgb=mix(dust,plume,wet)*light*relief;
      alpha*=edge*smoothstep(.22,.74,cloud)*mix(.55,.53,wet);
    } else if(type<1.5) {
      alpha*=1.-smoothstep(.42,1.,d);
      rgb=mix(vec3(.17,.115,.074),vec3(.83,.96,1.08),wet)*light*(.48+seed);
    } else {
      rgb=mix(vec3(2.4,.36,.025),vec3(3.1,1.81,.49),1.-age);
      alpha*=(1.-d)*(.8+.2*sin(100.*age+seed));
    }
    gl_FragColor=vec4(rgb,alpha);
    ${mapDisplay}
    #include <colorspace_fragment>
  }
`

function spray(film) {
  const geo = new T.InstancedBufferGeometry()
  const plane = new T.PlaneGeometry()
  geo.index = plane.index
  geo.attributes = plane.attributes
  const { ground, hit, watch, kind, start, arm, side, force } = film
  const wet = kind === 'water',
    mountain = kind === 'ridge'
  const f =
    ground.speed > 0.5
      ? { s: ground.s / ground.speed, t: ground.t / ground.speed }
      : vector(start.heading)
  let state = 131
  function rand() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  const pos = [],
    vel = [],
    shape = []
  const count = wet ? 1550 : 1040
  for (let i = 0; i < count; i++) {
    const mist = i < 151
    const sparks = !wet && i > count - 172 && ground.speed > 6
    const eject = rand() ** 2
    const time = eject * (mountain ? 1.87 : wet ? 4.7 : 3.85)
    const drift = film.displacement(time)
    const axis = vector(start.heading + drift.turn)
    const port = (rand() - 0.5) * (mist ? 5.4 : 2.1)
    const s = start.s + drift.s + axis.s * arm - axis.t * (side + port)
    const t = start.t + drift.t + axis.t * arm + axis.s * (side + port)
    const y = watch.surface.height(s, t)
    pos.push(hit.s - s, y - hit.altitude + 0.25, hit.t - t, time)
    const strength = (1 - 0.81 * eject) * (0.57 + 0.65 * force)
    const burst = 0.5 + 0.85 * rand()
    const away = mountain ? -8 - rand() * 14 : wet ? rand() * 10 - 5 : -2 - rand() * 7
    const v = away * strength
    const lateral = (rand() < 0.5 ? -1 : 1) * (0.33 + rand()) * (wet ? 19 : 11) * strength
    const speedY = (mist ? (wet ? 12.5 : 7) : sparks ? 4.6 : wet ? 20 : 9.6) * strength * burst
    const life = mist ? 2.3 + rand() * 2.2 : sparks ? 0.43 + 0.76 * rand() : 0.74 + speedY * 0.19
    vel.push(-f.s * v + f.t * lateral, speedY, -f.t * v - f.s * lateral, life)
    if (mist) {
      const size = (3.6 + rand() * 13) * (0.59 + strength * 0.72)
      shape.push(0, size, size * (wet ? 1.1 : 0.76), rand())
    } else if (sparks) shape.push(2, 0.13, 0.8 + rand(), rand())
    else {
      const size = (0.056 + (wet ? 0.29 : 0.48) * rand() ** 2) * burst
      shape.push(1, size, size * (wet ? 4.5 : 1.75), rand())
    }
  }
  for (const [name, data] of [
    ['origin', pos],
    ['flight', vel],
    ['shape', shape],
  ])
    geo.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(data), 4))
  geo.instanceCount = count
  return geo
}

// Reuse the terrain's triangle orientation and heights. A small offset
// keeps the mark on the slope, with no floating horizontal water plane.
function track(film) {
  const { hit, watch } = film,
    { surface } = watch
  const side = 16,
    size = groundStep
  const vertices = [],
    indices = []
  const a = Math.floor(hit.s / size),
    b = Math.floor(hit.t / size)
  for (let j = -side; j <= side; j++)
    for (let i = -side; i <= side; i++) {
      const s = (a + i) * size,
        t = (b + j) * size
      const ix = vertices.length / 3,
        prev = ix - 2 * side - 1
      vertices.push(hit.s - s, surface.height(s, t) - hit.altitude + 0.045, hit.t - t)
      if (i > -side && j > -side) indices.push(prev - 1, ix - 1, prev, prev, ix - 1, ix)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setIndex(indices)
  return geo
}
const trackVertex = /* glsl */ `
  varying vec2 offset;
  void main() {
    offset=-position.xz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`
const trackFragment = /* glsl */ `
  ${weather}
  varying vec2 offset;
  uniform vec2 direction;
  uniform float distanceM, reach, drag, duration;
  void main(){
    float along=dot(offset,direction), across=dot(offset,vec2(-direction.y,direction.x));
    float path=clamp(along,0.,distanceM);
    float d=length(vec2(along-path,across));
    if(d>92.) discard;
    vec4 swirl=noiseAt(offset*.49+100.);
    float grit=noiseAt(offset*5.+swirl.yz).y;
    float mottling=.53*swirl.y+.47*grit-.5;
    float opacity=0.;
    vec3 rgb;
    if(wet>.5){
      float age=seconds-duration*(1.-pow(max(0.,1.-path/max(.01,reach)),1./drag));
      float size=clamp(age,0.,7.);
      float spray=d-mottling*3.1;
      float crest=3.+size*7.;
      float sheet=smoothstep(.04,.34,age)*(1.-smoothstep(.15,1.,spray/crest));
      float wave=1.-smoothstep(.3,1.9,abs(spray-crest));
      float spread=length(offset)-seconds*9.5+swirl.r*1.6;
      float ring=(1.-smoothstep(0.,2.1,abs(spread)))+.63*(1.-smoothstep(.3,1.2,abs(spread+4.)));
      float broken=noiseAt(offset*1.64+swirl.xy+vec2(.48,-.4)*seconds).z*.36+grit*.64;
      opacity=(sheet*(.49+broken)+wave*.59+ring*.66)*(.76+mottling)*exp(-size*.22);
      rgb=mix(vec3(.35,.68,.78),vec3(.99,1.,1.),clamp(.24+wave+ring+broken,0.,1.))*light;
    }else{
      float cut=1.-smoothstep(.17,1.3,d+.72*mottling);
      float torn=1.-smoothstep(1.,6.+4.*stone,d+3.1*mottling);
      opacity=(.53*cut+.32*torn)*(.85+.42*mottling);
      rgb=vec3(.087,.043,.018)*light;
    }
    if(opacity<.003) discard;
    gl_FragColor=vec4(rgb,clamp(opacity,0.,.95)*smoothstep(0.,.16,seconds));
    ${mapDisplay}
    #include <colorspace_fragment>
  }
`

export function impactArt(film, terrain) {
  const { ground, hit, kind, force, start, duration, drag } = film
  const group = new T.Group()
  group.name = 'Wake and impact debris'
  const f =
    ground.speed > 0.5
      ? { s: ground.s / ground.speed, t: ground.t / ground.speed }
      : vector(start.heading)
  const uniforms = {
    seconds: { value: 0 },
    wet: { value: Number(kind === 'water') },
    stone: { value: Number(kind === 'ridge') },
    force: { value: force },
    grain: { value: terrain.grain },
    light: { value: new T.Vector3() },
    direction: { value: new T.Vector2(f.s, f.t) },
    drag: { value: drag },
    duration: { value: duration },
    distanceM: { value: 0 },
    reach: { value: (ground.speed * duration) / drag },
  }
  function layer(geometry, vertexShader, fragmentShader, order) {
    const material = new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      transparent: true,
      depthWrite: false,
    })
    const mesh = new T.Mesh(geometry, material)
    mesh.layers.set(countrysideLayer)
    mesh.renderOrder = order
    mesh.frustumCulled = false
    group.add(mesh)
  }
  layer(track(film), trackVertex, trackFragment, 25)
  layer(spray(film), particleVertex, particleFragment, 26)
  terrain.root.add(group)
  return {
    update(a, sky) {
      group.position.set(a.s - hit.s, hit.altitude - a.altitude, a.t - hit.t)
      uniforms.seconds.value = film.time
      const { s, t } = film.displacement(film.time)
      uniforms.distanceM.value = clamp(f.s * s + f.t * t, 0, uniforms.reach.value)
      const sun = naturalLight(sky)
      const brightness = 0.045 + 0.81 * sun.diffuse + 0.33 * sun.solar
      uniforms.light.value.set(
        brightness + 0.35 * sun.sunset,
        brightness + 0.07 * sun.lunar,
        brightness + 0.17 * sun.lunar + 0.03,
      )
    },
    dispose() {
      group.removeFromParent()
      for (const mesh of group.children) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
    },
  }
}
