import { departure, origin } from './voyage-clock.js'

export function voyagePanel(clock, release) {
  const panel = document.querySelector('#voyage')
  const button = document.querySelector('#clock-toggle')
  const pause = panel.querySelector('#pause')
  const speed = panel.querySelector('#rate')
  const form = panel.querySelector('form')
  const instant = form.querySelector('#instant')
  const readouts = document.querySelectorAll('#utc, #voyage-time')
  let lastSky
  let lastSecond
  let draftedTime

  function refresh(sky) {
    if (!panel.hidden && sky && sky !== lastSky) {
      const { sun, moon } = sky
      panel.querySelector('#sun-alt').textContent = sun.elevation.toFixed(1) + '°'
      panel.querySelector('#moon-alt').textContent = moon.elevation.toFixed(1) + '°'
      panel.querySelector('#moon-phase').textContent =
        (100 * moon.fraction).toFixed(1) + '% · ' + (moon.waxing ? 'Waxing' : 'Waning')
      lastSky = sky
    }
    const second = Math.floor(clock.utcMs / 1000)
    if (second === lastSecond) return
    lastSecond = second
    const iso = new Date(clock.utcMs).toISOString()
    for (const time of readouts) {
      time.dateTime = iso
      time.textContent = iso.slice(0, 19).replace('T', ' ') + ' UTC'
    }
  }

  function populate() {
    instant.value = new Date(clock.utcMs).toISOString().slice(0, 19)
    draftedTime = instant.value
    for (const [name, value] of Object.entries(clock.observer)) form.elements[name].value = value
    pause.textContent = clock.rate ? 'Pause' : 'Resume'
    if (clock.rate) speed.value = clock.rate
    refresh()
  }

  function close() {
    panel.hidden = true
    button.setAttribute('aria-expanded', 'false')
  }

  function toggle() {
    if (!panel.hidden) return close()
    release()
    populate()
    panel.hidden = false
    button.setAttribute('aria-expanded', 'true')
  }
  button.onclick = toggle
  pause.onclick = () => {
    clock.rate = clock.rate ? 0 : Number(speed.value)
    pause.textContent = clock.rate ? 'Pause' : 'Resume'
  }
  speed.onchange = () => {
    if (clock.rate) clock.rate = Number(speed.value)
  }
  form.onsubmit = (event) => {
    event.preventDefault()
    // datetime-local stores the entered fields as milliseconds without a time-zone offset.
    if (instant.value !== draftedTime) clock.setTime(instant.valueAsNumber)
    clock.setObserver(
      Object.fromEntries(Object.keys(origin).map((name) => [name, form.elements[name].valueAsNumber])),
    )
    populate()
  }
  const preset = panel.querySelector('#sky-preset')
  preset.onchange = () => {
    if (!preset.value) return
    clock.rate = 0
    const heading = Number(preset.selectedOptions[0].dataset.heading ?? 168)
    clock.setObserver({ ...origin, heading })
    clock.setTime(Date.parse(preset.value + 'Z'))
    preset.value = ''
    populate()
  }
  panel.querySelector('#departure').onclick = () => {
    clock.setTime(departure)
    clock.setObserver(origin)
    clock.rate = 1
    populate()
  }
  return { close, toggle, refresh }
}
