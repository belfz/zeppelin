import { catalogue } from './catalogue.js'

export const atOutfitter = (run) => run?.kind === 'freight' && !!run.port && run.phase === 'berth'

const find = (id) => catalogue.find((item) => item.id === id)

// Single fittings have a receipt. Graded families retain every receipt
// in installation order, with only the last grade in service.
function purchase(run, item) {
  const record = run.upgrades[item.family]
  return item.grade ? record?.[item.grade - 1] : record
}

export function quote(run, id) {
  const item = find(id)
  if (!item) return { error: 'Unknown instrument.' }
  if (!atOutfitter(run)) return { error: 'Fit equipment at a mast.' }
  const record = purchase(run, item)
  if (record) {
    const grade = item.grade && run.upgrades[item.family].length
    const active = !item.grade || grade === item.grade
    const replacement = !active && catalogue.find((p) => p.family === item.family && p.grade === grade)
    return {
      installed: true,
      active,
      replacedBy: replacement?.model,
      port: record.port,
      error: item.grade ? 'Already fitted.' : item.name + ' already fitted.',
    }
  }
  if (run.job) return { busy: true, error: 'Finish the active order first.' }
  if (item.requires) {
    const part = find(item.requires)
    if (!purchase(run, part)) {
      const requires = part.model || part.name
      return { requires, error: 'Fit ' + requires + ' first.' }
    }
  }
  const after = run.balance - item.price
  if (after < 0) return { short: -after, error: `Earn another ${-after} ℳ.` }
  return { after, error: '' }
}

export function fitEquipment(run, id) {
  // Always recheck the captain's account and the selected ID. Never bill
  // a price from a button or advance to the next grade on a second click.
  const { after, error } = quote(run, id)
  if (error) return error
  const { price, family, grade } = find(id)
  const record = {
    price,
    utc: run.clock.utcMs,
    port: run.port,
    after: run.receipts.at(-1)?.id ?? null,
    opening: run.balance,
    balance: after,
  }
  if (grade) {
    run.upgrades[family] ??= []
    run.upgrades[family].push(record)
  } else run.upgrades[family] = record
  run.balance = after
  return ''
}
