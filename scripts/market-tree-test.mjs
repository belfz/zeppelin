import assert from 'node:assert/strict'
import { catalogue, categories, validateCatalogue } from '../src/passage/catalogue.js'
import { pictogram, sketch } from '../src/passage/market-art.js'
import { installations } from '../src/passage/installation.js'
import { drawing, heading } from '../src/passage/market-desk.js'
import { layout, neighbour } from '../src/passage/market-tree.js'
import { inventory, quotation } from '../src/passage/fitting.js'

validateCatalogue(catalogue, {
  art: (id) => pictogram(id).includes('class="pictogram"') && sketch(id).includes('class="etching"'),
  fitting: (id) => Object.hasOwn(installations, id),
})
for (const [id, frames] of Object.entries(installations)) {
  assert.ok(catalogue.some(item => item.fitting === id), 'Unused purchase shot for ' + id)
  assert.ok(frames.length >= 2)
  for (const [eye, aim, angle] of frames) {
    assert.equal(eye.length, 3)
    assert.equal(aim.length, 3)
    assert.ok([...eye, ...aim, angle].every(Number.isFinite) && angle > 0 && angle < 180)
    assert.notDeepEqual(eye, aim)
  }
}
const desk = heading('Airship Equipment Market', { port: 'seeburg' })
assert.doesNotMatch(desk, /role="tab|equipped/i)
assert.equal(desk.match(/id="market-panel"/g).length, 1)
const ship = { upgrades: { trim: null }, trades: [], balance: 0 }
const offers = new Map([...inventory(ship.upgrades)].map(([id, s]) => [
  id, quotation(ship, s, s.installed ? 'sell' : 'buy'),
]))
for (const name in categories) {
  const tree = layout(catalogue.filter((i) => i.category === name))
  const svg = drawing(tree, offers)
  const reached = new Set([tree.nodes[0]])
  for (const n of reached) {
    for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])
      reached.add(neighbour(tree.nodes, n, key))
  }
  assert.equal(reached.size, tree.nodes.length)
  for (const n of tree.nodes) {
    assert.ok(n.parents.every((p) => p.level < n.level))
    assert.ok(n.x >= 0.5 && n.x <= tree.width - 0.5)
    assert.ok(tree.nodes.every((m) => n === m || m.level !== n.level || Math.abs(n.x - m.x) >= 1))
    if (offers.get(n.item.id).revealed) continue
    for (const spoiler of [n.item.name, n.item.notes, 'data-item="' + n.item.id + '"'])
      assert.equal(svg.includes(spoiler), false)
  }
}
console.log('Verified 30 drawings, keyboard reachability and hidden details on all five trees.')
