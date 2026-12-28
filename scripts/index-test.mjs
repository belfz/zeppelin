import assert from 'node:assert/strict'
import * as T from 'three'
import { canStand } from '../src/walk.js'
import { obstructionTest } from '../src/obstruction.js'
import { SpatialGrid } from '../src/spatial-grid.js'

// Reference implementation from the pre-index walkthrough.
function original(nav, x, y, bridge = false) {
  const r = 0.28
  if (
    (bridge ? nav.bridge.walls : nav.walls).some(
      ([a, b, c, d]) => x > a - r && x < b + r && y > c - r && y < d + r,
    )
  )
    return false
  if (bridge) {
    const { center, lengthRadius, widthRadius } = nav.bridge
    return ((x - center) / (lengthRadius - r)) ** 2 + (y / (widthRadius - r)) ** 2 < 1
  }
  for (const item of nav.furniture) {
    const dx = x - item.x,
      dy = y - item.y
    if (item.radius !== undefined) {
      if (dx * dx + dy * dy < (item.radius + r) ** 2) return false
      continue
    }
    const c = Math.cos(item.angle),
      s = Math.sin(item.angle)
    const u = Math.max(0, Math.abs(dx * c + dy * s) - item.width / 2)
    const v = Math.max(0, Math.abs(dy * c - dx * s) - item.depth / 2)
    if (u * u + v * v < r * r) return false
  }
  const zone = nav.zones.find(([lo, hi]) => x >= lo && x < hi)
  if (!zone) return false
  const i = Math.floor(x) - 64
  const width = zone[2] ?? T.MathUtils.lerp(nav.widths[i][1], nav.widths[i + 1][1], x - Math.floor(x))
  return Math.abs(y) <= width - r
}

export function verifyIndex(nav) {
  const grid = new SpatialGrid()
  grid.insert('edge', -4, 4, -8, 0)
  assert.deepEqual(grid.at(-4, -8), ['edge'])
  assert.deepEqual(grid.at(4, 0), ['edge'])
  assert.deepEqual(grid.at(-8, -8), [])
  const reference = {
    ...nav,
    furniture: nav.furniture.concat(nav.doors.map((d) => ({ ...d, x: d.station + d.travel * d.open, angle: 0 }))),
  }
  let samples = 0
  for (const bridge of [true, false]) {
    for (let i = bridge ? 390 : 470; i <= (bridge ? 490 : 1750); i++)
      for (let j = bridge ? -24 : -160; j <= (bridge ? 24 : 160); j++) {
        const x = i / 10,
          y = j / 10
        assert.equal(canStand(nav, x, y, bridge), original(reference, x, y, bridge), 'Collision at ' + [x, y])
        samples++
      }
  }
  console.log('Matched original collision decisions at', samples, 'deck and bridge positions.')
  const ship = new T.Group()
  const blocked = obstructionTest(ship)
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 0, -1), 0, 1.8)
  ray.layers.enableAll()
  const lever = new T.Mesh(new T.BoxGeometry(0.1, 0.1, 0.1))
  lever.position.z = -1.75
  ship.add(lever)
  const target = new T.Mesh(
    new T.BoxGeometry(0.6, 1, 0.5, 8, 7, 9),
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
  )
  target.position.z = -0.85
  target.layers.set(4)
  assert.equal(blocked(ray, lever), false)
  ship.add(target)
  assert.equal(blocked(ray, lever), true)
  for (const geometry of [target.geometry, target.geometry.toNonIndexed()]) {
    target.geometry = geometry
    for (const side of [T.FrontSide, T.BackSide, T.DoubleSide]) {
      target.material.side = side
      for (let j = 0; j < 90; j++) {
        target.position.set(Math.sin(j), 0, -j * 0.03)
        target.rotation.y = j * 0.16
        target.scale.set(0.5 + j / 100, 0.8, 1.4)
        ship.updateMatrixWorld(true)
        assert.equal(blocked(ray, lever), ray.intersectObject(target, false).length > 0)
      }
    }
  }
  ship.remove(target)
  assert.equal(blocked(ray, lever), false)
  console.log('Matched full raycasting for moving, rotated, scaled, hidden-layer and removed blockers.')
}
