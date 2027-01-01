import { holdOcclusion } from './hold-occlusion.js'
import { depthBatches } from './depth-batches.js'
import * as T from 'three'

// Heading is already in the horizontal sky solution. Take the inverse of the
// ship's nose-up and starboard-down rotations, in that order, for all sky rays.
export function attitude({ pitch, roll }) {
  return new T.Quaternion().setFromEuler(
    new T.Euler(T.MathUtils.degToRad(roll), 0, T.MathUtils.degToRad(pitch), 'XYZ'),
  )
}

// The visibility of the inspection layers must never open the physical hull.
// Depth-only instances share vertex buffers, including the actual window holes.
export function shipShadows(renderer, ship) {
  const opaque = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide })
  const blockers = new T.Scene()
  const hold = holdOcclusion(ship, blockers, opaque)
  const stats = { projections: 0 }
  const projections = {}
  // Keep the four leaves out of the fixed joins. Combine their material
  // groups in hinge space once, so steering only changes four transforms.
  const leaves = []
  for (const root of ship.children) {
    if (!root.userData.tailSurface) continue
    const proxy = new T.Group()
    proxy.position.copy(root.position)
    if (root.isMesh) proxy.add(new T.Mesh(root.geometry, opaque))
    else depthBatches(root, proxy, opaque, () => true)
    blockers.add(proxy)
    leaves.push({ root, proxy })
  }
  function steer() {
    let dirty = false
    for (const { root, proxy } of leaves) {
      // 0.3° is ~4 cm at the tip, less than one broad-map texel.
      if (Math.abs(root.quaternion.dot(proxy.quaternion)) > 0.9999965) continue
      proxy.quaternion.copy(root.quaternion)
      dirty = true
    }
    return dirty
  }
  function region(name, width, height, centre, extent, bias) {
    const scale = Math.min(1, renderer.capabilities.maxTextureSize / width)
    const depth = new T.DepthTexture(width * scale, height * scale)
    depth.compareFunction = T.LessEqualCompare
    depth.minFilter = depth.magFilter = T.LinearFilter
    const target = new T.WebGLRenderTarget(depth.image.width, depth.image.height, {
      format: T.RedFormat,
      depthTexture: depth,
    })
    const camera = new T.OrthographicCamera()
    const projection = new T.Matrix4()
    const last = new T.Vector3()
    let lastManual,
      shutters = -1,
      revision = -1
    const uniforms = {
      lightProjection: { value: projection },
      deckDepth: { value: depth },
      shadowOffset: { value: new T.Vector2() },
    }
    // A coarser angle on the 250 m hull avoids rebuilding the broad map
    // for every small helm movement. Keep the fine deck and cockpit threshold.
    const tolerance = name === 'hull' ? 0.000007 : 0.00000075
    function render(direction, manual, near = true) {
      if (!structure) rebuild()
      // The broad map draws first. The fine maps for the enclosed bridge
      // and saloon can keep their independent light-direction caches.
      const deflected = name === 'hull' && steer()
      if (
        !deflected &&
        (name !== 'hull' || shutters === hold.revision) &&
        revision === generation &&
        manual === lastManual &&
        last.distanceToSquared(direction) < (near ? tolerance : 0.0027)
      )
        return
      shutters = hold.revision
      lastManual = manual
      last.copy(direction)
      revision = generation
      // Fit an orthographic box to the receiver in the light's basis. Keep
      // enough upstream depth for the nose and tail even at grazing incidence.
      camera.layers.set(manual ? 1 : 0)
      camera.up.set(0, 1, 0)
      if (Math.abs(direction.y) > 0.995) camera.up.set(0, 0, 1)
      camera.position.copy(centre).addScaledVector(direction, manual ? 29 : 225)
      camera.lookAt(centre)
      camera.updateMatrixWorld()
      const m = camera.matrixWorld.elements
      const span = (i) =>
        Math.abs(m[i]) * extent.x + Math.abs(m[i + 1]) * extent.y + Math.abs(m[i + 2]) * extent.z
      camera.right = manual ? 21 : span(0)
      camera.left = -camera.right
      camera.top = manual ? 5.8 : span(4)
      camera.bottom = -camera.top
      camera.near = 0.2
      camera.far = manual ? 58 : 225 + span(8) + 1
      camera.updateProjectionMatrix()
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      uniforms.shadowOffset.value.set(
        manual ? 0.018 : bias / scale,
        manual ? 0.00012 : (bias * 0.28) / camera.far,
      )
      const previous = renderer.getRenderTarget()
      renderer.setRenderTarget(target)
      renderer.render(blockers, camera)
      renderer.setRenderTarget(previous)
      stats.projections++
    }
    projections[name] = { uniforms, render }
  }
  const v = (x, y, z) => new T.Vector3(x, y, z)
  region('hull', 2048, 1024, v(0, 0, 0), v(126, 26, 26), 0.145)
  region('deck', 4096, 2048, v(-46, -14.5, 0), v(16, 2, 17), 0.018)
  region('bridge', 1024, 1024, v(-81, -18, 0), v(7, 4, 3), 0.016)

  // Cargo moves and the yard folds the stairs on every trip. Neither
  // operation changes the framework, kitchens or cabins. Keep their joined
  // vertex buffers alive. Runtime fittings belong with the changeable set.
  const fixed = new T.Group(),
    moving = new T.Group()
  blockers.add(fixed, moving)
  let structure
  let generation = 0
  function rebuild() {
    // Cabin mirrors replace the original fittings with linked instances
    // after the materials are prepared. Freeze the structure only at the
    // first berth update or render, or both sets will cast the same shadows.
    if (!structure) {
      structure = new Set(
        ship.children.filter(({ userData }) => !userData.consignment && !userData.accessPart),
      )
      depthBatches(ship, fixed, opaque, (root) => structure.has(root) && !root.userData.tailSurface)
    }
    generation++
    depthBatches(ship, moving, opaque, (root) => !structure.has(root))
  }
  return { projections, rebuild, stats, hold }
}
