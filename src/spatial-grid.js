// Sparse 4 m bins in the horizontal plane. Expand the inserted bounds by
// the query radius so each lookup reads exactly one bin, including at seams.
const step = 4
const empty = Object.freeze([])
export class SpatialGrid {
  rows = new Map()
  insert(value, left, right, bottom, top) {
    for (let i = Math.floor(left / step); i <= Math.floor(right / step); i++) {
      if (!this.rows.has(i)) this.rows.set(i, new Map())
      const row = this.rows.get(i)
      for (let j = Math.floor(bottom / step); j <= Math.floor(top / step); j++) {
        if (!row.has(j)) row.set(j, [])
        row.get(j).push(value)
      }
    }
  }
  at(x, y) {
    return this.rows.get(Math.floor(x / step))?.get(Math.floor(y / step)) ?? empty
  }
}
