import * as T from 'three'
import { mapDisplay } from '../exposure.js'
import { grid, railway, towpath } from './relief.js'
import { outposts } from './drop/outposts.js'
import { ports } from './route.js'
import { crossings } from './wayside.js'

const fields = Object.values(outposts).map((job) => job.site)
const centres = Object.values(ports)
const stride = 32,
  block = 8,
  half = 48,
  reach = (half - block) * stride
const capacity = (half * 2 + 1) ** 2

// A small common kit, rooted below the nearby 12 m terrain triangles.
// Thin gold seed heads, low willow scrub and flat, broken glacial erratics.
function thicket() {
  const pos = [],
    colour = [],
    print = []
  const point = (x, y, z, tint, u = -1, v = 0) => {
    pos.push(x, y, z)
    colour.push(...tint)
    print.push(u, v)
  }
  const dark = [0.111, 0.124, 0.068]
  for (let i = 0; i < 100; i++) {
    const a = 2.4 * i,
      x = 0.65 * Math.sin(a),
      z = 0.53 * Math.cos(4 * a)
    const h = 0.216 + 0.491 * (0.5 + 0.5 * Math.sin(i * 0.873))
    const dx = Math.cos(a),
      dz = Math.sin(a)
    const base = (i % 4) - 1.6 + x
    const tip = i % 5 ? [0.436, 0.49, 0.108] : [0.784, 0.677, 0.299]
    const lean = h * ((i % 3) - 0.72) * 0.51
    point(base + 0.024 * dz, -0.22, z - 0.024 * dx, dark)
    point(base - 0.024 * dz, -0.22, z + 0.024 * dx, dark)
    point(base + lean * dx, h, z + lean * dz, tip)
    if (i % 6 === 0) {
      const u = base + lean * dx,
        v = z + lean * dz
      point(u - 0.019, h - 0.019, v, dark)
      point(u + 0.019, h - 0.019, v, tip)
      point(u + 0.075 * dx, h + 0.136, v + 0.075 * dz, [0.81, 0.72, 0.44])
    }
  }
  for (let i = 0; i < 3; i++) {
    const x = Math.sin(6.7 * i) * 1.62,
      z = Math.cos(5.1 * i) * 0.79
    const r = 0.289 + 0.071 * i
    const h = r * (0.73 + 0.38 * Math.cos(4 * i))
    // Thin broken plates with a pale, chipped top edge.
    const tip = [0.47, 0.461, 0.355],
      shoulder = [0.311, 0.312, 0.27]
    const p = (j, top = false) => {
      const a = i + (j * 2 * Math.PI) / 6
      const w = r * (top ? 0.66 + 0.12 * Math.sin(a * 2.7) : 1)
      point(
        x + w * Math.sin(a),
        top ? h * (0.76 + 0.18 * Math.sin(a)) : -0.23,
        z + w * 0.77 * Math.cos(a),
        top ? shoulder : dark,
        -2,
        0,
      )
    }
    for (let j = 0; j < 6; j++) {
      p(j)
      p(j + 1)
      p(j, true)
      p(j + 1)
      p(j + 1, true)
      p(j, true)
      p(j, true)
      p(j + 1, true)
      point(x + 0.22 * r, h, z, tip, -2, 0)
    }
  }
  // The lower half of a willow disappears into the cutting. Reuse
  // the orchard spray as three sprays and one sloping cap per plant.
  for (let i = 0; i < 4; i++) {
    const x = Math.sin(2.83 * i) * 1.94,
      z = Math.cos(2.64 * i) * 0.82
    const r = 0.53 + 0.19 * Math.sin(i * 15)
    const h = 0.92 * (r + 0.18 * Math.sin(5.1 * i)) + 0.38
    const stalk = [0.153, 0.219, 0.087]
    const lit = i % 2 ? [0.349, 0.449, 0.163] : [0.292, 0.394, 0.154]
    for (let j = 0; j < 3; j++) {
      const a = (j * Math.PI) / 3 + i
      const p = (u, v) => {
        const w = r * (2 * u - 1)
        point(x + w * Math.cos(a), v ? h : -h * 0.46, z + w * Math.sin(a), v ? lit : dark, u, v)
      }
      p(0, 0)
      p(1, 0)
      p(1, 1)
      p(0, 0)
      p(1, 1)
      p(0, 1)
    }
    const rim = (j) => {
      const a = ((j + 0.5) * Math.PI) / 2,
        u = Math.cos(a),
        v = Math.sin(a)
      point(x + u * r, h * 0.35, z + v * r, stalk, 0.5 + u * 0.706, 2.5 + v * 0.706)
    }
    for (let j = 0; j < 4; j++) {
      rim(j)
      rim(j + 1)
      point(x, h * 0.465, z, stalk, 0.5, 2.5)
    }
  }
  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('spray', new T.Float32BufferAttribute(print, 2))
  geo.setAttribute('albedo', new T.Float32BufferAttribute(colour, 3))
  geo.setAttribute(
    'patchSite',
    new T.InstancedBufferAttribute(new Float32Array(4 * capacity), 4).setUsage(T.DynamicDrawUsage),
  )
  return geo
}

function keepClear(s, t) {
  for (const port of centres)
    if (Math.abs(s - port.s) < 730 && Math.abs(t - port.t) < 780) return false
  for (const site of fields)
    if ((s - site.s) ** 2 + (t - site.t) ** 2 < (site.radius + 17) ** 2) return false
  for (const [x, z, k, , left, right] of crossings) {
    const v = t - z
    if (v > left - 35 && v < right + 35 && Math.abs(s - x - k * v) < 48) return false
  }
  return true
}

// Test the whole cluster footprint. Bilinear extrema are at the corners
// of each patch, including any survey rows or columns inside the square.
function clearBank(relief, s, t) {
  const x = s - 5.5,
    y = t - 5.5
  const u = grid.s + Math.ceil((x - grid.s) / grid.step) * grid.step
  const v = grid.t + Math.ceil((y - grid.t) / grid.step) * grid.step
  const clear = (a, b) => {
    const d = relief.waterline(a, b)
    return d > 0 && Math.abs(railway - d) > 6 && Math.abs(towpath - d) > 15
  }
  const row = (b) => clear(x, b) && clear(x + 11, b) && (u >= x + 11 || clear(u, b))
  return row(y) && row(y + 11) && (v >= y + 11 || row(v))
}

// Index the same 32 m cells on every visit. The extra four cells on either
// side are a guard band. Nothing at the refresh boundary has a visible size.
export function bankSites(relief, centreS, centreT, point) {
  for (let i = centreS - half; i <= centreS + half; i++) {
    for (let j = centreT - half; j <= centreT + half; j++) {
      let k = Math.imul(i, 0x431d67cb) ^ Math.imul(j, 0x2ad918ad)
      k = Math.imul(k ^ (k >>> 13), 0x6e624eb7)
      const s = (i + ((k & 1023) / 1024 - 0.5) * 0.81) * stride
      const t = (j + (((k >>> 10) & 1023) / 1024 - 0.5) * 0.81) * stride
      const d = relief.waterline(s, t)
      const hedge = d > railway + 12 && d < towpath - 30
      const beach = d > 9 && d < 31 && ((k >>> 17) & 3) !== 0
      if ((!hedge && !beach) || !keepClear(s, t) || !clearBank(relief, s, t)) continue
      const level = relief.elevation(s, t)
      if (Math.abs(level - relief.elevation(s + 6, t - 5)) > 0.52) continue
      point(s, level, t, (k >>> 20) / 4096)
    }
  }
}

const placement = /* glsl */ `
        float phase=patchSite.w*40.;
        float c=cos(phase), s=sin(phase);
        vec3 local=(patchSite.xyz-here)*vec3(-1.,1.,-1.);
        float grow=1.-smoothstep(382.,${reach}.,length(local));
        vec3 offset=position;
        offset.xz=mat2(c,s,-s,c)*position.xz;
        offset.xz*=.86+1.16*fract(phase*.1);
        offset.y*=.67+1.29*fract(phase*.3);
`

// The same instance buffer drives a wide, soft contact on the relief.
// Sample the corners at their actual elevation. The player can look down
// onto this ground through the hatches and side windows at high power.
function contact(parent, uniforms, sites) {
  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute('patchSite', sites)
  geo.setAttribute(
    'position',
    new T.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3),
  )
  geo.setIndex([0, 2, 1, 0, 3, 2])
  const mat = new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    vertexShader: /* glsl */ `
      attribute vec4 patchSite;
      uniform sampler2D relief;
      uniform vec4 atlas;
      uniform vec3 here;
      varying vec2 uv0;
      void main(){
        ${placement}
        vec2 st=patchSite.xz-grow*offset.xz*vec2(2.73);
        float h=texture2D(relief,(st-atlas.xy)*atlas.zw).r;
        vec3 p=(vec3(st.x,h+.024,st.y)-here)*vec3(-1.,1.,-1.);
        uv0=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float solar;
      varying vec2 uv0;
      void main(){
        float shade = 1.-smoothstep(.06,.97,dot(uv0,uv0*vec2(1.,2.8)));
        gl_FragColor=vec4(.051,.076,.048,shade*(.31+.264*solar));
      }
    `,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.frustumCulled = false
  mesh.name = 'Field margin shade'
  parent.add(mesh)
  return mesh
}

export function margins(parent, uniforms, relief) {
  const geo = thicket()
  const shadow = contact(parent, uniforms, geo.attributes.patchSite)
  const mat = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader: /* glsl */ `
      uniform vec3 here;
      uniform float diffuse, solar, sunset, lunar;
      attribute vec2 spray;
      attribute vec4 patchSite;
      attribute vec3 albedo;
      varying vec3 vPaint;
      varying vec2 uv0;
      void main(){
        uv0=spray;
        ${placement}
        float b=.81+.35*fract(phase*.71);
        vPaint=albedo*vec3(b,1.,b)*(.087+.28*lunar+.44*solar+.65*diffuse+.11*sunset);
        if(spray.x< -1.5)uv0=vec2(-2.-position.x*.06,position.z*.11);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(local+grow*offset,1.);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vPaint;
      varying vec2 uv0;
      uniform sampler2D groves;
      uniform sampler2D grain;
      void main(){
        vec3 paint = vPaint;
        if(uv0.x>-.5){
          float h = uv0.y>1.5 ? (uv0.y-2.)/3.: (1.+uv0.y*2.)/3.;
          vec4 leaf = texture2D(groves,vec2(.75+.25*uv0.x,h));
          if(leaf.a<.45) discard;
          paint *= (.385+1.195*leaf.r)*(.84+.23*leaf.b);
        }
        if(uv0.x< -1.5)paint*=.64+.657*texture2D(grain,uv0).r;
        gl_FragColor=sRGBTransferEOTF(vec4(paint,1.));
        ${mapDisplay}
        #include <colorspace_fragment>
      }
    `,
  })
  const batch = new T.Mesh(geo, mat)
  batch.name = 'Field margins'
  batch.frustumCulled = false
  parent.add(batch)
  let x,
    z,
    low = Infinity,
    high = -Infinity
  return ({ s, t, altitude }) => {
    const a = Math.round(s / (stride * block)) * block,
      b = Math.round(t / (stride * block)) * block
    if (a !== x || b !== z) {
      x = a
      z = b
      low = Infinity
      high = -Infinity
      const sites = geo.attributes.patchSite
      let count = 0
      bankSites(relief, a, b, (u, h, v, seed) => {
        low = Math.min(low, h)
        high = Math.max(high, h)
        sites.setXYZW(count++, u, h, v, seed)
      })
      shadow.geometry.instanceCount = geo.instanceCount = count
      sites.clearUpdateRanges()
      if (count) {
        sites.addUpdateRange(0, count * 4)
        sites.needsUpdate = true
      }
    }
    shadow.visible = batch.visible = altitude > low - reach && altitude < high + reach
  }
}
