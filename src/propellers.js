import * as T from 'three'
import { fullAhead, gearing } from './airframe-rig.js'

const { clamp } = T.MathUtils
const ramp = (low, high, value) => T.MathUtils.smoothstep(value, low, high)

// Visual shaft speed only. The sound and fuel meter still see the same
// normalized engine demand. The wind never enters the transmission.
export function shaftRpm({ rpm, airspeed, order }, tune) {
  const power = clamp(rpm, 0, 1)
  const speed = clamp(Math.abs(airspeed) / (tune?.ahead ?? fullAhead), 0, 1)
  const drive = 0.66 * power + 0.34 * Math.sqrt(power * speed)
  const direction = order < 0 || (!order && airspeed < 0) ? -1 : 1
  return direction * gearing(tune) * (200 * drive + 336 * drive ** 2.7)
}

const radiansPerRpm = Math.PI / 30
export class Shaft {
  constructor() {
    this.rpm = 0
    this.angle = 0
  }
  advance(target, dt) {
    if (dt <= 0) return
    // Integrate the exponential, so acceleration covers the same arc
    // whether it is sampled in thirty or sixty frames.
    const delta = target - this.rpm
    const response = Math.abs(target) > Math.abs(this.rpm) ? 2.15 : 1.55
    const fraction = -Math.expm1(-dt * response)
    this.angle =
      (this.angle + (target * dt - (delta * fraction) / response) * radiansPerRpm) % (2 * Math.PI)
    this.rpm += delta * fraction
    if (Math.abs(this.rpm) < 0.04 && Math.abs(target) < 0.04) this.rpm = 0
  }
}

// A tangential shutter over the actual four-blade planform. The width
// profile and 0.63 radian clocking match the 6 m airscrew in airship.py.
// Blend the repeated spokes to their angular mean below the four-blade
// sampling limit. One uneven reflection per turn still conveys direction.
const shutter = /* glsl */ `
  varying vec2 rotorPlane;
  uniform vec3 exposure;
  void blade(inout vec4 paint) {
    float r = length(rotorPlane);
    float phi = atan(rotorPlane.y, rotorPlane.x) - 0.63 - 0.025 * r;
    float halfWidth = mix(.065, .185, smoothstep(.2, .8, r));
    halfWidth += .025 * smoothstep(.8, 2.1, r) - .082 * smoothstep(2.1, 2.75, r);
    halfWidth -= .108 * smoothstep(2.75, 3., r);
    float mean = min(.55, 1.27324 * halfWidth / max(.3, r));
    float arc = abs(mod(phi + .785398, 1.570796) - .785398);
    float shutter = exposure.x + halfWidth / max(.3, r);
    float spoke = (1. - smoothstep(.32 * shutter, 1.68 * shutter, arc)) * .785398 / shutter;
    float avg = mix(spoke, 1., exposure.y);
    float glint = .5 + .5 * cos(phi + .74 * r);
    float streak = glint * (.7 + .3 * glint);
    float brass = smoothstep(2.73, 2.79, r) - smoothstep(2.88, 2.94, r);
    float tip = smoothstep(2.91, 2.97, r);
    paint.rgb = mix(vec3(.108,.041,.016), vec3(.73,.38,.115), brass);
    paint.rgb = mix(paint.rgb, vec3(.023,.026,.031), tip);
    paint.rgb *= mix(.67, 1.55, streak);
    paint.a *= min(.96, mean * avg * (1.32 + 2.45 * brass + exposure.z * (2.65 * streak + .4)))
                      * smoothstep(.27,.34,r) * (1. - smoothstep(2.97,3.015,r));
  }
`

export function propellers(rotors) {
  const shaft = new Shaft()
  const solids = []
  const fades = new Map()
  const discs = []
  const geometry = new T.RingGeometry(0.27, 3.02, 96).rotateY(Math.PI / 2)
  const exposure = { value: new T.Vector3() }
  const sweep = new T.MeshStandardMaterial({
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    roughness: 0.54,
    metalness: 0.15,
  })
  sweep.forceSinglePass = true
  sweep.name = 'Airscrew shutter'
  sweep.onBeforeCompile = (shader) => {
    shader.uniforms.exposure = exposure
    shader.vertexShader =
      'varying vec2 rotorPlane;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nrotorPlane=position.yz;',
      )
    shader.fragmentShader =
      shutter +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\nblade(diffuseColor);',
      )
  }
  for (const node of rotors) {
    node.traverse((part) => {
      if (!part.isMesh) return
      const finish = part.material
      if (!fades.has(finish)) {
        const fade = finish.clone()
        fade.transparent = true
        fade.depthWrite = false
        fade.forceSinglePass = true
        fade.onBeforeCompile = finish.onBeforeCompile
        fade.customProgramCacheKey = finish.customProgramCacheKey
        fades.set(finish, fade)
      }
      solids.push({ part, finish, fade: fades.get(finish) })
    })
    const disc = new T.Mesh(geometry, sweep)
    disc.name = 'Airscrew exposure'
    disc.visible = false
    node.add(disc)
    discs.push(disc)
  }
  let previous
  const inspection = { rpm: 1, airspeed: fullAhead, order: fullAhead }
  return (dt, ship, moored, tune) => {
    const target = moored ? 0 : shaftRpm(ship ?? inspection, tune)
    // Switching from inspection into a log or loading a different log
    // starts with its actual engine speed. Changing camera never resets it.
    if ((ship ?? null) !== previous) shaft.rpm = target
    previous = ship ?? null
    shaft.advance(target, dt)
    const speed = Math.abs(shaft.rpm)
    const blur = ramp(52, 115, speed)
    for (const node of rotors) node.rotation.x = shaft.angle
    for (const { part, finish, fade } of solids) {
      part.visible = blur < 1
      part.material = blur > 0 ? fade : finish
      fade.opacity = 1 - blur
    }
    sweep.opacity = blur
    for (const disc of discs) disc.visible = blur > 0
    exposure.value.set(0.00196 * speed, ramp(92, 190, speed), ramp(160, 520, speed) * 0.85)
  }
}
