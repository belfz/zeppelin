import { Vector3 } from 'three'
import { apron, fieldName, fieldStep, outboard, stageHeight } from './passage/apron.js'

// Coordinates stay in the ship frame. Deck identity disambiguates overlapping
// walkable floors. Only the ends of each flight connect to another level.
const within = (x, a, b) => x >= a && x <= b
const ramp = (y, a, b, top, bottom) => top + (bottom - top) * ((y - a) / (b - a))
export const arrivals = {
  'Saloon stairs': [91.05, -6.77, 0, -0.62, null],
  'B Deck landing': [92.97, 0.86, Math.PI, -0.32, 'landing'],
  Galley: [92.36, 2.49, Math.PI, -0.32, 'galley'],
  'Serving pantry': [91.61, 4.12, 1.77, -0.18, null],
  'Freight hatch': [123.82, 2.71, 0.86, -0.51, null],
}

export function boardingStep(nav, level, x, y, canWalk) {
  const { stair, landing, threshold, foot, stage, moored } = nav.access
  const [a, b, start, end] = stair
  const stairs = within(x, a + 0.32, b - 0.32)
  const exit = within(x, threshold[0] - 0.44, threshold[0] + 0.44)
  if (!level) {
    if (stairs && within(y, start, end)) return 'stair'
    return canWalk(nav, x, y) ? null : false
  }
  if (level === 'stair') {
    if (!stairs) return false
    if (y < start) return canWalk(nav, x, y) ? null : false
    return y > end ? 'landing' : 'stair'
  }
  if (level === 'landing' || level === 'galley') {
    const { door, room, equipment } = nav.access.galley
    const inDoor = within(x, door[0] + 0.33, door[1] - 0.33)
    const thresholdY = room[2]
    if (y >= thresholdY) {
      if (y < thresholdY + 0.36 && !inDoor) return false
      if (!within(x, room[0] + 0.3, room[1] - 0.3) || y > room[3] - 0.3) return false
      for (const [a, b, c, d] of Object.values(equipment))
        if (within(x, a - 0.28, b + 0.28) && within(y, c - 0.28, d + 0.28)) return false
      return 'galley'
    }
    if (inDoor && y >= landing[3] - 0.28) return 'landing'
    if (stairs && y <= end) return 'stair'
    if (moored && exit && y < threshold[1]) return 'boarding'
    if (y < end + 0.33 && !stairs && !(moored && exit)) return false
    return within(x, landing[0] + 0.28, landing[1] - 0.28) && y <= landing[3] - 0.28 ? 'landing' : false
  }
  if (!moored) return false
  if (level === 'apron' || (level === 'stage' && y < stage[2] + 0.28))
    return nav.access.field ? fieldStep(level, x, y) : false
  if (level === 'boarding') {
    if (!exit) return false
    return y >= threshold[1] ? 'landing' : y <= foot ? 'stage' : level
  }
  if (level === 'stage') {
    if (exit && y > foot) return 'boarding'
    return within(x, stage[0] + 0.28, stage[1] - 0.28) &&
      within(y, stage[2] + 0.28, stage[3] - (exit ? 0 : 0.28))
      ? level
      : false
  }
  return false
}

export function floorHeight(nav, level, y) {
  const { level: lower, stair, threshold, foot, ground } = nav.access
  if (level === 'stair') return ramp(y, stair[2], stair[3], nav.floor, lower)
  if (level === 'boarding') return ramp(y, threshold[1], foot, lower, ground)
  if (level === 'apron') return ground + apron.surface
  return level === 'stage' ? ground + stageHeight(y) : lower
}
export const passages = {
  stair: 'Saloon stairs',
  landing: 'B Deck landing',
  galley: 'Galley',
  boarding: 'Boarding stairs',
  stage: 'Boarding platform',
  apron: fieldName,
}

// Inspection stops along the actual lift path, with no simulation clock dependency.
export function rigPosition(plan, stop) {
  const [, from, ground] = plan.loading
  const [, to, deck] = plan.secured
  const y = stop < 3 ? from : to
  const z = [ground, -20.28, plan.transfer, plan.transfer, deck, deck][stop]
  return { y, z, hook: stop === 5 ? -11.2 : z + plan.hookHeight, secured: stop === 5 }
}

export function boarding(ship, nav, lighting) {
  const nodes = new Map()
  for (const root of ship.children) {
    const key = root.userData.accessPart
    if (key) nodes.set(key, root)
  }
  const plan = nav.access
  let express = false
  const fixed = nav.walls
  const [a, b, c, d] = plan.well
  const [x, y] = plan.secured
  const guard = [a - 0.11, b + 0.11, c - 0.11, d + 0.11]
  const skid = [x - 0.81, x + 0.81, y - 0.79, y + 0.79]
  const occupied = ([a, b, c, d], p) =>
    !p.level && within(p.x, a - 0.28, b + 0.28) && within(p.y, c - 0.28, d + 0.28)
  let dispensing = false
  function barriers(open) {
    nav.walls = fixed.concat(
      open ? [guard] : [],
      express ? (open || dispensing ? [[124.61, 124.87, 3.55, 3.85]] : []) : [skid],
    )
  }
  // The receiving well has its own storm shutter. Slide the two steel
  // covers down and into their pockets, then draw the outer linen inboard.
  // Leave the passenger aperture and every mooring interlock untouched.
  let stroke = 0
  const leaves = ['S04 cover 1', 'S04 cover 2', 'freight linen panel'].map((key) => {
    const node = nodes.get(key)
    return { node, home: node.position.clone() }
  })
  const rail = nodes.get('S04 safety rail')
  const railSeat = rail.position.y
  function freightDoor(amount) {
    if (stroke === amount || plan.moored) return
    if (amount > 0 && !rail.parent) ship.add(rail)
    if (!amount) rail.removeFromParent()
    if (!stroke !== !amount) barriers(amount > 0)
    stroke = amount
    const lower = Math.min(1, amount * 4)
    // Raise the guard during the initial unseating stroke, before the
    // covers slide. The collision boundary is live for the full travel.
    rail.position.y = railSeat - (amount ? 1 - lower : 0) * 1.12
    for (const [i, { node, home }] of leaves.entries()) {
      node.position.copy(home)
      if (i < 2) {
        node.position.y -= 0.406 * lower
        node.position.x += (i === 0 ? -1 : 1) * 1.13 * Math.max(0, (amount - 0.25) / 0.75)
      } else {
        node.position.y += 0.31 * lower
        node.position.x += 2.16 * Math.max(0, (amount - 0.25) / 0.75)
      }
    }
  }
  function apply(moored, stop, player) {
    if (stroke) return false
    if (!Number.isInteger(stop) || stop < 0 || stop > 5 || (!moored && stop !== 5)) return false
    if (
      !moored &&
      (plan.stop < 5 ||
        (player.level === 'landing' && player.y < plan.threshold[1] + 0.33 && player.x > 92) ||
        outboard(player.level))
    )
      return false
    if (moored && !plan.moored && occupied(guard, player)) return false
    const pose = rigPosition(plan, stop)
    Object.assign(plan, { moored, stop, lashed: pose.secured, field: moored && express })
    barriers(moored)
    for (const [id, root] of nodes) {
      const state = root.userData.berthState
      let visible = state === 'fixed' || state === (moored ? 'moored' : 'flight')
      if (id === 'S04 lashings') visible = pose.secured
      if (id === 'S04 sling') visible = !pose.secured
      if (express && (id === 'S04 test skid' || id === 'S04 lashings')) visible = false
      if (visible && !root.parent) ship.add(root)
      if (!visible && root.parent) ship.remove(root)
    }
    const get = (name) => nodes.get('S04 ' + name)
    for (const part of ['sling', 'test skid', 'block', 'trolley', 'falls'])
      get(part).position.z = -pose.y
    get('sling').position.y = get('test skid').position.y = pose.z
    get('block').position.y = pose.hook
    get('falls').scale.y = -10.2 - pose.hook
    lighting.geometryChanged()
    return true
  }
  const plumb = new Vector3(0, -1, 0),
    cable = new Vector3()
  function tackle(pose, item) {
    const get = (name) => nodes.get('S04 ' + name)
    const sling = get('sling')
    plan.lashed = !item
    const head = pose ? -11.18 : -10.2,
      x = pose?.x ?? plan.secured[0],
      y = pose?.y ?? plan.secured[1],
      hook = pose?.hook ?? -11.2
    const dx = pose?.swayX || 0,
      dz = -(pose?.swayY || 0)
    const falls = get('falls')
    get('trolley').position.set(x - 125, head, -y)
    falls.position.set(x - 125, head, -y)
    cable.set(dx, hook - head, dz)
    falls.scale.y = cable.length()
    falls.quaternion.setFromUnitVectors(plumb, cable.normalize())
    get('block').position.set(x - 125 + dx, hook, -y + dz)
    sling.position.x = x - 125 + dx
    sling.position.z = -y + dz
    sling.rotation.y = ((pose?.turn ?? 0) * Math.PI) / 2
    if (pose?.sling > 0) {
      if (!sling.parent) ship.add(sling)
      const length = (1.955 - item.height) / 0.935
      sling.scale.y = length * pose.sling
      sling.position.y = hook - 0.445 - 1.955 * sling.scale.y
    } else {
      sling.removeFromParent()
      sling.scale.y = 1
    }
  }
  apply(false, 5, {})
  return {
    apply,
    tackle,
    freightDoor,
    clearWell(player) {
      return !occupied(guard, player)
    },
    delivery(active) {
      dispensing = active
      barriers(plan.moored || stroke > 0)
    },
    express(active) {
      express = active
    },
  }
}

export function inspectionControls(access, walk) {
  const select = document.querySelector('#berth')
  const box = document.querySelector('#hoist-control')
  const slider = document.querySelector('#hoist')
  const report = document.querySelector('#berth-status')
  const names = [
    'On platform',
    'Through hull',
    'Above coaming',
    'Over skid position',
    'On deck',
    'Secured',
  ]
  function change() {
    if (slider.disabled) return
    const moored = select.value === 'moored'
    const plan = walk.nav.access
    const ok = access.apply(moored, Number(slider.value), walk)
    select.value = plan.moored ? 'moored' : 'flight'
    slider.value = plan.stop
    box.hidden = !plan.moored
    slider.setAttribute('aria-valuetext', names[plan.stop])
    report.textContent = ok
      ? plan.moored
        ? 'S04 · ' + names[plan.stop]
        : ''
      : moored
        ? 'Step off the freight hatch first.'
        : !plan.lashed
          ? 'Move the hoist to Secured first.'
          : 'Return to the landing before folding the stairs.'
  }
  select.onchange = slider.oninput = change
  window.addEventListener('keydown', (event) => {
    if (
      slider.disabled ||
      !walk.nav.access.moored ||
      event.repeat ||
      document.body.classList.contains('at-title') ||
      document.querySelector('dialog[open]') ||
      !document.querySelector('#voyage').hidden ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    )
      return
    if (event.code === 'BracketLeft') slider.stepDown()
    else if (event.code === 'BracketRight') slider.stepUp()
    else return
    change()
  })
}
