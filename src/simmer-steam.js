import * as T from 'three'
import { knocks } from './simmer-sound.js'

// Each pressure release pushes a short ribbon out from a different point on
// the rolled rim. The centreline is in metres. Only its width faces the eye.
const vertexShader = `
  uniform float seconds, radius;
  attribute vec3 vent;
  varying vec2 flow;
  varying float density;
  void main() {
    float age = seconds - vent.x;
    float angle = vent.y, force = vent.z;
    float h = position.y + 0.5;
    float emitted = age - h * (0.32 + force * 0.47);
    density = smoothstep(0., 0.085, emitted) * (1. - smoothstep(0.13, 0.54, emitted))
            * smoothstep(0., 0.042, h) * (1. - smoothstep(0.1, 1., h)) * force;
    flow = vec2(position.x, h * 7. - age * 6. + angle * 9.);

    vec2 outwards = vec2(sin(angle), cos(angle));
    vec2 rim = outwards * (radius + 0.006 + 0.032 * (1. - exp(-9. * h)));
    float eddy = sin(h * 9. - age * 5. + angle) + 0.42 * sin(h * 19. - age * 12.);
    rim += h * vec2(0.032 * eddy + 0.04, 0.014 * sin(flow.y));
    vec3 centre = vec3(rim.x, h * (0.28 + 0.18 * force) + 0.003, rim.y);
    vec4 point = modelViewMatrix * vec4(centre, 1.);
    point.x += position.x * (0.025 + 0.13 * h);
    gl_Position = projectionMatrix * point;
  }
`

const fragmentShader = `
  uniform float lightLevel;
  varying vec2 flow;
  varying float density;
  float grain(vec2 p) {
    p = fract(p * vec2(0.1031, 0.1137));
    p += dot(p, p.yx + 33.33);
    return fract((p.x + p.y) * p.y);
  }
  float cloud(vec2 p) {
    vec2 q = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(grain(q), grain(q + vec2(1.,0.)), f.x),
               mix(grain(q + vec2(0.,1.)), grain(q + 1.), f.x), f.y);
  }
  void main() {
    vec2 p = vec2(1.7 * flow.x, flow.y);
    float wobble = cloud(p) - 0.5;
    float mist = cloud(p * 2.5 + wobble) * 0.7 + cloud(p * 5.) * 0.3;
    float d = flow.x + 0.65 * wobble + 0.26 * (mist - 0.5);
    float veil = exp(-8. * d * d) * (0.15 + 0.46 * mist) * (1. - smoothstep(0.7, 1., abs(flow.x)));
    vec3 steam = mix(vec3(0.056, 0.068, 0.087), vec3(0.92, 0.85, 0.7), lightLevel);
    gl_FragColor = vec4(steam, density * veil);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function steamWisps() {
  const strip = new T.PlaneGeometry(2, 1, 1, 28)
  const puffs = new T.InstancedBufferGeometry()
  puffs.setIndex(strip.index)
  puffs.setAttribute('position', strip.attributes.position)
  // The return stroke vents a thinner thread from the opposite lip.
  const events = knocks.filter(k => k.vents).flatMap(({ from, angle, force }) => [from, angle, force])
  puffs.setAttribute('vent', new T.InstancedBufferAttribute(new Float32Array(events), 3))
  puffs.instanceCount = events.length / 3
  const material = new T.ShaderMaterial({
    uniforms: { seconds: { value: 0 }, radius: { value: 0 }, lightLevel: { value: 1 } },
    vertexShader, fragmentShader, transparent: true, depthWrite: false,
    side: T.DoubleSide, forceSinglePass: true,
  })
  const steam = new T.Mesh(puffs, material)
  steam.name = 'Galley_range_steam'
  steam.visible = false
  return steam
}
