// The portable envelope is independent of the deck, ship and terrain.
// Only the game's decode() may turn its contents into a running voyage.
export const format = 'aurelia.alpine'
export const version = 1
export const fileLimit = 4 * 1024 * 1024
export const storageKey = (slot) => format + '.v' + version + '.' + slot

export function readPacket(raw) {
  if (typeof raw !== 'string' || raw.length > fileLimit) throw Error('Save file missing or too large.')
  let packet
  try {
    packet = JSON.parse(raw, (k, v) => {
      if (['__proto__', 'constructor', 'prototype'].includes(k)) throw Error()
      return v
    })
  } catch {
    throw Error('Unreadable file. Choose an Aurelia JSON save.')
  }
  if (packet?.format !== format) throw Error('This is not an Alpine freight save.')
  if (packet.version !== version)
    throw Error('Unsupported save version. Choose another file or a port checkpoint.')
  const { savedAt } = packet
  // v1 files can predate local wall-clock timestamps.
  if (
    savedAt !== undefined &&
    (!Number.isSafeInteger(savedAt) || savedAt < 0 || savedAt > Date.UTC(9999, 11, 31, 23, 59, 59, 999))
  )
    throw Error('Invalid save date in this save.')
  return packet
}

export const caption = (slot) => (slot === 'port' ? 'Port checkpoint' : 'Voyage save')
const local = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' })
export function stamp(savedAt) {
  if (savedAt === undefined) return '<span class="save-time">Save time unavailable</span>'
  const instant = new Date(savedAt).toISOString()
  return `<time class="save-time" datetime="${instant}">Saved ${local.format(savedAt)} · local</time>`
}

export function download(raw, r) {
  const link = document.createElement('a')
  link.download = 'Aurelia-' + (r.job?.id || r.port) + '-' + r.steps + '.json'
  link.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
  document.body.append(link)
  try {
    link.click()
  } finally {
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  }
}
