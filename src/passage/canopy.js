import * as T from 'three'
import { boughs } from './boughs.js'
import { maxDisplacement } from './local-relief.js'

// One registry per form. Keep references into the existing far instance
// buffers. A root within reach must belong to one of nine adjacent squares.
const span = 4096,
  reach = 3328,
  threshold = 64
const bin = (x) => Math.floor(x / span)
const address = (i, j) => i * 256 + j
const viewport = new T.Vector4()
const focus = (renderer, camera) =>
  0.5 * renderer.getCurrentViewport(viewport).w * camera.projectionMatrix.elements[5]

function inventory() {
  const cells = new Map()
  function add(s, t, record) {
    const x = bin(s),
      z = bin(t)
    const key = address(x, z)
    const ids = cells.get(key)
    if (ids) ids.push(record)
    else cells.set(key, [record])
  }
  function capacity() {
    // Count each populated square once, including diagonals and empty
    // neighbours. The densest neighbourhood sets the size for all visits.
    const counts = new Map()
    let maximum = 1
    for (const [key, ids] of cells) {
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const adjacent = key + address(i, j)
          const n = (counts.get(adjacent) ?? 0) + ids.length
          counts.set(adjacent, n)
          maximum = Math.max(n, maximum)
        }
    }
    return maximum
  }
  return { add, cells, capacity }
}

// Resolve overlaps after every sector has recorded its houses. Trees are
// last in the shadow batch, so rejected saplings leave no shadow behind.
export function sortTrees(sectors, sites) {
  const kits = Array.from({ length: 4 }, inventory)
  for (const [sector, { origin, mesh, ground, start }] of sectors.entries()) {
    const data = mesh.instanceMatrix.array
    const paint = mesh.instanceColor.array
    let used = 0
    for (let n = 0; n < mesh.count; n++) {
      const row = n * 16
      const w = Math.sqrt(data[row] * data[row] + data[row + 2] * data[row + 2])
      const s = origin - data[row + 12],
        t = -data[row + 14]
      if (!sites.claim(s, t, w)) continue
      if (used < n) {
        data.copyWithin(used * 16, row, row + 16)
        paint.copyWithin(used * 3, n * 3, n * 3 + 3)
      }
      const breadth = w / data[used * 16 + 5]
      const form = breadth < 0.425 ? 0 : breadth < 0.546 ? 1 : breadth < 0.692 ? 2 : 3
      kits[form].add(s, t, sector * 65536 + used++)
    }
    mesh.count = used
    ground.count = start + used
    ground.instanceMatrix.array.set(data.subarray(0, used * 16), start * 16)
  }
  // Trim unused tails once, before the first upload. The temporary
  // capacity includes the trees just rejected in neighbouring districts.
  for (const sector of sectors)
    for (const object of [sector.mesh, sector.ground]) {
      for (const field of ['instanceMatrix', 'instanceColor']) {
        const a = object[field]
        if (a.count - object.count < 64) continue
        object[field] = new T.InstancedBufferAttribute(
          a.array.slice(0, object.count * a.itemSize),
          a.itemSize,
          a.normalized,
        )
      }
    }
  return kits
}

// The cockpit, orbit and 7× views all settle after the scenery update.
// Select the actual camera's frustum before drawing. The compact texture is
// uploaded only on a change of membership or origin, and never grows.
function closeTrees(form, kit, sectors, material) {
  const geo = boughs(form)
  const mesh = new T.Mesh(geo, material)
  mesh.name = ['Silver spruce', 'Norway spruce', 'Larch', 'Broadleaf'][form]
  mesh.frustumCulled = false
  const capacity = kit.capacity()
  const rows = Math.ceil(capacity / 128)
  const data = new Float32Array(rows * 256 * 4)
  const book = new T.DataTexture(data, 256, rows, T.RGBAFormat, T.FloatType)
  book.needsUpdate = true
  material.uniforms.nearTrees = { value: book }
  const cache = new Uint32Array(capacity)
  const clip = new T.Matrix4(),
    inverse = new T.Matrix4(),
    eye = new T.Vector3(),
    frustum = new T.Frustum()
  const crown = new T.Sphere()
  let lastX, lastZ
  mesh.onBeforeRender = (renderer, scene, camera) => {
    const focal = focus(renderer, camera)
    material.uniforms.focalLength.value = focal
    clip.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld)
    eye.setFromMatrixPosition(inverse.copy(clip).invert())
    frustum.setFromProjectionMatrix(clip.premultiply(camera.projectionMatrix))
    const { x, z } = mesh.position
    const i = bin(-x - eye.x),
      j = bin(-z - eye.z)
    let used = 0
    let changed = x !== lastX || z !== lastZ
    lastX = x
    lastZ = z
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++) {
        const ids = kit.cells.get(address(a, b))
        if (!ids) continue
        for (const id of ids) {
          const { origin, mesh: far } = sectors[id >>> 16]
          const n = id & 65535,
            row = n * 16
          const src = far.instanceMatrix.array
          const h = src[row + 5]
          const u = src[row + 12] - origin - x,
            v = src[row + 14] - z,
            base = src[row + 13]
          const limit = Math.min(reach, (focal * h) / threshold) + maxDisplacement + 1
          crown.center.set(u, base + h * 0.5, v)
          if (eye.distanceToSquared(crown.center) > limit * limit) continue
          crown.radius = h + maxDisplacement + 1
          if (!frustum.intersectsSphere(crown)) continue
          if (!changed && used < geo.instanceCount && cache[used] === id) {
            used++
            continue
          }
          changed = true
          cache[used] = id
          const at = used++ * 8
          data[at] = u
          // The original survey matrix stays untouched. This ID selects the
          // same moving terrain triangle as the distant stem and its shadow.
          data[at + 1] = far.userData.firstSite + n
          data[at + 2] = v
          data[at + 3] = h
          data[at + 4] = src[row]
          data[at + 5] = src[row + 2]
          data[at + 6] =
            Math.hypot(src[row + 8], src[row + 10]) / Math.hypot(src[row], src[row + 2])
          const colour = far.instanceColor.array
          data[at + 7] =
            Math.round(colour[n * 3] * 255) * 65536 +
            Math.round(colour[n * 3 + 1] * 255) * 256 +
            Math.round(colour[n * 3 + 2] * 255)
        }
      }
    geo.instanceCount = used
    if (used && changed) book.needsUpdate = true
  }
  return mesh
}

export function canopy(parent, sectors, sites, leaves, createMaterial) {
  const kits = sortTrees(sectors, sites)
  leaves.onBeforeRender = (renderer, scene, camera) => {
    leaves.uniforms.focalLength.value = focus(renderer, camera)
  }
  const models = kits.map((kit, form) => closeTrees(form, kit, sectors, createMaterial()))
  parent.add(...models)
  return ({ s, t }) => {
    // Keep instance translations small even at the opposite end of the map.
    for (const mesh of models) mesh.position.set(-bin(s) * span, 0, -bin(t) * span)
  }
}

// Reconstruct the same yaw, aspect and palette as the 16-triangle model.
export const nearMatrix = /*glsl*/ `
  ivec2 at=ivec2((gl_InstanceID&127)*2,gl_InstanceID>>7);
  vec4 site=texelFetch(nearTrees,at,0);
  int siteIndex=int(site.y);
  site.y=0.;
  vec4 yaw=texelFetch(nearTrees,at+ivec2(1,0),0);
  mat4 instanceMatrix=mat4(vec4(yaw.x,0.,yaw.y,0.), vec4(0.,site.w,0.,0.),
    vec4(-yaw.y*yaw.z,0.,yaw.x*yaw.z,0.), vec4(site.xyz,1.));
  uint pigment=uint(yaw.w);
  vec3 instanceColor=vec3(pigment>>16,(pigment>>8)&255u,pigment&255u)/255.;
`

export const transition = /*glsl*/ `
  vec4 centre=instanceMatrix[3];
  centre.y+=.5*basis[1].y+lift;
  float metres=max(.01,length((modelViewMatrix*centre).xyz));
  float pixels=focalLength*basis[1].y/metres;
  fine=smoothstep(${threshold}.,122.,pixels)*(1.-smoothstep(2310.,${reach}.,metres));
  #ifdef BOUGH
    if (fine<=0.) {gl_Position=vec4(0.,0.,2.,1.);return;}
  #else
    if (fine>=1.) {gl_Position=vec4(0.,0.,2.,1.);return;}
  #endif
`

// A complementary screen mask gives each pixel to exactly one version,
// with depth writes in both passes and no alpha-blended foliage.
export const handover = /*glsl*/ `
  if(fine>0. && fine<1.) {
    float q=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    #ifdef BOUGH
      if(q>=fine)discard;
    #else
      if(q<fine)discard;
    #endif
  }
`
