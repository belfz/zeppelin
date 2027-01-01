import * as T from 'three'
import { localStep } from './local-relief.js'

// World post i always occupies texel i mod width, even west of Seeburg.
// Slide by replacing the uncovered strips. A jump costs at most one window.
// One compact upload is cheaper than asking WebGL to replace 256 short rows.
export function heightWindow(relief, width) {
  return slidingWindow(width, localStep, new Uint16Array(width * width), T.HalfFloatType, (i, j) =>
    T.DataUtils.toHalfFloat(relief.offset(i, j)),
  )
}

export function slidingWindow(width, spacing, values, type, read, stride = 1) {
  const texture = new T.DataTexture(values, width, width, T.RedFormat, type)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.minFilter = texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  const mask = width - 1
  let left = Infinity,
    top = Infinity
  function fill(x, y, w, h) {
    for (let j = y; j < y + h; j++) {
      const row = (j & mask) * width
      for (let i = x; i < x + w; i++) values[row + (i & mask)] = read(i, j)
    }
  }
  function follow({ s, t }) {
    const x = stride * Math.floor(s / (spacing * stride)) - width / 2
    const y = stride * Math.floor(t / (spacing * stride)) - width / 2
    if (left === x && top === y) return
    const cols = Math.min(width, Math.abs(x - left))
    const rows = Math.min(width, Math.abs(y - top))
    if (cols) fill(x > left ? x + width - cols : x, y, cols, width)
    if (rows && cols < width)
      fill(Math.max(x, left), y > top ? y + width - rows : y, width - cols, rows)
    left = x
    top = y
    texture.needsUpdate = true
  }
  return { texture, follow }
}

const span = 256,
  escort = 64
const inner = (span / 4 - 8) * localStep
const outer = (span / 2 - 4) * localStep
const carrierEdge = (escort / 2 - 4) * localStep

// Both charts are centred on the craft, never the camera. A carrier within
// the full-resolution disc needs no separate posts. When the Lark is away,
// retain its mother ship's terrain in an additional 8 KiB window.
export function localWindows(relief, uniforms) {
  const main = heightWindow(relief, span)
  const extra = heightWindow(relief, escort)
  const second = new T.Vector3()
  uniforms.highGround = { value: main.texture }
  uniforms.carrierGround = { value: extra.texture }
  uniforms.highFocus = uniforms.here
  uniforms.carrierFocus = { value: second }
  return (here, ship) => {
    main.follow(here)
    const far = here !== ship && Math.hypot(here.s - ship.s, here.t - ship.t) > inner - carrierEdge
    if (far) extra.follow(ship)
    second.set(ship.s, ship.t, far ? 1 : 0)
  }
}

// All distances are geographic horizontal distances. A coherent sum keeps
// the overlapping windows identical. Fade before the outermost texels so
// bilinear samples and the normal stencil never fetch across an old edge.
export const localGround = /* glsl */ `
  uniform sampler2D highGround, carrierGround;
  uniform vec3 highFocus, carrierFocus;
  vec2 groundWeights(vec2 st){
    float w=1.-smoothstep(${inner}.,${outer}.,distance(st,highFocus.xz));
    float other=0.;
    if (carrierFocus.z>0. && w<1.)
      other=(1.-w)*(1.-smoothstep(192.,${carrierEdge}.,distance(st,carrierFocus.xy)));
    return vec2(w,other);
  }
  const float highSpan=${span * localStep}.;
  const float carrierSpan=${escort * localStep}.;
  vec2 groundUV(vec2 st,float spanM){
    return fract((st+${localStep / 2}.)/spanM);
  }
  float groundLift(vec2 st){
    vec2 w=groundWeights(st);
    float h=0.;
    if(w.x>0.) h=w.x*textureLod(highGround,groundUV(st,highSpan),0.).r;
    if(w.y>0.) h+=w.y*textureLod(carrierGround,groundUV(st,carrierSpan),0.).r;
    return h;
  }
`
