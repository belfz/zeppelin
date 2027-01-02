// The HUD keeps updating while hidden. Only the drop sight and practice
// gates draw into the scene itself and need to consult the same switch.
export function hudHidden() {
  return document.body.classList.contains('hud-hidden')
}

export function showHud() {
  document.body.classList.remove('hud-hidden')
}

// The working crane and the short fitting tour use modals for input.
// Leave actual menus, alerts and receipts in control of the keyboard.
const menus = [
  'dialog[open]:not(#loading-desk, #survey-deck, #logbook:has(#fitting-reveal.playing))',
  '#survey-deck .sea-result:not([hidden]) > div:not([hidden])',
  '.crane-pause:not([hidden])',
  '#drop-account:not([hidden])',
  ':not([hidden]) > .flight-menu:not([hidden])',
].join(',')

export function toggleHud(event, closeMenus) {
  if (event.defaultPrevented || event.isComposing || document.querySelector(menus)) return
  event.preventDefault()
  if (!event.repeat && document.body.classList.toggle('hud-hidden')) {
    // Both pickers block gameplay keys while open. Don't leave a hidden
    // button focused either, or Space could still activate it.
    closeMenus()
    document.activeElement?.blur()
  }
}
