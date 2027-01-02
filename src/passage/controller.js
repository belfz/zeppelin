import { canInspect, hasLark, surveying } from './survey/contract.js'
import { scoutBay } from './survey/vessel.js'
import { surveyDesk } from './survey/console.js'
import { stationLimits } from './drop/station.js'
import { besideScout, boardPrompt } from '../sortie.js'
import { larkReason } from '../defence/lark.js'
import { defence as bridgeDefence } from '../defence/controller.js'
import { raidSheet } from './alerts.js'
import { acknowledgeCrash, breakCrate, breakReason, split } from './breakage.js'
import { cargoWatch, crashSheet } from './cargo/watch.js'
import { dockCamera } from './camera.js'
import { outboard } from './apron.js'
import { passages as decks } from '../boarding.js'
import { cabinState } from './resume.js'
import { saveDesk } from './files.js'
import { atMarket, commitTrade } from './fitting.js'
import { marketName, marketPage, mountMarket } from './market.js'
import { installationTour, shipFittings } from './installation.js'
import './installation.css'
import { gyroDrive } from './drop/whirr.js'
import { dropSight } from './drop/sight.js'
import { periscope } from './drop/periscope.js'
import { binnacle } from './drop/binnacle.js'
import { fitted, lockOf } from './drop/boreas.js'
import { reserveKg } from './accounts.js'
import { serviceStation } from './service.js'
import { missionStack } from './missions.js'
import { watchLoads } from './drop/watch.js'
import { cargoSound } from './drop/audio.js'
import { fallingLoads } from './drop/flight-art.js'
import { fieldWork } from './drop/crane.js'
import { cargoStation, loadingProblem } from './hoist-view.js'
import { helmPosition, pilots } from '../walk.js'
import { hawser } from './hawser.js'
import { valleyAudio } from './valley-audio.js'
import { signals } from './signals.js'
import { incident, impactSheet } from './incident.js'
import { prepareImpact } from './impact-audio.js'
import { approachDisplay, landingKeys } from './approach-display.js'
import { FreightRun, castTime } from './freight.js'
import { inbound } from './drop/inbound.js'
import { dispatchPage, receiptPage, refusedPage, abandonPage } from './manifest-view.js'
import { settle, surrender, recover } from './settlement.js'
import { receiving, unloadPrompt } from './receiving.js'
import { otherPort, ports, voyageRates } from './route.js'
import { Crossing } from './crossing.js'
import ChartPrinter from './print-chart.js?worker&inline'
import { fetchRelief } from './relief.js'
import { loadModel } from '../model-loader.js'
import { landscapeMaps } from './highlands.js'
import { countryside } from './terrain.js'
import { winds } from './airship.js'
import { legHint } from './pilotage.js'
import { chartService, nextStop } from './itinerary.js'
import { passengerCount, passengerGroups, ticketsAtMast, ticketTotal } from './passengers.js'
import { scheduleForecast } from './forecast.js'
import { regionalChart } from './chart.js'
import { drawScoutChart } from './scout-chart.js'
import { activeProfile } from './profile.js'
import { airway, voyagePath } from './airway.js'
import { plotter } from './plotter.js'
import { axes, orders, bridgeRig } from './helm.js'
import { quadrant } from './quadrant.js'
import { chartEdge } from './navigation.js'
import { clockTime, degrees, distance, marks, print, paceReading } from './readings.js'
import {
  chartReadings,
  chartPage,
  craneChart,
  pauseReadings,
  pausePage,
  paceDetail,
  toggleCollision,
  training,
  terrainWarning,
} from './book.js'
import './passage.css'
import './drop/return.css'

const $ = (selector) => document.querySelector(selector)
const chartPages = ['chart', 'dispatch', 'craneChart']
function paceStep({ key, code, shiftKey }) {
  // The actual character takes priority on international layouts.
  if (key === '<') return -1
  if (key === '>') return 1
  if (shiftKey && code === 'Comma') return -1
  if (shiftKey && code === 'Period') return 1
  return 0
}

export function passageControl({
  world,
  renderer,
  walk,
  ambience,
  flight,
  scout,
  glasses,
  encounter,
  setMode,
  setView,
  closeMenus,
  touch,
  camera,
  controls,
  doors,
  editClock,
  view,
  home,
  play,
}) {
  const { access, scene, nav } = world
  const rig = bridgeRig(world.ship)
  const rope = hawser(scene)
  const canopies = fallingLoads(world.freightArt)
  const cameraRun = dockCamera(camera, controls)
  const audio = signals(ambience)
  const gyroSound = gyroDrive(ambience, walk)
  const shrouds = cargoSound(ambience, audio)
  const valley = valleyAudio(ambience, walk, camera)
  const ui = document.createElement('section')
  ui.id = 'passage'
  ui.innerHTML = `
    <div id="underway" hidden>
      <button id="route-card" title="Chart (M)" aria-keyshortcuts="M"><strong></strong>
        <span><time></time> · <b id="route-speed"></b><span id="route-task"></span></span>
        <span id="schedule" hidden></span>
        <span id="drop-paid" hidden></span>
      </button>
      <button id="to-helm" title="Return to the helm (H)">Helm <kbd>H</kbd></button>
      <button id="to-market" aria-keyshortcuts="O" hidden>${marketName} <kbd>O</kbd></button>
      <div id="orders" role="status" hidden></div>
      <button id="quay" hidden></button>
      <div id="quadrant" hidden></div>
    </div>`
  document.body.append(ui)
  const sail = $('#sail'),
    dock = $('#underway'),
    consolePanel = $('#quadrant')
  const book = document.createElement('dialog')
  book.id = 'logbook'
  const pause = document.createElement('button')
  pause.id = 'halt'
  pause.title = 'Pause passage (Esc or P)'
  pause.setAttribute('aria-label', 'Pause passage')
  pause.innerHTML =
    '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="4" width="5" height="16" rx="1"/><rect x="14" y="4" width="5" height="16" rx="1"/></svg>'
  pause.hidden = true
  $('.tools').prepend(pause)
  const loadingBay = cargoStation({
    world,
    walk,
    ambience,
    audio,
    touch,
    helm,
    release,
    pauseClock,
    openSaves() {
      show('pause')
      files.action('files')
    },
  })
  const bay = scoutBay(world, scout, camera)
  const survey = surveyDesk({ helm, pauseClock, ambience, audio, report })
  const { gear: gearArt } = loadingBay
  const { keys, draw } = quadrant(consolePanel, command)
  const watch = watchLoads(dock, controls)
  const inboundPanel = inbound(dock, command)
  const scope = periscope(world)
  const sight = dropSight(dock, renderer)
  const regulator = binnacle(
    world,
    $('#view'),
    camera,
    () => trip?.helm && walk.active && !walk.looking && !page && !trip.paused && $('#list').hidden,
    () => command('boreas'),
  )
  const hardware = shipFittings(world, scout, scope, regulator)
  const tour = installationTour(book, hardware, pauseClock)
  let hadLock = false
  const beacon = approachDisplay(dock, command, touch)
  const shot = incident({ ambience, controls, touch, skip: skipImpact })
  let lastSave
  const missions = missionStack(book, audio)
  let trip, relief, terrain, chart, table, page, preview, message, until, lastChart, loading
  const repairs = cargoWatch({ world, walk, ambience, parent: dock, setMode, report, trip: () => trip })
  const panel = serviceStation({
    world,
    walk,
    touch,
    parent: dock,
    audio,
    report,
    release,
    setMode,
    trip: () => trip,
  })
  const cabin = cabinState({ world, doors, walk, view, setMode })
  const defence = bridgeDefence({
    world, walk, camera, renderer, glasses, encounter, run: () => trip, cabin, begin,
    alertCrew() {
      until = 0
      show('raid')
    },
  })
  const files = saveDesk({
    plan: world.freightArt.plan,
    nav,
    chartRelief: () => relief,
    cabin,
    walk,
    book,
    prepare: (saved) => surveying(saved) && bay.prepare(),
    restore: (saved) => begin(true, saved),
    run: () => trip,
    current: () => page,
    exit,
    show,
  })
  const patch = { from: 'seeburg', weather: 'calm' }
  const routeName = $('#route-card strong'),
    clock = $('#route-card time'),
    speed = $('#route-speed'),
    task = $('#route-task'),
    schedule = $('#schedule'),
    dropPaid = $('#drop-paid'),
    notice = $('#orders')
  const shortcuts = $('#to-helm')
  const market = $('#to-market')
  const routeCard = $('#route-card')
  // Keep the last reading local to this HUD. A reload must start with
  // the restored ship and passage clock, never a previous captain's ETA.
  let forecast, service, phaseAtReading, target, readAgain
  function updateSchedule() {
    const { job, phase, delivery, realSeconds } = trip
    if (!job?.route?.passengers.length) {
      if (!schedule.hidden) schedule.hidden = true
      service = forecast = null
      return
    }
    const next = nextStop(job, delivery)
    if (service !== job) forecast = null
    else if (target === next && phaseAtReading === phase && realSeconds < readAgain) return
    service = job
    phaseAtReading = phase
    target = next
    readAgain = realSeconds + 0.25
    const party = passengerGroups(job).sort((a, b) => a.to - b.to)[0]
    forecast = scheduleForecast(trip, job.route.stops, next, party, forecast)
    schedule.hidden = !forecast
    if (forecast) print(schedule, forecast.text)
  }
  const quay = $('#quay')
  const help = $('#guide')
  const trigger = $('#break-crate')
  let paceUntil = 0
  let resumeLook = false
  let interruptedChart = false
  let shopOrigin
  walk.onEscape = () => {
    if (trip && !trip.impact && !book.open && !help.open && !loadingBay.active && !survey.active && $('#list').hidden)
      show('pause')
  }
  help.addEventListener('close', () => {
    if (!page) pauseClock(false)
  })
  $('#help').addEventListener('click', () => {
    if (trip?.kind !== 'freight') return
    defence.guide()
    const reason = breakReason(trip)
    trigger.disabled = !!reason
    $('#crate-hint').textContent = reason || 'Test event'
  })
  trigger.onclick = () => {
    if (!help.open || !breakCrate(trip)) return
    help.close()
    show('spill')
  }

  function release() {
    repairs.clear()
    keys.clear()
    walk.clearInput()
    walk.releaseMouse()
    closeMenus()
  }
  function report(text, seconds = 4) {
    message = text
    until = trip.realSeconds + seconds
  }
  function pauseClock(value) {
    if (!trip) return
    if (trip.paused !== value) trip.pause(value)
    silence(value)
  }
  function silence(value) {
    if (!!ambience.silenced === value) return
    ambience.silenced = value
    return ambience.sync()
  }
  async function playCrash(current) {
    // Help suspends the audio context. Wake it without advancing the clock.
    if (ambience.silenced) await silence(false)
    if (trip !== current || page !== 'spill') return
    repairs.crash(() => {
      if (trip === current && page === 'spill') pauseClock(true)
    })
  }
  function fold() {
    page = null
    if (book.open) book.close()
    book.remove()
    pauseClock(false)
    trip?.clock.disconnect()
    release()
  }
  function show(next) {
    if (!next) {
      fold()
      home()
      return
    }
    const previousPage = page
    const previousAction = document.activeElement?.dataset.action
    if (trip?.impact && next === 'pause' && trip.impact.done) next = 'wreck'
    const alert = next === 'spill' || next === 'raid'
    if (next === 'spill') interruptedChart = page === 'chart'
    const openingChart = ['chart', 'dispatch'].includes(next) && !['chart', 'dispatch'].includes(page)
    if (alert || openingChart || (next === 'pause' && !['files', 'leaving', 'abandon'].includes(page)))
      resumeLook = walk.active && walk.looking
    release()
    if (next === 'chart' && trip?.phase === 'berth') next = 'dispatch'
    page = next
    if (next === 'spill') {
      // The incident has already frozen the ship. Fade the master bus
      // only once the crash finishes, unless the captain already resumed.
      playCrash(trip)
    } else pauseClock(next === 'chart' ? !!trip.raid : !['receipt', 'dispatch', 'market'].includes(next))
    const titles = { spill: 'Cargo hold · Flight paused', raid: 'Pirate attack · Flight paused', market: marketName }
    book.setAttribute('aria-label', titles[next] ?? 'Captain’s log')
    const render = {
      spill: crashSheet,
      raid: raidSheet,
      files: files.render,
      load: files.confirm,
      leaving: files.leaving,
      dispatch: dispatchPage,
      market: marketPage,
      chart: chartPage,
      craneChart,
      pause: trip?.impact ? impactSheet : pausePage,
      wreck: (r) => impactSheet(r, lastSave),
      receipt: receiptPage,
      refusal: refusedPage,
      abandon: abandonPage,
    }
    book.innerHTML = next === 'practice' ? training(patch, files.routes()) : render[next](trip)
    if (files.warning && ['receipt', 'dispatch'].includes(next)) {
      const note = document.createElement('p')
      note.className = 'save-warning'
      note.textContent = files.warning
      book.querySelector('.foot').before(note)
    }
    book.scrollTop = 0
    if (!book.open) {
      document.body.append(book)
      book.showModal()
    } else if (!trip) {
      // Replacing a dialog's contents clears browser focus. Return to the
      // invoking control on Back and keep keyboard selection on port changes.
      const id = previousPage === 'files' ? 'files' : previousPage === next ? previousAction : 'import'
      book.querySelector('[data-action="' + id + '"]')?.focus()
    }
    if (alert) {
      book.querySelector('button').focus({ preventScroll: true })
      return
    }
    if (next === 'dispatch' && !trip.job) {
      missions.display(trip, chart)
      book.querySelector('[data-action=next]').focus({ preventScroll: true })
      return
    }
    const canvas = book.querySelector('canvas.strip')
    if (canvas && chart) {
      if (next === 'practice') drawPractice(canvas)
      else drawChart(canvas, next === 'chart' || next === 'craneChart' ? trip.fix : null)
    }
    if (next === 'chart') {
      audio.sound('paper')
      lastChart = trip.steps
      chartReadings(book, trip, trip.fix, touch)
    }
  }
  function drawPractice(canvas) {
    chart(canvas, airway(ports[patch.from], ports[otherPort(patch.from)]), { wind: winds[patch.weather] })
  }
  function drawChart(canvas, nav) {
    const path = voyagePath(trip)
    chart(canvas, path, {
      ship: trip.ship,
      ground: nav?.ground,
      wind: trip.wind,
      site: trip.job?.site,
      returning: trip.delivery?.direct,
      ...chartService(trip),
    })
    activeProfile(book.querySelector('.profile'), path, trip.ship, relief)
  }
  function canVisit() {
    return atMarket(trip) && (!page || page === 'dispatch' || page === 'receipt')
  }
  function visitMarket() {
    if (!canVisit()) return
    const focus = document.activeElement
    shopOrigin = {
      page,
      focus,
      resumeCrane: loadingBay.visitMarket(),
      scroll: book.scrollTop,
      expanded: !!book.querySelector('details[open]'),
      looking: walk.active && walk.looking,
    }
    show('market')
    mountMarket(book, trip, missions.load(trip))
    audio.sound('paper', 0.6)
  }
  function leaveMarket(key) {
    const origin = shopOrigin
    shopOrigin = null
    if (!origin.page) {
      fold()
      if (origin.resumeCrane) return origin.resumeCrane()
      origin.focus?.focus({ preventScroll: true })
      if (origin.looking) walk.lookAround({ afterEscape: key === 'Escape' })
      return
    }
    // Refresh the account while preserving the mission sheet, open terms
    // or passage log, reading position and original keyboard control.
    show(origin.page)
    if (origin.expanded) book.querySelector('details').open = true
    const action = origin.focus?.dataset.action || 'market'
    const target = origin.focus?.matches('summary') ? 'summary' : '[data-action="' + action + '"]'
    book.querySelector(target)?.focus({ preventScroll: true })
    book.scrollTop = origin.scroll
  }
  function standDown() {
    defence.lower(true)
    cameraRun.cancel()
    if (!trip) return
    trip.helm = false
    document.body.classList.remove('at-wheel')
    consolePanel.hidden = true
    shortcuts.hidden = false
    keys.clear()
    repairs.clear()
    $('#joystick').hidden = !walk.active || !touch
  }
  function centre() {
    walk.go(pilots)
    walk.x = helmPosition.x
    walk.y = helmPosition.y
    walk.pitch = -0.052
  }
  function helm() {
    defence.lower(true)
    if (!trip) return
    fold()
    if (!walk.active || !walk.onBridge) setMode('interior', pilots, false)
    release()
    centre()
    trip.helm = true
    document.body.classList.add('at-wheel')
    consolePanel.hidden = false
    shortcuts.hidden = true
    $('#joystick').hidden = true
  }
  function displayGame(enabled) {
    document.body.classList.toggle('on-passage', enabled)
    $('#field-guide').classList.toggle('freight', trip?.kind === 'freight')
    $('#crate-event').hidden = $('#pirate-event').hidden = trip?.kind !== 'freight'
    survey.close()
    bay.fit(trip)
    if (trip?.kind === 'freight') defence.prepare()
    $('#help').title = enabled ? 'Captain’s pocket guide' : 'Controls, ship details and random events'
    valley.reset()
    watch.cancel()
    canopies(null)
    shrouds(null)
    regulator(null, false)
    scope(trip)
    if (trip?.kind !== 'freight') hardware.sync(null)
    gyroSound(null)
    hadLock = !!lockOf(trip)
    terrain.root.visible = enabled
    table.active(enabled)
    // The freight fittings and boarding stage are attached by begin().
    // Let the GPU link them while the first soundscape starts.
    if (enabled) world.prepareField(terrain.root, camera)
    ambience.passage = enabled
    ambience.sync()
    if (!enabled) rope(null)
    dock.hidden = pause.hidden = !enabled
    market.hidden = !atMarket(trip)
    $('#clock-toggle').hidden = enabled
    if (import.meta.env.MODE === 'baseline') sail.hidden = enabled
    $('#berth').disabled = $('#hoist').disabled = enabled
    scene.updateMatrixWorld()
  }
  function begin(freight = false, saved = null, practice = patch) {
    if (!relief) return
    const nextTrip = saved?.trip ||
      (freight ? new FreightRun({ from: patch.from }, relief) : new Crossing(practice, relief))
    if (!trip) play()
    clearIncident()
    standDown()
    fold()
    files.reset()
    paceUntil = until = 0
    if (!trip) preview = { moored: nav.access.moored, stop: nav.access.stop, fittings: cabin.fittings() }
    if (nav.access.stop !== 5) access.apply(nav.access.moored, 5, {})
    if (trip?.kind === 'freight') gearArt.sync(null)
    doors.setPassengers(0)
    panel.mount(freight)
    missions.reset()
    trip = nextTrip
    const moored = !!trip.port && !trip.sealed
    gearArt.dock(moored || (!!trip.delivery && !surveying(trip)))
    access.delivery(!!trip.delivery && !surveying(trip))
    access.express(freight)
    access.apply(moored, 5, {})
    displayGame(true)
    if (freight) {
      // An office or orbit save has no walking position. Don't inherit
      // a previous captain's place on another airport's boarding steps.
      walk.go(pilots)
      gearArt.sync(trip.freight)
      hardware.sync(trip)
      if (saved) {
        const valid = cabin.restore(saved.cabin)
        doors.setPassengers(passengerCount(trip.job))
        if (saved.cabin.mode === 'office') return show('dispatch')
        if (saved.cabin.mode === 'helm') {
          helm()
          if (saved.cabin.camera) setView(saved.cabin.camera)
        }
        trip.clock.disconnect()
        if (!valid) report('Position obstructed · Returned to pilots’ cabin')
        else report('Voyage resumed · ' + (trip.job?.id || ports[trip.port].name), 2.3)
        return
      }
      setMode('exterior')
      show('dispatch')
      return
    }
    setMode('interior', pilots, false)
    helm()
    report(
      trip.weather === 'calm'
        ? touch
          ? 'Course set · Tap Walk to explore or the distance to see the chart'
          : 'Course set · E to walk · M for chart'
        : touch
          ? 'Crosswind · Compare HDG and TRK · Tap Steer to correct'
          : 'Crosswind · Compare heading and track · C to correct',
      9,
    )
  }
  function exit() {
    if (!trip) return fold()
    clearIncident()
    standDown()
    fold()
    if (trip.kind === 'freight') gearArt.sync(null)
    gearArt.dock(false)
    access.delivery(false)
    panel.mount(false)
    access.express(false)
    trip = null
    displayGame(false)
    rig(null)
    access.apply(preview.moored, preview.stop, {})
    doors.setPassengers(0)
    cabin.restoreFittings(preview.fittings)
    setMode('exterior')
    home()
  }
  function clearIncident() {
    if (trip?.sortie) finishSortie(false)
    defence.clear()
    shot.clear()
    lastSave = null
  }
  function skipImpact() {
    if (!trip?.impact || trip.impact.done) return
    if (book.open) fold()
    trip.advance(trip.impact.duration)
  }
  function impactFrame() {
    // The scout uses the same loss report without playing an airship
    // breakup over a carrier that is still intact.
    if (!shot.active && trip.impact.kind !== 'lark') {
      loadingBay.interrupt()
      // The chart can be open or the captain halfway up a ladder.
      fold()
      walk.go(pilots)
      setMode('exterior')
      valley.reset()
      shot.start(trip.impact, terrain)
    }
    if (shot.reduced) skipImpact()
    if (trip.impact.done && page !== 'wreck') {
      lastSave = files.lastSave()
      show('wreck')
    }
  }
  function checkGear() {
    return {
      aboard: !outboard(walk.level),
      lashings: nav.access.lashed && nav.access.stop === 5,
      hatch: !nav.access.moored,
    }
  }
  // Only a new booking or a pickup can board a new party. Restoring a
  // cabin or carrying a party through another mast preserves the switches.
  function boardPassengers() {
    doors.setPassengers(passengerCount(trip.job))
    if (trip.job?.route?.passengers.some((group) => group.from === trip.job.at))
      world.deckLighting.circuits.prepareLounge()
  }
  function visitBay(operate = false) {
    fold()
    setMode('interior', 'Scout bay', false)
    if (operate) survey.open(trip)
    else report('Bathyscaphe secured · H to take the helm', 6)
  }
  function hatch() {
    if (surveying(trip)) return visitBay()
    fold()
    setMode('interior', 'Freight hatch', false)
    if (receiving(trip)) return report(unloadPrompt(trip) + ' · Lower through S04', 5)
    report(touch ? 'Tap Operate hoist to load the freight.' : 'Press E to operate the freight hoist.', 6)
  }
  function atMast() {
    if (trip?.phase !== 'berth' && !receiving(trip)) return
    if (!trip.job) return show('dispatch')
    const gear = checkGear()
    if (!gear.aboard) return report('Step back aboard or use Helm before folding the stairs.')
    if (trip.phase === 'secured') return hatch()
    const pending = loadingProblem(trip)
    if (pending) {
      hatch()
      return report(pending + (touch ? ' Tap Operate hoist.' : ' E to operate.'), 6)
    }
    if (!trip.helm) return helm()
    if (!trip.sealed) {
      if (!gear.lashings) return report('Stow the S04 tackle first.')
      if (!access.apply(false, 5, walk)) return report('Move inside before folding the stairs.')
      gearArt.dock(!!trip.delivery && !surveying(trip))
      access.delivery(!!trip.delivery && !surveying(trip))
      trip.sealed = true
      audio.sound('lock')
      report('Stairs stowed · Freight hatch sealed', 3)
    } else {
      const reason = trip.leave(gear)
      if (reason) return report(reason)
      market.hidden = true
      setView('exterior')
      cameraRun.start(trip)
      until = 0
    }
  }
  quay.onclick = atMast
  function command(action) {
    if (action === 'survey') {
      if (!canInspect(trip)) return
      if (trip.station.range > stationLimits.local)
        return report('Fly within ' + stationLimits.local + ' m of the Lago Verde buoys to use the winch.')
      visitBay(true)
      return
    }
    if (action === 'camera') {
      if (trip.helm) setView(walk.active ? 'exterior' : 'interior')
      return
    }
    if (trip.phase === 'casting') return
    if (action === 'leave') {
      if (!walk.active) setView('interior')
      standDown()
      release()
      if (!touch && import.meta.env.MODE !== 'baseline') walk.lookAround()
      return
    }
    const reason = trip.order(action)
    if (reason) return report(reason)
    ambience.click({ x: walk.x - 125, z: -walk.y }, walk, true)
    if (action === 'boreas' && lockOf(trip)) {
      report('Boreas engaged · Steer to take over', 2.4)
      audio.sound('seat', 0.83)
    }
    if (action === 'wave' || action === 'line') {
      setMode('exterior')
      if (action === 'line') cameraRun.start(trip)
      until = 0
    }
    if (action === 'plot') report('Wind correction set · Heading hold engaged')
  }

  function cancel(key) {
    if (tour.active) return tour.skip()
    if (page === 'spill') {
      if (!acknowledgeCrash(trip)) return
      if (interruptedChart) return show('chart')
      fold()
      if (resumeLook) walk.lookAround({ afterEscape: key === 'Escape' })
      return
    }
    if (page === 'wreck') return
    if (page === 'files' || page === 'load') return files.back()
    if (page === 'market') {
      if (key === 'Escape' && book.querySelector('.market').dismiss()) return
      return leaveMarket(key)
    }
    if (page === 'refusal') return
    if (page === 'pause' && ['arrived', 'outside', 'stranded'].includes(trip.phase)) return
    if (page === 'abandon' || page === 'leaving') return show('pause')
    if (page === 'practice') return show(trip ? 'pause' : null)
    const recapture = ['pause', 'raid', 'chart', 'dispatch'].includes(page) && resumeLook && walk.active
    fold()
    if (recapture) walk.lookAround({ afterEscape: key === 'Escape' })
  }
  book.oncancel = (e) => {
    e.preventDefault()
    cancel()
  }
  book.onchange = (e) => {
    if (page === 'practice' && e.target.id === 'practice-wind') {
      patch.weather = e.target.value
      drawPractice(book.querySelector('canvas.strip'))
      return
    }
    if (page !== 'pause' || e.target.name !== 'pace') return
    trip.setCompression(Number(e.target.value))
    print($('#pace-detail'), paceDetail(trip))
    paceUntil = trip.realSeconds + 1.6
  }
  book.onclick = async (e) => {
    if (tour.active) return
    const control = e.target.closest('[data-action]')
    const action = control?.dataset.action
    if (!action) return
    if (action === 'close') return cancel()
    if (action === 'date-time') return editClock()
    if (action === 'market') return visitMarket()
    if (page === 'market' && (action === 'fit' || action === 'sell')) {
      const selling = action === 'sell'
      const offer = book.querySelector('.market').trade(selling ? 'sell' : 'buy')
      if (!offer || control.disabled || e.detail > 1) return
      const { error, trade } = commitTrade(trip, offer)
      let ready
      if (trade) {
        if (trade.id === 'lark') bay.fit(trip)
        scope(trip, walk)
        ready = hardware.sync(trip, walk)
        files.checkpoint()
        audio.sound('lock', 0.59)
        audio.sound('ding', 0.7)
      }
      mountMarket(book, trip, missions.load(trip), trade, error || files.warning)
      if (trade) tour.play(trip, trade, ready)
      return
    }
    if (page === 'pause' && action === 'collision') return toggleCollision(control, trip)
    if (action === 'skip') return skipImpact()
    if (page === 'wreck' && action === 'retry-raid') return defence.restart()
    if (page === 'wreck' && action === 'last-save') return lastSave?.open()
    if (page === 'wreck' && action === 'restart') {
      const { from, weather, compression, crash, skySeed } = trip
      return begin(false, null, { from, weather, compression, crash, skySeed })
    }
    if (files.action(action)) return
    if (action === 'viewer') return trip?.job ? show('leaving') : exit()
    if (page === 'leaving' && action === 'discard') return exit()
    if (action === 'start') return begin()
    if (action === 'freight') return begin(true)
    if (page === 'dispatch' && !trip.job) {
      if (missions.browse(action, trip, chart)) return
      if (action === 'accept' && control.dataset.mission === missions.key) {
        if (missions.key === 'survey') {
          control.disabled = true
          control.textContent = 'Preparing the bathyscaphe…'
          try {
            await bay.prepare()
          } catch {
            control.disabled = false
            control.textContent = 'Could not load BV-1 · Retry'
            return
          }
          // Changing the sheet, leaving the office or restoring a game
          // while waiting cancels the request, even on a slow connection.
          if (!control.isConnected || page !== 'dispatch' || trip.job) return
        }
        files.firstPort()
        const reason = trip.book(missions.key, world.freightArt.plan, missions.destination)
        if (reason) {
          if (missions.key !== 'survey') return report(reason)
          control.disabled = false
          control.textContent = reason
          return
        }
        missions.reset()
        boardPassengers()
        if (surveying(trip)) bay.fit(trip)
        return hatch()
      }
    }
    if (action === 'receipt' || action === 'dispatch') return show(action)
    if (action === 'pause' || action === 'abandon') return show(action)
    if (action === 'recover') {
      const paid = trip.delivery?.paidAt != null || trip.job?.calls?.length
      const afterImpact = !!trip.impact
      if (!recover(trip)) return
      doors.setPassengers(0)
      clearIncident()
      until = 0
      standDown()
      access.delivery(false)
      access.apply(true, 5, {})
      gearArt.sync(trip.freight)
      gearArt.dock(true)
      setMode('exterior')
      if (!afterImpact) files.checkpoint()
      return show(paid ? 'receipt' : 'dispatch')
    }
    if (action === 'surrender' && surrender(trip)) {
      doors.setPassengers(0)
      access.delivery(false)
      gearArt.sync(trip.freight)
      files.checkpoint()
      return show('dispatch')
    }
    if (page === 'chart' && action.startsWith('port-') && trip.selectPort(action.slice(5))) {
      show('chart')
      book.querySelector('.port-options [aria-pressed=true]')?.focus({ preventScroll: true })
      return
    }
    if (action === 'target' && trip.delivery) {
      trip.toggleTarget()
      return show('chart')
    }
    if (action === 'apron' && trip?.phase === 'berth' && nav.access.field) {
      fold()
      setMode('interior', decks.boarding)
      report('Straight ahead to the apron · Green lamps mark the way back', 4)
      return
    }
    if (action === 'hatch') return hatch()
    if (action === 'bridge') return helm()
    if (action === 'find-board') {
      fold()
      return panel.keydown('KeyI')
    }
    if (action === 'plot') {
      fold()
      return command('plot')
    }
    if (Object.hasOwn(ports, action)) patch.from = action
    show('practice')
  }
  async function latestSave() {
    if (!files.hasSaves()) return null
    relief ??= await fetchRelief()
    return files.latest()
  }
  // Paint the background concurrently with building the districts. Vite
  // embeds the worker so the single-file game never needs another URL.
  function printBackground(survey) {
    return new Promise((resolve) => {
      let worker
      function fallback() {
        worker?.terminate()
        resolve()
      }
      try {
        worker = new ChartPrinter()
        worker.onmessage = ({ data }) => {
          if (data.pixels) resolve(data.pixels)
          // A direct resume may have already drawn the first view. If so,
          // its synchronous copy is resident and this one isn't needed.
          if (data.surface && terrain && !trip) terrain.stage(data.surface)
        }
        worker.onerror = (e) => {
          e.preventDefault()
          fallback()
        }
        worker.onmessageerror = fallback
        survey.printWith(worker)
      } catch {
        // Some file viewers disallow workers. regionalChart can draw it.
        fallback()
      }
    })
  }
  async function enter(which, expected) {
    if (loading || flight.active || flight.raid || walk.climb) return false
    release()
    loading = true
    try {
      if (!terrain) {
        let paper
        const data = Promise.resolve(relief ?? fetchRelief()).then((survey) => {
          paper = printBackground(survey)
          return survey
        })
        const [survey, maps, stock] = await Promise.all([
          data,
          landscapeMaps(),
          loadModel('/traffic.bin', 'traffic-gzip'),
          world.freightArt.load(),
        ])
        relief = survey
        terrain = countryside(scene, relief, renderer, maps, stock.scene, (surface) => {
          world.prepareSurface(surface, camera)
        })
        terrain.root.visible = false
        // Start linking the landscape programs while the captain chooses
        // a port. Use the actual light rig and sky, without drawing a frame
        // or delaying the office until the GPU has finished linking.
        if (renderer.extensions.has('KHR_parallel_shader_compile'))
          renderer.compile(terrain.root, camera, scene)
        chart = regionalChart(relief, await paper)
        table = plotter(world.ship, nav, relief, chart, world.prepareInstrument)
      }
      if (flight.active || flight.raid || help.open) return false
      if (which === 'continue') return await files.resume(expected)
      if (which === 'load') files.action('files')
      else show('practice')
      return true
    } finally {
      loading = false
    }
  }
  if (import.meta.env.MODE === 'baseline') {
    // Keep the measurement harness independent of the title screen.
    ui.prepend(sail)
    sail.onclick = () => enter('new')
  }
  routeCard.onclick = () => show('chart')
  shortcuts.onclick = helm
  market.onclick = visitMarket
  pause.onclick = () => show('pause')
  document.addEventListener('visibilitychange', () => {
    if (!trip) return
    trip.clock.disconnect()
    if (document.hidden) {
      repairs.clear()
      keys.clear()
      walk.clearInput()
      walk.releaseMouse()
    }
  })

  function quicksave(event) {
    if (!trip || trip.impact || trip.paused || page || !$('#list').hidden) return
    if (event.defaultPrevented || event.isComposing) return
    if (event.target.closest?.('input, textarea, select, [contenteditable]')) return
    event.preventDefault()
    if (!event.repeat) files.quicksave(loadingBay.handling)
  }

  // Handle these before the Lark and crane consume their own flight inputs.
  function navigationShortcut(event) {
    if (event.repeat || event.defaultPrevented || event.isComposing) return
    if (event.target.closest?.('input, textarea, select, [contenteditable]')) return
    if (survey.active || trip?.impact || flight.phase === 'crash') return
    if (event.code === 'KeyT') {
      if (!page || page === 'pause' || chartPages.includes(page)) editClock()
      return
    }
    if (!trip) return // Sandbox has a clock but no route chart.
    if (flight.active) return scout.action('chart')
    if (chartPages.includes(page)) return cancel()
    if (page || trip.paused) return
    if (loadingBay.active) loadingBay.clearInput()
    show(loadingBay.active ? 'craneChart' : 'chart')
  }

  function keydown(event) {
    const code = event.code
    if (survey.keydown(event)) return true
    if (tour.active) {
      event.preventDefault()
      if (!event.repeat && ['Escape', 'Space', 'Enter'].includes(code)) tour.skip()
      return true
    }
    if (code === 'KeyO' && !event.isComposing && canVisit() && !trip.paused && $('#list').hidden) {
      event.preventDefault()
      if (!event.repeat) visitMarket()
      return true
    }
    // A chart can be stacked above a suspended lift. It owns Escape and
    // the other controls until the captain returns to the crane.
    if (!book.open && loadingBay.keydown(event)) return true
    if (trip && code === 'Escape') {
      // Handle the key here before a native dialog cancel can close the
      // newly opened menu. The location picker owns its own first Escape.
      if (!book.open && !$('#list').hidden) return false
      event.preventDefault()
      if (!event.repeat) {
        if (book.open) cancel(code)
        else show('pause')
      }
      return true
    }
    if (book.open) {
      if (page === 'dispatch' && !trip.job) missions.keydown(event)
      if (!event.repeat && page === 'chart') {
        const name = { KeyC: 'plot', KeyH: event.shiftKey ? null : 'bridge', KeyI: 'find-board' }[code]
        const button = name && book.querySelector('[data-action="' + name + '"]')
        if (button && !button.hidden && !button.disabled) button.click()
        if (code === 'KeyP') {
          show('pause')
          return true
        }
      }
      if (!event.repeat && code === 'KeyP' && page === 'pause') cancel()
      return true
    }
    if (!trip) return false
    if (trip.impact) {
      if (code === 'KeyF') return false
      if (code === 'KeyP' && !event.repeat) show('pause')
      if (code === 'Space') {
        event.preventDefault()
        if (!event.repeat) skipImpact()
      }
      return true
    }
    if (defence.keydown(event) || watch.keydown(event)) return true
    const delta = paceStep(event)
    if (
      delta &&
      !event.isComposing &&
      !event.defaultPrevented &&
      !event.target.closest?.('input, textarea, select, [contenteditable], dialog')
    ) {
      event.preventDefault()
      if (!event.repeat) {
        const rate = voyageRates[voyageRates.indexOf(trip.compression) + delta]
        if (rate) trip.setCompression(rate)
        paceUntil = trip.realSeconds + 1.6
      }
      return true
    }
    if (code === 'Tab' && walk.looking) {
      event.preventDefault()
      walk.releaseMouse()
      return true
    }
    if (!event.repeat && panel.keydown(code)) return true
    if (code === 'KeyK' && (trip.phase === 'berth' || receiving(trip))) {
      if (!event.repeat) atMast()
      return true
    }
    if (code === 'KeyH' && !event.shiftKey) {
      if (!event.repeat) helm()
      return true
    }
    if (code === 'KeyP') {
      if (!event.repeat) show('pause')
      return true
    }
    if (trip.helm && !$('#list').hidden && (axes[code] || orders[code] || code === 'KeyE')) return true
    if (trip.helm) {
      if (code === 'KeyU' && fitted(trip) && $('#list').hidden) {
        if (!event.repeat) command('boreas')
        return true
      }
      if (trip.kind === 'freight' && landingKeys[code]) {
        if (!event.repeat) command(landingKeys[code])
        return true
      }
      if (axes[code]) {
        event.preventDefault()
        if (!event.repeat && trip.phase !== 'casting') keys.down(code)
        return true
      }
      if (code === 'Space' && canInspect(trip)) {
        event.preventDefault()
        if (!event.repeat) command('survey')
        return true
      }
      if (orders[code] || code === 'KeyE' || code === 'Space') {
        event.preventDefault()
        if (!event.repeat && code !== 'Space') command(code === 'KeyE' ? 'leave' : orders[code])
        return true
      }
    }
    return false
  }
  function byHoist() {
    return (
      ((trip?.phase === 'berth' && trip.job && !surveying(trip) && !trip.sealed) || receiving(trip) || fieldWork(trip)) &&
      walk.active &&
      !walk.onBridge &&
      !walk.level &&
      Math.hypot(walk.x - 124.74, walk.y - 3.65) < 2.05
    )
  }
  function atScout() {
    return hasLark(trip) && trip.phase === 'cruise' && boardPrompt(walk)
  }

  function finishSortie(aboard) {
    // Restore the physical hatch and flying surfaces before another
    // encounter, including a retry that loads a different cabin pose.
    trip.clearLark()
    camera.up.set(0, 1, 0)
    scout.finish(aboard)
  }

  function sortieAction(action, sheet) {
    if (!trip?.sortie) return
    if (action === 'chart') return drawScoutChart(sheet, trip, chart)
    if (action === 'exit') return exit()
    if (action === 'pause' || action === 'resume') pauseClock(action === 'pause')
  }

  function interact() {
    if (canInspect(trip) && besideScout(walk)) return command('survey')
    if (atScout()) {
      const reason = larkReason(trip)
      if (reason) return report(reason)
      if (scout.board(trip)) {
        keys.clear()
        until = 0
        cameraRun.cancel()
        watch.cancel()
      }
      return
    }
    if (!defence.raised && table.aimed(walk)) return show('chart')
    if (defence.prompt()) return defence.raised ? defence.lower() : defence.raise()
    if (repairs.interact(trip) || panel.interact(trip)) return
    if (byHoist()) {
      if (!trip.port && trip.clearance < 85)
        return report('Climb to 85 m clear of the ground before opening S04.')
      if (trip.delivery && !trip.port && !access.clearWell(walk))
        return report('Step away from the S04 covers first.')
      return loadingBay.open(trip)
    }
    return helm()
  }
  function prompt() {
    if (canInspect(trip) && besideScout(walk))
      return trip.station.range <= stationLimits.local ? 'Operate bathyscaphe winch' : 'Bathyscaphe · Fly to Lago Verde'
    if (atScout()) return larkReason(trip) || 'Launch the Lark'
    if (trip && !trip.helm && !defence.raised && table.aimed(walk))
      return trip.phase === 'berth' ? 'Freight office' : 'Read the chart'
    const rifle = defence.prompt()
    if (rifle) return rifle
    const work = repairs.prompt(trip)
    if (work) return work
    if (byHoist()) {
      if (!trip.port) return 'Parachute crane · S04'
      return receiving(trip) ? 'Unload freight · S04' : 'Operate hoist'
    }
    const action = panel.prompt(trip)
    if (action) return action
    if (trip && !trip.helm && walk.onBridge && !walk.ladderAction) {
      // Keep the walk up from the ladder, but a missed switch at the
      // chart table shouldn't send the player back to the wheel.
      const dx = helmPosition.x - walk.x, dy = helmPosition.y - walk.y
      const range = Math.hypot(dx, dy)
      const ahead = (dx * Math.sin(walk.yaw) + dy * Math.cos(walk.yaw)) * Math.cos(walk.pitch)
      if (range < 1.8 || ahead > range * 0.8) return 'Take helm'
    }
  }
  function beforeFrame(time) {
    if (tour.active) tour.update(time)
    if (!trip) {
      if (import.meta.env.MODE === 'baseline')
        sail.hidden = !!(flight.active || flight.raid || walk.active)
      return
    }
    if (help.open && !trip.paused) {
      release()
      pauseClock(true)
    }
    const phase = trip.phase
    if (trip.crash) prepareImpact(ambience)
    if (!document.hidden) {
      // One long frame can span the last yard tick and the first free one.
      const input = phase === 'casting' ? {} : keys.read()
      input.onDeck = walk.active && !walk.onBridge
      input.repair = repairs.hands(trip)
      if (trip.sortie) input.lark = scout.input()
      trip.update(time, input)
    }
    if (trip.sortie) {
      const result = trip.sortieOutcome
      if (!result) return trip.clock
      finishSortie(result === 'aboard')
      if (result === 'aboard') {
        if (trip.raid?.state !== 'attack')
          report(trip.raid ? 'Lark aboard · Skies clear' : 'Lark aboard · H for helm')
      } else if (!trip.impact || trip.impact.kind === 'lark') {
        defence.clear()
        setMode('exterior')
      }
    }
    if (!document.hidden && !help.open && !loadingBay.active && !survey.active && !watch.target) defence.consider()
    if (trip.breakage?.stage === 'alert' && page !== 'spill') show('spill')
    if (trip.impact) {
      if (trip.impact.kind !== 'pirates') defence.clear()
      impactFrame()
      return trip.clock
    }
    if (trip.phase === 'stranded' || trip.phase === 'outside') loadingBay.interrupt()
    else loadingBay.advance()
    if (phase === 'casting' && trip.phase === 'cruise') {
      keys.clear()
      until = 0
    }
    if (phase === 'circuit' && trip.phase === 'cruise') {
      if (!walk.active && !page) helm()
      report('Field ahead · Align the bow and descend by hand')
    }
    if (trip.phase === 'secured' && !trip.paused) alongsideMast()
    if (['arrived', 'outside', 'stranded'].includes(trip.phase) && (!page || page === 'chart'))
      show('pause')
    return trip.clock
  }
  function alongsideMast() {
    // The quay opens once, before the first lift. A resumed voyage already
    // has its inventory and barriers in place and must not replay arrival.
    if (!nav.access.moored) {
      doors.setPassengers(passengerCount(trip.job))
      if (!access.apply(true, 5, walk)) return report('Clear the freight hatch to open the boarding doors.')
      gearArt.dock(true)
      gearArt.sync(trip.freight)
      standDown()
      if (page === 'chart') show('chart')
      const fares = ticketsAtMast(trip.job)
      const greeting = 'Line secure · ' + ports[trip.port].name
      if (split(trip)) report(greeting + ' · Repair the broken crate before unloading', 8)
      else if (fares.length) report(greeting + ' · Passenger fares credited · ' + marks(ticketTotal(fares)), 8)
      else report(greeting, 3)
    }
    if (split(trip) || receiving(trip) || trip.phaseTime < 2.5) return

    const { error, exchange } = settle(trip, trip.job.id)
    if (!error) {
      boardPassengers()
      access.delivery(!!trip.delivery)
      gearArt.sync(trip.freight)
      audio.sound('stamp')
    }
    standDown()
    until = 0
    if (!error && !exchange) files.checkpoint()
    show(error ? 'refusal' : exchange ? 'dispatch' : 'receipt')
  }
  function refresh(sky) {
    if (!trip) return
    const nav = trip.fix
    const a = trip.ship
    repairs.update(trip)
    inboundPanel(trip)
    regulator(trip, (tour.mode ? tour.observer.onBridge : walk.active && walk.onBridge) && !trip.impact)
    gyroSound(trip)
    if (hadLock && !lockOf(trip) && !trip.impact) {
      audio.sound('ratchet', 1.2)
      if (trip.delivery && !trip.delivery.direct) report('Boreas released · Manual control', 2.6)
    }
    hadLock = !!lockOf(trip)
    rig(a, trip)
    hardware.update(trip)
    table.update(trip)
    const scenery = terrain.update(trip, sky, world.deckLighting)
    bay.update(trip, terrain.root, scenery.daylight)
    survey.update(trip, terrain.root)
    const loads = canopies(trip, terrain.root)
    watch.frame(trip, terrain.root, loads, view() === 'exterior')
    shrouds(trip)
    if (trip.impact) {
      if (shot.active) shot.update(trip, terrain.root, sky)
      return
    }
    rope(trip, terrain.root.quaternion)
    cameraRun.update(trip)
    audio.update(trip)
    valley.update(trip, sky, scenery)
    const updateChart = page === 'chart' && Math.abs(trip.steps - lastChart) >= 10
    if (updateChart) {
      lastChart = trip.steps
      drawChart(book.querySelector('canvas.strip'), nav)
      chartReadings(book, trip, nav, touch)
    }
    if (trip.helm) draw(trip, nav, walk.active)
    market.hidden = !atMarket(trip)
    const unloading = receiving(trip)
    quay.hidden =
      (!unloading && trip.phase !== 'berth') ||
      (byHoist() && (unloading || !!loadingProblem(trip))) ||
      (!!trip.job && outboard(walk.level))
    if (!quay.hidden) {
      let label
      if (unloading) label = unloadPrompt(trip)
      else if (!trip.job) label = 'Freight office'
      else if (loadingProblem(trip)) label = 'Freight hatch'
      else if (!trip.helm) label = 'Return to helm'
      else label = trip.sealed ? 'Undock' : 'Stow stairs & seal hatch'
      print(quay, label + (touch ? '' : '  ·  K'))
    }
    const title = trip.phase === 'berth' ? 'Freight office (M)' : 'Chart (M)'
    if (routeCard.title !== title) routeCard.title = title
    print(
      routeName,
      trip.port
        ? ports[trip.port].name + '  ·  Docked'
        : nav.target.name + '  ·  ' + distance(nav.legRange),
    )
    print(clock, clockTime(trip.clock.utcMs) + ' UTC')
    print(speed, paceReading(trip))
    print(task, trip.phase === 'berth' ? ' · Freight' : ' · Chart')
    updateSchedule()
    dropPaid.hidden = !unloading && trip.delivery?.paidAt == null && !trip.job?.calls?.length
    if (!dropPaid.hidden) print(dropPaid, marks(trip.balance) + ' balance')
    routeCard.classList.toggle('pace-change', trip.realSeconds < paceUntil)
    const caution =
      trip.fuel < reserveKg
        ? 'Low fuel · ' + Math.ceil(trip.fuel) + ' kg · Pause to recover'
        : chartEdge(a) < 8500
          ? 'Edge of chart · Steer back toward ' + nav.destination.name
          : trip.assisting
            ? 'Rising ground · Reserve lift assisting'
            : nav.past
              ? 'Past the mast · Plot a return bearing'
              : legHint(trip, nav) ||
                (Math.abs(nav.cross) > 1600 && Math.abs(nav.turn) > 0.35
                  ? 'Off course · ' + (trip.helm ? 'Set the suggested heading' : 'Return to the helm')
                  : '')
    const casting =
      trip.phase === 'circuit'
        ? 'Going around · ' + distance(trip.loop.length - trip.loop.at) + ' to handover'
        : trip.phase === 'casting'
          ? (trip.phaseTime < 2.4 ? 'Undocking · Reversing' : 'Undocking · Line released') +
            ' · ' +
            Math.ceil(castTime - trip.phaseTime) +
            ' s to handover'
          : null
    const hint =
      trip.realSeconds < until
        ? message
        : casting || (trip.port ? '' : caution || fieldHint() || departureHint(nav))
    const alert = terrainWarning(trip, touch)
    const final = beacon.draw(trip, nav, trip.realSeconds < until ? message : '', alert)
    panel.update(trip, final)
    notice.hidden = !(alert || hint) || final
    notice.classList.toggle('danger', !!alert)
    if (alert || hint) print(notice, alert || hint)
  }
  function fieldHint() {
    if (!trip.delivery || trip.phase !== 'cruise') return ''
    if (!trip.helm) {
      if (canInspect(trip) && trip.station.range <= stationLimits.local && walk.active && !besideScout(walk))
        return 'Scout bay · E beside the bathyscaphe to operate the winch'
      if (split(trip) || !fieldWork(trip) || !trip.dropTarget || byHoist() || !walk.active) return ''
      if (walk.onBridge) return 'Ladder aft of the wheel · Climb to Forward service'
      if (walk.x < 104) return 'Take the centre aisle aft to the cargo hold'
      if (walk.x > 128) return 'Freight hatch · Return forward to S04'
      return 'S04 · Freight hatch on the starboard side'
    }
    if (!trip.dropTarget && trip.station.range < 4300) {
      const a = trip.ship
      if (a.order < 18) return 'M to choose port · V cruise · C steer to ' + ports[trip.to].name
      if (a.altitude < 1950 && a.climb < 0.2) return '↑ Climb to 2,050 m ASL · J to hold'
    }
    return ''
  }
  function departureHint(nav) {
    if (trip.phase !== 'cruise' || trip.distance > 10000 || !trip.helm) return ''
    const destination = nav.target.name + ' ' + degrees(nav.course)
    if (trip.phaseTime < 7) return 'You have control · Climb to 2,050 m ASL and turn for ' + destination
    const a = trip.ship
    if (a.order <= 1)
      return touch
        ? 'Tap Cruise · Climb with + · Turn for ' + destination
        : 'V Cruise · ↑ Climb · A / D Turn for ' + destination
    if (Math.abs(nav.turn) > 10)
      return (touch ? 'Turn for ' : 'A / D Turn for ') + destination + ' · Climb to 2,050 m ASL'
    if (a.altitude < 1890 && !a.holdAltitude)
      return (touch ? 'Hold + to climb' : '↑ Climb') + ' to 2,050 m ASL · ' + destination
    if (!a.holdAltitude || !a.holdHeading)
      return touch
        ? 'Release the controls · Tap Hold ASL and Steer'
        : 'Release the controls · J Hold ASL · C Steer'
    return ''
  }
  function orbitFloor() {
    // The viewer's underside orbit would otherwise put the camera below
    // the apron. Correct the camera only, never the ship or a saved fix.
    if (!trip || walk.active) return
    const a = trip.ship
    const v = camera.position.clone().applyQuaternion(terrain.root.quaternion.clone().invert())
    const ground = trip.heightAt(a.s - v.x, a.t - v.z)
    if (v.y + a.altitude < ground + 2) {
      v.y = ground + 2 - a.altitude
      camera.position.copy(v).applyQuaternion(terrain.root.quaternion)
      camera.lookAt(controls.target)
    }
  }
  return {
    enter,
    latestSave,
    hasSession: files.hasSession,
    orbitFloor,
    defence,
    tour,
    cancelShot() {
      defence.lower(true)
      cameraRun.cancel()
      watch.cancel()
    },
    target() {
      if (survey.active) return survey.camera
      if (tour.mode) return tour.camera
      if (shot.active) return shot.camera
      if (loadingBay.active) return loadingBay.camera
      if (watch.target) return watch.target
      if (trip) beacon.target(trip, camera, terrain.root)
    },
    get trip() {
      return trip
    },
    get belowHatch() {
      return survey.outside || !!loadingBay.below
    },
    get cameraBusy() {
      return book.open || loadingBay.active || survey.active || shot.active || trip?.impact || trip?.paused
    },
    get blocked() {
      return this.cameraBusy || trip?.helm || defence.raised
    },
    clearInputs() {
      repairs.clear()
      keys.clear()
      loadingBay.clearInput()
    },
    refreshCalendar() {
      if (page === 'chart') chartReadings(book, trip, trip.fix, touch)
      if (page === 'pause') pauseReadings(book, trip)
    },
    arrive: repairs.arrive,
    prompt,
    interact,
    get handling() {
      return loadingBay.handling
    },
    helm,
    keydown,
    navigationShortcut,
    quicksave,
    centre,
    beforeFrame,
    refresh,
    renderSight(usingGlasses) {
      sight(
        usingGlasses || this.cameraBusy || watch.target || trip?.raid || trip?.sortie ? null : trip,
        terrain,
      )
    },
    standDown,
    sortieAction,
  }
}
