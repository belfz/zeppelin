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

  // Only instruments bypass the master. The raid blackout cuts both feeds.
  get powered() {
    return this.master && !this.tripped
  }

  // Boarding sets both switches once. Later throws persist in the
  // same saved circuit settings as every other room.
  prepareLounge() {
    this.setLevel('lounge', 1)
    this.setMaster(true)
  }

  supplied(id) {
    return id === 'instruments' ? !this.tripped : this.powered
  }

  setMaster(on) {
    if (typeof on !== 'boolean') throw new TypeError('Invalid master switch')
    if (on === this.master) return
    // Keep an interrupted run frozen through any number of lever throws.
    // A different final command takes effect before the supply returns.
    const cargo = !this.off.has('cargo')
    if (!on) this.cargoAtCut = cargo
    else if (cargo !== this.cargoAtCut) {
      this.litRows = cargo ? this.cargoRows.length : 0
      this.rowDelay = 0
    }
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
    return this.supplied(id) ? this.setting(id) : 0
  }

  // During reversal the switch request and the last live contactor can be
  // several beams apart. Interpolate only the light seen between beams.
  get cargoOutput() {
    return this.powered && this.litRows ? this.levels.get('cargo') : 0
  }

  cargoLightAt(station) {
    if (!this.cargoOutput || this.litRows === this.cargoRows.length) return this.cargoOutput
    const here = this.cargoRows[this.litRows - 1]
    const next = this.cargoRows[this.litRows]
    const t = Math.max(0, Math.min(1, (station - 125 - here) / (next - here)))
    return this.cargoOutput * (1 - t * t * (3 - 2 * t))
  }

  power(id) {
    const f = this.fixtures.get(id)
    if (!f) throw new Error('Unknown lamp ' + id)
    if (f.circuit !== 'cargo') return this.level(f.circuit)
    // The lever shows the command immediately. The lit section always
    // extends from the entrance to the last row that still has power.
    if (!this.litRows) return 0
    return f.position[0] <= this.cargoRows[this.litRows - 1] ? this.cargoOutput : 0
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
    // The animation reads the command directly. Leave lamp output and
    // reflection caches alone until the supply actually comes back.
    if (!this.supplied(id)) return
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
    const setting = this.setting(id)
    if (id === 'instruments') return this.setLevel(id, setting === 1 ? .24 : setting ? 0 : 1)
    this.setLevel(id, setting ? 0 : this.levels.get(id), true)
  }

  toJSON() {
    // The row count alone cannot tell a paused startup from a shutdown.
    const cargo = !this.off.has('cargo')
    return {
      version: 1,
      master: this.master,
      ...(!this.master && cargo !== this.cargoAtCut && { cargoAtCut: this.cargoAtCut }),
      levels: Object.fromEntries(this.levels),
      off: [...this.off],
    }
  }

  restore(state) {
    if (
      state?.version !== 1 ||
      (state.master !== undefined && typeof state.master !== 'boolean') ||
      (state.cargoAtCut !== undefined && typeof state.cargoAtCut !== 'boolean') ||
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
    this.cargoAtCut = state.cargoAtCut ?? !this.off.has('cargo')
    this.litRows = this.master ? next.litRows : this.cargoAtCut ? this.cargoRows.length : 0
    this.rowDelay = 0
    this.changed()
  }
}
