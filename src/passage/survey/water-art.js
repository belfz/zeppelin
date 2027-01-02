import * as T from 'three'
import { bench, turning } from '../hardware.js'
import { ramp } from '../route.js'
import { countrysideLayer } from '../../visibility.js'
import { mapDisplay } from '../../exposure.js'
import { waterEntry } from './splash-art.js'

const red = 0xff4a21,
  ivory = 0xffedc4,
  iron = 0x233d48,
  bronze = 0xc89248
const tau = 2 * Math.PI

// Moor the iron lanterns outside the working circle. The marker line
// itself uses low cork floats that can go under a descending keel.
function lantern() {
  const b = bench('Survey light', {
    light: new T.MeshStandardMaterial({ color: 0xca7729, emissive: 0xffae56, roughness: 0.19 }),
  })
  const band = (paint, ...profile) =>
    b.paint(turning(profile, profile.some(([, r]) => r > 0.4) ? 24 : 16), [0, 0, 0], paint, 'paint')
  band(red, [-0.32, 0.68], [0.09, 1.06], [0.31, 1.06], [0.36, 1.04], [0.45, 0.91])
  band(iron, [0.16, 1.06], [0.18, 1.1], [0.25, 1.1], [0.27, 1.06])
  band(ivory, [0.45, 0.91], [0.57, 0.64], [0.57, 0.39])
  band(red, [0.57, 0.39], [0.62, 0.36], [0.62, 0])
  band(iron, [0.59, 0.2], [0.7, 0.2], [0.74, 0.087], [1.73, 0.087])
  band(iron, [0.41, 0.974], [0.43, 0.956], [0.44, 0.917])
  band(bronze, [0.61, 0.3], [0.635, 0.3], [0.635, 0.18])
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10
    const x = 0.25 * Math.sin(a),
      z = 0.25 * Math.cos(a)
    b.rod([x, 0.627, z], [x, 0.654, z], 0.017, iron, 'paint', 6)
  }
  for (const x of [-1, 1]) {
    b.paint(new T.TorusGeometry(0.09, 0.022, 5, 14), [x * 0.5, 0.62, 0], bronze, 'alloy')
    for (const z of [-1, 1]) {
      b.rod([0.49 * x, 0.53, 0.49 * z], [0.18 * x, 1.69, 0.18 * z], 0.045, red, 'paint', 6)
      b.rod([0.49 * x, 0.53, 0.49 * z], [0.46 * x, 0.64, 0.46 * z], 0.067, iron, 'paint', 8)
      b.rod([0.18 * x, 1.75, 0.18 * z], [0.18 * x, 2.19, 0.18 * z], 0.024, iron, 'paint', 6)
    }
  }
  band(iron, [1.65, 0], [1.65, 0.36], [1.77, 0.36], [1.77, 0])
  band(bronze, [1.7, 0.36], [1.73, 0.37], [1.74, 0.35])
  b.paint(
    turning(
      [
        [1.77, 0.16],
        [1.81, 0.205],
        [1.88, 0.21],
        [1.97, 0.24],
        [2.07, 0.21],
        [2.16, 0.19],
        [2.19, 0.16],
      ],
      16,
    ),
    [0, 0, 0],
    ivory,
    'light',
  )
  for (const y of [1.83, 1.88, 2.07, 2.12])
    band(bronze, [y, 0.198], [y + 0.008, 0.228], [y + 0.019, 0.204])
  band(iron, [2.18, 0], [2.18, 0.33], [2.22, 0.33], [2.38, 0.12], [2.38, 0])
  b.rod([0, 2.26, 0], [0, 3.58, 0], 0.039, bronze)
  b.paint(new T.SphereGeometry(0.076, 10, 6), [0, 3.58, 0], red, 'paint')
  return b.finish()
}

function cork() {
  const b = bench('Survey floats', {
    cap: new T.MeshStandardMaterial({ color: ivory, roughness: 0.51, emissive: 0xecad58 }),
  })
  const band = (paint, ...profile) => b.paint(turning(profile, 14), [0, 0, 0], paint, 'paint')
  band(iron, [-0.16, 0.34], [0.045, 0.42], [0.079, 0.41])
  band(red, [0.079, 0.41], [0.19, 0.375], [0.22, 0.345])
  b.paint(
    turning(
      [
        [0.22, 0.345],
        [0.3, 0.234],
        [0.31, 0.1],
      ],
      14,
    ),
    [0, 0, 0],
    ivory,
    'cap',
  )
  band(iron, [0.31, 0.1], [0.335, 0.092], [0.335, 0])
  return b.finish()
}

// The lens, flag and reflection share the buoy's animated instance matrices.
function markerEffects({ time, grain, diffuse, lunar, day }, beacon) {
  const uniforms = { time, grain, diffuse, lunar, day }
  function surface(geometry, vertex, fragment, transparent = false) {
    return new T.Mesh(
      geometry,
      new T.ShaderMaterial({
        uniforms,
        side: T.DoubleSide,
        transparent,
        depthWrite: !transparent,
        forceSinglePass: true,
        vertexShader: /* glsl */ `
        uniform float time;
        varying vec2 st;
        varying vec3 eye;
        void main(){
          st = uv;
          ${vertex}
        }`,
        fragmentShader: /* glsl */ `
        uniform float day, diffuse, lunar, time;
        uniform sampler2D grain;
        varying vec2 st;
        varying vec3 eye;
        void main(){
          ${fragment}
          ${mapDisplay}
          #include <colorspace_fragment>
        }`,
      }),
    )
  }
  const reflection = surface(
    new T.PlaneGeometry(10, 10),
    /* glsl */ `
    vec3 local = vec3(position.x, .026, position.y);
    vec3 view = -(modelViewMatrix[3].xyz*mat3(modelViewMatrix))-instanceMatrix[3].xyz;
    eye = view;
    if(${!beacon}){
      local.xz = (instanceMatrix * vec4(local*.36,0.)).xz;
      if(instanceMatrix[3].y<-.12)local.y=-1.;
    }
    local.xz += instanceMatrix[3].xz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(local,1.);
  `,
    /* glsl */ `
    vec2 p = (st-.5)*10.;
    vec2 n = texture2D(grain,(p*5.+time*vec2(.5,.4))/512.).rg;
    float grainy = texture2D(grain,(p*16.+n*1.6)/512.).b;
    float d = length(p)+.23*(n.g-.5)+.11*(grainy-.5);
    float shade = 1.-smoothstep(.88,1.55,d);
    float wave = 1.-smoothstep(.0,.11,abs(fract(.94*d-.3*time+.25*n.r)-.5));
    float fringe = wave*(1.-smoothstep(1.,4.7,d))*(.2+.63*n.g+.25*grainy);
    float gold = 0.;
    if(${beacon}){
      vec2 reflected=p+2.*(p-eye.xz)/max(.4,eye.y);
      gold = (1.-day)*n.r*grainy*(exp(-.67*d)+1.-smoothstep(.17,1.05,length(reflected)));
      gold*=1.-smoothstep(3.1,4.9,d);
    }
    vec3 rgb = mix(vec3(.002,.011,.018), vec3(.33,.56,.64)*diffuse, fringe*.72);
    gl_FragColor=vec4(rgb+vec3(2.,1.,.18)*gold,.74*shade+.38*fringe+gold);
  `,
    true,
  )
  if (!beacon) return [reflection]
  const flag = surface(
    new T.PlaneGeometry(1, 1, 16, 2),
    /* glsl */ `
    float wave = 7.*uv.x-4.8*time+float(gl_InstanceID);
    vec3 local = vec3(.034+uv.x*1.83, 3.05+position.y*(1.-uv.x*.76), 0.);
    local.y += (.084*sin(wave)-.35)*uv.x;
    local.z += (.22*sin(wave)+.08*cos(1.74*wave))*uv.x;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(local,1.);
  `,
    /* glsl */ `
    float crossMark = min(.67-st.x,abs(st.y-.5)+abs(st.x-.29)*1.8-.29);
    float feather=max(.004,.6*fwidth(crossMark));
    float red = smoothstep(-feather,feather,crossMark);
    vec3 cloth = mix(vec3(.99,.88,.62),vec3(.91,.065,.004),red);
    float weave = texture2D(grain,st*vec2(.47,.22)).r;
    float shadow = .75+.22*sin(7.*st.x-4.8*time)+.14*(weave-.5);
    gl_FragColor=vec4(cloth*(.055+.06*lunar+diffuse*shadow),1.);
  `,
  )
  const flare = surface(
    new T.PlaneGeometry(),
    /* glsl */ `
    vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,1.97,0.,1.);
    eye.z = -p.z;
    p.xy += position.xy*(3.25+.016*max(.0,-p.z));
    p.z += .23;
    gl_Position=projectionMatrix*p;
  `,
    /* glsl */ `
    float d = length(st-.5)*2.;
    // Keep a hot point at the centre once the Fresnel lens is subpixel.
    float reach = smoothstep(190.,610.,eye.z);
    float glow = (exp(-5.*d)+(.84+reach)*exp(-190.*d))*(1.-(.84-.41*reach)*day);
    glow *= 1.-smoothstep(3250.,4700.,eye.z);
    gl_FragColor=vec4(1.,.59,.18,clamp(glow,0.,1.));
  `,
    true,
  )
  return [flag, flare, reflection]
}

function markers(group, uniforms, beacon) {
  const n = beacon ? 8 : 72
  const parts = beacon ? lantern() : cork()
  parts.add(...markerEffects(uniforms, beacon))
  let instances
  const bounds = new T.Sphere()
  for (const part of parts.children) {
    const { geometry, material } = part
    const mesh = new T.InstancedMesh(geometry, material, n)
    mesh.name = parts.name
    mesh.boundingSphere = bounds
    if (!instances) instances = mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    else mesh.instanceMatrix = instances
    group.add(mesh)
  }
  const node = new T.Object3D()
  return (site, run, splash, age) => {
    const radius = site.radius
    const time = run.realSeconds
    const wind = beacon && run.windAt(site)
    const yaw = beacon ? Math.atan2(wind.t, -wind.s) : 0
    bounds.radius = radius + 16
    for (let i = 0; i < n; i++) {
      const centre = i >= 64
      const angle = (tau * (i + 0.5)) / (beacon || centre ? 8 : 64)
      const r = beacon ? radius + 8 : centre ? 8.5 : radius
      const x = r * Math.cos(angle),
        z = r * Math.sin(angle)
      const bob = 1.45 * time + 2.1 * i
      let y = 0.052 * Math.sin(bob)
      if (!beacon && splash) {
        const d = Math.hypot(splash.x - x, splash.z - z)
        y -= (1 - ramp(3.55, 4.35, d)) * ramp(-0.06, 0.12, age) * 0.63
        const lag = age - Math.max(0, d - 1.6) / 3.2
        if (lag > 0) y += Math.sin(lag * 6.2) * Math.exp(-lag - d * 0.13) * 0.24
      }
      node.position.set(x, y, z)
      node.rotation.set(
        0.04 * Math.sin(bob * 1.7),
        beacon ? yaw : Math.PI / 2 - angle,
        0.05 * Math.cos(bob),
      )
      if (!beacon) node.scale.set(centre ? 1 : 1.85, 1, 1)
      node.updateMatrix()
      node.matrix.toArray(instances.array, i * 16)
    }
    instances.needsUpdate = true
  }
}

// This group lives in the same chart frame as the lake, including in the
// downward sight. The splash remains at the measured impact as the ship drifts.
export function surveyWater(station, uniforms, prepare) {
  let group, beacons, floats, entry
  return (here, run, contact = null, age = -1) => {
    const site = run.job?.site
    if (!Number.isFinite(site?.water)) {
      if (group) group.visible = false
      return
    }
    if (!group) {
      group = new T.Group()
      group.name = 'Lake survey'
      station.add(group)
      beacons = markers(group, uniforms, true)
      floats = markers(group, uniforms, false)
      entry = waterEntry(group, uniforms)
      group.traverse((o) => o.layers.set(countrysideLayer))
      // Link the splash shaders upon accepting the first survey, while
      // still at the mast, rather than at the instant of water contact.
      prepare?.(group)
    }
    group.visible = Math.hypot(here.s - site.s, here.t - site.t) < 4900
    if (!group.visible) return
    group.position.set(here.s - site.s, site.water - here.altitude, here.t - site.t)
    const origin = entry(site, contact, age)
    beacons(site, run)
    floats(site, run, origin, age)
  }
}
