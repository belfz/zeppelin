import { CatmullRomCurve3, DoubleSide, PlaneGeometry, TubeGeometry, Vector3 } from 'three'
import { bench } from '../passage/hardware.js'

// Lay sheet and edge mouldings directly on the coachwork, wing or fuselage.
// The shop batches a whole kit into one draw per finish, including the studs.
export function metalwork(name) {
  const shop = bench(name)
  function sheet(at, colour, across = 8, high = 6, kind = 'paint') {
    const g = new PlaneGeometry(1, 1, across, high)
    for (let j = 0, i = 0; j <= high; j++)
      for (let k = 0; k <= across; k++)
        g.attributes.position.setXYZ(i++, ...at(k / across, j / high))
    g.computeVertexNormals()
    shop.paint(g, [0, 0, 0], colour, kind)
  }
  // Return a folded edge to the underlying surface. Give the two bevels
  // their own rows so reflected light picks up the outline at a distance.
  function plate(at, depth, colour, across = 8, high = 6) {
    const inset = (i, n) => i === 0 || i === n ? i / n
      : i === 1 ? 0.012 : i === n - 1 ? 0.988 : 0.038 + 0.924 * (i - 2) / (n - 4)
    sheet((u, v) => {
      const x = Math.round(u * across), y = Math.round(v * high)
      const rim = Math.min(x, across - x, y, high - y)
      const t = inset(y, high)
      const trim = 0.6 * Math.max(0, 0.09 - Math.min(t, 1 - t))
      return at(trim + (1 - 2 * trim) * inset(x, across), t, rim === 0 ? 0 : rim === 1 ? 0.78 * depth : depth)
    }, colour, across, high)
  }
  function bead(at, radius, colour, count = 8, kind = 'alloy') {
    const path = Array.from({ length: count + 1 }, (_, i) => new Vector3(...at(i / count)))
    const tube = new TubeGeometry(new CatmullRomCurve3(path), count, radius, 6)
    shop.paint(tube, [0, 0, 0], colour, kind)
  }
  function stud(a, b, r, colour) {
    const mid = a.map((v, i) => v + (b[i] - v) * 0.6)
    shop.rod(a, mid, r * 1.44, 0x172327, 'alloy', 8)
    shop.rod(mid, b, r, colour, 'alloy', 6)
  }
  function finish() {
    const root = shop.finish()
    for (const mesh of root.children) mesh.material.side = DoubleSide
    return root
  }
  return { ...shop, sheet, plate, bead, stud, finish }
}
