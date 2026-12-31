import * as T from 'three'
import { groundStep, maximumHeight } from './relief.js'

// A single, reusable square of two triangles per cell. The diagonal must
// agree with the floor checked by the flight and docking code. Real steps
// in Z identify the fixed-size reflection and drop-sight grids.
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
// covered by the previous level. All 88 fit in one WebGL 2 uniform array.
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

function selectPatches(output, here, projection, modelView) {
  frustum.setFromProjectionMatrix(clip.multiplyMatrices(projection, modelView))
  // The shader clamps depth to keep distant mountains in front of the
  // sky, even when the main camera's far plane is close to the vessel.
  frustum.planes[4].constant = Infinity
  let used = 0
  for (let i = 0; i < origins.length; i += 3) {
    const x = -origins[i],
      z = -origins[i + 1],
      step = origins[i + 2]
    bounds.min.set((x - half) * step - 1, -here.y - 1, (z - half) * step - 1)
    bounds.max.set((x + half + 2) * step + 1, maximumHeight + 1 - here.y, (z + half + 2) * step + 1)
    if (!frustum.intersectsBox(bounds)) continue
    output[used++] = -x
    output[used++] = -z
    output[used++] = step
  }
  return used / 3
}

export function groundPatches(material) {
  const geo = gridPatch(half, 0)
  const surface = new T.Mesh(geo, material)
  const all = new Float32Array(origins),
    visible = new Float32Array(origins.length)
  const modelView = new T.Matrix4()
  const patches = { value: all }
  material.uniforms.patches = patches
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
    )
    patches.value = visible
  }
  surface.onAfterRender = () => {
    patches.value = all
    geo.instanceCount = all.length / 3
  }
  return surface
}
