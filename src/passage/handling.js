import { commitPlacement, marks, preview } from './stowage.js'
import { weigh } from './trim.js'
import { clamp, mix, ramp } from './route.js'

// A reversible path through S04. The under-skid drive accepts the load on
// the outboard pad and runs down the centre lane, clear of the rail and
// the operator. Coordinates refer to the bottom of the case. Turn is in
// quarter-revolutions so that a pad can change orientation unambiguously.
export const runner = 0.19
export const quarter = (item) => item.rotation + (item.y < 0 ? 2 : 0)
function stops(access, item) {
  const [x, y, z] = access.loading
  const [, park, deck] = access.secured
  const height = access.hookHeight
  const arrive = !!item.bay
  const start = {
    x: arrive ? item.x : x,
    y: arrive ? item.y : y,
    z: arrive ? deck : z,
    turn: quarter(item),
    trolley: park,
    hook: -11.2,
    sling: 0,
    wheels: 0,
  }
  const keys = [{ label: 'Ready', time: 0, value: start }]
  const add = (label, dt, props) => {
    const last = keys.at(-1)
    keys.push({ label, time: last.time + dt, value: { ...last.value, ...props } })
  }
  if (!arrive) {
    add('Positioning tackle', 0.86, { trolley: y })
    add('Paying out', 2.45, { hook: z + height, sling: 1 })
    add('Taking the strain', 0.34, {})
    add('Raising from the quay', 3.65, { hook: access.transfer + height, z: access.transfer })
  } else {
    add('Releasing deck stops', 0.9, { z: deck + runner, wheels: 1 })
  }
  const raised = keys.at(-1).time
  function aim(spot) {
    keys.splice(keys.findIndex((k) => k.time === raised) + 1)
    if (!arrive) {
      add('Traversing outboard', 1.25, { trolley: park, y: park })
      add('Lowering onto rollers', 1.21, { z: deck + runner, hook: deck + runner + height, wheels: 1 })
      add('Retracting the hook', 1.1, { hook: -11.2, sling: 0 })
      add('Clearing the well', 1.13, { x: 128.15 })
    }
    const p = keys.at(-1).value
    add('Entering the centre lane', Math.abs(p.y) / 3 + 0.36, { y: 0 })
    const rotation = quarter(spot)
    const turns = ((rotation - p.turn + 6) % 4) - 2
    if (turns) add('Turning the pallet', 0.63 + 0.33 * Math.abs(turns), { turn: p.turn + turns })
    if (p.x !== spot.x)
      add('Transferring to ' + spot.bay, Math.abs(spot.x - p.x) / 3.4 + 0.68, { x: spot.x })
    add('Entering ' + spot.bay, 1.63, { y: spot.y })
    add('Setting the deck stops', 0.69, { z: deck, wheels: 0 })
  }
  return { keys, raised, aim }
}

export class Handling {
  constructor(plan, access, run, player) {
    this.plan = plan
    this.access = access
    this.run = run
    this.player = player
    this.choose(run.freight.find((item) => !item.bay)?.id || run.freight[0].id)
  }
  choose(id) {
    if (this.stage && !['idle', 'done', 'cancelled'].includes(this.stage)) return false
    this.item = this.run.freight.find((f) => f.id === id)
    const { bay, rotation } = this.item
    this.bay = bay || 'P03'
    this.rotation = rotation
    this.stage = 'idle'
    this.time = 0
    this.path = stops(this.access, this.item)
    this.reason = ''
    return true
  }
  get goal() {
    const test = preview(this.plan, this.run.freight, this.item.id, this.bay, this.rotation, this.player)
    return { ...test, trim: weigh(test.projected || this.run.freight, this.run.fuel, this.run.ballast) }
  }
  get end() {
    return this.path.keys.at(-1).time
  }
  get moving() {
    return ['lifting', 'transferring', 'returning'].includes(this.stage)
  }
  get attached() {
    return this.moving || this.stage === 'raised'
  }
  get pose() {
    const keys = this.path.keys
    const index = Math.max(
      1,
      keys.findIndex((k) => k.time >= this.time),
    )
    const last = keys[index - 1],
      next = keys[index]
    const fraction = (this.time - last.time) / (next.time - last.time)
    const u = ramp(0, 1, fraction)
    const p = { label: next.label, travel: 4 * fraction * (1 - fraction) }
    for (const key of Object.keys(last.value)) p[key] = mix(last.value[key], next.value[key], u)
    return p
  }
  aim(bay, rotation) {
    if (this.moving || !marks.includes(bay)) return
    this.bay = bay
    this.rotation = rotation
    this.reason = ''
  }
  operate() {
    if (this.stage === 'idle') {
      if (this.run.phase !== 'berth' || this.run.sealed || !this.access.moored)
        return 'Open the freight hatch in port.'
      if (this.access.stop !== 5 || !this.access.lashed) return 'The hook is already in use.'
      this.stage = 'lifting'
      return ''
    }
    if (this.stage !== 'raised') return 'Wait for the tackle.'
    const { error, candidate } = this.goal
    if (error) return error
    if (this.item.bay === this.bay && this.item.rotation === this.rotation)
      return 'Choose another bay or return the case.'
    this.path.aim(candidate)
    this.stage = 'transferring'
    return ''
  }
  cancel() {
    if (!this.attached) return false
    this.stage = 'returning'
    return true
  }
  advance(seconds) {
    if (!this.moving) return
    const lifting = this.stage === 'lifting'
    const limit = lifting ? this.path.raised : this.end
    this.time = clamp(this.time + (this.stage === 'returning' ? -seconds : seconds), 0, limit)
    if (this.stage === 'returning') {
      if (!this.time) this.stage = 'cancelled'
    } else if (this.time >= limit) {
      if (lifting) {
        this.stage = 'raised'
        return
      }
      this.reason = commitPlacement(
        this.plan,
        this.run,
        this.item.id,
        this.bay,
        this.rotation,
        this.player,
      )
      this.stage = this.reason ? 'returning' : 'done'
    }
  }
}
