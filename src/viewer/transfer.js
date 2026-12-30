import { readPacket, caption, stamp, storageKey, download } from '../save-file.js'
import './transfer.css'

const slots = ['voyage', 'port']
function localCopy(slot) {
  let raw
  try {
    raw = localStorage.getItem(storageKey(slot))
  } catch {
    return { error: 'Local storage is blocked. Try the original browser and profile.' }
  }
  if (raw === null) return { error: 'No save at this address.' }
  try {
    const packet = readPacket(raw)
    const { state, cabin, savedAt } = packet
    // Do only enough work to recognize the slot and build a safe filename.
    // Positions, the ledger and the physical deck are checked on import.
    if (
      packet.slot !== slot ||
      state?.kind !== 'freight' ||
      !Number.isSafeInteger(state.steps) ||
      state.steps < 0 ||
      !Number.isSafeInteger(state.clock?.utcMs) ||
      !state.ship ||
      !Array.isArray(state.freight) ||
      !Array.isArray(state.receipts) ||
      !cabin?.mode ||
      (slot === 'port' && (state.job || state.phase !== 'berth')) ||
      !(state.job
        ? typeof state.job.id === 'string' && /^AL-\d+$/.test(state.job.id)
        : ['seeburg', 'valdora', 'falkenau'].includes(state.port))
    )
      throw Error()
    return { raw, state, savedAt }
  } catch {
    return { error: 'Unreadable or incompatible. The original is unchanged.' }
  }
}

// Opening the panel is read-only. Check each local key separately. Nothing
// from the saved simulation is used as markup or reserialized for export.
export function showTransfer() {
  const panel = document.createElement('dialog')
  panel.id = 'transfer'
  panel.setAttribute('aria-labelledby', 'transfer-title')
  panel.innerHTML = `
    <form method="dialog"><button autofocus>Close</button></form>
    <h2 id="transfer-title">Saved passages</h2>
    <p>These saves belong to this browser and address. They don’t sync automatically.</p>
    <div id="local-slots"></div>
    <p role="status"></p>
    <p>Send the JSON file to your computer. Open <strong>Load Game → Import JSON</strong> in Aurelia or its offline HTML. The game checks the full voyage before opening it.</p>`
  document.body.append(panel)
  panel.addEventListener('close', () => panel.remove(), { once: true })
  const list = panel.querySelector('#local-slots')
  const note = panel.querySelector('[role=status]')
  function draw() {
    list.replaceChildren()
    for (const slot of slots) {
      const copy = localCopy(slot)
      const row = document.createElement('section')
      const detail = copy.error ? '<span>' + copy.error + '</span>' : stamp(copy.savedAt)
      row.innerHTML = '<div><strong>' + caption(slot) + '</strong>' + detail + '</div>'
      if (copy.raw) {
        const button = document.createElement('button')
        button.dataset.export = slot
        button.textContent = 'Export JSON'
        button.setAttribute('aria-label', 'Export JSON · ' + caption(slot))
        button.onclick = () => {
          const latest = localCopy(slot)
          if (latest.raw !== copy.raw) {
            draw()
            note.textContent = 'The slot has changed. Check the refreshed list and choose a file again.'
            panel.querySelector('form button').focus()
            return
          }
          note.textContent = ''
          try {
            download(copy.raw, copy.state)
          } catch {
            note.textContent = 'Couldn’t start a download. Check browser permissions and try again.'
          }
        }
        row.append(button)
      }
      list.append(row)
    }
  }
  draw()
  panel.showModal()
}

export function offerTransfers(button) {
  const update = () => {
    button.hidden = !slots.some((slot) => {
      try {
        return localStorage.getItem(storageKey(slot)) !== null
      } catch {
        return false
      }
    })
  }
  update()
  button.onclick = showTransfer
  window.addEventListener('storage', update)
  window.addEventListener('pageshow', update)
  return () => {
    window.removeEventListener('storage', update)
    window.removeEventListener('pageshow', update)
  }
}
