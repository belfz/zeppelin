import * as T from 'three'
import { clearMargin } from './field-edges.js'
import { grain } from './hedgerows.js'
import { grid } from './relief.js'
import { ramp } from './route.js'
import { groundSurface } from './surface.js'
import { boulder, bankMaterial } from './shore-stone.js'
import { groundKits } from './verge.js'
import { bankScarp } from './shore-rise.js'

// Cross the signed shoreline with a comb in each axis. A crossing belongs
// to the comb nearer the bank normal. This keeps the density per metre at
// bends without marching along a potentially very long connected coast.
const pitch = 12
const half = 21
const stride = pitch * 2
const extent = pitch * half
// A bilinear survey changes sign at most once per 128 m interval on
// each line. Include partial intervals at either end of the window.
const groups = 4 * half * (1 + Math.ceil((2 * extent) / grid.step))

function coast(relief, centre, across, swapped, plant) {
  const edge = centre - extent
  const origin = swapped ? grid.t : grid.s
  const start = origin + Math.floor((edge - origin) / grid.step) * grid.step
  const { waterline } = relief
  for (let line = across - extent; line < across + extent; line += pitch) {
    let a = swapped ? waterline(line, start) : waterline(start, line)
    for (let x = start; x < centre + extent; x += grid.step) {
      const b = swapped ? waterline(line, x + grid.step) : waterline(x + grid.step, line)
      if (Math.min(a, b) < 0 && Math.max(a, b) >= 0) {
        const at = x + (grid.step * a) / (a - b)
        if (at >= edge && at < centre + extent) {
          const s = swapped ? line : at,
            t = swapped ? at : line
          const u = waterline(s + 4, t) - waterline(s - 4, t)
          const v = waterline(s, t + 4) - waterline(s, t - 4)
          const vertical = Math.abs(v) > Math.abs(u)
          if (vertical === swapped) {
            const len = Math.hypot(u, v)
            if (len > 1) plant(s, t, u / len, v / len)
          }
        }
      }
      a = b
    }
  }
}

function outcrops(relief, plots, grainMap, stones, scrub, focus) {
  const { height } = groundSurface(relief)
  const { waterline } = relief
  const survey = relief.survey || relief
  const land = survey.elevation
  let seed
  function next() {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return (seed >>> 0) / 4294967296
  }

  return (s, t, u, v) => {
    seed =
      Math.imul(Math.floor(s * 4), 0x51b9ae5d) ^
      Math.imul(Math.floor(t * 4), 0x78dde6e5) ^
      0x346ab675
    const steep = bankScarp(survey, s, t)
    const seam = grain(grainMap, s, t, 38, 2)
    const cut = Math.max(0, Math.min(1, Math.sqrt(steep) * 1.13 + 0.46 * (seam - 0.49)))
    // Open shingle between lenticular beds of broken stone. One core
    // block and its chips share the direction of fracture.
    if (next() > (0.36 + 0.46 * cut) * ramp(0.08, 0.49, seam)) return
    const along = (next() - 0.5) * 8
    const bed = 0.17 + next() * 2.9
    const strike = (next() - 0.5) * 0.81
    const width = (0.81 + 1.77 * cut) * (0.79 + 0.73 * next())

    function place(set, x, z, a, b, h, sheet, angle) {
      const p = Math.fround(s + v * (along + x) + u * z)
      const q = Math.fround(t - u * (along + x) + v * z)
      const radius = Math.max(a, b) * 1.19
      const d = waterline(p, q)
      const id = next()
      if (
        d > 26 ||
        d < (set === scrub ? 3.5 : -2.7) ||
        !clearMargin(relief, p, q, radius, set === scrub ? 0 : -8) ||
        !plots.clear(p, q, radius)
      )
        return
      const base = height(p, q)
      // Leave sqrt(3)*12 metres of travel beyond the fade of both the
      // solid mesh and the softer ground contact.
      const distance2 = (p - focus.x) ** 2 + (base - focus.y) ** 2 + (q - focus.z) ** 2
      if (distance2 > (set === scrub ? 190 : 218) ** 2) return
      const cos = Math.cos(angle),
        sin = Math.sin(angle)
      const c = v * cos + u * sin,
        k = v * sin - u * cos
      // Look across the actual terrain triangles under a slab. Extend
      // its closed foot below the lowest sample with room for a partial
      // triangle at the edge, including the first morphing ring.
      let bottom = base
      if (set === stones && radius > 0.85) {
        for (let side = -1; side <= 1; side += 2) {
          const ds = a * c * side,
            dt = a * k * side
          bottom = Math.min(
            bottom,
            height(p + ds, q + dt),
            height(p - b * k * side, q + b * c * side),
          )
        }
      }
      const skirt = base - bottom + 0.68 + 0.29 * radius
      set.add(p, base, q, id, c, k, a, b, h, base - land(p, q), sheet, 1 - ramp(0, 5, d), skirt)
    }
    const depth = width * (0.55 + next() * 0.42)
    place(stones, 0, bed, width, depth, width * (0.49 + 0.46 * next()), next() * 0.61, strike)
    const chips = 2 + Math.floor(next() * 3)
    for (let i = 0; i < chips; i++) {
      const r = width * (0.19 + 0.45 * next())
      const x = (width + r * 0.83) * (i % 2 ? -1 : 1) * (0.68 + next() * 0.78)
      const z = bed + depth * (next() * 2.9 - 1.6)
      place(
        stones,
        x,
        z,
        r,
        r * (0.51 + 0.48 * next()),
        r * (0.46 + 0.47 * next()),
        next() * 0.64,
        strike + next() * 3.7,
      )
    }

    if (cut > 0.38 && next() < cut * 0.9) {
      // The dry terraces run along the bedding plane, with low step
      // faces below them and persistent open gaps between outcrops.
      const shelf = 6 + next() * 10,
        x = (next() - 0.5) * 7
      const r = 2.2 + cut * (0.7 + next() * 1.8)
      place(
        stones,
        x,
        shelf,
        r,
        1.21 + next() * 1.14,
        0.91 + cut * next() * 1.8,
        0.93,
        strike * 0.46,
      )
      if (next() < 0.76)
        place(
          stones,
          x + r * (next() - 0.5) * 1.58,
          shelf - 1.19 - next(),
          r * (0.48 + 0.36 * next()),
          1.03 + next() * 0.75,
          0.42 + next() * 0.78,
          1,
          strike * 0.54 + 0.24,
        )
    }
    const plants = Math.floor(next() * 3)
    for (let i = 0; i < plants; i++) {
      const r = 0.44 + next() * 0.58
      place(
        scrub,
        (next() - 0.5) * 8,
        4.7 + next() * 6.2,
        r,
        r * 0.75,
        r * (0.62 + next() * 0.56),
        0,
        next() * 6.28,
      )
    }
    // Smaller fractured pieces collect below the landward shelf.
    // Append them last so they cannot move any existing site or shrub.
    if (cut > 0.5 && next() < 0.86) {
      const alongFoot = (next() - 0.5) * 7
      for (let i = 0; i < 3; i++) {
        const r = 0.2 + next() * 0.61
        place(
          stones,
          alongFoot + 1.23 * i + next() * 0.47,
          4.7 + next() * 4.6,
          r,
          r * (0.5 + 0.42 * next()),
          r * (0.43 + 0.42 * next()),
          0.48 + next() * 0.49,
          strike + next() * 0.64,
        )
      }
    }
  }
}

// One local height and contact field for the whole shoreline. Anchor
// updates move by exactly 32 texels. Overlaps always take the maximum,
// so a patch in common is bit-identical entering from either direction.
const size = 512
const texel = 0.75
const span = size * texel
function contact(uniforms) {
  const bytes = new Uint8Array(size * size * 2)
  const map = new T.DataTexture(bytes, size, size, T.RGFormat)
  map.minFilter = map.magFilter = T.LinearFilter
  map.needsUpdate = true
  const frame = new T.Vector3()
  uniforms.rockMap = { value: map }
  uniforms.rockFrame = { value: frame }

  function stamp(leaf, x, z, c, k, a, b, peak, dry) {
    const u = (x - frame.x) / texel + (size - 1) / 2
    const v = (z - frame.y) / texel + (size - 1) / 2
    const r = (Math.max(a, b) + 1.4) / texel
    const fade = Math.min(1, a * 1.67) * (leaf ? 0.46 : 1)
    for (let j = Math.max(0, Math.ceil(v - r)); j <= Math.min(v + r, size - 1); j++) {
      for (let i = Math.max(0, Math.ceil(u - r)); i <= Math.min(u + r, size - 1); i++) {
        const ds = (i - u) * texel,
          dt = (j - v) * texel
        const l = ds * c + dt * k,
          n = dt * c - ds * k
        const coverage = fade * (1 - ramp(0.22, 1.1, (l / (a + 0.76)) ** 2 + (n / (b + 0.76)) ** 2))
        if (coverage <= 0) continue
        const at = 2 * (j * size + i)
        bytes[at] = Math.max(bytes[at], Math.round(coverage * 255))
        if (!leaf) {
          const distance = (l / (a + 0.11)) ** 2 + (n / (b + 0.11)) ** 2
          const top = (dry + peak) * (1 - ramp(0.11, 1.13, distance))
          bytes[at + 1] = Math.max(bytes[at + 1], Math.min(255, Math.round(top * 32)))
        }
      }
    }
  }
  return {
    stamp,
    reset(s, t) {
      frame.set(s, t, 0)
      bytes.fill(0)
    },
    finish(visible) {
      frame.z = +visible
      if (visible) map.needsUpdate = true
    },
  }
}

function instances(parent, uniforms, shade, leaf) {
  const shape = leaf ? groundKits()[1] : boulder()
  const geo = new T.InstancedBufferGeometry()
  geo.setIndex(shape.index)
  for (const [name, attr] of Object.entries(shape.attributes)) geo.setAttribute(name, attr)
  const count = groups * (leaf ? 2 : 10)
  const row = new T.InstancedInterleavedBuffer(new Float32Array(count * 13), 13).setUsage(
    T.DynamicDrawUsage,
  )
  for (const [i, name] of ['site', 'axis', 'form'].entries())
    geo.setAttribute(name, new T.InterleavedBufferAttribute(row, 4, i * 4))
  geo.setAttribute('skirt', new T.InterleavedBufferAttribute(row, 1, 12))
  const mesh = new T.Mesh(geo, bankMaterial(uniforms, leaf))
  mesh.frustumCulled = false
  mesh.name = leaf ? 'Shore willow' : 'Broken limestone beds'
  mesh.visible = false
  parent.add(mesh)
  let n = 0
  return {
    add(s, y, t, id, c, k, a, b, h, rise, slab, wet, skirt) {
      geo.attributes.site.setXYZW(n, s, y, t, id)
      geo.attributes.axis.setXYZW(n, c, k, a, b)
      geo.attributes.form.setXYZW(n, h, rise, slab, wet)
      geo.attributes.skirt.setX(n, skirt)
      shade.stamp(leaf, s, t, c, k, a, b, h, rise)
      n++
    },
    finish() {
      geo.instanceCount = n
      mesh.visible = n > 0
      if (n) {
        row.clearUpdateRanges()
        row.addUpdateRange(0, n * 13)
        row.needsUpdate = true
      }
      n = 0
      return mesh.visible
    },
  }
}

export function shoreRocks(parent, uniforms, relief, plots) {
  const shade = contact(uniforms)
  const stone = instances(parent, uniforms, shade, false)
  const scrub = instances(parent, uniforms, shade, true)
  const focus = new T.Vector3()
  const plant = outcrops(relief, plots, uniforms.grain.value.image.data, stone, scrub, focus)
  let previousS, previousT, previousH
  return ({ s, t, altitude }) => {
    const a = stride * Math.round(s / stride),
      b = stride * Math.round(t / stride)
    const h = stride * Math.round(altitude / stride)
    if (a === previousS && b === previousT && h === previousH) return
    previousS = a
    previousT = b
    previousH = h
    shade.reset(a, b)
    if (
      Math.abs(relief.waterline(a, b)) < 390 &&
      h < relief.ceiling(a - extent, b - extent, a + extent, b + extent) + 252
    ) {
      focus.set(a, h, b)
      coast(relief, a, b, false, plant)
      coast(relief, b, a, true, plant)
    }
    const visible = stone.finish()
    shade.finish(scrub.finish() || visible)
  }
}

// Coordinates are in the same east/south frame as the chart. The
// height channel stores metres over the survey in 1/32 m increments.
// Fade the field inside its stable core before either edge can move.
export const rockLight = /* glsl */ `
  uniform sampler2D rockMap;
  uniform vec3 rockFrame;
  // Near Valdora a single-precision world X advances by 3.125 cm.
  // Interpolate locally and offset rays only after entering the map.
  vec2 rockPoint(){
    return (here.xz-rockFrame.xy)+vChartOffset;
  }
  vec2 rocky(vec2 p){
    return textureLod(rockMap,.5+p/${span}.,0.).rg;
  }
  float blockAt(vec2 p,float h,vec3 ray,float along){
    float peak=rocky(p+ray.xz*along).g*(255./32.);
    float rise=h+max(.04,ray.y)*along;
    return smoothstep(.0,.11,peak)*smoothstep(rise-.11,rise+.15,peak);
  }
  float rockShade(float water,float rise) {
    if(rockFrame.z<.5 || abs(water-12.)>28.) return 0.;
    float fade=1.-smoothstep(114.,165.,length(vec3(vChartOffset,vPoint.y-here.y)));
    if(fade<=0.) return 0.;
    vec2 p=rockPoint();
    float shade=rocky(p).r*.44;
    if(vShadow*solar>.01) {
      float direct=max(blockAt(p,rise,lamp,.77),blockAt(p,rise,lamp,1.81)*.91);
      direct=max(direct,blockAt(p,rise,lamp,3.54)*.76);
      shade+=.34*(1.-shade)*direct*vShadow*solar;
    }
    return fade*shade;
  }
  float rockEcho(float water,vec3 ray) {
    if(rockFrame.z<.5 || water< -24. || -water*ray.y>8.) return 0.;
    float fade=1.-smoothstep(110.,148.,length(vec3(vChartOffset,vPoint.y-here.y)));
    if(fade<=0.) return 0.;
    vec2 p=rockPoint();
    // Skip open water before testing the disturbed reflected ray
    // against the rock tops. Keep a soft tail on glancing reflections.
    float d=max(.3,-water-2.8);
    float hit=max(blockAt(p,0.,ray,d),blockAt(p,0.,ray,d+1.15));
    hit=max(hit,blockAt(p,0.,ray,d+2.7)*.98);
    hit=max(hit,blockAt(p,0.,ray,d+4.5)*.88);
    hit=max(hit,blockAt(p,0.,ray,d+7.3)*.65);
    hit=max(hit,blockAt(p,0.,ray,d+10.2)*.39);
    return hit*fade*(1.-smoothstep(12.,24.,-water));
  }
`
