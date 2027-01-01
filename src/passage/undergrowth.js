import * as T from 'three'
import { mapDisplay } from '../exposure.js'
import { clearMargin, fieldEdge } from './field-edges.js'
import { grain } from './hedgerows.js'
import { groundStep } from './relief.js'
import { ramp } from './route.js'
import { groundSurface } from './surface.js'
import { groundKits } from './verge.js'

// One candidate per ground cell. The 24 m refresh step leaves a
// 12 m border beyond the last visible root. The whole plant disappears
// before the first row of 3 m terrain triangles starts to change shape.
const pitch = groundStep
const stride = 8
const half = 32
const capacity = (half * 2) ** 2
const reach = (half - stride / 2) * pitch

function hash(i, j) {
  let k = Math.imul(i, 0x43f38a9d) ^ Math.imul(j, 0x396be2d7)
  k = Math.imul(k ^ (k >>> 15), 0x34ea9d5b)
  return k ^ (k >>> 16)
}

function roots(relief, plots, bytes) {
  const { height } = groundSurface(relief)
  // Reuse the overlap between successive windows. Each slot carries
  // its entire signed geographic address, including empty sites.
  const key = new Float64Array(capacity).fill(NaN)
  const kind = new Uint8Array(capacity)
  const data = new Float32Array(capacity * 8)
  function grow(i, j, at) {
    const k = hash(i, j)
    const density = (k >>> 16) / 65536
    if (density > 0.48) return 0
    // Choose either side of the diagonal. Both centres are at least
    // 0.875 m from all three edges. Even on broken ground the whole
    // root disc lies on the same plane, including its soft contact.
    const inset = (groundStep * 7) / 24
    const corner = k & 1 ? inset : groundStep - inset
    const s = i * pitch + corner
    const t = j * pitch + corner
    if (relief.waterline(s, t) < 6 || !clearMargin(relief, s, t, 1) || !plots.clear(s, t, 1))
      return 0
    const h = height(s, t)
    const dx = (height(s + 0.5, t) - h) * 2,
      dz = (height(s, t + 0.5) - h) * 2
    const grade = Math.sqrt(dx * dx + dz * dz)
    if (grade > 1.15 || h > 2490) return 0

    // Even a small steep fold on a gentle cultivated slope must
    // respect its lane. Include the colour blend above the last field.
    const hedge = h < 1750 ? fieldEdge(bytes, s, t) : 0
    if (hedge < 0) return 0
    const shade = plots.wood(s, t)
    const patch = grain(bytes, s, t, 23, 2)
    const slope = ramp(0.1, 0.45, grade)
    const high = ramp(1430, 2070, h)
    // Dense tufts on field edges, brambles beneath the canopy and
    // pockets of exposed stone on slopes, thinning towards the snow.
    const abundance = Math.max(0.037 + 0.433 * hedge, 0.48 * shade, 0.18 * slope, 0.115 * high)
    if (density > abundance * ramp(0.17, 0.61, patch) * (1 - ramp(2110, 2490, h))) return 0
    const pick = ((k >>> 3) & 63) / 64
    const rock = pick < Math.max(high, slope * 0.88)
    const bush = shade + hedge + slope > 0.06 && pick > 0.81 - 0.39 * shade - 0.28 * hedge
    const seed = ((k >>> 9) & 127) / 128
    data[at] = s
    data[at + 1] = h
    data[at + 2] = t
    // Share one attribute for the canopy cover and fractional yaw seed.
    data[at + 3] = Math.round(shade * 16) + seed
    data[at + 4] = dx
    data[at + 5] = dz
    data[at + 6] = inset * (0.72 + 0.26 * seed)
    data[at + 7] = (0.45 + patch * 0.47 + seed * 0.49) * (rock ? 1.06 : bush ? 1.22 : 1.52)
    return rock ? 3 : bush ? 2 : 1
  }
  return (a, b, y, emit) => {
    // Drop fully collapsed instances outside the padded sphere before
    // submitting any triangles. A shift moves the centre by at most
    // sqrt(3) * 12 metres from the aircraft.
    const outer = reach + (Math.sqrt(3) * pitch * stride) / 2
    for (let j = b - half; j < b + half; j++) {
      for (let i = a - half; i < a + half; i++) {
        const mask = 2 * half - 1
        const slot = (j & mask) * (2 * half) + (i & mask)
        const address = i * 131072 + j
        const at = slot * 8
        if (key[slot] !== address) {
          key[slot] = address
          kind[slot] = grow(i, j, at)
        }
        if (!kind[slot]) continue
        const dist =
          (data[at] - a * pitch) ** 2 + (data[at + 1] - y) ** 2 + (data[at + 2] - b * pitch) ** 2
        if (dist < outer * outer) emit(kind[slot] - 1, data, at)
      }
    }
  }
}

const root = /* glsl */ `
  uniform vec3 here;
  attribute vec4 site, soil;
  vec3 plant(vec3 v,out mat2 basis){
    vec3 local=(site.xyz-here)*vec3(-1.,1.,-1.);
    float seed=fract(site.w);
    float c=cos(seed*18.7), s=sin(seed*18.7);
    basis=mat2(c,s,-s,c);
    float grow=1.-smoothstep(34.,${reach}.,length(local));
    v.x*=.67+.33*fract(seed*4.82);
    v.xz+=v.y*vec2(seed-.5,fract(seed*6.3)-.5)*.24;
    vec2 d=grow*soil.z*(basis*v.xz);
    return local+vec3(d.x,grow*(soil.w*v.y-.014)-dot(soil.xy,d),d.y);
  }
`

function plants(uniforms) {
  return new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    alphaToCoverage: true,
    vertexShader: /* glsl */ `
      ${root}
      attribute vec2 buds;
      attribute vec3 tint;
      uniform float diffuse, solar, sunset, day, lunar;
      uniform vec3 lamp;
      varying vec3 vPaint;
      varying vec2 grainUV, sprig;
      void main(){
        mat2 basis;
        vec3 p=plant(position,basis);
        vec3 n=normal;
        n.xz=basis*n.xz;
        n.y=abs(n.y)*soil.z/soil.w;
        n.xz+=soil.xy*n.y;
        n=normalize(n);
        float beam=.24+.76*max(0.,dot(n,lamp*vec3(-1.,1.,-1.)));
        float leaf=fract(fract(site.w)*7.39);
        float shelter=floor(site.w)/16.;
        vec3 light=vec3(.06,.081,.11)+.24*lunar+vec3(.46,.51,.607)*diffuse
          +beam*solar*(1.-.88*shelter)*mix(vec3(1.,.51,.24),vec3(.95,.94,.84),day);
        vPaint=tint*light*vec3(.67+.57*leaf,.77+.28*leaf,.62+.42*leaf)*(1.-.17*shelter);
        sprig=buds;
        grainUV=(position.xz+position.y*vec2(.31,1.))*.075+site.w;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D grain,groves;
      varying vec3 vPaint;
      varying vec2 grainUV, sprig;
      void main(){
        float mottling=.72+.27*texture2D(grain,grainUV).r+.29*texture2D(grain,grainUV*.16).g;
        vec3 colour=vPaint*mottling;
        float opacity=1.;
        if(sprig.x>0.){
          vec4 leaf=texture2D(groves,sprig,-.35);
          if(leaf.a<.236)discard;
          opacity=smoothstep(.15,.63,leaf.a);
          colour*=.49+1.01*leaf.r;
        }
        gl_FragColor=sRGBTransferEOTF(vec4(colour,opacity));
        ${mapDisplay}
        #include <colorspace_fragment>
      }
    `,
  })
}

function shade(uniforms) {
  return new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    vertexShader: /* glsl */ `
      ${root}
      varying vec2 uv0;
      void main(){
        mat2 basis;
        vec3 p=plant(position,basis);
        uv0=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p+vec3(0.,.019,0.),1.);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 uv0;
      uniform float solar;
      void main(){
        float coverage=1.-smoothstep(.0,.48,dot(uv0,uv0));
        gl_FragColor=vec4(.04,.055,.038,coverage*(.27+.18*solar));
      }
    `,
  })
}

function batch(parent, material, shape, name) {
  const geo = new T.InstancedBufferGeometry()
  const { position, normal, color } = shape.attributes
  geo.setAttribute('position', position)
  if (normal) {
    let radius = 0
    const tint = new T.Color()
    for (let i = 0; i < position.count; i++) {
      radius = Math.max(radius, Math.hypot(position.getX(i), position.getZ(i)))
      tint.fromBufferAttribute(color, i).convertLinearToSRGB()
      color.setXYZ(i, tint.r, tint.g, tint.b)
    }
    geo.setAttribute('normal', normal)
    geo.setAttribute('tint', color)
    geo.setAttribute('buds', shape.attributes.buds)
    geo.scale(1 / radius, 1, 1 / radius)
  } else geo.setIndex(shape.index)
  const site = new T.InstancedBufferAttribute(new Float32Array(4 * capacity), 4).setUsage(
    T.DynamicDrawUsage,
  )
  const soil = new T.InstancedBufferAttribute(new Float32Array(4 * capacity), 4).setUsage(
    T.DynamicDrawUsage,
  )
  geo.setAttribute('site', site)
  geo.setAttribute('soil', soil)
  const mesh = new T.Mesh(geo, material)
  mesh.name = name
  mesh.frustumCulled = false
  mesh.visible = false
  parent.add(mesh)
  let count = 0
  return {
    add(data, i) {
      site.setXYZW(count, data[i], data[i + 1], data[i + 2], data[i + 3])
      soil.setXYZW(count++, data[i + 4], data[i + 5], data[i + 6], data[i + 7])
    },
    upload() {
      geo.instanceCount = count
      mesh.visible = count > 0
      if (count)
        for (const a of [site, soil]) {
          a.clearUpdateRanges()
          a.addUpdateRange(0, count * 4)
          a.needsUpdate = true
        }
      count = 0
    },
  }
}

export function undergrowth(parent, uniforms, relief, plots) {
  const place = roots(relief, plots, uniforms.grain.value.image.data)
  const names = ['Flowering grass', 'Wild rose scrub', 'Limestone and scree']
  const surface = plants(uniforms)
  const sets = groundKits().map((shape, i) => batch(parent, surface, shape, names[i]))
  const square = new T.BufferGeometry()
  square.setAttribute(
    'position',
    new T.Float32BufferAttribute([-0.7, 0, -0.7, 0.7, 0, -0.7, 0.7, 0, 0.7, -0.7, 0, 0.7], 3),
  )
  square.setIndex([0, 2, 1, 0, 3, 2])
  const contact = batch(parent, shade(uniforms), square, 'Undergrowth shade')
  const emit = (kind, data, i) => {
    sets[kind].add(data, i)
    contact.add(data, i)
  }
  let x, z, level
  return (s, t, altitude) => {
    const a = Math.round(s / (pitch * stride)) * stride,
      b = Math.round(t / (pitch * stride)) * stride
    const y = Math.round(altitude / (pitch * stride)) * pitch * stride
    if (a === x && b === z && level === y) return
    x = a
    z = b
    level = y
    const cx = a * pitch,
      cz = b * pitch
    const pad = half * pitch + 2 * groundStep
    const low = y - (pitch * stride) / 2 - reach
    if (low <= relief.ceiling(cx - pad, cz - pad, cx + pad, cz + pad)) place(a, b, y, emit)
    for (const set of sets) set.upload()
    contact.upload()
  }
}
