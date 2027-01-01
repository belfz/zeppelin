import assert from 'node:assert/strict'
import { catalogue, categories, validateCatalogue } from '../src/passage/catalogue.js'
import { pictogram, sketch } from '../src/passage/market-art.js'
import { drawing } from '../src/passage/market-desk.js'
import { layout, neighbour } from '../src/passage/market-tree.js'
import { inventory, quotation } from '../src/passage/fitting.js'

validateCatalogue(catalogue, {
  art: (id) => pictogram(id).includes('class="pictogram"') && sketch(id).includes('class="etching"'),
  fitting: (id) => catalogue.some((part) => part.id === id),
})
const ship = { upgrades: { trim: null }, trades: [], balance: 0 }
const offers = new Map([...inventory(ship.upgrades)].map(([id, s]) => [
  id, quotation(ship, s, s.installed ? 'sell' : 'buy'),
]))
for (const name in categories) {
  const tree = layout(catalogue.filter((i) => i.category === name))
  const svg = drawing(tree, offers, false)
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
