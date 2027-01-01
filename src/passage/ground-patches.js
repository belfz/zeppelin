import * as T from 'three'
import { grid, groundStep, maximumHeight } from './relief.js'
import { maxDisplacement } from './local-relief.js'
import { shelfLimit } from './shore-rise.js'

// A single, reusable square of two triangles per cell. The diagonal must
// agree with the floor checked by the flight and docking code. Real steps
// in Z identify the fixed-size reflection grid.
export function gridPatch(half, step) {
  const geo = step ? new T.BufferGeometry() : new T.InstancedBufferGeometry()
  const points = [],
    indices = []
  for (let j = -half; j <= half; j++) {
    for (let i = -half; i <= half; i++) {
      const a = points.length / 3,
        b = a - (half * 2 + 1)
      points.push(i, j, step)
      if (i !== -half && j !== -half) indices.push(b - 1, a - 1, b, b, a - 1, a)
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setIndex(indices)
  return geo
}

// Four patches across and four down, with the middle two-by-two already
// covered by the previous level. 112 vec3s fit within the WebGL 2 minimum
// of 256 vertex uniform vectors, with room for camera and survey data.
const half = 16
const origins = []
for (let size = groundStep; size <= 768; size *= 2) {
  for (let j = -3; j <= 3; j += 2) {
    for (let i = -3; i <= 3; i += 2) {
      if (size > groundStep && Math.max(Math.abs(i), Math.abs(j)) === 1) continue
      origins.push(i * half, j * half, size)
    }
  }
}

export const tiledPosition = /* glsl */ `
  uniform vec3 patches[${origins.length / 3}];
  vec3 chartCell(){
    if(position.z>0.)return position;
    return patches[gl_InstanceID]+position;
  }
`

// Inside the main shader the camera-relative coordinates are
//   here - step * (floor(here/step) + index - seam).
// The fractional cell and the collapse of odd boundary vertices can
// each add at most one step. The survey range bounds any interpolation
// including coarser rings. Keep the whole box if it touches a plane.
const bounds = new T.Box3()
const clip = new T.Matrix4()
const frustum = new T.Frustum()

// Near cruise altitude, the 3 m and 6 m surfaces are often entirely
// below the view. Bound just those levels by the nearby original posts.
// The padded square contains both outer corners even if the ship is
// half a survey interval away from the centre of its current tile.
function localBounds(survey) {
  const box = { min: 0, max: maximumHeight }
  const span = (half * 4 + 2) * groundStep * 2 + 1
  const pad = grid.step * Math.ceil(span / grid.step + 0.5)
  let x, z
  return (here) => {
    if (!survey) return box
    const a = grid.step * Math.round(here.x / grid.step)
    const b = grid.step * Math.round(here.z / grid.step)
    if (a === x && b === z) return box
    x = a
    z = b
    box.min = Infinity
    box.max = -Infinity
    for (let j = z - pad; j <= z + pad; j += grid.step) {
      for (let i = x - pad; i <= x + pad; i += grid.step) {
        const h = survey.elevation(i, j)
        box.min = Math.min(box.min, h)
        box.max = Math.max(box.max, h)
      }
    }
    return box
  }
}

function selectPatches(output, here, projection, modelView, nearby) {
  frustum.setFromProjectionMatrix(clip.multiplyMatrices(projection, modelView))
  // The shader clamps depth to keep distant mountains in front of the
  // sky, even when the main camera's far plane is close to the vessel.
  frustum.planes[4].constant = Infinity
  let used = 0
  for (let i = 0; i < origins.length; i += 3) {
    const x = -origins[i],
      z = -origins[i + 1],
      step = origins[i + 2]
    const near = step <= groundStep * 2
    bounds.min.set(
      (x - half) * step - 1,
      (near ? nearby.min : 0) - here.y - maxDisplacement - shelfLimit - 1,
      (z - half) * step - 1,
    )
    bounds.max.set(
      (x + half + 2) * step + 1,
      (near ? nearby.max : maximumHeight) + maxDisplacement + shelfLimit + 1 - here.y,
      (z + half + 2) * step + 1,
    )
    if (!frustum.intersectsBox(bounds)) continue
    output[used++] = -x
    output[used++] = -z
    output[used++] = step
  }
  return used / 3
}

export function groundPatches(material, survey) {
  const nearby = localBounds(survey)
  const geo = gridPatch(half, 0)
  const surface = new T.Mesh(geo, material)
  const all = new Float32Array(origins),
    visible = new Float32Array(origins.length)
  const modelView = new T.Matrix4()
  // A second, tightly culled view through the S04 glass uses the same
  // material. Keep a single uniform slot across both instanced meshes.
  const patches = (material.uniforms.patches ??= { value: all })
  geo.instanceCount = all.length / 3
  surface.frustumCulled = false
  // Use the active camera, even on a zoom, orbit or mode-change frame.
  // Leave the full grid available to standalone renders of the survey.
  surface.onBeforeRender = (_renderer, _scene, camera) => {
    modelView.multiplyMatrices(camera.matrixWorldInverse, surface.matrixWorld)
    geo.instanceCount = selectPatches(
      visible,
      material.uniforms.here.value,
      camera.projectionMatrix,
      modelView,
      nearby(material.uniforms.here.value),
    )
    patches.value = visible
  }
  surface.onAfterRender = () => {
    patches.value = all
    geo.instanceCount = all.length / 3
  }
  return surface
}

// Buildings and both crown representations must sample these very same
// triangles, including the moving seam at the edge of each square ring.
export const postMorph = { start: 48, end: 62 }
export const groundPosts = /* glsl */ `
  // The regional texture is RG16F. On nearby triangles interpolate
  // decoded posts explicitly to avoid half-precision sampler rounding.
  float surveyPost(vec2 st){
    vec2 p=(st-atlas.xy)/${grid.step}. - .5;
    ivec2 i=ivec2(floor(p));
    vec2 uv=fract(p);
    return mix(
      mix(texelFetch(relief,i,0).r,texelFetch(relief,i+ivec2(1,0),0).r,uv.x),
      mix(texelFetch(relief,i+ivec2(0,1),0).r,texelFetch(relief,i+ivec2(1,1),0).r,uv.x),
      uv.y);
  }
  vec2 groundPost(vec2 cell, float stepSize, vec2 focus){
    vec2 d = abs(cell - focus / stepSize);
    // The entire hull stays inside the unmorphed 3 m grid, including
    // either tip at full speed on a 20× tick.
    float seam = smoothstep(${postMorph.start}., ${postMorph.end}., max(d.x,d.y));
    return mix(cell, floor(cell / 2.) * 2., seam) * stepSize;
  }
  float chartHeight(vec2 st, vec2 focus){
    float h=textureLod(relief,(st-atlas.xy)*atlas.zw,0.).r;
    vec2 delta=abs(st-focus);
    float r=max(delta.x,delta.y);
    if(r<330.) h=mix(surveyPost(st),h,smoothstep(174.,330.,r));
    return h;
  }
`
