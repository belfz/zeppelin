import { missionTime } from '../voyage-clock.js'
import { catalogue, receipt, releases, setReceipt } from './catalogue.js'

// Account rules are historical data. Keep a compact, permanent copy of
// each issued tariff, independent of today's stock, artwork and effects.
// A zero price denotes standard gear, which never has a receipt.
const original = [
  ['trim', 280],
  ['sight', 240],
  ['lark', 4200],
  ['boreas-1', 300],
  ['boreas-2', 900, ['boreas-1']],
]
const trees = [
  ...original.filter(([id]) => id !== 'lark'),
  ['engine-1', 4000],
  ['engine-2', 8000, ['engine-1', 'tank-1']],
  ['tank-1', 1400],
  ['tank-2', 2800, ['tank-1']],
  ['kestrel', 5000, ['engine-2'], 'tuning'],
  ['albatross', 5000, ['engine-2'], 'tuning'],
  ['clutch', 1700, ['kestrel']],
  ['governor', 1700, ['albatross']],
  ['rifle', 0],
  ['armour', 1800, ['rifle']],
  ['lark', 4200, ['rifle']],
  ['light-frame', 2200, ['lark'], 'airframe'],
  ['armoured-frame', 2200, ['lark'], 'airframe'],
  ['gauge', 450, ['trim']],
  ['auto-trim', 1800, ['boreas-2', 'gauge']],
  ['hydrogen', 0],
  ['helium', 12000, ['hydrogen']],
  ['repair-kit', 0],
  ['spares', 600, ['repair-kit']],
  ['meter', 750, ['repair-kit']],
  ['bench', 1900, ['spares', 'meter']],
]

function edition(rate, rows) {
  const parts = new Map()
  for (const [id, price, requires = [], exclusive] of rows)
    parts.set(id, { price, requires, exclusive })
  return { rate, parts }
}

// To issue a new version, increment this number and archive its rules
// here before shipping. Keep every earlier ID readable. A change of
// prerequisites applies to new trades only. A retired ID needs an explicit
// receipt mapping in the catalogue before its replacement can ship.
export const catalogueVersion = 2
const editions = new Map([
  [1, edition(null, original)], // Single receipts. No resale.
  [2, edition(70, trees)],
])
// The first five-tree edition reserves the future mission IDs. A development
// build can try a new edition and opt into either family before archiving it.
function issuedRows(items) {
  return items
    .filter(({ release }) => !['rescue', 'photography'].includes(release) || releases[release])
    .map(({ id, price, requires, exclusive }) => [id, price, [...requires], exclusive])
}
if (!editions.has(catalogueVersion)) {
  const { rate } = editions.get(catalogueVersion - 1)
  editions.set(catalogueVersion, edition(rate, issuedRows(catalogue)))
}
export const resaleRate = editions.get(catalogueVersion).rate
export const refundFor = (price, rate = resaleRate) => Math.round((price * rate) / 100)

// Release check. A shelf edit must never silently rewrite an issued tariff.
export function validateTariff(items = catalogue) {
  const { parts } = editions.get(catalogueVersion)
  const rows = issuedRows(items)
  if (rows.length !== parts.size) throw Error('Publish a new equipment catalogue version.')
  for (const [id, price, requires, exclusive] of rows) {
    const rule = parts.get(id)
    if (
      !rule ||
      rule.price !== price ||
      rule.exclusive !== exclusive ||
      rule.requires.length !== requires.length ||
      requires.some((p) => !rule.requires.includes(p))
    )
      throw Error('Update the equipment catalogue version for ' + id + '.')
  }
}

function check(valid) {
  if (!valid) throw Error('Invalid equipment transaction in this save.')
}

// Older files retain the six payment fields on each fitted item. Within
// one invoice interval, cash only ever fell, even on the same UTC tick.
export function legacyTrades({ receipts, upgrades }) {
  check(Array.isArray(receipts) && upgrades && typeof upgrades === 'object')
  const orders = new Map(receipts.map((d, index) => [d?.id, index]))
  const trades = []
  for (const [id] of original) {
    const paid = receipt(upgrades, id)
    if (!paid) continue
    check(orders.has(paid.after) && Number.isSafeInteger(paid.opening))
    trades.push({ version: 1, id, action: 'buy', refund: 0, ...paid })
  }
  trades.sort((a, b) => orders.get(a.after) - orders.get(b.after) || b.opening - a.opening)
  return trades.map((trade, i) => ({ ...trade, sequence: i + 1 }))
}

// The same account entry is constructed at the counter and when auditing
// a file. Never accept a price, refund or resulting balance from the file.
function transaction(upgrades, { version, sequence, id, action, utc, port, after, opening }) {
  const rules = editions.get(version)
  const part = rules?.parts.get(id)
  check(part?.price > 0 && (action === 'buy' || action === 'sell'))
  const owned = receipt(upgrades, id)
  const buying = action === 'buy'
  if (buying) {
    check(!owned && part.requires.every((p) => rules.parts.get(p)?.price === 0 || receipt(upgrades, p)))
    if (part.exclusive)
      for (const [key, other] of rules.parts)
        check(other.exclusive !== part.exclusive || !receipt(upgrades, key))
  } else {
    check(owned && rules.rate !== null)
    for (const [key, other] of rules.parts)
      check(!other.requires.includes(id) || !receipt(upgrades, key))
  }
  const price = buying ? part.price : owned.price
  const refund = buying ? 0 : refundFor(price, rules.rate)
  const balance = opening + (buying ? -price : refund)
  check(Number.isSafeInteger(balance) && balance >= 0)
  const payment = { price, utc, port, after, opening, balance }
  return {
    trade: { version, sequence, id, action, refund, ...payment },
    payment: buying ? payment : null,
  }
}

// The departure balance includes everything bought at that mast, whether
// before or after accepting a job. Inside a service, only a paid stop can
// fund purchases for the next leg. Index by stop, even on a return visit.
const stopAccount = (id, at) => id + '@' + at

// The market rechecks stock before asking the ledger to commit a quote.
export function recordTrade(run, id, action, price, refund = 0) {
  check(run?.kind === 'freight' && run.phase === 'berth' && run.port && (!run.job || action === 'buy'))
  const { trade, payment } = transaction(run.upgrades, {
    version: catalogueVersion,
    sequence: run.trades.length + 1,
    id,
    action,
    utc: missionTime(run.clock),
    port: run.port,
    after: run.job?.at ? stopAccount(run.job.id, run.job.at) : run.receipts.at(-1)?.id ?? null,
    opening: run.balance,
  })
  check(trade.price === price && trade.refund === refund)
  setReceipt(run.upgrades, id, payment)
  run.trades.push(trade)
  run.balance = trade.balance
  return trade
}

// Replay after each verified invoice or intermediate call. Keep the time
// of the last sale separate: purchases can follow booking, but every
// transaction at a port must precede departure.
export function equipmentLedger(trades, now) {
  check(Array.isArray(trades))
  const upgrades = { trim: null }
  let next = 0
  function after({ id, destination, utc, balance }, stop) {
    let bookable = utc
    if (stop != null) id = stopAccount(id, stop)
    while (trades[next]?.after === id) {
      const t = trades[next]
      if (stop != null) check(t.action === 'buy')
      check(Number.isSafeInteger(t.utc) && t.utc >= utc && t.utc <= now)
      check(Number.isSafeInteger(t.version) && (!next || t.version >= trades[next - 1].version))
      const { trade, payment } = transaction(upgrades, {
        version: t.version,
        sequence: next + 1,
        id: t.id,
        action: t.action,
        utc: t.utc,
        port: destination,
        after: id,
        opening: balance,
      })
      const keys = Object.keys(trade)
      check(Object.keys(t).length === keys.length && keys.every((key) => t[key] === trade[key]))
      setReceipt(upgrades, t.id, payment)
      balance = trade.balance
      utc = trade.utc
      if (trade.action === 'sell') bookable = utc
      next++
    }
    return { balance, utc, bookable }
  }
  return { upgrades, after, complete: () => next === trades.length }
}
