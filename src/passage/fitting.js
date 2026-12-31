import { missionTime } from '../voyage-clock.js'
import { catalogue } from './catalogue.js'

export const atMarket = (run) => run?.kind === 'freight' && !!run.port && run.phase === 'berth'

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
  if (!atMarket(run)) return { error: 'Fit equipment at a mast.' }
  const record = purchase(run, item)
  if (record) {
    const previous = item.grade > 1 && find(item.requires)
    return {
      installed: true,
      active: !item.grade || run.upgrades[item.family].length === item.grade,
      upgradedFrom: previous?.model,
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

// A replaced grade stays on the account but belongs on neither shelf.
export function marketStock(run) {
  const market = []
  const equipped = []
  for (const [index, item] of catalogue.entries()) {
    const offer = quote(run, item.id)
    const entry = { item, offer, figure: index + 1 }
    if (!offer.installed) market.push(entry)
    else if (offer.active) equipped.push(entry)
  }
  return { market, equipped }
}

export function fitEquipment(run, id) {
  // Always recheck the captain's account and the selected ID. Never bill
  // a price from a button or advance to the next grade on a second click.
  const { after, error } = quote(run, id)
  if (error) return error
  const { price, family, grade } = find(id)
  const record = {
    price,
    utc: missionTime(run.clock),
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
