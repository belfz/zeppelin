import * as T from 'three'
import { mapDisplay } from '../../exposure.js'
import { deg, route } from '../route.js'

// All three layers share one origin, heading, clock and the lake's noise.
// Along X the hull parts the surface for several metres. The long sides
// throw the most spray. Further out the fronts merge into a circular wave.
const common = /* glsl */ `
  uniform float age, time, diffuse, solar, sunset, lunar;
  uniform sampler2D grain;
  varying vec2 st;
  vec3 frothLight() {
    return vec3(.023,.037,.053)+.73*diffuse+.31*solar
      + vec3(.19,.035,0.)*sunset + vec3(.027,.068,.142)*lunar;
  }
  vec3 noiseAt(vec2 p){return texture2D(grain,p/512.).rgb;}
`
const output = /* glsl */ `
  ${mapDisplay}
  #include <colorspace_fragment>
`

// Surface film, hull reflection and widening crests. The central eddy
// persists after the transient waves have passed.
const surfaceVertex = /* glsl */ `
  varying vec3 eye;
  void main() {
    eye=-(modelViewMatrix[3].xyz*mat3(modelViewMatrix));
    // Contract the transparent footprint once all the waves have passed.
    st=position.xy*(1.-.6*smoothstep(7.5,9.,age));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(st.x,.028,st.y,1.);
  }
`
const surfaceFragment = /* glsl */ `
  varying vec3 eye;
  void main(){
    float t=clamp(age,0.,10.);
    float d=length(st);
    if(d>25.)discard;
    vec3 n=noiseAt(st*1.52-vec2(.17,.18)*time);
    vec3 m=noiseAt(st*4.35+n.rg*.72-vec2(.28,.29)*time);
    vec3 g=noiseAt(st*17.+m.rg*1.91);
    float shimmer=noiseAt(st*38.+g.bg*2.7).g;
    float bubble=smoothstep(.29,.75,n.g*.24+m.r*.24+g.b*.24+shimmer*.28);
    float r=length(vec2(max(0.,abs(st.x)-1.4),st.y));
    float surf=r+.32*(n.r-.5)+.17*(m.g-.5)+.079*(g.r-.5);
    float start=smoothstep(.0,.11,t);
    float spread=1.3+t*3.2;
    float front=surf-spread;
    float pixel=min(.33,fwidth(surf));
    float calm=1.-smoothstep(.29,6.1,t);
    // Turquoise churn behind the leading wave, then a smaller return
    // wave as the displaced water drains back against the pressure sphere.
    float hollow=1.-smoothstep(-.85,.32,front);
    float patchy=1.-smoothstep(1.7,4.6,surf-t*.67+1.62*(n.g-.5));
    float churn=hollow*patchy*(.26+.73*bubble)*calm;
    // Lighter rafts of bubbles carried out by the first pair of waves.
    churn*=.78+.22*sin(surf*4.-4.7*t+2.7*n.g)+.35*(m.g-.5);
    float steep=abs(front-.075*sin(st.x*4.+n.b));
    float wake=1.-smoothstep(.01,.24+pixel,steep);
    float behind=max(.0,-front);
    float phase=4.2*behind-.018*behind*behind;
    float ripples=sin(phase)*smoothstep(.25,1.3,behind)*exp(-.21*behind);
    float crest=(wake+.68*max(.0,ripples))*(1.-smoothstep(2.,7.1,t));
    float rim=1.-smoothstep(.01,.21+pixel,abs(surf-1.28+.055*sin(3.6*time+d)));
    // A little prop wash remains as the stern settles. The local time
    // drives these streaks even after the initial disturbance has gone.
    vec2 prop=st-vec2(2.94,0.);
    float wash=1.-smoothstep(.2,1.3,length(prop*vec2(.78,1.34)));
    wash*=bubble*(.34+.16*sin(19.*prop.x-5.3*time+5.*m.r))*smoothstep(.4,1.4,t);
    float foam=start*(churn+(.73*bubble+.17)*crest+rim*bubble*.66)+wash;
    // Skim the reflection of the dark keel and blue enamel, broken up
    // by short ripples. At high incidence it reduces to a contact shadow.
    vec2 ray=(st-eye.xz)/max(.26,eye.y);
    vec2 q=st+ray*.65+(n.rg-.5)*.24+(m.rg-.5)*min(3.,.13*length(ray));
    float echo=1.-smoothstep(.73,1.23,length(q*vec2(.39,.84)));
    float shade=1.-smoothstep(.81,1.95,r);
    vec3 tint=vec3(.007,.044,.091)*(.25+.75*diffuse);
    float dark=max(max(shade*.82,echo*.60),.77*calm*max(0.,-ripples));
    vec3 froth=mix(vec3(.089,.49,.59),vec3(.93,.975,1.),clamp(foam*.83+.37*g.g+.3*shimmer,0.,1.));
    float edge=1.-smoothstep(22.,25.,d);
    vec3 rgb=mix(tint,froth*frothLight(),clamp(foam*(1.65-.91*dark),0.,1.));
    // The pair of lamps under the bow point slightly apart. Only the
    // shallows of their beams reach the surface through the dark water.
    float ahead=-st.x-2.21;
    float across=abs(st.y)-.868-.121*ahead+.15*(g.g-.5);
    float beam=1.-smoothstep(.0,.26+.29*max(.0,ahead),abs(across));
    beam*=smoothstep(-.18,.35,ahead)*(1.-smoothstep(.3,5.4,ahead));
    beam*=(.73+.27*g.g)*(1.-.91*diffuse)*smoothstep(.12,.48,t);
    rgb+=vec3(.078,.39,.33)*beam;
    float alpha=dark*smoothstep(-.33,.06,age)+foam+.4*beam;
    gl_FragColor=vec4(rgb,edge*clamp(alpha,0.,.97));
    ${output}
  }
`

// A perforated sheet rolls away from the keel. Its irregular lip rises
// and falls with the heavy drops, faster at the fine ends of the hull.
const crownVertex = /* glsl */ `
  void main() {
    float a=uv.x*6.2831853;
    vec2 radial=vec2(cos(a),sin(a));
    float scallop=.49*sin(13.*a)+.42*sin(25.*a-.3)+.21*cos(39.*a)+.18*sin(67.*a);
    float t=clamp((age-.029-.026*cos(7.*a))/(.83+.14*scallop),.0,1.);
    float h=4.*t*(1.-t);
    vec2 p=radial*vec2(2.12,1.19);
    float roll=t*(1.27+.79*uv.y*uv.y)+.3*t*scallop;
    p+=radial*(roll+.12*sin(22.*a+uv.y*2.8)+.055*cos(61.*a+uv.y*5.));
    float y=h*uv.y*(1.4+.88*scallop+.41*abs(radial.y));
    st=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x,y,p.y,1.);
  }
`
const crownFragment = /* glsl */ `
  void main(){
    vec2 p=st*vec2(98.,7.)-vec2(0.,7.5*age);
    vec3 n=noiseAt(p);
    vec3 g=noiseAt(p*5.6+n.rg);
    float lip=.3+.59*n.g+.32*g.g;
    float speck=noiseAt(p*18.+g.gb).r;
    float foam=smoothstep(.22,.81,.41*n.b+.31*g.r+.28*speck);
    float alpha=(1.-smoothstep(lip-.33,lip,st.y))*(.23+.82*foam)
        *smoothstep(.015,.09,age)*(1.-smoothstep(.38,.93,age));
    vec3 colour=mix(vec3(.057,.274,.32),vec3(.95,.99,1.),clamp(.73*foam+.45*st.y+.19*speck,0.,1.));
    gl_FragColor=vec4(colour*frothLight(),alpha);
    ${output}
  }
`

// One instanced quad per droplet or tuft of mist. The seeded velocities
// make the spray independent of frame rate, restarts and camera angle.
function droplets() {
  const count = 2460
  let seed = 347
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const origin = [],
    throwSpeed = []
  for (let i = 0; i < count; i++) {
    const a = rand() * 2 * Math.PI
    const x = Math.cos(a),
      z = Math.sin(a)
    const mist = i < 205
    const width = mist ? 0.37 + 0.73 * rand() : 0.012 + 0.041 * rand() ** 2
    const speed = (0.32 + 0.68 * rand()) * (2.51 + 1.61 * rand())
    origin.push(
      x * (1.71 + rand() * 0.63),
      0.025,
      z * (0.82 + rand() * 0.47),
      0.019 + 0.21 * rand() ** 2,
    )
    throwSpeed.push(speed * x, (2.43 + rand() * 5.28) * (0.84 + 0.16 * Math.abs(z)), speed * z, width)
  }
  const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  geo.setAttribute('origin', new T.InstancedBufferAttribute(new Float32Array(origin), 4))
  geo.setAttribute('throwSpeed', new T.InstancedBufferAttribute(new Float32Array(throwSpeed), 4))
  geo.instanceCount = count
  return geo
}
const sprayVertex = /* glsl */ `
  attribute vec4 origin, throwSpeed;
  varying vec3 style;
  void main(){
    float t=age-origin.w;
    float size=throwSpeed.w;
    float mist=step(.24,size);
    vec3 v=throwSpeed.xyz;
    vec3 p=origin.xyz;
    vec2 span=position.xy*size;
    st=2.*uv-1.;
    if(mist>.5){
      p+=v*.19*(1.-exp(-3.3*t));
      span*=.25+t*1.58;
    }else{
      p+=v*t;
      p.y-=4.905*t*t;
      v.y-=9.81*t;
      vec2 along=(modelViewMatrix*vec4(v,0.)).xy;
      float speed=length(along);
      along/=max(.01,speed);
      span.y*=.95+.39*speed;
      span=mat2(along.y,-along.x,along.x,along.y)*span;
    }
    style=vec3(mist,fract(size*557.),t);
    if(t<0. || p.y<0.){gl_Position=vec4(3.,3.,3.,1.);return;}
    vec4 projected=modelViewMatrix*vec4(p,1.);
    projected.xy+=span;
    gl_Position=projectionMatrix*projected;
  }
`
const sprayFragment = /* glsl */ `
  varying vec3 style;
  void main(){
    float r=dot(st,st);
    if(r>1.) discard;
    float opacity=(1.-smoothstep(.23,1.,r))*(.55+.45*style.y);
    if(style.x>.5){
      vec3 n=noiseAt(st*3.1+style.y*214.);
      float m=noiseAt(st*13.+n.rb+style.y*376.).r;
      opacity=(1.-r)*(.032+.33*n.b*m)*smoothstep(.0,.31,style.z)*(1.-smoothstep(.25,1.47,style.z));
    }
    float glint=1.-smoothstep(.1,.43,length(st-vec2(-.26,.27)));
    gl_FragColor=vec4(frothLight()*(.46+.47*style.y+.55*glint),opacity);
    ${output}
  }
`
export function waterEntry(parent, sky) {
  const wake = new T.Group()
  wake.name = 'Bathyscaphe · waterline'
  parent.add(wake)
  const { grain, diffuse, lunar, solar, sunset, time } = sky
  const uniforms = { grain, diffuse, lunar, solar, sunset, time, age: { value: 0 } }
  function effect(geometry, vs, fs, order) {
    const material = new T.ShaderMaterial({
      uniforms,
      vertexShader: common + vs,
      fragmentShader: common + fs,
      side: T.DoubleSide,
      transparent: true,
      forceSinglePass: true,
      depthWrite: false,
    })
    const mesh = new T.Mesh(geometry, material)
    mesh.renderOrder = order
    geometry.boundingSphere = new T.Sphere(new T.Vector3(), order === 25 ? 25 : 10)
    wake.add(mesh)
    return mesh
  }
  effect(new T.PlaneGeometry(50, 50), surfaceVertex, surfaceFragment, 25)
  const crown = effect(new T.PlaneGeometry(1, 1, 180, 9), crownVertex, crownFragment, 26)
  const spray = effect(droplets(), sprayVertex, sprayFragment, 27)
  return (site, contact, age) => {
    wake.visible = !!contact && age >= -0.33
    if (!contact) return null
    wake.position.set(site.s - contact.s, 0, site.t - contact.t)
    // In the final fraction of the fall, follow the descending shadow.
    if (age < 0 && contact.velocity) {
      wake.position.x -= age * contact.velocity.s
      wake.position.z -= age * contact.velocity.t
    }
    wake.rotation.y = (route.course - (contact.heading ?? route.course)) * deg
    uniforms.age.value = age
    crown.visible = age >= 0 && age < 0.96
    spray.visible = age >= 0 && age < 1.86
    return wake.position
  }
}
