import * as T from 'three'
import { terrain } from './dispatch-fixture.mjs'
import { settlementSites } from '../src/passage/woodlots.js'
import { villages } from '../src/passage/villages.js'
import { civicSquares } from '../src/passage/basin.js'
import { lanes } from '../src/passage/lanes.js'

export const bytes = new Uint8Array(512 * 512 * 4)
let seed = 375967
for (let i = 0; i < bytes.length; i++) {
  seed ^= seed << 13
  seed ^= seed >>> 17
  seed ^= seed << 5
  bytes[i] = seed & 255
}

// Use the same chart, painter and instance batches as a real passage.
// The canvas is a destination only. basin-test checks the drawing commands.
const noop = () => {}
const canvas = {
  getContext: () => ({
    save: noop,
    restore: noop,
    translate: noop,
    scale: noop,
    rotate: noop,
    fillRect: noop,
    beginPath: noop,
    moveTo: noop,
    lineTo: noop,
    stroke: noop,
  }),
}

export function settlementFixture() {
  const sites = settlementSites(),
    root = new T.Group()
  const streets = [],
    squares = [],
    candidates = [...civicSquares]
  const plots = lanes(terrain.survey)
  const uniforms = { grain: { value: { image: { data: bytes } } }, basin: {} }
  for (const [name, records] of [
    ['street', streets],
    ['square', squares],
  ]) {
    const place = sites[name]
    sites[name] = (...args) => {
      records.push(args)
      place(...args)
    }
  }
  const old = globalThis.document
  let update
  try {
    globalThis.document = { createElement: () => canvas }
    update = villages(root, terrain, uniforms, sites, undefined, {
      village(plan, houses) {
        const { s, t, big, squares } = plan
        if (houses.length >= 2) candidates.push({ s, t, big, green: squares[0] })
        plots.village(plan, houses)
      },
    })
  } finally {
    if (old === undefined) delete globalThis.document
    else globalThis.document = old
  }
  const blocks = root.getObjectByName('Valley settlements')
  const batches = []
  for (const sector of blocks.children.filter((q) => q.isGroup))
    for (const mesh of sector.children) {
      if (!mesh.isInstancedMesh || mesh === sector.userData.shade || mesh.material.defines.FIR)
        continue
      batches.push({ origin: -sector.position.x, data: mesh.instanceMatrix.array, mesh })
    }
  return { sites, root, update, streets, squares, candidates, plots, blocks, batches }
}
export const landscape = settlementFixture()
