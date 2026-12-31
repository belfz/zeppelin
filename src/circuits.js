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
    this.master = true
    this.tripped = false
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
    // Ship X increases aft. Fixtures on the same transverse beam share a
    // contactor, including the gallery entrance at the last hold beam.
    this.cargoRows = [...new Set(fixtures.filter((f) => f.circuit === 'cargo').map((f) => f.position[0]))]
      .sort((a, b) => a - b)
    this.litRows = this.cargoRows.length
    this.rowDelay = 0
  }

  // The captain's switch and emergency breaker are in series. Neither
  // moves the room levers or advances the sequential cargo contactors.
  get powered() {
    return this.master && !this.tripped
  }

  setMaster(on) {
    if (typeof on !== 'boolean') throw new TypeError('Invalid master switch')
    if (on === this.master) return
    this.master = on
    this.changed()
  }

  blackout(active) {
    if (this.tripped === active) return
    this.tripped = active
    this.changed()
  }

  setting(id) {
    if (id === 'master') return Number(this.master)
    if (!this.groups.has(id)) throw new Error('Unknown circuit ' + id)
    return this.off.has(id) ? 0 : this.levels.get(id)
  }

  level(id) {
    return this.powered ? this.setting(id) : 0
  }

  power(id) {
    const f = this.fixtures.get(id)
    if (!f) throw new Error('Unknown lamp ' + id)
    // The lever shows the command immediately. The lit section always
    // extends from the entrance to the last row that still has power.
    if (!this.powered) return 0
    if (f.circuit === 'cargo')
      return this.litRows && f.position[0] <= this.cargoRows[this.litRows - 1] ? this.levels.get('cargo') : 0
    return this.level(f.circuit)
  }

  setLevel(id, value, sequence = false) {
    if (!this.groups.has(id) || !Number.isFinite(value) || value > 1 || (value !== 0 && value < this.groups.get(id).minimum))
      throw new RangeError('Invalid level for ' + id)
    if (this.setting(id) === value) return
    if (value === 0) this.off.add(id)
    else {
      this.off.delete(id)
      this.levels.set(id, value)
    }
    if (id === 'cargo') {
      if (sequence) {
        this.rowDelay = 0.08
        return
      }
      this.litRows = value ? this.cargoRows.length : 0
    }
    this.changed()
  }

  // Advance in real time. Reversing the switch simply moves the same
  // boundary in the opposite direction, with no pending timers or sounds.
  advance(dt, relay) {
    if (!this.powered) return
    const on = !this.off.has('cargo')
    const goal = on ? this.cargoRows.length : 0
    if (goal === this.litRows) return
    this.rowDelay -= dt
    if (this.rowDelay > 0) return
    while (this.rowDelay <= 0 && this.litRows !== goal) {
      const row = on ? this.litRows++ : --this.litRows
      relay?.(this.cargoRows[row] + 125, on)
      // Travel down the beams at 20 m/s. Gallery frames are closer together.
      const next = on ? row + 1 : row - 1
      if (this.litRows !== goal) this.rowDelay += Math.abs(this.cargoRows[next] - this.cargoRows[row]) / 20
    }
    this.changed({ sequencing: this.litRows !== goal })
  }

  // Three detents on the chart shelf. Ordinary room switches remain binary.
  toggle(id) {
    if (this.tripped) return
    if (id === 'master') return this.setMaster(!this.master)
    if (!this.master) return
    if (id === 'instruments') {
      const power = this.level(id)
      return this.setLevel(id, power === 1 ? .24 : power ? 0 : 1)
    }
    this.setLevel(id, this.level(id) ? 0 : this.levels.get(id), true)
  }

  toJSON() {
    return {
      version: 1,
      master: this.master,
      levels: Object.fromEntries(this.levels),
      off: [...this.off],
    }
  }

  restore(state) {
    if (
      state?.version !== 1 ||
      (state.master !== undefined && typeof state.master !== 'boolean') ||
      !state.levels ||
      typeof state.levels !== 'object' ||
      Array.isArray(state.levels) ||
      !Array.isArray(state.off)
    )
      throw new Error('Invalid circuit save')
    // Validate the entire save before changing the ship. Newly fitted circuits
    // absent from an older voyage start at their normal setting.
    const next = new Circuits({ circuits: [...this.groups.values()], fixtures: [...this.fixtures.values()] })
    for (const [id, value] of Object.entries(state.levels)) next.setLevel(id, value)
    for (const id of state.off) next.setLevel(id, 0)
    this.master = state.master ?? true
    this.levels = next.levels
    this.off = next.off
    this.litRows = next.litRows
    this.changed()
  }
}
