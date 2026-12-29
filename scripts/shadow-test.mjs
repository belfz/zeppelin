import assert from 'node:assert/strict'
import { BoxGeometry, Group, Mesh, Scene, Vector3 } from 'three'
import { batchCabins } from '../src/seating.js'
import { shipShadows } from '../src/ship-shadows.js'

// Model the same initialization order as makeWorld. A washstand is
// instanced for the main camera but keeps a separate original for mirrors.
for (const berthFirst of [true, false]) {
  const ship = new Group()
  const geometry = new BoxGeometry()
  const basin = new Mesh(geometry)
  basin.name = 'Room_1_washstand'
  basin.userData.passengerDeck = true
  const caseA = new Mesh(geometry)
  caseA.userData.consignment = 'A'
  ship.add(basin, caseA)
  const submissions = []
  const { projections, rebuild } = shipShadows(
    {
      capabilities: { maxTextureSize: 1024 },
      getRenderTarget: () => null,
      setRenderTarget() {},
      render(blockers) {
        let triangles = 0
        blockers.traverse((node) => {
          if (node.isMesh) triangles += (node.geometry.index.count / 3) * (node.count ?? 1)
        })
        submissions.push(triangles)
      },
    },
    ship,
  )
  batchCabins(ship, new Scene())
  if (berthFirst) rebuild()
  const draw = () => projections.hull.render(new Vector3(0, 1, 0), false)
  draw()
  draw() // Stable light, cached projection.
  ship.remove(caseA)
  rebuild()
  draw()
  ship.add(caseA)
  rebuild()
  draw()
  assert.deepEqual(submissions, [24, 12, 24])
}

// Only one physical leaf, even after changing freight. It must move the
// shadow with a fixed sun, and the cache must survive a paused frame.
{
  const ship = new Group()
  const pivot = new Group()
  pivot.userData.tailSurface = 'rudder'
  pivot.position.set(105.5, 9.32, 0)
  const blade = new Mesh(new BoxGeometry())
  blade.position.x = 6
  pivot.add(blade)
  ship.add(pivot)
  const angles = []
  const { projections, rebuild } = shipShadows(
    {
      capabilities: { maxTextureSize: 1024 },
      getRenderTarget: () => null,
      setRenderTarget() {},
      render(scene) {
        const positions = []
        scene.updateMatrixWorld()
        scene.traverse((node) => {
          if (!node.isMesh) return
          node.geometry.computeBoundingBox()
          positions.push(
            node.geometry.boundingBox.getCenter(new Vector3()).applyMatrix4(node.matrixWorld),
          )
        })
        assert.equal(positions.length, 1)
        angles.push(Math.round(1000 * positions[0].z))
      },
    },
    ship,
  )
  const draw = () => projections.hull.render(new Vector3(0, 1, 0), false)
  draw()
  pivot.rotation.y = Math.PI / 6
  draw()
  draw()
  rebuild()
  draw()
  pivot.rotation.y = -Math.PI / 6
  draw()
  pivot.rotation.y = 0
  draw()
  draw()
  assert.deepEqual(angles, [0, -3000, -3000, 3000, 0])
}
