import { decode, encode } from './snapshot.js'
import { storageKey } from '../save-file.js'
export { storageKey }

// One atomic write per slot. Never delete the previous port to make room
// for a new one. On denial or quota failure, the local copy (if readable)
// and the newer in-memory copy remain separately loadable and exportable.
export function archive(config, storage = () => localStorage, now = Date.now) {
  const memory = new Map()
  function prepare(trip, cabin, slot = 'voyage') {
    const raw = encode(trip, cabin, slot, now())
    decode(raw, config)
    return raw
  }
  function keep(trip, cabin, slot = 'voyage') {
    const raw = prepare(trip, cabin, slot)
    try {
      storage().setItem(storageKey(slot), raw)
      memory.delete(slot)
      return 'local'
    } catch {
      memory.set(slot, raw)
      return 'session'
    }
  }
  // Defer fetching the terrain used to validate saves until one exists.
  function hasSaves() {
    if (memory.size) return true
    try {
      return ['voyage', 'port'].some((slot) => storage().getItem(storageKey(slot)) !== null)
    } catch {
      return false
    }
  }
  function entries() {
    const choices = []
    let denied = false
    function append(slot, raw, session) {
      const choice = { id: (session ? 'session-' : '') + slot, slot, session, raw }
      try {
        const result = decode(raw, config)
        if (result.slot !== slot) throw Error()
        choice.trip = result.trip
        choice.savedAt = result.savedAt
      } catch {
        choice.invalid = true
      }
      choices.push(choice)
    }
    for (const slot of ['voyage', 'port']) {
      if (memory.has(slot)) append(slot, memory.get(slot), true)
      try {
        const raw = storage().getItem(storageKey(slot))
        if (raw !== null) append(slot, raw, false)
      } catch {
        denied = true
      }
    }
    return { choices, denied }
  }
  function open(raw) {
    return decode(raw, config)
  }
  return { prepare, keep, entries, open, hasSaves, hasSession: () => memory.size > 0 }
}
