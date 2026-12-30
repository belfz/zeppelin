import { device, preference, selectExperience } from './experience.js'
import './entry.css'

// Stay opt-in until both the guided cutaway and save export are available.
const released = false
const requested = new URL(location.href).searchParams.get('experience')
const saved = preference()
const chosen = selectExperience({ requested, saved: saved.read(), mobile: device(), released })
const cover = document.querySelector('#loading')
const spinner = cover.innerHTML
let started = false

function choose() {
  const box = document.createElement('section')
  box.id = 'choose-experience'
  box.innerHTML = `
    <img src="/mark.svg" alt="" />
    <h1>Aurelia</h1>
    <p>Full game includes the flight deck, freight voyages and Sandbox Mode.</p>
    <p>Large download · Allow up to 85 MB. Use a keyboard and mouse for the full controls. Tablet play is experimental.</p>
    <button id="start-game">Download full game</button>
    <button id="start-viewer">Explore the model</button>`
  cover.replaceChildren(box)
  const game = box.querySelector('#start-game')
  const viewer = box.querySelector('#start-viewer')
  game.onclick = () => launch('desktop', true)
  viewer.onclick = () => launch('viewer', true)
  viewer.focus()
}

async function launch(choice, explicit = false) {
  if (started) return
  started = true
  if (explicit) {
    saved.write(choice)
    const url = new URL(location.href)
    url.searchParams.set('experience', choice)
    history.replaceState(history.state, '', url)
    cover.innerHTML = spinner
  }
  document.body.dataset.experience = choice
  try {
    if (choice === 'viewer') {
      const { start } = await import('./viewer/start.js')
      await start(cover)
    } else await import('./main.js')
  } catch (e) {
    console.error(e)
    cover.hidden = false
    cover.innerHTML =
      '<img src="/mark.svg" alt="" /><span>Unable to start Aurelia</span><p>Check your connection and WebGL 2 support.</p><button>Retry</button>'
    cover.querySelector('button').focus()
    cover.querySelector('button').onclick = () => location.reload()
  }
}

if (chosen === 'choose' || chosen === 'confirm') choose()
else launch(chosen)
