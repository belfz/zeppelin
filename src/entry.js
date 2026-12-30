import { device, preference, selectExperience } from './experience.js'
import './entry.css'
import { offerTransfers, showTransfer } from './viewer/transfer.js'

// Release switch for the hosted default only. The selector and saves are independent.
const released = true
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
    <button id="start-viewer">Explore the model</button>
    <button id="take-saves" hidden>Export saved passages</button>`
  cover.replaceChildren(box)
  const game = box.querySelector('#start-game')
  const viewer = box.querySelector('#start-viewer')
  const stop = offerTransfers(box.querySelector('#take-saves'))
  function select(choice) {
    stop()
    launch(choice, true)
  }
  game.onclick = () => select('desktop')
  viewer.onclick = () => select('viewer')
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
    const files = document.createElement('button')
    files.textContent = 'Saved passages'
    files.onclick = showTransfer
    cover.append(files)
  }
}

if (chosen === 'choose' || chosen === 'confirm') choose()
else launch(chosen)
