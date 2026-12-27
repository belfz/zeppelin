// The saved state addresses stable IDs only. GPU slots and Blender export
// order are implementation details of a single version of the model.
function index(items) {
  const map = new Map()
  for (const item of items) {
    if (typeof item.id !== 'string' || !/^[a-z][a-z0-9.-]*$/.test(item.id) || map.has(item.id))
      throw new Error('Invalid or duplicate electrical ID ' + item.id)
    map.set(item.id, item)
  }
  return map
}
function vector(value) {
  return Array.isArray(value) && value.length === 3 && value.every(Number.isFinite)
}

export class Circuits {
  constructor({ circuits, fixtures }, changed = () => {}) {
    this.groups = index(circuits)
    this.fixtures = index(fixtures)
    this.changed = changed
    for (const { id, minimum } of circuits) {
      if (
        !Number.isFinite(minimum) ||
        !(minimum > 0 && minimum <= 1) ||
        !fixtures.some((f) => f.circuit === id)
      )
        throw new Error('Invalid or empty circuit ' + id)
    }
    for (const f of fixtures) {
      if (
        this.groups.has(f.id) ||
        !this.groups.has(f.circuit) ||
        !vector(f.position) ||
        !vector(f.direction) ||
        Math.abs(Math.hypot(...f.direction) - 1) > 0.0001 ||
        !/^[0-9a-f]{6}$/.test(f.color) ||
        ![f.beam, f.output, f.reach].every((v) => Number.isFinite(v) && v > 0) ||
        f.beam > 360
      )
        throw new Error('Invalid fixture ' + f.id)
    }
    this.levels = new Map(circuits.map((c) => [c.id, 1]))
    this.off = new Set()
    this.disabled = new Set()
  }

  level(id) {
    if (!this.groups.has(id)) throw new Error('Unknown circuit ' + id)
    return this.off.has(id) ? 0 : this.levels.get(id)
  }

  power(id) {
    const f = this.fixtures.get(id)
    if (!f) throw new Error('Unknown lamp ' + id)
    return this.disabled.has(id) ? 0 : this.level(f.circuit)
  }

  setLevel(id, value) {
    if (!Number.isFinite(value) || value > 1 || (value !== 0 && !(value >= this.groups.get(id)?.minimum)))
      throw new RangeError('Invalid level for ' + id)
    if (this.level(id) === value) return
    if (value === 0) this.off.add(id)
    else {
      this.off.delete(id)
      this.levels.set(id, value)
    }
    this.changed()
  }

  toggle(id) {
    this.setLevel(id, this.level(id) ? 0 : this.levels.get(id))
  }

  setFixture(id, on) {
    if (!this.fixtures.has(id) || typeof on !== 'boolean') throw new Error('Invalid lamp command')
    if (this.disabled.has(id) === !on) return
    if (on) this.disabled.delete(id)
    else this.disabled.add(id)
    this.changed()
  }

  toJSON() {
    return {
      version: 1,
      levels: Object.fromEntries(this.levels),
      off: [...this.off],
      disabled: [...this.disabled],
    }
  }

  restore(state) {
    if (
      state?.version !== 1 ||
      !state.levels ||
      typeof state.levels !== 'object' ||
      Array.isArray(state.levels) ||
      !Array.isArray(state.off) ||
      !Array.isArray(state.disabled)
    )
      throw new Error('Invalid circuit save')
    // Validate the entire save before changing the ship. Newly fitted circuits
    // absent from an older voyage start at their normal setting.
    const next = new Circuits({ circuits: [...this.groups.values()], fixtures: [...this.fixtures.values()] })
    for (const [id, value] of Object.entries(state.levels)) next.setLevel(id, value)
    for (const id of state.off) next.setLevel(id, 0)
    for (const id of state.disabled) next.setFixture(id, false)
    this.levels = next.levels
    this.off = next.off
    this.disabled = next.disabled
    this.changed()
  }
}
