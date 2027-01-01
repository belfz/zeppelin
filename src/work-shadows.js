import { movingHoldPart, holdVisibility } from './hold-occlusion.js'
import * as T from 'three'

// Downward work lamps share a single depth atlas in ship coordinates. A change
// of heading, eye position or circuit power never requires a new projection.
const near = 0.18
const far = 12
const slope = 1.3

export function workShadows(renderer, ship, lamps, stats) {
  const count = Math.ceil(Math.sqrt(lamps.length))
  const size = Math.min(384, Math.floor(renderer.capabilities.maxTextureSize / count))
  const width = count * size
  const depth = new T.DepthTexture(width, width)
  depth.compareFunction = T.LessEqualCompare
  depth.minFilter = depth.magFilter = T.LinearFilter
  const atlas = new T.WebGLRenderTarget(width, width, { format: T.RedFormat, depthTexture: depth })
  const camera = new T.PerspectiveCamera(T.MathUtils.radToDeg(2 * Math.atan(slope)), 1, near, far)
  camera.rotation.x = -Math.PI / 2
  const opaque = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide })
  const blockers = new T.Scene()
  const inverse = new T.Matrix4()
  stats.workBakes = 0

  function bake() {
    blockers.clear()
    ship.updateWorldMatrix(true, true)
    inverse.copy(ship.matrixWorld).invert()
    for (const root of ship.children) {
      if (movingHoldPart(root)) continue
      // Only local casters. Exclude the diffusers, reflectors and guards.
      if (
        !root.userData.consignment &&
        !root.userData.workCaster &&
        !root.name.startsWith('Cargo_deck') &&
        !root.name.startsWith('Cargo_bay')
      )
        continue
      root.traverse((node) => {
        if (!node.isMesh || node.material.name === 'Opal' || node.userData.skipWorkShadow) return
        const proxy = new T.Mesh(node.geometry, opaque)
        proxy.matrixAutoUpdate = false
        proxy.matrix.multiplyMatrices(inverse, node.matrixWorld)
        blockers.add(proxy)
      })
    }
    const previous = renderer.getRenderTarget()
    const clear = renderer.autoClear
    try {
      renderer.autoClear = false
      atlas.viewport.set(0, 0, width, width)
      renderer.setRenderTarget(atlas)
      renderer.clear()
      for (const [index, lamp] of lamps.entries()) {
        camera.position.fromArray(lamp.position)
        atlas.viewport.set((index % count) * size, Math.floor(index / count) * size, size, size)
        renderer.setRenderTarget(atlas)
        renderer.render(blockers, camera)
      }
      stats.workBakes++
    } finally {
      renderer.setRenderTarget(previous)
      renderer.autoClear = clear
    }
  }
  // Only one case can move. A light segment against its oriented box is
  // much cheaper than baking all the hold's depth tiles on every frame.
  const centre = new T.Vector3(),
    extent = new T.Vector3(),
    spin = new T.Vector2()
  function moving(item, pose) {
    if (!item) return extent.setScalar(0)
    centre.set(pose.x - 125, pose.z + item.height * 0.49, -pose.y)
    extent.set(item.width * 0.47, item.height * 0.47, item.depth * 0.46)
    spin.set(Math.cos((pose.turn * Math.PI) / 2), Math.sin((pose.turn * Math.PI) / 2))
  }
  bake()
  return {
    bake,
    moving,
    uniforms: {
      workDepth: { value: depth },
      workCount: { value: count },
      loadCentre: { value: centre },
      loadSize: { value: extent },
      loadTurn: { value: spin },
      craneLamp: { value: new T.Vector4(0,0,0,0) },
    },
  }
}

export const workVisibility = /* glsl */ `
#ifdef ENCLOSED
  ${holdVisibility}
  uniform highp sampler2DShadow workDepth;
  uniform float workCount;
  uniform vec3 loadCentre, loadSize;
  uniform vec2 loadTurn;
  uniform vec4 craneLamp;
  float loadVisibility(vec3 p, vec3 d) {
    p -= loadCentre;
    mat2 local = mat2(loadTurn.x,loadTurn.y,-loadTurn.y,loadTurn.x);
    p.xz=local*p.xz;
    d.xz=local*d.xz;
    vec3 inv = mix(vec3(-1.),vec3(1.),step(vec3(0.),d))/max(vec3(.00001),abs(d));
    vec3 u=(-loadSize-p)*inv, v=(loadSize-p)*inv;
    vec3 nearT=min(u,v),farT=max(u,v);
    float enter=max(max(nearT.x,nearT.y),nearT.z);
    float leave=min(min(farT.x,farT.y),farT.z);
    if (enter<=0. || enter>=1.) return 1.;
    return 1.-smoothstep(-.004,.012,leave-enter);
  }
  float workShadow(float slot, vec3 ray, vec3 p) {
    // ray points from a normal-offset receiver towards the lamp.
    if(slot < .5 || ray.y < ${near}) return 1.;
    vec2 uv = vec2(-ray.x,ray.z) / (ray.y * ${2 * slope}) + .5;
    if(any(greaterThan(abs(uv-.5),vec2(.49)))) return 1.;
    vec2 cell = vec2(mod(slot-1.,workCount), floor((slot-1.)/workCount));
    vec2 sampleUV = (cell+uv)/workCount;
    float reference = ${far / (far - near)} * (1.-${near}/(ray.y-.012));
    float pixel = 0.9/float(textureSize(workDepth,0).x);
    // Four bilinear depth comparisons per work lamp. Spell out the same
    // kernel so Metal can schedule the reads together inside the lamp loop.
    // The nested sampler loops cost ~6 ms looking down the full hold.
    vec2 a = vec2(pixel), b = vec2(pixel,-pixel);
    float v = texture(workDepth,vec3(sampleUV-a,reference))
            + texture(workDepth,vec3(sampleUV-b,reference))
            + texture(workDepth,vec3(sampleUV+b,reference))
            + texture(workDepth,vec3(sampleUV+a,reference));
    float moving = holdWorkShadow(p,ray);
    if (loadSize.x>0.) moving *= loadVisibility(p,ray);
    return v*.25*moving;
  }
#endif
`
