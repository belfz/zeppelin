import * as T from 'three'
import { slidingWindow } from './local-window.js'
import { groundStep } from './relief.js'

// The shore is only drawn on the near rings. Keep one 64 KiB window
// centred on the craft carrying the camera. The other aircraft still
// checks clearance from the global CPU surface, independently of this map.
const width = 256
export function bankWindow(relief, u) {
  const stride = 8
  const chart = slidingWindow(
    width,
    groundStep,
    new Uint8Array(width * width),
    T.UnsignedByteType,
    (i, j) => relief.bank(i * groundStep, j * groundStep),
    stride,
  )
  const span = groundStep * stride
  const range = (groundStep * width) / 2
  u.bankActive = { value: false }
  u.bankMap = { value: chart.texture }
  let s, t
  return (here) => {
    const x = span * Math.floor(here.s / span),
      z = span * Math.floor(here.t / span)
    if (s === x && t === z) return
    s = x
    t = z
    u.bankActive.value = relief.nearShore(x - range, z - range, x + range, z + range)
    if (u.bankActive.value) chart.follow(here)
  }
}

// Restrict the raised toe as the 3 m grid folds onto the 6 m ring.
// The edge returns to the chart datum before the next change of scale.
export const shelfBand = { toe: 15, blendEnd: 172, limit: 284 }
export const shelfShape = /* glsl */ `
  uniform bool bankActive;
  const float bankEnd=${shelfBand.limit}.;
  uniform sampler2D bankMap;
  // The fade and its 3 m slope stencil finish before the 24 m stride
  // can expose a previous address at the edge of the chart.
  float shorePost(vec2 st,float edge) {
    vec2 address=st/${groundStep}. + .5;
    float h=textureLod(bankMap,fract(address/${width}.),0.).r;
    if(h<=0.)return 0.;
    // On the 6 m transition omit the very toe of the slope before
    // interpolation could lift any water. The same point receives
    // the same height from either ring at the shared boundary.
    float keep=1.-smoothstep(185.,bankEnd,edge);
    if(edge>145.){
      float d=textureLod(relief,(st-atlas.xy)*atlas.zw,0.).g;
      keep*=mix(1.,smoothstep(${shelfBand.toe}.,18.,d),smoothstep(145.,${shelfBand.blendEnd}.,edge));
    }
    return h*(255./64.)*keep;
  }
`
