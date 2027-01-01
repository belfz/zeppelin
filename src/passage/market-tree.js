// A topological rank is a row, counted from the bottom. No coordinates or
// availability enter the catalogue. A component keeps its own lanes, so a
// fork in one path can never run through an independent tree beside it.
export function layout(items) {
  const nodes = items.map((item, index) => ({ index, item, parents: [], children: [] }))
  const byId = new Map(nodes.map((n) => [n.item.id, n]))
  function connect(n) {
    if (n.level != null) return n.level
    n.parents = n.item.requires.map((id) => byId.get(id)).filter(Boolean)
    for (const p of n.parents) p.children.push(n)
    return (n.level = Math.max(0, ...n.parents.map((p) => connect(p) + 1)))
  }
  const height = 1 + Math.max(...nodes.map(connect))
  const placed = new Set()
  let width = 0
  for (const root of nodes.filter((n) => !n.level)) {
    if (placed.has(root)) continue
    const rows = new Map()
    function add(n) {
      if (placed.has(n)) return
      placed.add(n)
      if (!rows.has(n.level)) rows.set(n.level, [])
      rows.get(n.level).push(n)
      for (const next of [...n.parents, ...n.children]) add(next)
    }
    add(root)
    const group = [...rows.values()]
    const centre = (relatives) => relatives.reduce((sum, r) => sum + r.x, 0) / relatives.length
    // Keep siblings in catalogue order. Alternate up and down to bring each
    // join or fork close to its neighbours without squeezing out a sibling.
    for (const row of group) {
      row.sort((a, b) => a.index - b.index)
      row.forEach((n, i) => (n.x = i))
    }
    for (let pass = 0; pass < 8; pass++) {
      for (const row of group) {
        const neighbours = (n) => [...n.parents, ...n.children]
        if (!neighbours(row[0]).length) continue
        row.sort((a, b) => centre(neighbours(a)) - centre(neighbours(b)))
        const desired = row.map((n) => centre(neighbours(n)))
        let last = -Infinity
        row.forEach((n, i) => (last = n.x = Math.max(desired[i], last + 1)))
        const shift = centre(row) - desired.reduce((a, b) => a + b, 0) / row.length
        for (const n of row) n.x -= shift
      }
      group.reverse()
    }
    const columns = group.flat().map((n) => n.x)
    const left = Math.min(...columns)
    for (const n of group.flat()) n.x = width + 0.5 + Math.round((n.x - left) * 4) / 4
    width += 1 + Math.round((Math.max(...columns) - left) * 4) / 4
  }
  return { nodes, width, height }
}

export function neighbour(nodes, from, key) {
  const step = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: 1, ArrowDown: -1 }[key]
  const horizontal = key === 'ArrowRight' || key === 'ArrowLeft'
  const vertical = key === 'ArrowUp' || key === 'ArrowDown'
  if (key === 'Home' || key === 'End') {
    const row = nodes.filter((n) => n.level === from.level).sort((a, b) => a.x - b.x)
    return key === 'Home' ? row[0] : row.at(-1)
  }
  if (!horizontal && !vertical) return
  const candidates = nodes.filter((n) =>
    horizontal ? n.level === from.level && (n.x - from.x) * step > 0 : (n.level - from.level) * step > 0,
  )
  const linked = step > 0 ? from.children : from.parents
  const cost = (n) =>
    Math.abs(n.x - from.x) + 10 * Math.abs(n.level - from.level) - (vertical && linked.includes(n) ? 5 : 0)
  return candidates.sort((a, b) => cost(a) - cost(b))[0] || from
}

// SVG uses 120 units per lane and per row. The strokes remain device-sized
// as the frame adapts to a shorter window. No fitting names in connectors.
export function wiring(tree, states) {
  const { nodes, width, height } = tree
  const line = [], junctions = []
  const x = (n) => Math.round(n.x * 120)
  const y = (n) => (height - n.level - 0.5) * 120
  const stroke = (n) => states.get(n.item.id).installed ? 'live' : 'idle'
  // A caption hangs under each tile. Route the junction just below that
  // caption, including on laptop screens and when the tree has to scroll.
  const link = (a, b, px, py, bend) => {
    const radius = Math.min(7, Math.abs(a - px) / 2)
    if (!radius) return `M${px} ${py} V${b}`
    const dx = radius * Math.sign(a - px)
    return `M${px} ${py} V${bend+radius} Q${px} ${bend} ${px+dx} ${bend}
      H${a-dx} Q${a} ${bend} ${a} ${bend-radius} V${b}`
  }
  const forks = new Map()
  for (const n of nodes) {
    const a = x(n), b = y(n), bend = b + 70
    for (const p of n.parents) {
      const px = x(p), py = y(p)
      let path = link(a, b, px, py, bend)
      if (n.level > p.level + 1) {
        // A prerequisite several rows below travels around intermediate
        // tiles, even if a future branch moves the next row sideways.
        const lane = a < width * 60 ? 12 : width * 120 - 12
        path = link(lane, bend, px, py, py - 50) + link(a, b, lane, bend + 7, bend)
      }
      line.push(`<path class="${stroke(p)}" d="${path}"/>`)
    }
    const lit = n.parents.every((p) => stroke(p) === 'live')
    if (n.parents.length > 1)
      junctions.push(`<path class="join ${lit ? 'live' : 'idle'}" d="M${a} ${bend-5}l5 5-5 5-5-5Z"/>`)
    if (n.item.exclusive) {
      const key = n.item.exclusive
      if (!forks.has(key)) forks.set(key, [])
      forks.get(key).push(n)
    }
  }
  for (const choices of forks.values()) {
    if (choices.length < 2) continue
    const mid = choices.reduce((sum, n) => sum + x(n), 0) / choices.length
    const lit = choices.every((n) => n.parents.every((p) => stroke(p) === 'live'))
    junctions.push(`<g class="fork ${lit ? 'live' : 'idle'}" transform="translate(${mid} ${y(choices[0])+70})">
      <rect x="-14" y="-8" width="28" height="16" rx="8"/><text y="3.5">OR</text></g>`)
  }
  return `<svg class="wiring" viewBox="0 0 ${width*120} ${height*120}" preserveAspectRatio="none"
    aria-hidden="true">${line.join('')}${junctions.join('')}</svg>`
}
