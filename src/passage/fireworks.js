import * as T from 'three'
import { localGround } from './local-window.js'
import { maxDisplacement } from './local-relief.js'
import { sample } from '../seed.js'
import { dayMs } from '../voyage-clock.js'
import { ramp } from './route.js'
import { railway, towpath } from './relief.js'

// Use the accepted instance positions, including adjoining sectors. A planned
// village can end up underwater, on a cliff or with only two houses left.
export function launchSites(relief, squares, roofs) {
  const sites = []
  function skyline(s, t) {
    const bank = relief.waterline(s, t)
    if (bank < 34 || Math.abs(bank - railway) < 10 || Math.abs(bank - towpath) < 12) return false
    let nearby = 0,
      highest = -Infinity
    for (const { origin, data } of roofs) {
      if (Math.abs(origin - s) > 7200) continue
      for (let i = 0; i < data.length; i += 16) {
        const ds = origin - data[i + 12] - s
        const dt = data[i + 14] + t
        const d2 = ds * ds + dt * dt
        // Even a long willow reaches at most 141 m (spread, drift
        // and cant). Include the entire eaves of a house on that rim.
        if (d2 > 166 ** 2) continue
        highest = Math.max(highest, data[i + 13] + 1.12 * data[i + 5])
        if (d2 <= 130 ** 2) nearby++
        if (d2 > 40 ** 2) continue
        // Eaves extend to 0.56 of each horizontal scale. Leave a few
        // metres more for the slight cant of the rising shell.
        const diagonal = Math.hypot(data[i], data[i + 2], data[i + 8], data[i + 10])
        if (d2 < (0.56 * diagonal + 5) ** 2) return false
      }
    }
    return nearby >= 5 ? highest : false
  }
  for (const square of squares) {
    const { city, big } = square
    const spacing = city ? 840 : 370
    if (sites.some((p) => Math.hypot(p.s - square.s, p.t - square.t) < spacing)) continue
    // Try the square, then the lanes around the church or city block.
    for (let i = 0; i < (square.green ? 10 : 9); i++) {
      const radius = i ? (city ? 28 : 23) : 0
      const s = i === 9 ? square.green[0] : square.s + Math.cos((i * Math.PI) / 4) * radius
      const t = i === 9 ? square.green[1] : square.t + Math.sin((i * Math.PI) / 4) * radius
      const top = skyline(s, t)
      if (top === false) continue
      const ground = relief.elevation(s, t)
      if (ground > 1930) continue
      const seed = Math.imul(Math.round(s), 257) ^ Math.round(t)
      const period = (city ? 16 : big ? 9 : 18) + sample(seed, 0, 0) * 4
      // Allow for both local relief and the lift of roofs on coarser
      // triangles at the far end of the display's 6.5 km range.
      const roofline = Math.max(0, top - ground) + 14
      sites.push({ s, t, ground, seed, period, large: !!(city || big), roofline })
      break
    }
  }
  return sites
}

const duration = 600
const range = 6500
const capacity = 12

// The calendar selects the first ten minutes of January. As with the aurora,
// saved simulation ticks drive the motion. Even at 20× there's a thirty-second
// window and the shells still take real seconds to rise, burst and fall.
export function newYear(root, relief, squares, roofs, terrain) {
  let day, year, display
  return (observer, run) => {
    const utc = run.clock.utcMs
    const today = Math.floor(utc / dayMs)
    if (today !== day) {
      day = today
      const date = new Date(utc)
      year = date.getUTCMonth() === 0 && date.getUTCDate() === 1 ? date.getUTCFullYear() : null
    }
    const since = (utc - day * dayMs) / 1000
    if (year === null || since >= duration) {
      if (display?.visible) {
        display.visible = false
        display.geometry.instanceCount = 0
      }
      return
    }
    if (!display) {
      display = show(launchSites(relief, squares, roofs), terrain)
      display.layers.mask = root.layers.mask
      root.add(display)
    }
    display.visible = true
    display.update(observer, year, since, run.realSeconds, run.clock.midnightAt)
  }
}

function show(sites, terrain) {
  const origins = Array.from({ length: capacity }, () => new T.Vector4())
  const shells = Array.from({ length: capacity }, () => new T.Vector4())
  const roofs = new Float32Array(capacity)
  const paint = new T.ShaderMaterial({
    uniforms: {
      ...terrain,
      origins: { value: origins },
      shells: { value: shells },
      roofs: { value: roofs },
      pixels: { value: 1 },
    },
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader,
    fragmentShader,
  })
  const geometry = sparks()
  const lights = new T.Points(geometry, paint)
  lights.name = 'New Year · village fireworks'
  lights.renderOrder = -3 // through valley mist and glass
  lights.frustumCulled = false
  const centre = new T.Vector3()
  const dome = new T.Sphere(new T.Vector3(), 215 + maxDisplacement)
  const clip = new T.Matrix4()
  const frustum = new T.Frustum()
  const viewport = new T.Vector4()
  let year, since, time, windowAge
  lights.update = (eye, calendarYear, age, seconds, midnightAt) => {
    centre.set(eye.s, -eye.altitude, eye.t)
    year = calendarYear
    since = age
    time = seconds
    // Stop a shell from appearing halfway through its flight at 20×.
    // Once the first shells have faded the timestamp can be discarded.
    windowAge = midnightAt == null ? age : seconds - midnightAt
  }
  // The actual camera is settled after the landscape, including on the
  // first frame of an orbit, zoom or Lark sortie. Use its exact frustum.
  lights.onBeforeRender = (renderer, scene, camera) => {
    clip.multiplyMatrices(camera.matrixWorldInverse, lights.matrixWorld)
    frustum.setFromProjectionMatrix(clip.premultiply(camera.projectionMatrix))
    paint.uniforms.pixels.value = renderer.getCurrentViewport(viewport).w / 2
    let used = 0
    for (const { s, t, ground, seed, period, large, roofline } of sites) {
      const x = centre.x - s,
        z = centre.z - t,
        y = centre.y + ground
      const distance2 = x * x + z * z + (y + 150) ** 2
      if (distance2 > range * range) continue
      dome.center.set(x, y + 150, z)
      if (!frustum.intersectsSphere(dome)) continue
      const clock = time + sample(seed, year, 1) * period
      const turn = Math.floor(clock / period)
      const age = clock - turn * period
      if (age > 5.4 || age > windowAge + 0.001) continue
      const draw = sample(seed ^ year, turn, 2)
      const reach = (large ? 184 : 135) + draw * 59
      const power = (1 - ramp(1900, range, Math.sqrt(distance2))) * ramp(0, 25, duration - since)
      roofs[used] = roofline
      origins[used].set(x, y + 2, z, age)
      shells[used].set(reach, sample(seed ^ year, turn, 3), sample(seed ^ year, turn, 4), power)
      if (++used === capacity) break
    }
    geometry.instanceCount = used
  }
  return lights
}

// One shared pattern of stars. Each spoke samples earlier instants along
// its own ballistic arc, so a smoke plume or a history buffer isn't needed.
function sparks() {
  const pattern = [0, 0, 0]
  const times = [0, -2]
  for (let i = 0; i < 74; i++) {
    pattern.push(sample(i, 0, 0) - 0.5, 0, sample(i, 0, 1) - 0.5)
    times.push(i / 74, -1)
  }
  for (let i = 0; i < 62; i++) {
    const y = (2 * i + 1) / 62 - 1
    const radius = Math.sqrt(1 - y * y)
    const angle = 2.39996 * i + sample(i, 1, 0) * 0.32
    for (let j = 0; j < 15; j++) {
      pattern.push(Math.cos(angle) * radius, y, Math.sin(angle) * radius)
      times.push(j / 15, sample(i, 1, 1))
    }
  }
  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pattern, 3))
  geo.setAttribute('fuse', new T.Float32BufferAttribute(times, 2))
  geo.instanceCount = 0
  return geo
}

const vertexShader = /* glsl */ `
  ${localGround}
  uniform vec4 origins[${capacity}], shells[${capacity}];
  uniform float pixels, roofs[${capacity}];
  attribute vec2 fuse;
  varying vec4 glow;
  void main() {
    vec4 post = origins[gl_InstanceID], shell = shells[gl_InstanceID];
    vec3 p = post.xyz;
    float height = shell.x;
    float flight = 1.22 + height * .0035;
    float age = post.w - flight;
    float tail = fuse.x;
    vec3 colour = vec3(1.,.72,.35);
    float intensity = 1.;
    float diameter = 1.;
    float az = shell.y * 6.283;
    vec2 cant = vec2(cos(az),sin(az));
    gl_Position = vec4(3.,3.,3.,1.);
    gl_PointSize = 1.;
    if (fuse.y == -2.) {
      // A soft flash where the shell breaks.
      if (age < 0. || age > .7) return;
      p.y += height;
      p.xz += cant * 15.;
      diameter = 11.+9.*age;
      intensity = .29 * (1.-smoothstep(.0,.7,age));
    } else if (fuse.y < 0.) {
      // The gold streak breaks into shorter, cooler specks as it rises.
      float u = (post.w - .86 * tail) / flight;
      if (u < 0. || u > 1.) return;
      p.y += height * u * (1.69 - .69*u);
      p.xz += cant * (15.*u*u) + position.xz * tail * 4.;
      intensity = tail == 0. ? 1. : .52 * (1.-tail) * (.8+.2*sin(tail*310.));
      colour += vec3(0.,.14,.28)*(1.-tail);
      diameter = tail == 0. ? 3.2 : .8;
    } else {
      // Some willow shells leave longer, drooping trails of amber.
      float willow = step(.69,shell.y);
      float t = age - tail*(.33+.31*willow+.12*fuse.y);
      float life = 1.28 + fuse.y * 1.2 + .12*willow;
      if (t <= 0. || t > life) return;
      // Air resistance rapidly slows the radial expansion. The stars
      // retain a little lift at the break, then droop and drift together.
      vec3 ray = position;
      ray.xz = mat2(cant,vec2(-cant.y,cant.x)) * ray.xz;
      float spread = height * (.26+.21*fuse.y) * (1. - exp(-1.32*t));
      p += ray * spread;
      p.y += height + 10.*t - (6.+5.9*willow)*t*t;
      p.xz += cant*15. + vec2(-4.,2.)*t;
      if (shell.z < .22) colour = vec3(1.,.37,.23);
      else if (shell.z < .42) colour = vec3(.52,.9,.82);
      else if (shell.z < .55) colour = vec3(.88,.9,1.);
      colour = mix(colour,vec3(1.,.56,.18),.53*tail+.28*willow);
      float twinkle = .81 + .19*sin(12.*age+99.*fuse.y);
      intensity = (.63+.28*fuse.y) * twinkle * smoothstep(0.,.14,t)
        * (1.-smoothstep(.32,1.,t/life)) * pow(1.-tail,1.65);
      // Extinguish long descending trails before they reach a roof.
      float roof = roofs[gl_InstanceID];
      intensity *= smoothstep(roof, roof + 10., p.y - post.y);
      diameter = 1.6 - .94*tail;
    }
    // Anchor every spark of this shell to the same village square.
    p.y += groundLift(highFocus.xz - post.xz);
    vec4 view = modelViewMatrix * vec4(p,1.);
    float d = length(view.xyz);
    float apparent = pixels * projectionMatrix[1][1] / max(1.,d);
    gl_PointSize = clamp((2.7+1.8*apparent)*diameter, 2., fuse.y == -2. ? 92. : 22.);
    glow = vec4(colour, intensity*shell.w*smoothstep(35.,160.,d));
    gl_Position = projectionMatrix * view;
  }
`

const fragmentShader = /* glsl */ `
  varying vec4 glow;
  void main() {
    vec2 p = (gl_PointCoord-.5)*2.;
    float r = max(0.,1.-dot(p,p));
    float light = .74*pow(r,7.)+.26*r*r;
    gl_FragColor = vec4(glow.rgb, glow.a*light);
  }
`
