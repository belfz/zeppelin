import { nameOf } from './itinerary.js'
import { advice } from './trim-assist.js'
import { winchDrive } from './signals.js'
import { stowageProblem } from './logistics.js'
import { AirCrane, fieldWork } from './drop/crane.js'
import { craneBrief } from './drop/console.js'
import { Handling } from './handling.js'
import { cargoGear, hoistCamera } from './hoist-art.js'
import { instruments, units, pct } from './hoist-desk.js'
import { craneControls } from './crane-controls.js'
import { imbalance } from './trim.js'
import { print } from './readings.js'
import { receiving } from './receiving.js'
import { ports } from './route.js'

export function loadingProblem(trip) {
  if (trip?.phase !== 'berth' || !trip.job || trip.sealed) return ''
  return stowageProblem(trip)
}

export function cargoStation({
  world,
  walk,
  ambience,
  audio,
  touch,
  helm,
  release,
  pauseClock,
  openSaves,
}) {
  const {
    freightArt: { plan },
    nav,
  } = world
  const view = hoistCamera()
  const ui = instruments(plan, view, touch)
  const { desk, $, button } = ui
  const input = craneControls(desk, use)
  const drive = winchDrive(ambience)
  const gear = cargoGear(world)
  const headline = $('[role=status] strong'),
    sub = $('[role=status] span')
  const move = touch ? 'Use the arrows' : 'Use WASD'
  let lastStage,
    lifted,
    toBridge,
    ratchet,
    h,
    lastTime,
    detail,
    tip,
    choice,
    options,
    advised,
    previous,
    rolling

  function directions(target) {
    const dx = target.x - h.pose.x,
      dy = target.y - h.pose.y
    const across = touch ? ['←', '→'] : ['A', 'D']
    const along = touch ? ['↓', '↑'] : ['S', 'W']
    return [Math.abs(dx) > 0.84 && across[Number(dx > 0)], Math.abs(dy) > 0.84 && along[Number(dy > 0)]]
      .filter(Boolean)
      .join(' + ')
  }

  // Recompute on a manifest, equipment or orientation change. The fitter
  // suggests a position, but has no control of any motor or clamp.
  function planMove(cycle) {
    const piece = h.item || h.waiting || h.pickup
    const rotation = h.item ? h.rotation : piece?.rotation
    const id = piece?.id + '-' + rotation
    if (advised !== id) {
      advised = id
      tip = piece && advice(plan, h.run, piece.id, rotation, walk)
      choice = tip?.best
      options = tip ? Object.values(tip.valid).sort((a, b) => a.rank - b.rank) : []
    }
    if (cycle && choice) choice = options[(options.indexOf(choice) + 1) % options.length]
    return rotation
  }
  // Follow the loading example from the handbook until the captain
  // tries a different bed or orientation. Only Trim Assist calculates
  // new layouts when the plan changes.
  function loadingExample(run, waiting, rotation) {
    if (run.job.key === 'optics') return 'P03'
    if (run.job.key !== 'valley' || !waiting || rotation || (h.item && h.item !== waiting)) return
    const example = ['P03', 'S05', 'P06']
    if (run.freight.every((item, i) => !item.bay || (item.bay === example[i] && !item.rotation)))
      return example[run.freight.indexOf(waiting)]
  }
  function guide(rotation) {
    const suggestions = button('suggest')
    suggestions.hidden = !tip || h.moving
    if (suggestions.hidden) return
    if (!choice) {
      suggestions.disabled = true
      print(suggestions.firstChild, tip.reason)
      return
    }
    suggestions.disabled = options.length < 2
    const turn = choice.rotation !== rotation ? ' · Turn' : ''
    const { fore, side } = choice.final
    const pair = choice.pair ? ' then ' + choice.pair.bay : ''
    suggestions.title = 'Trim assist · Cycle balanced options'
    print(
      suggestions.firstChild,
      '★ ' + choice.bay + pair + turn + ' · ' + pct(fore) + ' / ' + pct(side),
    )
  }

  function render(force = false, cycle = false) {
    const { run, stage, pose, bay, attached, atHatch, waiting } = h
    button('skip').hidden = !view.tracking || !h.moving
    if (h.airborne) {
      const goal = craneBrief(ui, h, detail, directions(h.quay))
      gear.indicate(h, null, goal)
      return
    }
    const goal = h.goal
    ui.track(h, goal)
    const rotation = h.receiving ? h.rotation : planMove(cycle)
    const guideTo = !h.receiving && (choice?.bay || loadingExample(run, waiting, rotation))
    const target =
      h.receiving && !attached ? h.pickup || h.due[0] : guideTo && attached && plan.stations[guideTo]
    const keys = directions(target || h.quay)
    const key = [
      stage,
      pose.label,
      bay,
      atHatch,
      attached && h.rotation,
      !!h.turning,
      detail,
      goal.error,
      keys,
    ].join('/')
    if (!force && key === previous) return
    previous = key
    guide(rotation)
    ui.place(h, tip, choice, goal)
    gear.indicate(h, choice, goal)
    const complete = !h.receiving && !loadingProblem(run)
    print(button('mute'), ambience.muted ? 'Unmute' : 'Mute')
    print(button('close').firstChild, attached ? 'Cancel' : 'Leave')
    button('close').disabled = stage === 'returning'
    button('rotate').hidden = stage !== 'raised'
    button('rotate').disabled = !!h.turning
    button('bridge').hidden = !complete || attached
    const action = button('operate')
    action.hidden = h.moving
    action.disabled = attached ? !!goal.error || !!h.turning : !h.pickup
    if (h.receiving) return unload(goal, keys)
    const piece = h.item || h.pickup || waiting
    const n = run.freight.filter((f) => f.bay && f !== h.item).length
    const lot = run.job.route && piece && run.job.lots[run.freight.indexOf(piece)]
    print(
      $('.cargo-title strong'),
      lot ? lot.name + ' → ' + nameOf(run.job.route.stops[lot.to]) : run.job.title,
    )
    print(
      $('.cargo-title span'),
      n + ' / ' + run.freight.length + ' secure' + (piece ? ' · ' + units(piece.mass) : ''),
    )
    print(
      action.firstChild,
      attached
        ? 'Lower' + (bay && !goal.error ? ' · ' + bay : '')
        : h.pickup?.bay
          ? 'Lift · ' + bay
          : 'Lift',
    )
    let title, hint
    if (h.moving) {
      title = pose.label
      hint =
        stage === 'returning'
          ? h.reason || 'Returning to the original position.'
          : stage === 'lowering'
            ? 'Securing the case in ' + h.target + '.'
            : 'Wait for the case to clear the rails.'
    } else if (attached) {
      const problem = imbalance(goal.trim)
      const next = run.freight.some((f) => !f.bay && f !== h.item)
      if (!bay) {
        title = move + ' to move the crane'
        hint =
          guideTo && keys
            ? 'Try ' + guideTo + ' · Hold ' + keys + ' until the frame lights up.'
            : touch
              ? '← → along the rails · ↑ away · ↓ toward you'
              : 'A / D along the rails · W away · S toward you'
      } else if (goal.error) {
        title = goal.error
        hint = goal.error.startsWith('Rotate')
          ? 'Give the case a quarter turn.'
          : move + ' to find a free bay.'
      } else {
        title = 'Lower the case onto ' + bay
        hint = problem ? (next ? 'Balance with the next case.' : problem) : 'Both gauges within limits.'
      }
    } else if (complete) {
      title = 'Balanced for departure'
      hint = 'Return to the bridge or lift a case to move it.'
    } else if (h.pickup && !h.pickup.bay) {
      title = 'Lift the ' + (n ? 'next ' : '') + 'case from S04'
      hint = move + ' to move the hook after lifting.'
    } else if (waiting) {
      title = move + ' to return to S04'
      hint = 'Hold ' + keys + ' toward the next case.'
    } else {
      title = imbalance(run.trim)
      hint = h.pickup ? 'Lift this case to move it.' : move + ' to line up with a case.'
    }
    print(headline, title)
    print(sub, detail || hint)
    desk.classList.toggle('obstructed', !!detail || !!(attached && bay && goal.error))
  }

  function unload(goal, keys) {
    const { run, due, atHatch, attached, bay, item, pickup, stage, moving } = h
    const piece = item || pickup || due[0]
    const lot = run.job.lots[run.freight.indexOf(piece)]
    const destination = ports[run.port].name
    const direction = keys ? 'Hold ' + keys : move
    print($('.cargo-title strong'), lot?.name || run.job.title)
    print($('.cargo-title span'), due.length + ' to unload · ' + units(piece.mass))
    const handoff = atHatch && attached && stage !== 'returning'
    print($('.weight span'), handoff ? '│ Now  ◆ After handoff' : '│ Now  ◆ Projected  ·  ±100%')
    print(
      button('operate').firstChild,
      attached
        ? atHatch
          ? 'Lower · S04'
          : bay && !goal.error
            ? 'Restow · ' + bay
            : 'Lower'
        : pickup
          ? 'Lift · ' + bay
          : 'Lift',
    )
    let title, hint
    if (moving) {
      title = h.pose.label || 'Moving the hook'
      hint =
        stage === 'returning'
          ? h.reason || 'Returning the case to ' + item.bay + '.'
          : stage === 'lowering'
            ? h.target === h.quay.id
              ? destination + ' crew · Platform below S04'
              : 'Securing the case in ' + h.target + '.'
            : 'Wait for the case to clear the rails.'
    } else if (attached && atHatch) {
      title = goal.error || 'Lower to the ' + destination + ' crew'
      hint = goal.error ? 'Give the case a quarter turn.' : 'The crew will take it below the hatch.'
    } else if (attached) {
      title = 'Carry to S04 · ' + direction
      hint = h.rotation
        ? 'Turn lengthwise before lowering through S04.'
        : bay && !goal.error
          ? 'You can also restow in ' + bay + '.'
          : 'Line up over the blue corners.'
    } else if (pickup) {
      title = bay + ' · Unload at ' + destination
      hint = 'Lift the case, then use ' + (touch ? 'the arrows' : 'WASD') + ' to reach S04.'
    } else {
      title =
        goal.error || (atHatch && h.target === h.quay.id ? 'Case received' : 'Move to a marked case')
      hint = direction + ' toward ' + piece.bay + '.'
    }
    print(headline, title)
    print(sub, detail && detail !== title ? detail : hint)
    desk.classList.toggle('obstructed', !!detail || !!(!moving && (atHatch || !attached) && goal.error))
  }

  function close(bridge = false) {
    if (!h) return
    input.clear()
    if (h.airborne) {
      toBridge ||= bridge
      // Backing out during the input frame cancels a still-latched request.
      h.pending = false
      if (h.stage === 'watching' || h.stage === 'reeling') {
        h.exitAfter = true
        return
      }
    }
    if (h.attached) {
      if (h.cancel()) render(true)
      return
    }
    if (h.airborne && !h.detach()) return
    drive(null)
    gear.operate(false)
    h = null
    ui.hide()
    release()
    if (toBridge) helm()
  }
  function open(run) {
    if (h || !run.job) return
    const airborne = fieldWork(run)
    if (airborne) {
      if (
        nav.access.moored ||
        !nav.access.lashed ||
        nav.access.stop !== 5 ||
        !world.access.clearWell(walk)
      )
        return
    } else if ((run.phase !== 'berth' && !receiving(run)) || !nav.access.moored || run.sealed) return
    release()
    if (!airborne) walk.go('Freight hatch')
    lastTime = run.realSeconds
    h = airborne ? new AirCrane(plan, nav.access, run, walk) : new Handling(plan, nav.access, run, walk)
    if (airborne) h.controls = input.read
    desk.classList.toggle('air-crane', !!airborne)
    desk.classList.toggle('receiving', h.receiving)
    print($('.cargo-title small'), h.receiving ? 'S04 · ' + ports[run.port].name : 'Freight crane')
    print($('.weight span'), '│ Now  ◆ Projected  ·  ±100%')
    print(button('rotate').firstChild, '↻ Turn')
    button('operate').classList.remove('release')
    print(button('mute'), ambience.muted ? 'Unmute' : 'Mute')
    lastStage = h.stage
    ratchet = 0
    lifted = toBridge = false
    detail = ''
    advised = null
    tip = choice = null
    rolling = false
    ui.show()
    gear.operate(true)
    gear.draw(h)
    view.follow(h)
    render(true)
    audio.sound('ratchet')
  }
  function use(code) {
    if (!h) return
    const canExit = (h.airborne || h.receiving) && h.stage === 'idle' && !h.attached && !h.pending
    if (code === 'files' && h.run.paused && canExit) {
      ui.pause(false)
      close()
      if (!h) openSaves()
      return
    }
    if (['pause', 'resume'].includes(code) || (h.run.paused && code === 'close')) {
      input.clear()
      drive(null)
      h.stop()
      pauseClock(!h.run.paused)
      const note = $('.crane-pause p')
      note.hidden = !h.airborne && !h.receiving
      button('files').hidden = !canExit
      if (!note.hidden)
        print(
          note,
          canExit
            ? 'You can save here and resume on foot beside S04.'
            : h.attached
              ? 'Finish the lift or press Esc after resuming to return the case. Then pause to save.'
              : 'Resume and wait for the canopy to open and the hook to return. Then pause to save.',
        )
      ui.pause(h.run.paused)
      return
    }
    if (h.run.paused) return
    detail = ''
    if ((code === 'skip' || code === 'close' || code === 'bridge') && view.tracking) {
      h.skipped = h.released.id
      view.follow(h)
      render(true)
    }
    if (code.startsWith('port-') && h.airborne && h.run.delivery.paidAt != null) {
      if (h.run.selectPort(code.slice(5))) {
        audio.sound('lock', 0.6)
        render(true)
      }
      return
    }
    if (code === 'skip') return
    if (code === 'close') return close()
    if (h.airborne && code === 'bridge') return close(true)
    if (code === 'mute') {
      ambience.toggle()
      print(button('mute'), ambience.muted ? 'Unmute' : 'Mute')
      return
    }
    if (h.moving || (h.airborne && h.run.delivery.paidAt != null)) return
    if (code === 'bridge' && !h.receiving && !h.attached && !loadingProblem(h.run)) {
      close()
      helm()
      return
    }
    if (code === 'operate') {
      const lifting = !h.attached
      detail = h.operate()
      if (!detail) {
        if (lifting) {
          gear.start(h)
          lifted = true
        }
        input.clear()
        if (!h.pending) audio.sound('lock', 0.68)
      } else audio.sound('ratchet', 0.52)
    } else if (code === 'rotate') h.rotate()
    if (h.airborne && h.stage === 'staged') detail = ''
    render(true, code === 'suggest')
  }
  // A port lift is provisional until the skid is fastened. The market
  // checkpoint keeps the last secured layout, while the live crane can
  // resume the same lift at exactly the same point after inspection.
  function visitMarket() {
    if (!h || h.airborne) return
    input.clear()
    h.stop()
    drive(null)
    ui.hide()
    return () => {
      lastTime = h.run.realSeconds
      advised = null
      ui.show()
      render(true)
    }
  }
  function advance() {
    if (!h || !desk.open || h.run.paused) return
    const dt = h.run.realSeconds - lastTime
    lastTime = h.run.realSeconds
    if (dt <= 0) return
    const before = h.airborne ? lastStage : h.stage
    const tick = h.airborne ? ratchet : Math.floor(h.time * 4)
    if (!h.airborne) {
      const [dx, dy] = input.read(dt)
      if (dx || dy) detail = ''
      h.advance(dt, dx, dy)
    } else {
      if (h.pose.travel > 0) detail = ''
      lastStage = h.stage
      ratchet = Math.floor(h.time * 4)
      if (h.exitAfter && h.stage === 'idle') return close()
    }
    const p = h.pose
    drive(p.travel > 0.01 ? p : null)
    if (!h.moving && p.travel > 0.38) rolling = true
    if (rolling && (p.travel < 0.065 || h.moving)) {
      rolling = false
      audio.sound('lock', 0.32)
    }
    if (before !== h.stage || (lifted && !h.attached)) {
      if (!h.attached && lifted) {
        lifted = false
        gear.sync(h.run.freight)
        advised = null
        if (h.stage === 'cancelled') return close()
      }
      if (!h.airborne || (before !== 'watching' && !['reeling', 'watching'].includes(h.stage)))
        audio.sound('lock', 0.78)
      if (h.receiving && h.stage === 'idle' && !h.due.length) return close()
    } else if (h.moving && tick !== Math.floor(h.time * 4) && p.travel > 0.22)
      audio.sound('ratchet', 0.15 + 0.38 * p.travel)
    gear.draw(h)
    view.follow(h, dt)
    render()
  }
  function interrupt() {
    if (!h?.airborne) return
    input.clear()
    drive(null)
    world.access.freightDoor(0)
    gear.operate(false)
    delete h.run.airCrane
    h = null
    ui.pause(false)
    ui.hide()
  }
  return {
    gear,
    interrupt,
    open,
    visitMarket,
    advance,
    clearInput: input.clear,
    camera: view.camera,
    get below() {
      return !!h && view.below
    },
    keydown(e) {
      if (!h) return false
      input.keydown(e)
      return true
    },
    get active() {
      return !!h
    },
    get handling() {
      return h
    },
  }
}
