import { limits } from './airship.js'
import { specification } from './catalogue.js'

function tuning(upgrades) {
  const stats = specification(upgrades)
  const grade = upgrades?.['engine-2'] ? 2 : upgrades?.['engine-1'] ? 1 : 0
  return Object.freeze({ ...limits, ...stats, grade, ahead: stats.speed / 3.6 })
}

const stock = tuning()
const fitted = new WeakMap()

// Receipts change in place at the yard. A purchase or sale always appends
// a trade, and restoring a snapshot creates a fresh set of receipts.
// Keep the derived limits out of the save and the inventory out of the tick.
export function driveFor(run) {
  const upgrades = run?.upgrades
  if (!upgrades) return stock
  const revision = run.trades?.at(-1)
  const cached = fitted.get(upgrades)
  if (cached && cached.revision === revision) return cached.drive
  const drive = tuning(upgrades)
  fitted.set(upgrades, { revision, drive })
  return drive
}
