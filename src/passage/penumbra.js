import { MathUtils as M, Vector3, Vector4 } from 'three'
import { moonKm, obscuration, sunKm } from '../eclipse.js'
import { skyFill } from '../natural-light.js'

// Parallax across the visible 44 km of terrain matters near the edge of
// totality. Tabulate the change in beam and fill on either side of the
// observer once per sky sample, reusing the disc solver. No shadow map.
const step = 4000
const reach = 12
export function penumbra() {
  const axis = new Vector4(0, 0, 0, -1)
  const offset = new Vector3()
  const profile = new Float32Array(2 * (2 * reach + 1))
  const uniforms = { shadowAxis: { value: axis }, shadowProfile: { value: profile } }
  let previous
  function update({ sun, moon }, lamp, moonbeam) {
    if (previous === sun) return
    previous = sun
    const blocked = sun.eclipse?.obscuration ?? 0
    // At low elevations the neighbouring valleys already lie in dusk.
    const blend = M.smoothstep(blocked, 0.72, 0.93) * M.smoothstep(sun.geometric, 14, 24)
    if (!blend) {
      axis.w = -1
      return
    }
    const s = M.degToRad(sun.angularRadius)
    const m = M.degToRad(moon.angularRadius)
    const separation = M.degToRad(sun.eclipse.separation)
    const parallax = (Math.sin(m) / moonKm - Math.sin(s) / sunKm) / 1000
    const distance = separation / parallax
    offset.copy(moonbeam).addScaledVector(lamp, -moonbeam.dot(lamp)).setLength(distance)
    axis.set(offset.x, offset.y, offset.z, distance)
    for (let i = -reach; i <= reach; i++) {
      const area = obscuration(s, m, Math.max(0, separation + i * step * parallax))
      const index = 2 * (i + reach)
      profile[index] = blend * (blocked - area)
      profile[index + 1] = blend * (skyFill(area) - skyFill(blocked))
    }
  }
  return { uniforms, update }
}

// Chart metres east, up and south. Evaluate on existing terrain and
// cloud vertices, then interpolate continuously over the triangles.
export const localSun = /* glsl */ `
  uniform vec4 shadowAxis;
  uniform vec2 shadowProfile[${reach * 2 + 1}];
  vec2 sunlightOffset(vec3 delta) {
    if (shadowAxis.w < 0.) return vec2(0.);
    vec3 transverse = delta - dot(delta,lamp)*lamp;
    float shift = length(shadowAxis.xyz-transverse)-shadowAxis.w;
    float x = clamp(shift/${step}. + ${reach}.,0.,${reach * 2}.);
    int i = min(int(x),${reach * 2 - 1});
    return mix(shadowProfile[i],shadowProfile[i+1],x-float(i));
  }
`
