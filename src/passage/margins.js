import * as T from 'three'
import { mapDisplay } from '../exposure.js'
import { groundStep, railway, towpath } from './relief.js'
import { clearMargin, fieldEdge } from './field-edges.js'
import { undergrowth } from './undergrowth.js'

const stride = 32,
  block = 8,
  half = 48,
  reach = (half - block) * stride
const capacity = (half * 2 + 1) ** 2
const shadeRadius = 2.73

// A small common kit, rooted below the nearby riverside terrain triangles.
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
  // the orchard spray in a flared whorl around a sloping cap.
  for (let i = 0; i < 4; i++) {
    const x = Math.sin(2.83 * i) * 1.94,
      z = Math.cos(2.64 * i) * 0.82
    const r = 0.53 + 0.19 * Math.sin(i * 15)
    const h = 0.92 * (r + 0.18 * Math.sin(5.1 * i)) + 0.38
    const stalk = [0.153, 0.219, 0.087]
    const lit = i % 2 ? [0.349, 0.449, 0.163] : [0.292, 0.394, 0.154]
    for (let j = 0; j < 5; j++) {
      const a = (j * Math.PI * 2) / 5 + i
      const c = Math.cos(a),
        s = Math.sin(a)
      const p = (u, v) => {
        const w = r * (2 * u - 1) * 0.66
        const reach = r * (v ? 0.55 : 0.13)
        point(x + w * c - reach * s, v ? h : -h * 0.46, z + w * s + reach * c, v ? lit : dark, u, v)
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
      point(x + u * r, h * 0.45, z + v * r, stalk, 0.5 + u * 0.706, 2.5 + v * 0.706)
    }
    for (let j = 0; j < 4; j++) {
      rim(j)
      rim(j + 1)
      point(x, h * 0.605, z, stalk, 0.5, 2.5)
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
  geo.setAttribute(
    'grade',
    new T.InstancedBufferAttribute(new Float32Array(3 * capacity), 3).setUsage(T.DynamicDrawUsage),
  )
  return geo
}

// A dry ledge can fold inside the four-corner fit. Bound the largest
// gap on every terrain triangle under the patch, including the shadow.
// Both surfaces are planar on a triangle, so its posts bound the gap.
function supported(relief, s, t, level, ds, dt, seed) {
  const radius = shadeRadius * (0.86 + 1.16 * ((seed * 4) % 1))
  const left = Math.floor((s - radius) / groundStep) * groundStep
  const top = Math.floor((t - radius) / groundStep) * groundStep
  // The shallowest root is buried by .22 × .67 m.
  for (let x = left; x < s + radius + groundStep; x += groundStep)
    for (let z = top; z < t + radius + groundStep; z += groundStep)
      if (level + ds * (x - s) + dt * (z - t) - relief.elevation(x, z) > 0.14) return false
  return true
}

// Index the same 32 m cells on every visit. The extra eight cells on either
// side are a guard band. Nothing at the refresh boundary has a visible size.
export function bankSites(relief, centreS, centreT, point, sites, bytes) {
  for (let i = centreS - half; i <= centreS + half; i++) {
    for (let j = centreT - half; j <= centreT + half; j++) {
      let k = Math.imul(i, 0x431d67cb) ^ Math.imul(j, 0x2ad918ad)
      k = Math.imul(k ^ (k >>> 13), 0x6e624eb7)
      const s = (i + ((k & 1023) / 1024 - 0.5) * 0.81) * stride
      const t = (j + (((k >>> 10) & 1023) / 1024 - 0.5) * 0.81) * stride
      const d = relief.waterline(s, t)
      const hedge = d > railway + 12 && d < towpath - 30
      const beach = d > 9 && d < 40 && ((k >>> 17) & 3) !== 0
      if ((!hedge && !beach) || !clearMargin(relief, s, t)) continue
      if (sites && !sites.clear(s, t, 6)) continue
      if (bytes && fieldEdge(bytes, s, t, 6) < 0) continue
      const level = relief.elevation(s, t)
      // Fit the patch to its true slope. Skip creases too sharp to
      // support the whole willow clump on a single tangent plane.
      const nw = relief.elevation(s - 6, t - 6),
        ne = relief.elevation(s + 6, t - 6)
      const sw = relief.elevation(s - 6, t + 6),
        se = relief.elevation(s + 6, t + 6)
      const ds = (ne + se - nw - sw) / 24,
        dt = (sw + se - nw - ne) / 24
      const bend =
        Math.abs((nw + ne + sw + se) * 0.25 - level) + Math.abs((nw - ne + se - sw) * 0.25)
      if (bend > 0.055 || ds * ds + dt * dt > 0.14 ** 2) continue
      const seed = (k >>> 20) / 4096
      if (beach && !supported(relief, Math.fround(s), Math.fround(t), level, ds, dt, seed)) continue
      point(s, level, t, seed, ds, dt, beach)
    }
  }
}

const placement = /* glsl */ `
        float phase=patchSite.w*40.;
        float c=cos(phase), s=sin(phase);
        vec3 local=(patchSite.xyz-here)*vec3(-1.,1.,-1.);
        // Beach clumps retire while the whole root disc still sits
        // on the unmorphed 3 m shelf. Inland hedges reach farther.
        float grow=grade.z>.5 ? 1.-smoothstep(92.,133.,length(local)) : 1.-smoothstep(382.,${reach}.,length(local));
        vec3 offset=position;
        offset.xz=mat2(c,s,-s,c)*position.xz;
        offset.xz*=grow*(.86+1.16*fract(phase*.1));
        // Shrink the outline without lifting the roots off the ledge.
        float rise=offset.y*(.67+1.29*fract(phase*.3));
        offset.y=(grade.z>.5 && grow>0. && rise<0. ? rise : rise*grow)-dot(grade.xy,offset.xz);
`

// The same instance buffer drives a wide, soft contact on the relief.
// Give the shade the same tilt as the clump. The player can look down
// onto this ground through the hatches and side windows at high power.
function contact(parent, uniforms, geoSites) {
  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute('patchSite', geoSites.patchSite)
  geo.setAttribute('grade', geoSites.grade)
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
      attribute vec3 grade;
      uniform vec3 here;
      varying vec2 uv0;
      void main(){
        ${placement}
        vec3 p=local+offset*${shadeRadius}+vec3(0.,.024,0.);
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

export function margins(parent, uniforms, relief, plots) {
  const close = undergrowth(parent, uniforms, relief, plots)
  const geo = thicket()
  const shadow = contact(parent, uniforms, geo.attributes)
  const mat = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader: /* glsl */ `
      uniform vec3 here;
      uniform float diffuse, solar, sunset, lunar;
      attribute vec2 spray;
      attribute vec4 patchSite;
      attribute vec3 grade;
      attribute vec3 albedo;
      varying vec3 vPaint;
      varying vec2 uv0;
      void main(){
        uv0=spray;
        ${placement}
        float b=.81+.35*fract(phase*.71);
        vPaint=albedo*vec3(b,1.,b)*(.087+.28*lunar+.44*solar+.65*diffuse+.11*sunset);
        if(spray.x< -1.5)uv0=vec2(-2.-position.x*.06,position.z*.11);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(local+offset,1.);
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
          float h = uv0.y>1.5 ? 1.+(uv0.y-2.)*254.: 257.+uv0.y*510.;
          vec4 leaf = texture2D(groves,vec2(769.+254.*uv0.x,h)/1024.);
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
    close(s, t, altitude)
    const a = Math.round(s / (stride * block)) * block,
      b = Math.round(t / (stride * block)) * block
    if (a !== x || b !== z) {
      x = a
      z = b
      low = Infinity
      high = -Infinity
      const { patchSite, grade } = geo.attributes
      let count = 0
      bankSites(
        relief,
        a,
        b,
        (u, h, v, seed, ds, dt, beach) => {
          low = Math.min(low, h)
          high = Math.max(high, h)
          grade.setXYZ(count, ds, dt, Number(beach))
          patchSite.setXYZW(count++, u, h, v, seed)
        },
        plots,
        uniforms.grain.value.image.data,
      )
      shadow.geometry.instanceCount = geo.instanceCount = count
      if (count)
        for (const attribute of [patchSite, grade]) {
          attribute.clearUpdateRanges()
          attribute.addUpdateRange(0, count * attribute.itemSize)
          attribute.needsUpdate = true
        }
    }
    shadow.visible = batch.visible = altitude > low - reach && altitude < high + reach
  }
}
