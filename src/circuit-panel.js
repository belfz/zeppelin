import { defaultLight } from './deck-lighting.js'

export function circuitPanel(circuits, setLighting) {
  const $ = (id) => document.getElementById(id)
  const group = $('circuit')
  const lamp = $('fixture')
  const level = $('level')
  const status = $('lamp-status')
  const key = 'aurelia.electrical.v1'
  let saved
  try {
    saved = localStorage.getItem(key)
  } catch {
    /* File viewers can block storage. */
  }
  for (const c of circuits.groups.values()) group.add(new Option(c.title, c.id))

  function toggle(button, on) {
    button.setAttribute('aria-pressed', String(on))
    button.textContent = on ? 'On' : 'Off'
  }
  function refresh() {
    const id = group.value
    const power = circuits.level(id)
    const minimum = circuits.groups.get(id).minimum
    toggle($('supply'), power > 0)
    $('dimmer').hidden = minimum === 1
    level.min = minimum * 100
    level.disabled = power === 0
    level.value = circuits.levels.get(id) * 100
    level.previousElementSibling.value = power ? level.value + '%' : 'Off'
    const on = !circuits.disabled.has(lamp.value)
    toggle($('lamp-switch'), on)
    status.textContent = !power ? 'Circuit off · lamp setting retained' : on ? 'Lamp lit' : 'Lamp off'
    $('restore-lights').disabled = !saved
  }
  group.onchange = () => {
    lamp.replaceChildren()
    const fittings = [...circuits.fixtures.values()].filter((f) => f.circuit === group.value)
    for (const f of fittings) {
      const [x, , z] = f.position
      const side = z > 0 ? 'Port' : z < 0 ? 'Starboard' : 'Centre'
      const name =
        f.id === 'sconce-fore'
          ? 'Forward sconce'
          : f.id === 'sconce-aft'
            ? 'Aft sconce'
            : 'St. ' +
              Number((125 + x).toFixed(1)) +
              ' · ' +
              (z ? side + ' ' + Number(Math.abs(z).toFixed(1)) + ' m' : side)
      lamp.add(new Option(name, f.id))
    }
    refresh()
  }
  group.onchange()
  lamp.onchange = refresh
  $('supply').onclick = () => {
    circuits.toggle(group.value)
    refresh()
  }
  level.oninput = () => {
    circuits.setLevel(group.value, level.valueAsNumber / 100)
    refresh()
  }
  $('lamp-switch').onclick = () => {
    circuits.setFixture(lamp.value, circuits.disabled.has(lamp.value))
    refresh()
  }
  $('save-lights').onclick = () => {
    saved = JSON.stringify(circuits)
    $('restore-lights').disabled = false
    try {
      localStorage.setItem(key, saved)
      status.textContent = 'All circuits saved on this device'
    } catch {
      status.textContent = 'Saved for this session only'
    }
  }
  $('restore-lights').onclick = () => {
    try {
      circuits.restore(JSON.parse(saved))
      refresh()
      status.textContent = 'All circuits restored'
    } catch {
      status.textContent = 'Cannot read this saved configuration'
    }
  }
  function review(active) {
    $('live').setAttribute('aria-pressed', String(!active))
    $('study').setAttribute('aria-pressed', String(active))
    $('review').hidden = !active
    $('circuits').hidden = active
    if (!active) setLighting({ ...defaultLight, automatic: true })
    refresh()
  }
  $('live').onclick = () => review(false)
  $('study').onclick = () => review(true)
  return refresh
}
