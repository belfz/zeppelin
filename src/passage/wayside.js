import * as T from 'three'
import { yardKit } from './port-art.js'
import { crossingDeck, stoneAndIron } from './bridge.js'
import { ramp } from './route.js'
import { paddleAngle } from './running-gear.js'

// Coordinates and deck elevations are tied to the baked relief. Each
// track runs across the valley, entering the hills at either end.
export const crossings = [
  // chainage, cross track, ds/dt, deck, tunnel mouths in cross-track metres
  [36900, 1900, 0.8, 550, -500, 740],
  [105400, 1100, -0.8, 1182, -460, 700],
  [183900, 100, 0.8, 1246, -620, 580],
  [251700, -300, -0.8, 1310, -660, 480],
]
export const sailings = [
  // Each circuit lies inside a shelf of constant water height.
  [3500, 5620, 7900, 2410, 392],
  [221450, 1490, 2980, 1450, 1088],
  [302000, -6000, 4090, 1340, 800],
  [106000, 49000, 8610, 2330, 744],
  [167000, -93500, 8400, 2400, 1088],
]
// Metres, measured from the steamer pivot. The survey checks the whole
// wake, including its extreme corners, on every sailing. The bow is at +42 m.
export const wakePlan = { length: 258, width: 118, astern: 87 }

// Preserve the full original sightline. Start fading only beyond it,
// where an abrupt cut is easiest to see through the 7× binoculars.
function distant(ship, s, t, along, across) {
  const edge = Math.max(Math.abs(ship.s - s) - along, Math.abs(ship.t - t) - across)
  return 1 - ramp(0, 3200, edge)
}

// Camera-facing soft puffs in a single submission. The source and trail
// stay in the moving vehicle's frame, including on pause and reload.
function plume(uniforms, height, speed, origin, portals = { value: new T.Vector2(-1e6, 1e6) }) {
  const N = 32
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      uniforms: {
        ...uniforms,
        ceiling: { value: height },
        travel: { value: speed },
        portals,
        orbit: { value: new T.Vector3() },
      },
      transparent: true,
      depthWrite: false,
      vertexShader: `
      uniform float ceiling,travel,age;
      uniform vec2 portals,landmarks;
      uniform vec3 orbit;
      vec2 direction(float a){return normalize(orbit.xy*vec2(sin(a),-cos(a)));}
      // The older smoke stays over the earlier position of the stack.
      // Account for changes in heading and speed at both ends of a lake.
      vec2 trail(float u) {
        if(travel>0.)return vec2(-u*travel,0.);
        float now=orbit.z, old=now-u*12.*10.4/orbit.x;
        vec2 shift=orbit.xy*(vec2(cos(now),sin(now))-vec2(cos(old),sin(old)));
        vec2 f=direction(now);
        shift-=8.9*(direction(old)-f);
        return vec2(dot(f,shift), dot(vec2(-f.y,f.x),shift));
      }
      varying vec2 uv0;
      varying float u,phase,exposed;
      void main(){
        float i = float(gl_InstanceID);
        phase = i*13.72;
        u = fract(i/32.+age/12.);
        vec2 past=trail(u*smoothstep(.0,.13,u));
        vec3 p = vec3(past.x,u*ceiling+sin(phase)*u*5.,past.y+6.*u*cos(phase));
        vec4 mv = modelViewMatrix * vec4(p,1.);
        // Keep puffs emitted under the mountain inside it. Smoke left
        // over the open bridge dissipates after the chimney disappears.
        float size=mix(4.4,1.71,step(1.,travel))+sqrt(u)*26.;
        float clearance=min(past.x-portals.x,portals.y-past.x);
        exposed=smoothstep(.03,1.+size*.38,clearance)*(travel>0.?landmarks.x:landmarks.y);
        mv.xy += position.xy * size;
        uv0 = position.xy*2.;
        gl_Position = projectionMatrix * mv;
      }
    `,
      fragmentShader: `
      uniform sampler2D grain;
      uniform float diffuse,lunar;
      varying vec2 uv0;
      varying float u,phase,exposed;
      void main(){
        float d = dot(uv0,uv0);
        float cloud = texture2D(grain, (uv0*4.9+phase+u*6.)*.001953125).g;
        float density=(1.-smoothstep(.0,.76,d+(cloud-.5)*.371))*(.32+.51*cloud)*(1.-u)*(1.-u);
        vec3 colour = mix(vec3(.27,.26,.25),vec3(.98,.963,.944),smoothstep(.0,.35,u)+.08*uv0.y);
        gl_FragColor = vec4(colour*(.09+.91*diffuse+.19*lunar),exposed*density);
      }
    `,
    }),
    N,
  )
  mesh.frustumCulled = false
  mesh.position.set(...origin)
  mesh.renderOrder = -3
  return mesh
}

function viaduct(parent, uniforms, site, i, fleet) {
  const [s, t, k, h, left, right] = site
  const root = new T.Group()
  root.name = 'Mountain railway ' + (i + 1)
  root.rotation.y = Math.atan2(1, -k)
  parent.add(root)
  const scale = Math.hypot(k, 1)
  const lo = left * scale - 36,
    hi = right * scale + 36
  const length = hi - lo
  const count = Math.ceil(length / 55),
    span = length / count
  const material = stoneAndIron(uniforms, fleet.rig, lo, span, count, i % 2 === 0)
  const { entrance, exit } = crossingDeck(
    yardKit(root, null, material),
    material,
    lo,
    span,
    count,
    i % 2 === 1,
  )
  const train = new T.Group()
  train.name = 'Mountain express ' + (i + 1)
  root.add(train)
  const coaches = [],
    vans = []
  for (let j = 0; j < 10; j++) {
    const van = j > 7 || (i % 2 === 0 && j === 0)
    const site = [-30.678 - j * 20.168, 0, 0, 0, i % 2 ? 0.09 : 0.96]
    if (van) vans.push(site)
    else coaches.push(site)
  }
  fleet.place(train, 'Locomotive', [[0, 0, 0]])
  fleet.place(train, 'Coach', coaches)
  fleet.place(train, 'Van', vans)
  const speed = 13 + i * 1.52
  const smoke = plume(uniforms, 49, speed * 12, [0, 6.486, 0], fleet.rig.tunnel)
  train.add(smoke)
  const locomotive = { train, s, index: i }
  return (a, seconds) => {
    const strength = distant(a, s, t, 12300, 12800)
    root.visible = strength > 0
    if (!root.visible) return
    uniforms.landmarks.value.x = strength
    root.position.set(a.s - s, h - a.altitude, a.t - t)
    uniforms.bridge.value.set(s, t, k, h)
    uniforms.span.value.set(left, right, lo / scale, ((i % 2 ? 2 : 1) * span) / scale)
    // On the return stroke the entire train is behind the tunnel portal.
    const advance = (seconds * speed + 137 * i) % (length + 410)
    train.position.x = lo + advance - 45
    fleet.rig.advance.value = advance
    fleet.rig.tunnel.value.set(entrance - train.position.x, exit - train.position.x)
    if (advance > 120 && advance < length - 55) return locomotive
  }
}

function steamer(parent, uniforms, circuit, i, fleet) {
  const [s, t, x, z, h] = circuit
  const boat = new T.Group()
  boat.name = 'Lake packet ' + (i + 1)
  parent.add(boat)
  fleet.place(boat, 'Packet', [[0, 0, 0]])
  const angle = paddleAngle(x, z)
  const smoke = plume(uniforms, 42, 0, [-8.9, 22.4, 0])
  boat.add(smoke)
  return (a, seconds) => {
    const strength = distant(a, s, t, 13500 + x, 13000 + z)
    boat.visible = strength > 0
    if (!boat.visible) return
    uniforms.landmarks.value.y = strength
    const theta = (seconds * 10.4) / x + 1.79 + i * 1.6
    // The tight end of a circuit has slower water passing the paddles.
    // The wake trails along the local arc and weakens at the same time.
    const ds = x * Math.sin(theta)
    const dt = z * Math.cos(theta)
    const metresPerRadian = Math.hypot(ds, dt)
    uniforms.keelTurn.value.set((x * z) / metresPerRadian ** 3, metresPerRadian / x)
    fleet.rig.paddle.value = angle(theta)
    smoke.material.uniforms.orbit.value.set(x, z, theta % (Math.PI * 2))
    boat.position.set(a.s - s - x * Math.cos(theta), h - a.altitude, a.t - t - z * Math.sin(theta))
    boat.rotation.y = Math.atan2(dt, ds)
    uniforms.packet.value.set(
      a.s - boat.position.x,
      a.t - boat.position.z,
      -Math.cos(boat.rotation.y),
      Math.sin(boat.rotation.y),
    )
  }
}

export function wayside(parent, common, fleet) {
  const uniforms = { ...common, age: { value: 0 } }
  const actors = [
    ...crossings.map((site, i) => viaduct(parent, uniforms, site, i, fleet)),
    ...sailings.map((site, i) => steamer(parent, uniforms, site, i, fleet)),
  ]
  return (ship, voyage) => {
    uniforms.age.value = voyage % 12
    uniforms.landmarks.value.set(1, 1)
    fleet.rig.advance.value = 0
    fleet.rig.tunnel.value.set(-1e6, 1e6)
    uniforms.bridge.value.x = uniforms.packet.value.x = -1000000
    let visible
    for (const update of actors) visible = update(ship, voyage) || visible
    return visible
  }
}
