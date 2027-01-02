import { dueCargo } from './receiving.js'
import { split, workTicks } from './breakage.js'
import { fitted } from './drop/boreas.js'
import { earned, remaining } from './drop/release.js'
import { cannotSave, fileLimit } from './snapshot.js'
import { caption, download, stamp } from '../save-file.js'
import { archive } from './storage.js'
import { clockTime, distance } from './readings.js'
import { ports } from './route.js'
import { button } from './book.js'
import './files.css'

function description(r) {
  const loc = r.port
    ? ports[r.port].name + ' · Docked'
    : r.fix.destination.name + ' · ' + distance(r.fix.range) + ' left'
  const goods = r.job ? [r.job.id, r.job.title].join(' · ') : 'Hold clear'
  const due = r.phase === 'secured'
    ? ' · ' + dueCargo(r).length + ' to unload'
    : r.job?.key === 'survey'
      ? !r.freight[0].drop ? ' · Scout bay' : r.freight[0].drop.hit ? ' · Survey paid' : ' · Mission failed'
    : r.delivery && !r.port ? ' · ' + earned(r) + ' ℳ due · ' + remaining(r).length + ' aboard' : ''
  const repair = split(r)
    ? ' · ' +
      (r.breakage.stage === 'tools'
        ? 'Repair ' + Math.floor((100 * r.breakage.work) / workTicks) + '%'
        : 'Broken crate')
    : r.breakage?.stage === 'patched'
      ? ' · Crate repaired'
      : ''
  const status = !r.ship.gyro ? ' · Gyropilot off' : ''
  const kit =
    (r.upgrades.trim ? ' · Trim assist' : '') +
    (fitted(r) ? ' · Boreas ' + fitted(r).name : '') +
    (r.upgrades.sight ? ' · S04 Drop Sight' : '') +
    (r.upgrades.lark ? (r.job?.key === 'survey' ? ' · Lark ashore' : ' · Lark scout') : '')
  const date = new Date(r.clock.utcMs).toISOString().slice(0, 10)
  return `<strong>${loc}</strong>
    <p>${date} &nbsp; ${clockTime(r.clock.utcMs)} UTC &nbsp; · &nbsp; ${r.balance} ℳ${kit}</p>
    <p>${goods}${due}${repair}${status}</p>`
}
function line({ id, trip, session, invalid, slot, savedAt }) {
  const title =
    '<small>' + caption(slot) + ' · ' + (session ? 'This tab only' : 'Saved locally') + '</small>'
  if (invalid)
    return `<section class="save-record"><div>${title}<p>Unreadable or incompatible. Try the other slot or import a file.</p></div></section>`
  return `<section class="save-record">
    <div>${title}${description(trip)}${stamp(savedAt)}</div>
    <div>${button('read-' + id, slot === 'port' ? 'Return to port' : 'Resume voyage', 'gold')}
    ${button('copy-' + id, 'Export JSON')}</div>
  </section>`
}

export function saveDesk({
  plan,
  chartRelief,
  nav,
  cabin,
  walk,
  prepare,
  restore,
  run,
  show,
  current,
  book,
  exit,
}) {
  // The relief is loaded on first flight, after the desk is mounted.
  const vault = archive({
    plan,
    get terrain() {
      return chartRelief()
    },
    nav,
  })
  let list = [],
    pending,
    origin,
    loaded
  const checkpointWarning = 'Checkpoint kept in this tab only. Export it before closing.'
  let warning = ''
  function checkpoint() {
    const r = run()
    try {
      warning = vault.keep(r, cabin.read(r, true), 'port') === 'session' ? checkpointWarning : ''
    } catch {
      warning = 'Checkpoint failed. The previous checkpoint is intact. Try Save / load.'
    }
  }
  function firstPort() {
    // Opening the freight office for a look must not erase a career.
    if (!vault.entries().choices.some((e) => e.slot === 'port' && !e.invalid)) checkpoint()
  }
  function error(r, handling) {
    if (walk.climb || walk.air) return 'Finish the ladder or land before saving.'
    return cannotSave(r, handling)
  }
  // Only the menu path should pause the ship or move focus.
  function writeVoyage(handling) {
    const r = run()
    const reason = error(r, handling)
    if (reason) return { state: 'error', message: reason }
    try {
      if (vault.keep(r, cabin.read(r)) === 'local')
        return { state: 'saved', message: 'Voyage saved' }
      return { state: 'session', message: 'Saved in this tab only. Export JSON before closing.' }
    } catch (e) {
      return { state: 'error', message: e.message + ' Existing saves unchanged.' }
    }
  }
  const toast = document.createElement('div')
  toast.id = 'save-toast'
  toast.setAttribute('role', 'status')
  toast.setAttribute('aria-atomic', 'true')
  document.body.append(toast)
  let dismiss
  function quicksave(handling) {
    const { state, message } = writeVoyage(handling)
    // The crane sits in a modal dialog above the rest of the HUD.
    const host = document.querySelector('#loading-desk[open]') || document.body
    if (toast.parentNode !== host) host.append(toast)
    const duration = state === 'saved' ? 2100 : 4000
    const label = document.createElement('span')
    label.textContent = message
    label.style.animationDuration = duration + 'ms'
    toast.dataset.state = state
    toast.replaceChildren(label)
    clearTimeout(dismiss)
    dismiss = setTimeout(() => toast.replaceChildren(), duration)
  }
  // A stale manual save can predate a paid crossing. Show both slots
  // with their ship time and account, and let the captain choose.
  function routes() {
    if (run()) return ''
    list = vault.entries().choices
    const available = ['voyage', 'port']
      .map((slot) => list.find((e) => e.slot === slot && !e.invalid))
      .filter(Boolean)
    if (!available.length) return ''
    const links = available.map(({ id, trip, slot, session, savedAt }) => {
      const place = trip.port
        ? ports[trip.port].name
        : trip.fix.destination.name + ' · ' + distance(trip.fix.range)
      const task = trip.job?.title || 'Docked'
      const date = new Date(trip.clock.utcMs).toISOString()
      const when = date.slice(8, 10) + '/' + date.slice(5, 7) + ' · ' + date.slice(11, 16) + ' UTC'
      return `<button data-action="continue-${id}"><small>${slot === 'port' ? 'Port checkpoint' : 'Resume voyage'}${session ? ' · This tab' : ''}</small>
        <b>${place} · ${trip.balance.toLocaleString('en-GB')} ℳ</b>
        <span>${task} · ${when}</span>${stamp(savedAt)}</button>`
    })
    return `<div class="bookmarks">${links.join('')}</div>`
  }
  function leaving(r) {
    const why = error(r)
    return `<div class="overline">Alpine Express &nbsp; / &nbsp; ${r.job.id}</div>
      <h2>Leave this passage?</h2>
      <section class="save-record live"><div>${description(r)}</div></section>
      <p>${why || 'Save and exit replaces your voyage save and leaves the port checkpoint alone. Use Continue on the main menu to resume.'}</p>
      <p class="terms">Leaving without saving discards changes since your last save.</p>
      <div class="foot">
        ${button('close', 'Back')}
        ${button('discard', 'Leave without saving')}
        ${why ? button('files', 'Saved passages') : button('write-exit', 'Save and exit', 'gold')}
      </div>`
  }
  function render(r) {
    const { choices, denied } = vault.entries()
    list = choices
    const reason = error(r)
    const active = r?.kind === 'freight'
    const help = denied ? 'Local storage unavailable. Export a file to keep your progress.' : warning
    return `<div class="overline">Alpine Express &nbsp; / &nbsp; Captain’s log</div>
      <h2>Saved passages</h2>
      <p class="terms">A voyage save keeps your position. The port checkpoint updates when a contract ends or you change equipment.</p>
      ${
        active
          ? `<section class="save-record live">
        <div><small>Current passage</small>${description(r)}</div>
        ${reason ? '<p>' + reason + '</p>' : '<div>' + button('write', 'Save voyage', 'gold') + button('export', 'Export JSON') + '</div>'}
      </section>`
          : ''
      }
      <p id="file-result" role="status"></p>
      ${choices.map(line).join('')}
      ${!active && !choices.length ? '<p>No saved passages yet. Choose New Game to start a freight job, or import a JSON file below.</p>' : ''}
      ${help ? '<p class="save-warning">' + help + '</p>' : ''}
      <div class="foot">
        ${button('import', 'Import JSON')}
        <input hidden type="file" id="trip-import" accept=".json,application/json" />
        ${button('close', 'Back')}
      </div>`
  }
  function confirm() {
    const r = pending.trip
    return `<div class="overline">Captain’s log &nbsp; / &nbsp; ${caption(pending.slot)}</div>
      <h2>Open saved passage?</h2>
      <section class="save-record"><div>${description(r)}${stamp(pending.savedAt)}</div></section>
      <p>This replaces the current passage on screen. Unsaved changes will be lost.</p>
      <div class="foot">${button('cancel-read', 'Back')}${button('open-record', 'Open passage', 'gold')}</div>`
  }
  function feedback(text) {
    const field = book.querySelector('#file-result')
    if (!field) return
    field.textContent = text
    field.scrollIntoView({ block: 'nearest' })
  }
  function read(raw) {
    try {
      pending = { ...vault.open(raw), raw }
    } catch (e) {
      feedback(e.message + ' No changes made.')
      return
    }
    if (!run()) return open()
    show('load')
  }
  function open() {
    const saved = pending
    const loading = prepare(saved.trip)
    if (!loading) return apply(saved)
    const marker = book.firstElementChild
    const from = current()
    const token = ++ticket
    const active = () => token === ticket && pending === saved && from === current() &&
      marker === book.firstElementChild
    let note
    if (book.open) {
      note = book.querySelector('#file-result, [data-preparing]') ?? document.createElement('p')
      note.dataset.preparing = ''
      if (!note.isConnected) book.append(note)
      note.className = 'save-warning'
      note.setAttribute('role', 'status')
      note.textContent = 'Preparing the bathyscaphe…'
    }
    return loading.then(() => {
      if (active()) apply(saved)
    }, (error) => {
      if (!active()) return
      if (!note) throw error
      note.textContent = 'Could not load the bathyscaphe. Your voyage is unchanged. Try again.'
    })
  }
  function apply(saved) {
    loaded = { raw: saved.raw, savedAt: saved.savedAt, slot: saved.slot }
    pending = null
    warning = ''
    restore(saved)
  }
  function latest() {
    // Voyage and tab copies come first in archive order. Preserve that order
    // on a tie, including old undated saves. Never rank by simulated time.
    let best
    for (const entry of vault.entries().choices) {
      if (entry.trip && (!best || (entry.savedAt ?? -1) > (best.savedAt ?? -1))) best = entry
    }
    return best
  }
  async function resume(expected) {
    // A second tab may have replaced or removed a slot while the menu was open.
    if (!expected) return false
    const entry = vault.entries().choices.find((e) => e.id === expected.id && e.raw === expected.raw)
    if (!entry?.trip || run()) return false
    await read(entry.raw)
    return !!run()
  }
  // Keep the validated source of an imported file in memory. An impact
  // never writes either slot. Ignore invalid and older checkpoints.
  function lastSave() {
    const valid = vault.entries().choices.filter((e) => !e.invalid)
    if (loaded) valid.unshift(loaded)
    valid.sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0))
    const entry = valid[0]
    if (!entry) return null
    return {
      label: caption(entry.slot),
      open: () => {
        pending = { ...vault.open(entry.raw), raw: entry.raw }
        open()
      },
    }
  }
  function back() {
    if (current() === 'load') {
      pending = null
      return show('files')
    }
    show(origin)
  }
  let ticket = 0
  book.addEventListener('change', async (e) => {
    if (e.target.id !== 'trip-import') return
    const input = e.target,
      file = input.files[0]
    input.value = ''
    const token = ++ticket
    if (!file) return
    if (file.size > fileLimit) return feedback('Save file too large. No changes made.')
    let raw
    try {
      raw = await file.text()
    } catch {
      return feedback('Unable to read this file. No changes made.')
    }
    if (token === ticket && input.isConnected && current() === 'files') read(raw)
  })
  function action(name) {
    if (name.startsWith('continue-') && !run() && current() === 'practice') {
      const entry = list.find((e) => e.id === name.slice(9))
      if (entry?.trip) read(entry.raw)
    } else if (name === 'files') {
      origin = current()
      show('files')
    } else if (name === 'open-record' && pending) open()
    else if (name === 'cancel-read') back()
    else if (
      (current() === 'leaving' && name === 'write-exit') ||
      (current() === 'files' && name === 'write')
    ) {
      const { state, message } = writeVoyage()
      if (name === 'write-exit' && state === 'saved') exit()
      else {
        // A tab-only copy would be lost on close. Stay aboard to allow export.
        if (name === 'write-exit') origin = 'leaving'
        show('files')
        feedback(state === 'saved' ? 'Voyage saved locally. Port checkpoint unchanged.' : message)
      }
    } else if (current() !== 'files') return false
    else if (name === 'import') book.querySelector('#trip-import').click()
    else if (name === 'export') {
      const r = run(),
        why = error(r)
      if (why) feedback(why)
      else {
        try {
          download(vault.prepare(r, cabin.read(r)), r)
        } catch (e) {
          feedback(e.message + ' Existing saves unchanged.')
        }
      }
    } else if (name.startsWith('read-') || name.startsWith('copy-')) {
      const entry = list.find((e) => e.id === name.slice(5))
      if (!entry || entry.invalid) feedback('Slot unavailable.')
      else if (name.startsWith('copy-')) download(entry.raw, entry.trip)
      else read(entry.raw)
    } else return false
    return true
  }
  return {
    checkpoint,
    quicksave,
    hasSaves: vault.hasSaves,
    hasSession: vault.hasSession,
    latest,
    resume,
    lastSave,
    firstPort,
    routes,
    render,
    leaving,
    action,
    back,
    confirm,
    get warning() {
      return warning
    },
    reset() {
      warning = ''
    },
  }
}
