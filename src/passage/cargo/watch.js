import { canStand } from '../../walk.js'
import { flightAlert } from '../alerts.js'
import {
  crateFace,
  brokenCase,
  pressing,
  split,
  supplies,
  taskAt,
  toolRack,
  useCase,
  workPose,
  workTicks,
} from '../breakage.js'
import { print } from '../readings.js'
import { foley } from './foley.js'
import './watch.css'

const symbol = `<svg viewBox="0 0 56 48" aria-hidden="true" fill="none" stroke="currentColor"
  stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round">
  <path d="M7 14 29 7 49 14 28 22zM7 14V35L28 43 49 35V14M28 22V43M10 19l14 17M10 32l14-7M38 20l-4 8 8-2-4 10"/>
  <path d="M4 10 1 7m9 0L9 2m6 4 2-4M22 10l21 7"/>
</svg>`

export function crashSheet() {
  return flightAlert(
    'crate',
    symbol,
    'Cargo hold',
    'You hear a crash in the cargo bay. You’d better go check it out.',
  )
}

const actions = {
  inspect: 'Inspect broken crate',
  tools: 'Take repair tools',
  spares: 'Take spare kit',
  bench: 'Press patch & take kit',
  pressing: 'Pressing patch…',
  missing: 'Tools needed · Aft gallery',
  repair: 'Hold to repair crate',
}
export function cargoWatch({ world, walk, ambience, parent, setMode, report, trip }) {
  const rack = toolRack(world.nav)
  const sound = foley(ambience)
  const task = document.createElement('button')
  task.id = 'cargo-duty'
  task.hidden = true
  task.innerHTML = `${symbol}<span><strong></strong><span></span></span><i aria-hidden="true">↑</i>`
  const label = task.querySelector('strong'),
    detail = task.querySelector('span span'),
    arrow = task.querySelector('i')
  const meter = document.createElement('aside')
  meter.id = 'repair-meter'
  meter.hidden = true
  meter.innerHTML = `<div><strong></strong><span></span></div><progress aria-label="Crate repair" max="${workTicks}" value="0"></progress>`
  const bar = meter.querySelector('progress'),
    stage = meter.querySelector('strong'),
    percent = meter.querySelector('span')
  parent.append(task, meter)
  const use = document.querySelector('#ladder')
  let pressed = false,
    pointer,
    last,
    progress = 0
  function clear() {
    pointer = null
    pressed = false
  }
  window.addEventListener('blur', clear)
  use.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || taskAt(trip(), walk, rack) !== 'repair') return
    pointer = e.pointerId
    use.setPointerCapture(pointer)
  })
  use.addEventListener('lostpointercapture', clear)
  function interact(r) {
    const action = useCase(r, walk, rack)
    if (action === 'inspect' || action === 'missing') {
      const source = supplies(r, rack)
      report(
        source === rack
          ? 'The boards have split · Get tools from the Aft gallery'
          : (source.kind === 'bench' ? 'Press a patch' : 'Take the spare kit') +
              ' at P04 · Opposite the freight hatch',
      )
    }
    if (action === 'tools') {
      sound.collect()
      report('Tools collected · Return to ' + brokenCase(r).bay + ' in the Cargo hold')
    }
    if (action === 'spares' || action === 'bench') {
      sound.collect()
      report('P04 kit used · Free restock at the mast', 5)
    }
    if (action === 'repair') pressed = true
    return !!action
  }
  function hands(r) {
    if (
      !((pressed && walk.keys.has('KeyE')) || pointer != null) ||
      taskAt(r, walk, rack) !== 'repair'
    ) {
      clear()
      return
    }
    return walk
  }
  const point = (r) => (r.breakage.stage === 'inspected' ? supplies(r, rack) : crateFace(brokenCase(r)))
  const station = (r) => (point(r) === rack ? 'Aft gallery' : 'Cargo hold')
  // Only an explicit station visit changes the walking pose. The crash
  // dialog itself never releases the helm or moves the player.
  function arrive(stop) {
    const r = trip()
    if (!split(r) || stop !== station(r)) return
    const pose = workPose(point(r))
    if (canStand(world.nav, pose.x, pose.y)) {
      Object.assign(walk, pose)
      report('', 0)
    }
  }
  task.onclick = () => {
    const r = trip()
    if (!split(r) || r.paused || r.airCrane || r.impact) return
    task.blur()
    setMode('interior', station(r))
  }
  function update(r) {
    const b = r.breakage
    const working = !!hands(r)
    if (b) sound.prepare()
    if (b && last === b && b.work > progress) {
      sound.tap(progress, b.work)
      if (b.stage === 'patched') {
        report('Crate repaired · ' + (r.port ? 'Ready to unload' : 'Cargo secure'), 4)
        clear()
      }
    }
    progress = b?.work || 0
    last = b
    world.freightArt.repairs.update(r, working)
    const open =
      split(r) && !r.impact && !r.airCrane && ['secured', 'cruise'].includes(r.phase) && !r.paused
    task.hidden = !open
    meter.hidden =
      !open || b.stage !== 'tools' || (!working && !b.work) || taskAt(r, walk, rack) !== 'repair'
    if (!open) return
    const tools = b.stage === 'tools',
      locker = b.stage === 'inspected'
    const target = point(r),
      item = brokenCase(r)
    const x = target.x - walk.x,
      y = target.y - walk.y
    const here = walk.active && !walk.onBridge && !walk.level && !r.helm
    const distance = Math.hypot(x, y)
    let text = 'Inspect crate ' + item.bay
    if (locker)
      text =
        target === rack
          ? 'Collect tools'
          : target.kind === 'bench'
            ? 'Press patch at P04'
            : 'Take spare kit at P04'
    if (tools) text = (b.kit ? 'Kit in hand · Repair ' : 'Tools aboard · Repair ') + item.bay
    if (pressing(r)) text = 'Pressing patch…'
    print(label, text)
    const place = station(r)
    print(
      detail,
      (r.port ? 'Payment held · ' : '') +
        place +
        (here && !r.port ? ' · ' + Math.ceil(distance) + ' m' : ''),
    )
    const title = 'Go to ' + place
    if (task.title !== title) task.title = title
    task.classList.toggle('has-tools', tools)
    arrow.style.transform = 'rotate(' + (here ? Math.atan2(x, y) - walk.yaw : Math.PI / 2) + 'rad)'
    if (!meter.hidden) {
      bar.value = b.work
      print(stage, working ? (b.work < 68 ? 'Repacking' : 'Nailing boards') : 'Repair paused')
      print(percent, Math.floor((b.work / workTicks) * 100) + '%')
    }
  }
  return {
    update,
    arrive,
    interact,
    clear,
    hands,
    crash: sound.crash,
    prompt(r) {
      const action = taskAt(r, walk, rack)
      if (action === 'missing' && r.upgrades.spares) return 'Kit needed · P04'
      return actions[action]
    },
  }
}
