import * as T from 'three'
import { yardKit } from './port-art.js'
import { ramp } from './route.js'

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
// swept plane, including its transparent corners, on every sailing.
export const wakePlan = { length: 242, width: 118, astern: 95 }
const coal = 0x23292b,
  rail = 0x4c4946,
  ivory = 0xfff0cc,
  red = 0xa53c28

// Camera-facing soft puffs in a single submission. The source and trail
// stay in the moving vehicle's frame, including on pause and reload.
function plume(uniforms, height, speed, origin) {
  const N = 32
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      uniforms: {
        ...uniforms,
        ceiling: { value: height },
        travel: { value: speed },
        power: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      vertexShader: `
      uniform float ceiling,travel,age;
      varying vec2 uv0;
      varying float u,phase;
      void main(){
        float i = float(gl_InstanceID);
        phase = i*13.72;
        u = fract((i+age)/32.);
        vec3 p = vec3(-u*travel,u*ceiling + sin(phase)*u*6.,8.*u*cos(phase));
        vec4 mv = modelViewMatrix * vec4(p,1.);
        mv.xy += position.xy * (5. + sqrt(u)*37.);
        uv0 = position.xy*2.;
        gl_Position = projectionMatrix * mv;
      }
    `,
      fragmentShader: `
      uniform sampler2D grain;
      uniform float diffuse,lunar,power;
      varying vec2 uv0;
      varying float u,phase;
      void main(){
        float d = dot(uv0,uv0);
        float cloud = texture2D(grain, (uv0*2.7+phase)*.001953125).g;
        float density = (1.-smoothstep(.15,.98,d))*(.2+.65*cloud)*(1.-u);
        vec3 colour = mix(vec3(.27,.26,.25),vec3(.98,.963,.944),smoothstep(.0,.35,u)+.08*uv0.y);
        gl_FragColor = vec4(colour*(.09+.91*diffuse+.19*lunar),power*density);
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

function archways(parent, start, width, count) {
  const stone = new T.MeshStandardMaterial({ color: 0xb39c84, roughness: 1 })
  const r = width * 0.428
  const span = new T.Shape()
  span.moveTo(-width / 2, -86)
  span.lineTo(-r, -86)
  span.absarc(0, -29, r, Math.PI, 0, true)
  span.lineTo(r, -86)
  span.lineTo(width / 2, -86)
  span.lineTo(width / 2, -1)
  span.lineTo(-width / 2, -1)
  span.closePath()
  const geo = new T.ExtrudeGeometry(span, { depth: 8, curveSegments: 9, bevelEnabled: false })
  const arches = new T.InstancedMesh(geo, stone, count)
  for (let i = 0; i < count; i++)
    arches.setMatrixAt(i, new T.Matrix4().makeTranslation(start + width * (i + 0.5), 0, -4))
  parent.add(arches)
}

function viaduct(parent, uniforms, site, i) {
  const [s, t, k, h, left, right] = site
  const root = new T.Group()
  root.name = 'Mountain railway ' + (i + 1)
  root.rotation.y = Math.atan2(1, -k)
  parent.add(root)
  const scale = Math.hypot(k, 1)
  const lo = left * scale - 36,
    hi = right * scale + 36,
    mid = (lo + hi) / 2
  const length = hi - lo
  const count = Math.ceil(length / 55),
    span = length / count
  const { box, rod, finish } = yardKit(root)
  box(mid, -1.7, 0, length, 3.4, 10, rail)
  for (const z of [-4.6, 4.6]) {
    box(mid, 0.06, z, length, 0.88, 0.86, 0xbfab8f)
    box(mid, 0.1, z * 0.22, length, 0.25, 0.24, coal)
  }
  if (i % 2 === 0) {
    archways(root, lo, span, count)
    for (let n = 0; n < count; n++) {
      const x = lo + n * span
      box(x, -31, 0, 9, 3, 9, 0x897463)
      box(x, -51, 0, 9, 16, 10, 0x806f60)
    }
  } else {
    // Tall tapered piers support two Warren trusses on the southern line.
    for (let n = 0; n < count; n++) {
      const x = lo + n * span
      if (n % 2 === 0) {
        box(x, -52, 0, 9, 81, 12, 0x897762)
        box(x, -12, 0, 12, 3, 14, 0xb59a78)
      }
      for (const z of [-4, 4]) {
        box(x + span / 2, -10, z, span, 1.3, 1.35, red)
        for (let j = 0; j < 4; j++) {
          const a = x + (j * span) / 4
          rod([a, j % 2 ? -10 : -3, z], [a + span / 4, j % 2 ? -3 : -10, z], 0.82, red)
        }
      }
    }
  }
  finish()
  const train = new T.Group()
  root.add(train)
  const kit = yardKit(train)
  kit.box(-6, 1.5, 0, 15, 2, 4.8, coal)
  kit.rod([1, 3, 0], [-10, 3, 0], 2.08, coal)
  kit.rod([0, 3, 0], [0, 6.6, 0], 1.22, rail)
  kit.box(-11, 3.65, 0, 5, 4.5, 4.6, 0x284336)
  kit.box(-11, 6, 0, 5.55, 0.65, 5.4, coal)
  kit.lamp(1.19, 3.9, 0, 0.62, 0xffd186)
  for (let j = 0; j < 10; j++) {
    const x = -25 - j * 21
    kit.box(x, 1, 0, 20, 1.9, 4.1, coal)
    kit.box(x, 3, 0, 19.5, 3.6, 4.35, i % 2 ? 0x204633 : red)
    kit.box(x, 4.8, 0, 20, 0.61, 4.48, ivory)
    for (let w = -8; w < 9; w += 3) kit.box(x + w, 3.45, 0, 2.4, 1.54, 4.4, 0x263134)
  }
  kit.finish()
  const smoke = plume(uniforms, 58, 208, [0, 6, 0])
  train.add(smoke)
  const locomotive = { train, s, index: i }
  return (a, seconds) => {
    root.visible = Math.abs(a.s - s) < 12300 && Math.abs(a.t - t) < 12800
    if (!root.visible) return
    root.position.set(a.s - s, h - a.altitude, a.t - t)
    uniforms.bridge.value.set(s, t, k, h)
    uniforms.span.value.set(left, right)
    // On the return stroke the entire train is behind the tunnel portal.
    const advance = (seconds * (13 + i * 1.52) + 137 * i) % (length + 410)
    train.position.x = lo + advance - 45
    smoke.material.uniforms.power.value =
      ramp(0, 125, advance) * (1 - ramp(length - 120, length + 35, advance))
    if (advance > 120 && advance < length - 55) return locomotive
  }
}

function lakeWake(uniforms) {
  const wake = new T.Mesh(
    new T.PlaneGeometry(wakePlan.length, wakePlan.width),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec2 v;
      void main(){
        v=vec2(1.-uv.x,uv.y-.5);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
      fragmentShader: `
      uniform float diffuse, lunar, age;
      uniform sampler2D grain;
      varying vec2 v;
      void main(){
        vec2 p=vec2(v.x,abs(v.y));
        float n=texture2D(grain,vec2(p.x*39.-age*.23,p.y*24.)/512.).g;
        float d=abs(p.y-p.x*.47-.013*(n-.5));
        float foam=1.-smoothstep(.001,.049,d);
        foam+=.57*(1.-smoothstep(.0,.07+.08*p.x,p.y))*(1.-smoothstep(.23,.94,p.x));
        gl_FragColor=vec4(vec3(.88,.96,1.)*(.06+.94*diffuse+.23*lunar),
            min(1.,foam)*pow(1.-p.x,1.28)*(.36+.58*n));
      }
    `,
    }),
  )
  wake.rotation.x = -Math.PI / 2
  wake.position.set(-wakePlan.astern, 0.48, 0)
  return wake
}

function hull(boat) {
  const plan = new T.Shape()
  plan.moveTo(-26, -6)
  plan.bezierCurveTo(-40, -6, -40, 6, -26, 6)
  plan.lineTo(19, 6)
  plan.quadraticCurveTo(32, 5.5, 41, 0)
  plan.quadraticCurveTo(32, -5.5, 19, -6)
  plan.closePath()
  const shell = new T.ExtrudeGeometry(plan, {
    depth: 4,
    bevelSegments: 2,
    bevelSize: 0.45,
    bevelThickness: 0.44,
    curveSegments: 9,
  })
  const hull = new T.Mesh(shell, new T.MeshStandardMaterial({ color: coal }))
  hull.rotation.x = -Math.PI / 2
  hull.position.y = -1.24
  boat.add(hull)
  const deck = new T.Mesh(new T.ShapeGeometry(plan), new T.MeshStandardMaterial({ color: 0xb27844 }))
  deck.rotation.x = -Math.PI / 2
  deck.position.y = 3.23
  boat.add(deck)
}

function steamer(parent, uniforms, circuit, i) {
  const [s, t, x, z, h] = circuit
  const boat = new T.Group()
  boat.name = 'Lake packet ' + (i + 1)
  parent.add(boat)
  const { box, rod, finish } = yardKit(boat)
  hull(boat)
  box(-2, 4.6, 0, 57, 3.75, 11.9, ivory)
  box(-2, 5.2, 0, 53, 1.45, 12.1, coal)
  box(-2, 6.85, 0, 62, 0.94, 13.2, ivory)
  box(3, 8.4, 0, 36, 3.5, 9.3, ivory)
  box(14, 10.6, 0, 9, 3.65, 9.7, 0x986039)
  box(14, 11.02, 0, 9.12, 1.71, 9.94, 0x213342)
  box(14, 12.5, 0, 10.3, 1, 11, ivory)
  rod([-5, 8, 0], [-8, 19, 0], 1.9, 0xe6a24c)
  rod([-8, 19, 0], [-8.9, 22.4, 0], 2, coal)
  rod([-7.75, 18.1, 0], [-8, 19, 0], 1.96, red)
  for (const dz of [-1, 1]) {
    rod([-4, 3, dz * 5], [-4, 3, dz * 8], 5.4, ivory)
    rod([-4, 3, dz * 8], [-4, 3, dz * 8.15], 4.24, red)
    rod([-4, 3, dz * 8.15], [-4, 3, dz * 8.36], 1.3, coal)
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 6
      rod([-4, 3, 8.2 * dz], [-4 + 4.18 * Math.cos(a), 3 + 4.18 * Math.sin(a), 8.2 * dz], 0.26, ivory)
    }
    for (let j = -28; j <= 24; j += 3.24) box(j, 5.18, 6.1 * dz, 0.81, 2.4, 0.4, ivory)
    rod([-31, 8.36, 6.35 * dz], [28, 8.36, 6.35 * dz], 0.19, coal)
    for (let j = -31; j <= 28; j += 5.85) rod([j, 7.2, 6.3 * dz], [j, 8.36, 6.3 * dz], 0.15, ivory)
    rod([24, 4.8, 5.7 * dz], [39, 4.8, 0.93 * dz], 0.16, ivory)
    for (const a of [-19, 0]) rod([a - 4, 9, dz * 6], [a + 4, 9, dz * 6], 1.4, 0x94512f)
  }
  for (const a of [-26, 23]) {
    rod([a, 5, 0], [a, 23, 0], 0.46, rail)
    rod([a, 21, 0], [a * 0.33, 8, 0], 0.19, rail)
    rod([a, 18, -3.6], [a, 18, 3.6], 0.3, rail)
  }
  finish()
  boat.add(lakeWake(uniforms), plume(uniforms, 45, 113, [-8.9, 22.4, 0]))
  return (a, seconds) => {
    boat.visible = Math.abs(a.s - s) < 13500 + x && Math.abs(a.t - t) < 13000 + z
    if (!boat.visible) return
    const theta = (seconds * 10.4) / x + 1.79 + i * 1.6
    boat.position.set(a.s - s - x * Math.cos(theta), h - a.altitude, a.t - t - z * Math.sin(theta))
    boat.rotation.y = Math.atan2(z * Math.cos(theta), x * Math.sin(theta))
    uniforms.packet.value.set(
      a.s - boat.position.x,
      a.t - boat.position.z,
      -Math.cos(boat.rotation.y),
      Math.sin(boat.rotation.y),
    )
  }
}

export function wayside(parent, common) {
  const uniforms = { ...common, age: { value: 0 } }
  const actors = [
    ...crossings.map((site, i) => viaduct(parent, uniforms, site, i)),
    ...sailings.map((site, i) => steamer(parent, uniforms, site, i)),
  ]
  return (ship, voyage) => {
    uniforms.age.value = voyage % 65536
    uniforms.bridge.value.x = uniforms.packet.value.x = -1000000
    let visible
    for (const update of actors) visible = update(ship, voyage) || visible
    return visible
  }
}
