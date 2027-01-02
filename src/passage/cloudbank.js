import * as T from 'three'
import { localSun } from './penumbra.js'

// Broken banks hug the shoulders of the pass. Billows share the light
// and distance haze of the land below. Keep the centre of the airway
// and each final completely clear. No volume march or full-screen pass.
export function cloudbank(root, uniforms, relief) {
  let seed = 1936
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const geo = new T.InstancedBufferGeometry()
  const plane = new T.PlaneGeometry()
  geo.index = plane.index
  geo.attributes = plane.attributes
  const p = [],
    dims = []
  for (let i = 0; i < 525; i++) {
    const s = rand() * 336000 - 18000
    const t =
      i < 290
        ? (i % 2 === 0 ? -1 : 1) * (2950 + rand() ** 1.5 * 17000)
        : i % 3
          ? -21000 - rand() * 122000
          : 21000 + rand() * 52000
    const high = rand() < 0.38 || (i >= 290 && relief.elevation(s, t) < 2160)
    const h = high ? 3080 + rand() * 1050 : relief.elevation(s, t) + 160 + rand() * 440
    const width = 1100 + rand() * 2180
    for (let n = 0; n < 6; n++) {
      const centre = n === 0
      const x = s + (centre ? 0 : (rand() - 0.5) * width * 1.6)
      const z = t + (centre ? 0 : (rand() - 0.5) * 1050)
      const y = h + (centre ? 0 : (rand() - 0.5) * 204)
      if (y < relief.elevation(x, z) - 70) continue
      const w = width * (centre ? 1.65 : 0.26 + rand() * 0.65)
      p.push(x, y, z)
      dims.push(w, w * (high ? 0.31 : 0.147) * (0.64 + 0.55 * rand()), rand() * 512)
    }
  }
  geo.setAttribute('post', new T.InstancedBufferAttribute(new Float32Array(p), 3))
  geo.setAttribute('form', new T.InstancedBufferAttribute(new Float32Array(dims), 3))
  geo.instanceCount = p.length / 3
  const paint = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 post,form;
      uniform vec3 here, lamp;
      uniform float time;
      varying vec2 vSunlight;
      ${localSun}
      varying vec2 v;
      varying float seed,scatter,range;
      void main(){
        vec3 drift = vec3(163.,12.,205.)*sin(vec3(.002,.003,.0016)*time + form.z);
        vec3 delta = post + drift - here;
        vec4 mv = modelViewMatrix * vec4(delta*vec3(-1.,1.,-1.),1.);
        range=length(mv.xyz);
        if(range>26000. || range<785.) {
          gl_Position=vec4(3.,3.,3.,1.);
          return;
        }
        // Keep vertical billows plumb as the airship banks.
        vec2 north=normalize((mat3(modelViewMatrix)*vec3(0.,1.,0.)).xy + .00001);
        vec2 east=vec2(north.y,-north.x);
        vec2 d=position.xy*form.xy;
        mv.xy += east*d.x+north*d.y;
        v=position.xy*2.;
        seed=form.z;
        scatter=max(0.,dot(normalize(delta),lamp));
        vSunlight=sunlightOffset(delta);
        gl_Position=projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform sampler2D grain;
      uniform float diffuse,solar,sunset,lunar,day,time;
      varying vec2 vSunlight;
      varying vec2 v;
      varying float seed,scatter,range;
      void main(){
        vec2 uv0 = v*vec2(4.5,2.4)+seed;
        vec4 body = texture2D(grain,uv0/512.);
        vec4 puff = texture2D(grain,(uv0*2.7 + body.rg*.82 + time*.003)/512.);
        vec2 curl = texture2D(grain,(uv0*9.5+puff.ab*1.5)/512.).rg;
        float density = .5*body.b + .35*puff.a + .15*curl.x;
        float fade = smoothstep(805.,2450.,range) * (1.-smoothstep(12700.,25900.,range));
        float r = dot(v,v);
        float cloud = smoothstep(.3,.84,density+.25-.55*r)*(1.-smoothstep(.57,1.,r));
        float top = smoothstep(-.93,.74,v.y+.73*(density-.44)+.26*(curl.g-.5));
        vec3 sky = vec3(.064,.091,.17)+lunar*vec3(.23,.27,.39);
        float fillPower=diffuse+vSunlight.y;
        vec3 shadow = mix(sky,vec3(.67,.75,.849),fillPower);
        vec3 light = mix(vec3(1.,.53,.32),vec3(1.,.963,.896),day);
        vec3 tint = shadow + light*((.16+.2*top)*(solar+vSunlight.x) + (.17+.37*scatter)*sunset);
        tint += .08*fillPower*scatter*scatter;
        gl_FragColor = vec4(tint,fade*cloud*(.77-.22*scatter));
      }
    `,
  })
  const banks = new T.Mesh(geo, paint)
  banks.name = 'Valley mist and cumulus'
  banks.frustumCulled = false
  banks.renderOrder = -2
  root.add(banks)
}
