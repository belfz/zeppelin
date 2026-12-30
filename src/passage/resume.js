import { boardingStep } from '../boarding.js'
import { canStand, pilots } from '../walk.js'
import { outboard } from './apron.js'

// Ship-local coordinates only. The scenery, wind, texture caches and
// camera transforms are derived again when the new voyage is mounted.
export function cabinState({ world, doors, walk, view, setMode }) {
  const {
    nav,
    deckLighting: { circuits },
  } = world
  function fittings() {
    return {
      lights: circuits.toJSON(),
      rows: circuits.litRows,
      delay: circuits.rowDelay,
      doors: doors.snapshot(),
    }
  }
  function restoreFittings(record) {
    doors.restore(record.doors)
    circuits.restore(record.lights)
    circuits.litRows = record.rows
    circuits.rowDelay = record.delay
    circuits.changed()
  }
  function read(run, port = false) {
    const { x, y, pitch, yaw, onBridge, level } = walk
    const camera = view()
    const mode = port ? 'office' : run.helm ? 'helm' : outboard(level) ? 'interior' : camera
    return {
      mode,
      ...((mode === 'helm' || mode === 'interior') && camera !== 'interior' ? { camera } : {}),
      ...fittings(),
      walk: mode === 'interior' ? { x, y, pitch, yaw, onBridge, level: level || null } : null,
    }
  }
  function restore(record) {
    restoreFittings(record)
    if (record.mode === 'office') setMode('exterior')
    else if (record.mode === 'helm') setMode('interior', pilots, false)
    else if (record.mode !== 'interior') setMode(record.mode)
    else {
      // Check with the restored doors, stairs, cargo and panel in place.
      // An obsolete position falls back inside the pilots' cabin.
      const w = record.walk
      const clear = w.onBridge
        ? canStand(nav, w.x, w.y, true)
        : boardingStep(nav, w.level, w.x, w.y, canStand) === w.level
      if (!clear) {
        setMode('interior', pilots, false)
        return false
      }
      walk.x = w.x
      walk.y = w.y
      walk.yaw = w.yaw
      walk.pitch = w.pitch
      walk.onBridge = w.onBridge
      walk.level = w.level
      // Publish the saved room and view together on the first frame.
      setMode(record.camera || 'interior', null, false)
    }
    return true
  }
  return { fittings, restoreFittings, read, restore }
}
