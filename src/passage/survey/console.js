import { hudHidden } from '../../hud-visibility.js'
import { printPlot } from '../drop/paper.js'
import { portChoices } from '../drop/return.js'
import { breach, rangeTo, stationLimits } from '../drop/station.js'
import { degrees, marks, print } from '../readings.js'
import { surveying } from './contract.js'
import { beginDeployment, launchProblem, recall } from './deployment.js'
import { climbOrder, separationTime, splash } from './physics.js'
import { surveyBadge } from './engraving.js'
import { surveyCamera } from './camera.js'
import { surveySound } from './sound.js'
import './survey.css'

// Reuse the north-up pencil plot and height tape. The arrow shows the
// current drift through the winch stroke and fall. A gust can change it.
function gauges(el) {
  const plot = printPlot(el.querySelector('canvas'))
  const [offset, drift, wind, height] = el.querySelectorAll('dd')
  const status = el.querySelector('p')
  const button = el.querySelector('[data-sea=release]')
  return (run, message) => {
    const fix = run.station
    const { site, ground, hatch, altitude } = fix
    const fall = altitude >= site.low ? splash(run) : null
    const estimate = {
      s: (fall?.s ?? hatch.s) + ground.s * separationTime,
      t: (fall?.t ?? hatch.t) + ground.t * separationTime,
      altitude: altitude + fix.climb * separationTime,
    }
    const caution = breach(site, rangeTo(site, estimate), estimate.altitude)
    plot(run, { fix, estimate, caution })
    const error = launchProblem(run)
    button.disabled = !!error
    print(offset, fix.range.toFixed(1) + ' / ' + site.radius + ' m')
    print(drift, ground.speed.toFixed(2) + ' m/s')
    print(wind, Math.hypot(fix.wind.s, fix.wind.t).toFixed(1) + ' m/s · ' + degrees(fix.direction))
    print(height, (altitude - site.water).toFixed(1) + ' m')
    offset.classList.toggle('caution', fix.range > site.radius)
    height.classList.toggle('caution', altitude < site.low || altitude > site.high)
    drift.classList.toggle('caution', ground.speed > stationLimits.speed)
    status.classList.toggle('ready', !error && !caution && !message)
    print(
      status,
      message ||
        error ||
        (caution
          ? 'At risk of a miss. Move closer to the centre.'
          : 'Steady. The catch opens after six seconds.'),
    )
  }
}

export function surveyDesk({ helm, pauseClock, ambience, audio, report }) {
  const film = surveyCamera()
  const sound = surveySound(ambience, audio)
  const el = document.createElement('dialog')
  el.id = 'survey-deck'
  el.setAttribute('aria-label', 'Scout bay winch')
  el.innerHTML = `
    <section class="sea-instruments">
      ${surveyBadge()}
      <small>Scout bay · BV-1</small>
      <h2>Lago Verde</h2>
      <canvas aria-label="Release station, drift and height above the lake"></canvas>
      <dl>
        <dt>Offset</dt><dd></dd>
        <dt>Drift</dt><dd></dd>
        <dt>Wind from</dt><dd></dd>
        <dt>Above water</dt><dd></dd>
      </dl>
      <p role="status"></p>
      <button data-sea="release" class="brass">Lower &amp; release <kbd>Space</kbd></button>
      <div><button data-sea="leave">Back <kbd>Esc</kbd></button><button data-sea="helm">Helm <kbd>H</kbd></button></div>
    </section>
    <div class="sea-stroke" hidden><span role="status"></span>
      <button data-sea="recall">Recall <kbd>Esc</kbd></button>
    </div>
    <aside class="sea-result" hidden role="alert"></aside>`
  const panel = el.querySelector('section')
  const status = el.querySelector('.sea-stroke')
  const result = el.querySelector('aside')
  const drawGauges = gauges(panel)
  let trip, lastLift, reason, until, awaitingAck
  let inset, width, height
  function panelInset() {
    if (panel.hidden || hudHidden()) return 0
    if (width !== innerWidth || height !== innerHeight) {
      width = innerWidth
      height = innerHeight
      inset = panel.getBoundingClientRect().right
    }
    return inset
  }
  function open(run) {
    if (trip) return
    trip = run
    document.body.classList.add('at-survey')
    document.body.append(el)
    panel.hidden = false
    status.hidden = result.hidden = true
    awaitingAck = false
    lastLift = null
    until = 0
    el.showModal()
    drawGauges(trip)
  }
  function close(returnToHelm = false) {
    if (!trip) return
    if (awaitingAck) pauseClock(false)
    trip = null
    sound.stop()
    document.body.classList.remove('at-survey')
    el.close()
    el.remove()
    if (returnToHelm) helm()
  }
  function finish(r) {
    const drop = r.freight[0].drop
    const hit = drop.hit
    result.hidden = false
    result.classList.toggle('miss', !hit)
    result.innerHTML = `<small>${r.job.site.name} · ${drop.range.toFixed(1)} m from centre</small>
      <h2>${hit ? 'Bathyscaphe deployed' : 'Mission failed'}</h2>
      <strong>${hit ? '+' + marks(r.job.fee) + ' credited' : 'The bathyscaphe missed the target. No payment earned.'}</strong>
      <p>Return to any airport to close the order.${r.upgrades.lark ? ' Your Lark will be back on board when you dock.' : ''}</p>
      <div hidden>${portChoices(r, 'sea')}
        <p>${climbOrder(r.ship)} before leaving the lake.</p>
        <button data-sea="helm" class="brass">Return to helm <kbd>Enter</kbd></button>
      </div>`
  }
  function action(name) {
    if (!trip) return
    if (!result.hidden) {
      if (!awaitingAck) return
      if (name.startsWith('port-') && trip.selectPort(name.slice(5))) {
        for (const b of result.querySelectorAll('[data-port]'))
          b.setAttribute('aria-pressed', String(b.dataset.port === trip.to))
        result.querySelector('[data-sea=helm]').focus({ preventScroll: true })
      }
      if (name === 'helm') {
        const result = trip.freight[0].drop.hit ? 'Survey complete' : 'Mission failed'
        const climb = climbOrder(trip.ship)
        close(true)
        report(result + ' · ' + climb + ' · M to change airport', 4)
      }
    } else if (trip.deployment) {
      if (name === 'recall' || name === 'leave') recall(trip)
    } else if (name === 'helm' || name === 'leave') close(name === 'helm')
    else if (name === 'release') {
      reason = beginDeployment(trip)
      if (reason) until = trip.realSeconds + 1.8
      else {
        panel.hidden = true
        status.hidden = false
        lastLift = trip.deployment
      }
    }
  }
  el.onclick = (event) => {
    const name = event.target.closest('button')?.dataset.sea
    if (name && event.detail < 2) action(name)
  }
  el.oncancel = (e) => e.preventDefault()

  function keydown(event) {
    if (!trip) return false
    const code = event.code
    if (code === 'Tab') return true
    if (code === 'Enter' && !event.repeat && event.target.matches?.('button[data-sea]')) return true
    event.preventDefault()
    if (!event.repeat) {
      if (code === 'Space') action('release')
      if (code === 'Escape') action('leave')
      if (code === 'KeyH' || (code === 'Enter' && awaitingAck)) action('helm')
    }
    return true
  }
  function update(run, chart) {
    if (!trip) return
    if (trip !== run || !surveying(run) || run.phase !== 'cruise' || run.impact || run.raid)
      return close()
    const { deployment: lift } = run
    const drop = run.freight[0].drop
    if (drop?.end != null && result.hidden) {
      status.hidden = true
      finish(run)
    }
    if (!lift && lastLift) {
      if (drop) {
        result.querySelector('div').hidden = false
        result.querySelector('[data-sea=helm]').focus({ preventScroll: true })
        awaitingAck = true
        pauseClock(true)
      } else {
        status.hidden = true
        panel.hidden = false
        reason = lastLift.reason
        until = run.realSeconds + 2.8
      }
      lastLift = null
    }
    if (lift && !status.hidden) {
      const returning = lift.reversal != null
      print(
        status.firstElementChild,
        drop ? 'Released' : returning ? 'Recovering the bathyscaphe' : 'Lowering to the water',
      )
      status.lastElementChild.hidden = !!drop || returning
    }
    if (!panel.hidden) drawGauges(run, run.realSeconds < until ? reason : '')
    film.aim(run, chart, panelInset())
    sound.update(run)
  }
  return {
    open,
    close,
    keydown,
    update,
    get active() {
      return !!trip
    },
    get outside() {
      return !!trip && film.outside
    },
    get camera() {
      return film.camera
    },
  }
}
