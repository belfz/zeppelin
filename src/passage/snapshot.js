import { calendarYears, missionTime } from '../voyage-clock.js'
import { pirateWatch } from '../defence/patrol.js'
import { aisleFace, appointment, chosenCase, readyAt, split, wooden, workRate, workTicks } from './breakage.js'
import { fitted, lockOf } from './drop/boreas.js'
import { safeSite, siteRate, settlingTicks, rangeTo, breach } from './drop/station.js'
import { castOff, surveying, surveyLoad } from './survey/contract.js'
import { surveyHatch } from './survey/physics.js'
import { earned, riskTicks } from './drop/release.js'
import { coherentDrops, line, payDrops, paymentTime } from './drop/tally.js'
import { ticketsAtMast, ticketTotal } from './passengers.js'
import { FreightRun } from './freight.js'
import { clearApron, outboard } from './apron.js'
import { Passage, route, voyageRates, ports, otherPort, tick, observerAt, wrap } from './route.js'
import { limits, equip } from './airship.js'
import { driveFor } from './drive.js'
import { alongside, voyageRate } from './mooring.js'
import { chartEdge } from './navigation.js'
import { originalAirway } from './airway.js'
import { contactWatch } from './contact.js'
import { groundSurface } from './surface.js'
import { fuse, fuseDelay, nextOperation, passages, progress } from './gyropilot.js'
import { agreement, invoice } from './accounts.js'
import { equipmentLedger, legacyTrades } from './equipment-ledger.js'
import { specification } from './fitting.js'
import { cargoIds, cargoItem, quotation, offers, matches, dueAtMast, forecastFor } from './logistics.js'
import { receiving } from './receiving.js'
import { legOrder, services } from './itinerary.js'
import { portCall, serviceReceipt } from './service-account.js'
import { preview, marks } from './stowage.js'
import { weigh } from './trim.js'
import { Circuits } from '../circuits.js'
import { validTimes } from './journey.js'
import { format, version, readPacket } from '../save-file.js'
export { format, version, fileLimit } from '../save-file.js'

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)
const number = (x, lo = 0, hi = Number.MAX_SAFE_INTEGER) => Number.isFinite(x) && x >= lo && x <= hi
const whole = (x, lo, hi) => Number.isSafeInteger(x) && number(x, lo, hi)
const flag = (x) => typeof x === 'boolean'
// A New Year's crossing can tick past the last year on the setting dial.
const clockLimit = Date.UTC(calendarYears[1] + 2, 0) - 1
const date = (x, latest = clockLimit) => whole(x, Date.UTC(1900, 0), latest)
const key = (list, k) => typeof k === 'string' && Object.hasOwn(list, k)
const validPort = (k) => key(ports, k)
const close = (a, b) => Math.abs(a - b) < 1e-8
const fields = (src, names) => Object.fromEntries(names.map((k) => [k, src[k]]))
function check(ok, part) {
  if (!ok) throw Error('Invalid ' + part + ' in this save.')
}
// Check the complete record, independently of JSON key order. Unknown or
// obsolete fields are never assigned onto live simulation objects.
function same(x, y) {
  if (x === y) return true
  if (Array.isArray(y))
    return Array.isArray(x) && x.length === y.length && y.every((v, i) => same(x[i], v))
  if (!isObject(y) || !isObject(x)) return false
  return (
    Object.keys(x).length === Object.keys(y).length &&
    Object.keys(y).every((k) => Object.hasOwn(x, k) && same(x[k], y[k]))
  )
}
const orderId = (n) => 'AL-' + String(n).padStart(4, '0')

export function cannotSave(run, handling) {
  if (run?.deployment) return 'Wait for the scout bay to close before saving.'
  if (run?.freight?.some((f) => f.location === 'falling'))
    return 'Wait for the canopy to open and the hook to return before saving.'
  if (run?.freight?.some((f) => f.location === 'hook'))
    return 'Finish the lift or press Esc to return the case before saving.'
  if (run?.raid) return 'Wait for the all-clear before saving.'
  if (run?.sortie) return 'Bring the Lark aboard before saving.'
  if (run?.airCrane) return 'Leave S04 to save between cases.'
  if (handling) return 'Leave the freight crane between lifts to save.'
  if (run?.kind !== 'freight') return 'Only freight voyages can be saved.'
  if (run.breakage?.stage === 'alert') return 'Acknowledge the crash before saving.'
  if (run.phase === 'secured' && (split(run) || receiving(run))) return ''
  switch (run.phase) {
    case 'cruise':
    case 'berth':
      return ''
    case 'casting':
      return 'Wait for the departure lines to clear before saving.'
    case 'circuit':
      return 'Wait for the helm to return after the circuit.'
    case 'hauling':
    case 'secured':
      return 'Wait for the mast winch or the current handoff to finish.'
    default:
      return 'Recover at a port or load a previous voyage.'
  }
}

const survey = 'shore'
const sailing = [
  'from',
  'to',
  'ship',
  'clock',
  'skySeed',
  'rate',
  'compression',
  'crash',
  'fractionMs',
  'elapsed',
  'remainder',
  'steps',
  'weather',
  'phase',
  'helm',
  'openDeckSeconds',
  'distance',
  'assisting',
  'kind',
  'serial',
  'balance',
  'fuel',
  'ballast',
  'receipts',
  'trades',
  'upgrades',
  'job',
  'delivery',
  'freight',
  'breakage',
  'pirateDue',
  'port',
  'gyropilot',
  'scenario',
  'sealed',
  'phaseTime',
  'passes',
]
export function encode(run, cabin, slot = 'voyage', savedAt) {
  const reason = cannotSave(run)
  if (reason) throw Error(reason)
  if (slot === 'port' && (!run.port || run.phase !== 'berth')) throw Error('A checkpoint needs a berth.')
  const state = { ...fields(run, sailing), miss: run.miss || '', paused: false }
  if (!state.delivery) delete state.delivery
  if (!state.breakage) delete state.breakage
  if (state.pirateDue == null) delete state.pirateDue
  if (slot === 'port') state.helm = false
  return JSON.stringify({ format, version, survey, slot, savedAt, state, cabin })
}

function validatePart(run) {
  const g = run.gyropilot,
    a = run.ship
  check(isObject(g), 'gyropilot')
  const good = g.state === 'healthy',
    on = g.state === 'powered'
  check(a.gyro === (good || on) && (a.gyro || (!a.holdHeading && !a.holdAltitude)), 'hold state')
  if (good) return check(same(g, fuse()), 'unused fuse')
  const delay = fuseDelay(run.scenario, run.skySeed, run.serial)
  check(
    delay &&
      (run.phase === 'cruise' || run.phase === 'secured') &&
      ['blown', 'isolated', 'replaced', 'powered'].includes(g.state),
    'fault scenario',
  )
  const used = Number(on || g.state === 'replaced')
  check(
    g.used === used &&
      g.spares === 1 - used &&
      flag(g.acknowledged) &&
      (g.acknowledged || (g.state === 'blown' && !g.action)),
    'fuse supply',
  )
  check(
    whole(g.failedStep, run.job.step, run.steps) &&
      date(g.failedAt, missionTime(run.clock)) &&
      g.failedAt - run.job.departed >= delay * 1000,
    'failure time',
  )
  check(
    on ? date(g.restoredAt, missionTime(run.clock)) && g.restoredAt >= g.failedAt : g.restoredAt === null,
    'restore time',
  )
  if (g.action !== null) {
    check(
      run.phase === 'cruise' &&
        isObject(g.action) &&
        !on &&
        g.action.key === nextOperation(g) &&
        whole(g.action.step, g.failedStep, run.steps) &&
        progress(run) < 1,
      'repair stroke',
    )
    check(same(g.action, fields(g.action, ['step', 'key'])), 'repair action')
  }
  check(same(g, fields(g, Object.keys(fuse()))), 'circuit state')
}

function validateBreakage(r) {
  const b = r.breakage
  if (b === null) return
  const carried = b.stage === 'patched' && r.job?.calls?.length
  check((r.job?.departed != null || carried) && isObject(b), 'crate incident')
  const manual = b.manual === true
  if (!manual) {
    const expected = appointment(r)
    const earlier = carried && r.job.calls.some(({ departed, captured, at, end }) =>
      b.due <= captured && appointment({ ...r, job: { departed, site: end > at + 1 } })?.due === b.due)
    check(earlier || (expected && b.due === expected.due), 'crate incident')
    if (b.stage === 'armed') return check(same(b, expected), 'pending incident')
    check(b.due <= (r.job.captured ?? missionTime(r.clock)), 'crate incident time')
  }
  const patched = b.stage === 'patched'
  const keys = ['stage', manual ? 'manual' : 'due', 'at', 'id', 'face', 'work']
  if (b.kit) {
    const { source, step } = b.kit
    check(
      (patched || b.stage === 'tools') &&
        r.upgrades.spares &&
        (source === 'spares' || (source === 'bench' && r.upgrades.bench)) &&
        whole(step, b.at, r.steps) &&
        same(b.kit, { source, step }),
      'crate kit',
    )
    keys.push('kit')
  }
  const rate = workRate(b)
  const earliest = readyAt(b) + b.work / rate
  check(
    ['spilled', 'inspected', 'tools', 'patched'].includes(b.stage) &&
      whole(b.face, 0, 3) &&
      whole(b.at, r.job.step + 1, r.steps) &&
      whole(b.work, 0, workTicks) &&
      b.work % rate === 0 &&
      (!b.work || earliest <= r.steps) &&
      (patched ? b.work === workTicks : b.work < workTicks) &&
      (patched || b.stage === 'tools' || b.work === 0) &&
      same(b, fields(b, keys)),
    'crate repair',
  )
  const candidates = r.freight.filter((item) => wooden(item) && (!item.drop || item.drop.start > b.at))
  const item = chosenCase(r, candidates)
  check(
    item &&
      b.id === item.id &&
      ((patched && (r.job.site || r.job.route || r.phase === 'secured')) || b.face === aisleFace(item)) &&
      (item.location === 'secured' ||
        (patched && (item.drop?.start > earliest || (r.phase === 'secured' && !item.drop)))),
    'damaged cargo',
  )
}

function validateFlight(r, elevation) {
  const docked = r.phase === 'berth',
    awaiting = r.phase === 'secured',
    a = r.ship
  check(
    r.kind === 'freight' &&
      validPort(r.from) &&
      validPort(r.to) &&
      (r.job?.route
        ? r.to === r.job.destination
        : r.job && !r.job.site
          ? r.to !== r.from
          : (r.job?.site && !docked) || r.to === otherPort(r.from)) &&
      (docked
        ? r.port === r.from
        : awaiting
          ? r.port === r.to && !r.sealed
          : r.port === null && r.phase === 'cruise' && r.sealed),
    'route',
  )
  check(key(passages, r.scenario) && r.weather === passages[r.scenario].weather, 'forecast')
  check([r.helm, r.assisting, r.sealed].every(flag) && r.paused === false, 'controls')
  check(
    whole(r.steps) &&
      number(r.remainder, 0, tick) &&
      number(r.fractionMs, -0.500001, 0.500001) &&
      number(r.elapsed, 0, r.steps * tick * route.compression + 0.01) &&
      number(r.phaseTime, 0, r.steps * tick + 0.01) &&
      number(r.openDeckSeconds, 0, r.steps * tick + 0.01),
    'timing',
  )
  check(number(r.distance) && whole(r.passes) && whole(r.serial, 0, 1e9) && whole(r.balance), 'logbook')
  check(typeof r.miss === 'string' && r.miss.length < 128 && !/[<>]/.test(r.miss), 'approach warning')
  // The upper bound follows from the audited equipment and signed order.
  check(number(r.fuel) && r.fuel > 0 && same(r.ballast, []), 'stores')
  const expected = equip(alongside(awaiting ? r.to : r.from), 0)
  if (awaiting) expected.gyro = a.gyro
  if (r.job?.site && !docked && Object.hasOwn(a, 'slip')) {
    check(number(a.slip, -0.25, 0.25), 'lateral motion')
    expected.slip = 0
  }
  check(
    isObject(a) && !Object.keys(a).some((k) => !Object.hasOwn(expected, k) && k !== 'pitchRate'),
    'bridge',
  )
  check(
    Number.isFinite(a.s) &&
      Number.isFinite(a.t) &&
      number(a.altitude, 0, 5500) &&
      number(a.heading, 0, 360) &&
      number(a.pitch, -12, 12) &&
      number(a.roll, -14, 14),
    'position',
  )
  check(
    number(a.airspeed, limits.astern) &&
      number(a.order, limits.astern) &&
      number(a.rpm, 0, 1) &&
      number(a.turn, -11, 11) &&
      number(a.climb, -30, 30) &&
      (!Object.hasOwn(a, 'pitchRate') || number(a.pitchRate, -700, 700)),
    'motion',
  )
  check(
    flag(a.holdHeading) &&
      flag(a.holdAltitude) &&
      flag(a.gyro) &&
      number(a.setHeading, 0, 360) &&
      number(a.setAltitude, 0, limits.ceiling),
    'holds',
  )
  check(whole(r.skySeed, 0, 0xffffffff), 'night sky')
  check(flag(r.crash), 'collision mode')
  check(
    voyageRates.includes(r.compression) &&
      chartEdge(a) > 0 &&
      close(
        r.rate,
        docked || awaiting ? 1 : Math.min(r.compression, voyageRate(a), siteRate(a, r.job?.site)),
      ),
    'chart scale',
  )
  if (docked || awaiting) {
    check(Object.keys(expected).every((k) => a[k] === expected[k]) && !a.pitchRate, 'mooring')
  } else {
    check(a.altitude >= elevation(a.s, a.t) && r.job !== null, 'altitude or manifest')
  }
  check(
    isObject(r.clock) &&
      whole(r.clock.utcMs, Date.UTC(calendarYears[0], 0), clockLimit) &&
      (!Object.hasOwn(r.clock, 'calendarOffsetMs') || Number.isSafeInteger(r.clock.calendarOffsetMs)) &&
      (!Object.hasOwn(r.clock, 'midnightAt') || number(r.clock.midnightAt, 0, r.steps * tick)) &&
      date(missionTime(r.clock)) &&
      r.clock.rate === 1,
    'voyage clock',
  )
  const obs = observerAt(a)
  check(
    isObject(r.clock.observer) && Object.keys(obs).every((k) => close(r.clock.observer[k], obs[k])),
    'observer',
  )
}

function reconcileCases(lines, job, accepted) {
  check(Array.isArray(lines) && lines.length === job.lots.length, 'parachute receipt')
  return lines.map((row, i) => {
    const paid = accepted.includes(job.manifest[i])
    if (paid) return line(job, i, 'delivered')
    if (row?.state === 'returned') return line(job, i, 'returned')
    const fault = row?.failure
    check(
      isObject(fault) &&
        ['radius', 'low', 'high'].includes(fault.limit) &&
        number(fault.margin, 0, 500) &&
        whole(fault.ticks, 0, riskTicks),
      'parachute loss',
    )
    return line(job, i, 'lost', fields(fault, ['limit', 'margin', 'ticks']))
  })
}

// A previous survey ran straight from Bergtor to each junction or field.
// Historical totals must still match a complete, independently recomputed
// quote. Never infer the balance, rates or fuel from an imported estimate.
function signedTerms(offer, run, expected, distance = offer.site?.distance) {
  const terms = agreement(offer, run)
  // Two surveys can round to the same fuel estimate. Active field orders
  // also carry the exact distance. Validate it against the same survey.
  if (same(terms.expected, expected) && distance === offer.site?.distance) return terms
  if (offer.site && offer.origin === 'falkenau')
    offer.site.distance = originalAirway(ports[offer.origin], offer.site).length
  return agreement(offer, run, originalAirway)
}

// Replay calls in published order. A save supplies the observed fuel burn,
// fuse state and timestamps, never the price, next port or available cash.
function replayCalls(doc, account, ledger, latest, delay, finished) {
  const route = services[doc.key]
  const scenario = finished ? doc.scenario : doc.terms?.scenario
  check(scenario === forecastFor(route) && Array.isArray(doc.calls), 'service terms')
  const calls = []
  let at = 0, utc = Math.max(doc.booked, account.utc), balance = account.balance
  for (const raw of doc.calls) {
    check(isObject(raw) && at < route.stops.length - 1, 'extra stop')
    const order = legOrder(route, at)
    const terms = agreement(order, { balance, upgrades: ledger.upgrades, scenario })
    const recovered = raw.captured === null
    check(
      date(raw.utc, latest) &&
      date(raw.departed, raw.captured ?? raw.utc) && raw.departed >= utc &&
      (recovered ? finished && raw === doc.calls.at(-1) : date(raw.captured, raw.utc)) &&
      whole(raw.kg, 0, terms.fuel) &&
      ['healthy', 'blown', 'isolated', 'replaced', 'powered'].includes(raw.fuse) &&
      (raw.fuse === 'healthy' || (delay && (raw.captured ?? raw.utc) - raw.departed >= delay * 1000 &&
        calls.every((c) => c.fuse === 'healthy'))),
      'stop measurements',
    )
    if (order.site && (!recovered || raw.field)) {
      const field = raw.field
      check(
        isObject(field) && date(field.paidAt, raw.captured ?? raw.utc) &&
        field.paidAt >= raw.departed && Array.isArray(field.cases),
        'field visit',
      )
      const lots = order.lots.filter((item) => item.rig)
      const signed = { lots, manifest: cargoIds(doc.id, { lots, route }) }
      const accepted = field.cases.filter((c) => c?.state === 'delivered').map((c) => c.id)
      const slip = reconcileCases(field.cases, signed, accepted)
      check(!slip.some((c) => c.state === 'returned') && same(slip, field.cases), 'scheduled drops')
    } else check(!raw.field, 'unexpected field payment')
    const call = portCall({ ...order, id: doc.id, calls, terms }, raw)
    check(same(raw, call), 'stop payment')
    calls.push(call)
    at = order.end
    utc = call.utc
    balance = call.balance
    // At an exchange the yard pays first. A purchase can now use these
    // funds, and its effects belong only to the departing ship.
    if (!recovered && at < route.stops.length - 1) {
      const paid = ledger.after({ id: doc.id, destination: order.destination, balance, utc }, at)
      check(paid.utc <= latest, 'exchange date')
      utc = paid.utc
      balance = paid.balance
    }
  }
  if (!finished) check(at < route.stops.length - 1 && doc.at === at, 'current stop')
  return { calls, balance, at, utc }
}

// Rebuild each invoice with the equipment and cash aboard at departure.
function validateBooks(r) {
  const { receipts } = r
  check(Array.isArray(receipts) && receipts.length <= r.serial && isObject(r.upgrades), 'accounts')
  const ledger = equipmentLedger(r.trades, missionTime(r.clock))
  let account = { balance: 0, utc: -Infinity, bookable: -Infinity },
    last = 0,
    port = null
  for (const d of receipts) {
    check(
      isObject(d) &&
        typeof d.id === 'string' &&
        (key(offers, d.key) || key(services, d.key)) &&
        validPort(d.origin) &&
        key(passages, d.scenario),
      'receipt',
    )
    const n = Number(d.id.slice(3))
    check(whole(n, last + 1, r.serial) && d.id === orderId(n), 'receipt sequence')
    if (port) check(port === d.origin, 'departure port')
    if (key(services, d.key)) {
      check(
        date(d.utc, missionTime(r.clock)) && date(d.booked, d.utc) && d.booked >= account.bookable &&
        number(d.seconds) && number(d.away, 0, d.seconds + 0.001) &&
        number(d.metres) && whole(d.passes) && validTimes(d.timings, Math.round(d.seconds / tick)),
        'service receipt',
      )
      const delay = fuseDelay(d.scenario, r.skySeed, n)
      const { calls, balance } = replayCalls(d, account, ledger, d.utc, delay, true)
      check(calls.length > 0 && same(d, serviceReceipt(services[d.key], calls, d, balance)), 'service invoice')
      account = ledger.after(d)
      port = d.destination
      last = n
      continue
    }
    if (!offers[d.key].site)
      check(validPort(d.destination) && d.destination !== d.origin, 'invoice route')
    const offer = quotation(d.key, d.origin, offers[d.key].site ? undefined : d.destination)
    const recovered = d.captured === null
    if (offer.site) {
      check(validPort(d.destination), 'return airport')
      if (recovered) check(d.destination === d.origin && d.paidAt != null, 'field recovery')
    } else check(!recovered, 'mast arrival')
    const cases = cargoIds(d.id, offer)
    const job = { ...offer, manifest: cases }
    check(
      Array.isArray(d.manifest) &&
        (offer.site || d.manifest.length > 0) &&
        same(
          d.manifest,
          cases.filter((m) => d.manifest.includes(m)),
        ),
      'discharged cases',
    )
    check(
      date(d.utc, missionTime(r.clock)) &&
        (recovered || date(d.captured, d.utc)) &&
        date(d.departed, d.captured ?? d.utc) &&
        date(d.booked, d.departed) &&
        d.booked >= account.bookable && d.departed >= account.utc &&
        number(d.seconds) &&
        number(d.away, 0, d.seconds + 0.001) &&
        number(d.metres) &&
        whole(d.passes),
      'receipt times',
    )
    const delay = fuseDelay(d.scenario, r.skySeed, n)
    const terms = signedTerms(
      offer,
      { balance: account.balance, scenario: d.scenario, upgrades: ledger.upgrades },
      d.expected,
    )
    check(
      whole(d.kg, 0, terms.fuel) &&
        ['healthy', 'blown', 'isolated', 'replaced', 'powered'].includes(d.fuse) &&
        (!passages[d.scenario].incidents || d.scenario === forecastFor(offer)) &&
        (d.fuse === 'healthy' || (delay && (d.captured ?? d.utc) - d.departed >= delay * 1000)),
      'receipt supplies',
    )
    const part = { state: d.fuse, used: Number(['powered', 'replaced'].includes(d.fuse)) }
    const totals = invoice(
      { job: { ...job, terms }, gyropilot: part, fuel: terms.fuel - d.kg },
      d.manifest,
    )
    const valid = {
      ...fields(d, [
        'id',
        'manifest',
        'booked',
        'departed',
        'captured',
        'utc',
        'seconds',
        'away',
        'metres',
        'passes',
        'scenario',
        'fuse',
      ]),
      origin: offer.origin,
      destination: offer.site ? d.destination : offer.destination,
      title: offer.title,
      key: offer.key,
      sparesUsed: part.used,
      ...(offer.site ? { cases: reconcileCases(d.cases, job, d.manifest) } : {}),
      mass: offer.lots.reduce((sum, l, i) => sum + (d.manifest.includes(cases[i]) ? l.mass : 0), 0),
      ...totals,
    }
    if (offer.key === 'survey')
      check((valid.cases[0].state !== 'returned') === Object.hasOwn(d, 'paidAt'), 'survey closure')
    if (offer.site && Object.hasOwn(d, 'paidAt')) {
      check(
        date(d.paidAt, d.captured ?? d.utc) &&
          d.paidAt >= d.departed &&
          valid.cases.every((c) => c.state !== 'returned'),
        'field payment',
      )
      valid.paidAt = d.paidAt
    }
    if (Object.hasOwn(d, 'timings')) {
      check(validTimes(d.timings, Math.round(d.seconds / tick)), 'passage timings')
      valid.timings = d.timings
    }
    check(same(d, valid), 'invoice')
    account = ledger.after(valid)
    port = valid.destination
    last = n
  }
  const service = key(services, r.job?.key) && services[r.job.key]
  const origin = service ? service.stops[0].port : r.from
  if (port) check(origin === port, 'last port')
  check(!r.job || r.serial > last, 'active order number')
  let history
  if (service) {
    const delay = fuseDelay(r.scenario, r.skySeed, r.serial)
    history = replayCalls(r.job, account, ledger, missionTime(r.clock), delay, false)
  }
  check(ledger.complete() && same(r.upgrades, ledger.upgrades), 'equipment history')
  r.upgrades = ledger.upgrades
  return {
    last: account.bookable,
    ready: history?.utc ?? account.utc,
    cash: history?.balance ?? account.balance,
    history,
  }
}

function validateSurvey(r, item, original) {
  const d = item.drop
  if (!d) return check(same(item, original), 'scout bay load')
  // Flight time, the impact itself and its outcome are checked again by
  // coherentDrops. Only the canonical measurement record may enter a save.
  check(r.phase !== 'berth' && isObject(d) && isObject(d.origin) && isObject(d.velocity) &&
    (d.hit || isObject(d.failure)) &&
    number(d.separatedAt, d.start * tick - 1e-4, r.elapsed) &&
    whole(d.weatherTick, 1, r.delivery.localTicks) &&
    same(item, {
      ...castOff(original),
      location: d.hit ? 'delivered' : 'lost',
      drop: {
        ...fields(d, ['s', 't', 'altitude', 'seconds', 'range', 'hit', 'heading',
          'start', 'end', 'separatedAt', 'weatherTick']),
        origin: fields(d.origin, ['s', 't', 'altitude']),
        velocity: fields(d.velocity, ['s', 't', 'up']),
        failure: d.hit ? null : fields(d.failure, ['limit', 'margin', 'step']),
      },
    }), 'survey record')
}

function validateDrop(r, item, original) {
  const d = item.drop
  const site = r.job.site
  check(
    r.phase !== 'berth' &&
      site &&
      isObject(d) &&
      whole(d.start, r.job.step + 1, r.steps - riskTicks) &&
      d.end === d.start + riskTicks &&
      number(d.separatedAt, d.start * tick - 1e-4, r.elapsed - riskTicks * tick + 1e-4) &&
      whole(d.weatherTick, 1, r.delivery.localTicks) &&
      number(d.heading, 0, 360) &&
      number(d.pitch, -12, 12) &&
      number(d.roll, -14, 14) &&
      number(d.origin?.altitude, site.low - 32, site.high - 20) &&
      Number.isFinite(d.origin.s) &&
      Number.isFinite(d.origin.t) &&
      Math.hypot(d.origin.s - site.s, d.origin.t - site.t) <= site.radius + 2 &&
      number(d.velocity?.up, -20, 20) &&
      Number.isFinite(d.velocity.s) &&
      Number.isFinite(d.velocity.t) &&
      Math.hypot(d.velocity.s, d.velocity.t) <= 1.3501,
    'drop flight',
  )
  const fault = d.failure
  if (fault !== null) {
    check(
      isObject(fault) &&
        ['radius', 'low', 'high'].includes(fault.limit) &&
        number(fault.margin, 0, 500) &&
        whole(fault.step, d.start, d.end) &&
        same(fault, fields(fault, ['limit', 'margin', 'step'])),
      'drop loss',
    )
  }
  check(
    same(item, {
      ...original,
      location: fault ? 'lost' : 'delivered',
      drop: {
        ...fields(d, [
          'heading',
          'roll',
          'pitch',
          'failure',
          'start',
          'end',
          'separatedAt',
          'weatherTick',
        ]),
        origin: fields(d.origin, ['s', 't', 'altitude']),
        velocity: fields(d.velocity, ['s', 't', 'up']),
      },
    }),
    'drop record',
  )
}

function validateLock(r) {
  const g = fitted(r),
    p = lockOf(r),
    a = r.ship
  const site = r.job.site
  check(
    g &&
      isObject(p) &&
      r.phase === 'cruise' &&
      !r.delivery.direct &&
      r.delivery.localTicks >= settlingTicks &&
      a.gyro &&
      a.holdHeading &&
      a.holdAltitude &&
      same(p, fields(p, ['s', 't', 'altitude', 'motor', 'helm', 'lift', 'limited'])) &&
      Number.isFinite(p.s) &&
      Number.isFinite(p.t) &&
      Number.isFinite(p.altitude) &&
      !breach(site, rangeTo(p, site), p.altitude) &&
      number(p.motor, -g.motor, g.motor) &&
      number(p.helm, -g.helm, g.helm) &&
      number(p.lift, -g.lift, g.lift) &&
      flag(p.limited) &&
      close(a.order, site.wind + p.motor) &&
      close(a.setAltitude, p.altitude) &&
      close(a.setHeading, wrap(site.from + p.helm)),
    'Boreas lock',
  )
}

function validateOrder(r, plan, books) {
  const { last } = books
  const j = r.job
  check(
    j?.site
      ? flag(r.delivery?.direct) &&
          whole(r.delivery.localTicks, 0, r.steps) &&
          number(r.delivery.heave, 0, 7) &&
          whole(r.delivery.settled, 0, Math.min(settlingTicks, r.delivery.localTicks)) &&
          same(r.delivery, {
            ...fields(r.delivery, ['direct', 'localTicks', 'settled', 'heave']),
            hatch: surveying(r) ? surveyHatch : plan.loading,
            ...(Object.hasOwn(r.delivery, 'paidAt') ? { paidAt: r.delivery.paidAt } : {}),
            ...(lockOf(r) ? { lock: lockOf(r) } : {}),
          })
      : r.delivery === null,
    'delivery route',
  )
  if (!j) {
    check(j === null && r.port && !r.sealed && same(r.freight, []), 'idle berth')
    return check(r.fuel === specification(r.upgrades).capacity, 'berth fuel')
  }
  check(
    isObject(j) &&
      (key(offers, j.key) || key(services, j.key)) &&
      j.id === orderId(r.serial) &&
      r.serial > 0 &&
      whole(j.step, 0, r.steps) &&
      number(j.away, 0, r.openDeckSeconds + 0.001) &&
      date(j.booked, missionTime(r.clock)) &&
      j.booked >= last,
    'order',
  )
  let offer
  const { history } = books
  if (history) {
    offer = legOrder(services[j.key], history.at)
    check(offer.origin === r.from && offer.destination === r.to && j.timings, 'onward route')
  } else offer = quotation(j.key, r.from, offers[j.key].site ? undefined : r.to)
  if (passages[r.scenario].incidents) check(r.scenario === forecastFor(offer), 'mission forecast')
  const terms = signedTerms(
    offer,
    { balance: books.cash, scenario: r.scenario, upgrades: r.upgrades },
    j.terms?.expected,
    j.site?.distance,
  )
  const expected = {
    ...offer,
    terms,
    id: j.id,
    manifest: cargoIds(j.id, offer),
    ...(history ? { calls: history.calls } : {}),
    booked: j.booked,
    step: j.step,
    away: j.away,
  }
  if (Object.hasOwn(j, 'timings')) {
    check(validTimes(j.timings, r.steps - j.step), 'active passage timings')
    expected.timings = j.timings
  }
  if (r.phase === 'secured') {
    check(date(j.captured, missionTime(r.clock)) && (!j.site || r.delivery.direct), 'secured arrival')
    expected.captured = j.captured
  }
  if (r.phase !== 'berth') {
    check(date(j.departed, j.captured ?? missionTime(r.clock)) && j.departed >= Math.max(books.ready, j.booked), 'departure')
    expected.departed = j.departed
  }
  check(same(j, expected), 'signed terms')
  check(r.phase === 'berth' ? r.fuel === terms.fuel : r.fuel <= terms.fuel, 'departure fuel')
  check(Array.isArray(r.freight) && r.freight.length === j.manifest.length, 'manifest')
  const checked = []
  for (const [i, id] of j.manifest.entries()) {
    const item = r.freight[i],
      lot = offer.lots[i]
    check(isObject(item) && item.id === id, 'cargo ID')
    const original = cargoItem(plan, id, offer.destination, lot)
    if (surveyLoad(lot)) {
      validateSurvey(r, item, original)
      if (!item.drop) checked.push(item)
    } else if (item.drop) {
      validateDrop(r, item, original)
    } else if (item.location === 'delivered') {
      check(
        r.phase === 'secured' && !split(r) && dueAtMast(j, i) &&
          same(item, { ...original, location: 'delivered' }),
        'yard handoff',
      )
    } else if (item.bay === null) {
      check(!j.route || lot.from === j.at, 'through cargo left aboard')
      check(!r.sealed && r.phase === 'berth' && same(item, original), 'warehouse inventory')
      checked.push(original)
    } else {
      check(marks.includes(item.bay) && matches(j, item, i), 'secured load')
      const proposal = preview(plan, [...checked, original], id, item.bay, item.rotation)
      check(!proposal.error && same(item, proposal.candidate), 'cargo footprint')
      checked.push(proposal.candidate)
    }
  }
  if (j.site) {
    if (lockOf(r)) validateLock(r)
    check(coherentDrops(r), 'release sequence')
    if (!checked.some((item) => item.rig || surveyLoad(item))) {
      check(r.delivery.direct, 'completed field')
      // Older voyages waited to credit all three cases at the mast.
      // Migrate only a fully reconciled, still-unpaid account.
      const expectedTime = paymentTime(r)
      if (!j.route && !surveying(r) && !Object.hasOwn(r.delivery, 'paidAt')) check(payDrops(r, expectedTime), 'pending field payment')
      const paid = r.delivery.paidAt
      check(
        date(paid, missionTime(r.clock)) && paid >= j.departed && Math.abs(paid - expectedTime) <= 1,
        'field payment time',
      )
    } else check(!Object.hasOwn(r.delivery, 'paidAt') && (!j.route || !r.delivery.direct), 'premature field payment')
  }
  // S04 can restow or release cases in flight. Only the original beds
  // can be checked against the departure trim and signed fill.
  if (r.sealed && (!j.site || r.phase === 'berth'))
    check(weigh(checked, terms.fuel, r.ballast).safe, 'departure trim')
}

function validateCabin(data, r, nav, checkpoint) {
  check(
    isObject(data) && ['helm', 'interior', 'exterior', 'cutaway', 'office'].includes(data.mode),
    'view',
  )
  check((data.mode === 'office') === checkpoint && (data.mode === 'helm') === r.helm, 'helm access')
  const w = data.walk
  if (data.camera !== undefined)
    check(
      (data.mode === 'helm' || (data.mode === 'interior' && outboard(w?.level))) &&
        ['exterior', 'cutaway'].includes(data.camera),
      'view camera',
    )
  if (data.mode === 'interior') {
    check(
      isObject(w) &&
        (w.level === 'apron'
          ? Number.isFinite(w.x) && Number.isFinite(w.y) && clearApron(w.x, w.y)
          : number(w.x, 0, 250) && number(w.y, -25, 25)) &&
        number(w.yaw, -1e8, 1e8) &&
        number(w.pitch, -1.49, 1.49) &&
        flag(w.onBridge) &&
        [null, 'galley', 'landing', 'boarding', 'stage', 'stair', 'apron'].includes(w.level),
      'player position',
    )
    check(
      !w.level || (!w.onBridge && (!outboard(w.level) || (r.port && !r.sealed))),
      'deck access',
    )
  } else check(w === null, 'view position')
  check(Array.isArray(data.doors) && data.doors.length === nav.doors.length, 'doors')
  for (const [i, d] of data.doors.entries())
    check(
      isObject(d) &&
        d.number === nav.doors[i].number &&
        number(d.phase, -0.24, 1) &&
        [-0.24, 0, 1].includes(d.goal),
      'door travel',
    )
  const lights = new Circuits(nav.electrical)
  const c = data.lights
  check(
    isObject(c) &&
      isObject(c.levels) &&
      Object.keys(c.levels).length === lights.groups.size &&
      Object.values(c.levels).every((v) => number(v, 0.001, 1)),
    'switchboard',
  )
  lights.restore(c)
  check(whole(data.rows, 0, lights.cargoRows.length) && number(data.delay, -2, 2), 'hold relays')
}

// v1 flew the same local relief on a 122° true course. Rotate headings,
// including orders and separated loads, without changing any local metre,
// manoeuvre, clock tick or fee. Verify the old observer before replacing it.
function orientLegacy(r) {
  const a = r.ship,
    old = 122
  function rotate(value) {
    check(number(value, 0, 360), 'legacy bearing')
    return wrap(value + route.course - old)
  }
  check(
    isObject(a) && isObject(r.clock?.observer) && ['seeburg', 'valdora'].includes(r.from),
    'legacy flight',
  )
  const before = observerAt(a, old)
  check(
    Object.keys(before).every((k) => close(before[k], r.clock.observer[k])),
    'observer',
  )
  a.heading = rotate(a.heading)
  a.setHeading = rotate(a.setHeading)
  r.clock.observer = observerAt(a)
  if (r.job?.site) {
    const site = r.job.site
    check(key(offers, r.job.key) && offers[r.job.key].site, 'legacy field')
    const expected = quotation(r.job.key, r.from).site
    check(
      close(rotate(site.bearing), expected.bearing) && rotate(site.from) === expected.from,
      'legacy field bearings',
    )
    site.bearing = expected.bearing
    site.from = expected.from
    check(Array.isArray(r.freight), 'legacy cargo')
    for (const f of r.freight) if (f?.drop) f.drop.heading = rotate(f.drop.heading)
  }
}

// Only a change of survey may move a saved ship. Validate the original
// observer and altitude first. If a new ridge intersects the hull, keep
// the horizontal fix and give the captain room to resume flight.
function clearNewRidge(r, terrain, previous, previousStep) {
  const a = r.ship
  if (r.phase !== 'cruise') return
  const peak = terrain.ceiling(a.s - 150, a.t - 150, a.s + 150, a.t + 150)
  if (a.altitude > peak + 65) return
  const clearance = contactWatch(terrain).clearance(a)
  if (clearance > 0) return
  const old = { elevation: previous, airports: terrain.airports }
  if (contactWatch(old, groundSurface(old, previousStep)).clearance(a) <= 0) {
    check(a.altitude >= terrain.elevation(a.s, a.t), 'altitude')
    return
  }
  // Use the surface that caused the overlap. Even a pre-Bergtor
  // voyage can be grazing a new shelf. Taking the highest ridge
  // within two kilometres here could lift it 900 m above the lake.
  const inland = { elevation: terrain.inlandElevation, airports: terrain.airports }
  const bank = inland.elevation && contactWatch(inland).clearance(a) > 0
  const safe = bank
    ? a.altitude - clearance + 12
    : terrain.ceiling(a.s - 2000, a.t - 2000, a.s + 2000, a.t + 2000) + 128
  a.altitude = safe
  if (a.holdAltitude) a.setAltitude = Math.max(a.setAltitude, safe)
  r.clock.observer = observerAt(a)
}

export function decode(raw, { plan, terrain, elevation = terrain?.elevation, nav }) {
  const packet = readPacket(raw)
  const { slot, state: r, cabin, savedAt } = packet
  // A 1× approach reveals nothing about the old automatic setting.
  if (isObject(r)) {
    if (!Object.hasOwn(r, 'compression') || r.compression === true) r.compression = route.compression
    else if (r.compression === false) r.compression = 1
    if (!Object.hasOwn(r, 'crash')) r.crash = false
    // Repeated imports of pre-aurora files must give the same sky.
    if (!Object.hasOwn(r, 'skySeed')) r.skySeed = 0
    if (!Object.hasOwn(r, 'delivery')) r.delivery = null
    if (!Object.hasOwn(r, 'breakage')) r.breakage = null
    if (!Object.hasOwn(r, 'pirateDue')) r.pirateDue = null
    if (packet.version < 3) {
      check(!Object.hasOwn(r, 'trades'), 'legacy equipment')
      r.trades = legacyTrades(r)
    }
  }
  check(
    ['voyage', 'port'].includes(slot) &&
      isObject(r) &&
      same(r, fields(r, [...sailing, 'miss', 'paused'])),
    'save structure',
  )
  check(slot !== 'port' || r.phase === 'berth', 'checkpoint')
  if (packet.version === 1) orientLegacy(r)
  check([undefined, 'bergtor', 'alpine', survey].includes(packet.survey), 'survey')
  const previous =
    packet.survey === 'alpine'
      ? terrain?.inlandElevation
      : packet.survey === 'bergtor'
        ? terrain?.survey?.elevation
        : packet.survey === undefined && terrain?.previousElevation
  validateFlight(r, previous || elevation)
  const books = validateBooks(r)
  // Only the receipts remaining after the last sale can authorise speed.
  const { ahead } = driveFor(r)
  check(r.ship.airspeed <= ahead && r.ship.order <= ahead, 'motion')
  validateOrder(r, plan, books)
  validateBreakage(r)
  if (r.phase === 'secured') check(split(r) || receiving(r), 'pending handoff')
  if (r.pirateDue !== null)
    check(r.job?.departed != null && r.pirateDue === pirateWatch(r), 'pending pirate raid')
  const paid = r.delivery?.paidAt != null ? earned(r) : 0
  check(r.balance === books.cash + paid + ticketTotal(ticketsAtMast(r.job)), 'balance')
  if (r.job?.site) check(safeSite(r.job.site, terrain ?? { elevation }), 'terrain clearance')
  validatePart(r)
  validateCabin(cabin, r, nav, slot === 'port')
  if (previous) clearNewRidge(r, terrain, previous, packet.survey === 'alpine' ? undefined : 12)
  // Recreate private terrain and clock bindings, leaving no animation,
  // audio or wall-clock handles in the file.
  const trip = Object.assign(
    new FreightRun({ from: r.from, skySeed: r.skySeed }, terrain ?? elevation),
    Passage.restore(r),
  )
  trip.cargoPlan = plan
  if (trip.delivery) {
    const obs = trip.station
    check(trip.phase !== 'berth' || trip.delivery.localTicks === 0, 'site time')
    check(!lockOf(trip) || !obs.error, 'Boreas position')
    check(!trip.delivery.settled || (obs.slow && !obs.error), 'station hold')
  }
  return { trip, cabin, slot, savedAt }
}
