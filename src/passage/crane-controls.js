// Held inputs drive the same two motor axes on keyboard and touch.
// A very short tap still earns a small nudge between animation frames.
const directions = {
  KeyW: 'up',
  KeyA: 'left',
  KeyS: 'down',
  KeyD: 'right',
  ArrowUp: 'up',
  ArrowLeft: 'left',
  ArrowDown: 'down',
  ArrowRight: 'right',
}
const actions = {
  KeyE: 'operate',
  KeyH: 'bridge',
  KeyR: 'rotate',
  KeyF: 'suggest',
  KeyM: 'mute',
  KeyP: 'pause',
  Space: 'skip',
  Escape: 'close',
}

export function craneControls(desk, use) {
  const keys = new Map(),
    pointers = new Map(),
    nudges = new Map()
  const buttons = [...desk.querySelectorAll('[data-move]')]
  function clear() {
    keys.clear()
    pointers.clear()
    nudges.clear()
    for (const button of buttons) button.classList.remove('held')
  }
  function press(source, id, direction) {
    source.set(id, direction)
    nudges.set(direction, 0.09)
  }
  function read(dt) {
    const held = new Set([...keys.values(), ...pointers.values(), ...nudges.keys()])
    for (const [direction, t] of nudges) {
      if (t <= dt) nudges.delete(direction)
      else nudges.set(direction, t - dt)
    }
    for (const button of buttons) button.classList.toggle('held', held.has(button.dataset.move))
    return [held.has('right') - held.has('left'), held.has('up') - held.has('down')]
  }
  for (const button of buttons) {
    button.onpointerdown = (e) => {
      if (e.button !== 0) return
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      press(pointers, e.pointerId, button.dataset.move)
    }
    button.onpointerup =
      button.onlostpointercapture =
      button.onpointercancel =
        (e) => pointers.delete(e.pointerId)
    button.onclick = (e) => {
      if (!e.detail) nudges.set(button.dataset.move, 0.12)
    }
  }
  desk.onclick = (e) => {
    const action = e.target.closest('[data-load]')?.dataset.load
    if (action) use(action)
  }
  desk.oncancel = (e) => {
    e.preventDefault()
    use('close')
  }
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', clear)
  document.addEventListener('visibilitychange', clear)
  function keydown(event) {
    const { code, repeat } = event
    if (code === 'Space' && !desk.classList.contains('air-crane')) return
    if (directions[code] || actions[code]) {
      event.preventDefault()
      if (repeat || (code === 'KeyH' && event.shiftKey)) return
      if (directions[code]) press(keys, code, directions[code])
      else use(actions[code])
    }
  }
  return { clear, read, keydown }
}
